-- GRAB STUDIO · v6: notifications to families
-- When the studio cancels a lesson / a group class, or proposes a new time, a row lands in the outbox.
-- The `notify` edge function sends e-mails from it every minute. The same outbox will feed push
-- notifications once there is a mobile app (channel column).
begin;

alter table public.profiles add column if not exists notify_email boolean not null default true;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('lesson_cancelled','session_cancelled','move_proposed')),
  ref jsonb not null default '{}',
  channel text not null default 'email' check (channel in ('email','push')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  tries int not null default 0,
  error text
);
create index if not exists notifications_pending on public.notifications (created_at) where sent_at is null;
alter table public.notifications enable row level security;
drop policy if exists notifications_read on public.notifications;
create policy notifications_read on public.notifications for select to authenticated using (user_id = auth.uid() or is_admin());
grant select on public.notifications to authenticated;
grant all on public.notifications to service_role;

-- the studio cancelled an individual lesson (cancel_lesson marks cancelled_by after the status change)
create or replace function public.notify_lesson_cancel() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.cancelled_by = 'studio' and old.cancelled_by is distinct from 'studio' and new.status <> 'booked'
     and (new.date + new.start) > local_now() then
    insert into notifications (user_id, kind, ref)
    select k.parent_id, 'lesson_cancelled', jsonb_build_object('lesson_id', new.id) from kids k where k.id = new.kid_id;
  end if;
  return new;
end $$;
drop trigger if exists lessons_notify_cancel on public.lessons;
create trigger lessons_notify_cancel after update of cancelled_by on public.lessons
  for each row execute function public.notify_lesson_cancel();

-- the studio cancelled a group class: every family with a child in the group that month
create or replace function public.notify_session_cancel() returns trigger language plpgsql security definer set search_path = public as $$
declare gid uuid := split_part(new.session_id, '@', 1)::uuid; orig date := split_part(new.session_id, '@', 2)::date;
begin
  if new.cancelled and (tg_op = 'INSERT' or not old.cancelled) and coalesce(new.date, orig) >= current_date then
    insert into notifications (user_id, kind, ref)
    select distinct k.parent_id, 'session_cancelled', jsonb_build_object('session_id', new.session_id, 'kid_id', k.id)
    from enrollments e join kids k on k.id = e.kid_id
    where e.group_id = gid and e.from_month <= month_of(orig) and (e.to_month is null or e.to_month >= month_of(orig))
      and e.since <= orig and k.archived_at is null;
  end if;
  return new;
end $$;
drop trigger if exists session_notify_cancel on public.session_overrides;
create trigger session_notify_cancel after insert or update of cancelled on public.session_overrides
  for each row execute function public.notify_session_cancel();

-- the studio proposed a new time: one notification per request (items are inserted right after the request)
create or replace function public.notify_move() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from move_requests r where r.id = new.request_id and r.by_role = 'studio')
     and not exists (select 1 from notifications n where n.kind = 'move_proposed' and n.ref->>'request_id' = new.request_id::text) then
    insert into notifications (user_id, kind, ref)
    select k.parent_id, 'move_proposed', jsonb_build_object('request_id', new.request_id)
    from lessons l join kids k on k.id = l.kid_id where l.id = new.lesson_id;
  end if;
  return new;
end $$;
drop trigger if exists move_items_notify on public.move_items;
create trigger move_items_notify after insert on public.move_items
  for each row execute function public.notify_move();

-- what the sender needs: recipient + readable details, resolved at send time
drop function if exists public.notify_pending(int);
create or replace function public.notify_pending(p_limit int default 200)
returns table (id uuid, user_id uuid, email text, name text, lang text, kind text, created_at timestamptz, details jsonb)
language sql stable security definer set search_path = public as $$
  select n.id, n.user_id, u.email, p.name, coalesce(p.lang, 'pl'), n.kind, n.created_at,
    case n.kind
      when 'lesson_cancelled' then (
        select jsonb_build_object('kid', k.name, 'subject', coalesce(s.name_pl, l.instrument), 'subject_en', coalesce(nullif(s.name_en, ''), s.name_pl, l.instrument),
          'date', l.date, 'start', to_char(l.start, 'HH24:MI'), 'teacher', t.name, 'note', l.cancel_note,
          'place', coalesce(r.name || ', ', '') || coalesce(lo.address, ''))
        from lessons l join kids k on k.id = l.kid_id join teachers t on t.id = l.teacher_id
        left join subjects s on s.id = l.instrument left join rooms r on r.id = l.room_id left join locations lo on lo.id = r.location_id
        where l.id = (n.ref->>'lesson_id')::uuid)
      when 'session_cancelled' then (
        select jsonb_build_object('kid', k.name, 'group', g.name, 'teacher', t.name,
          'date', coalesce(o.date, split_part(o.session_id, '@', 2)::date),
          'start', to_char(coalesce(o.start, (select (x->>'start')::time from jsonb_array_elements(g.days) x
                     where (x->>'dow')::int = extract(dow from split_part(o.session_id, '@', 2)::date)::int limit 1)), 'HH24:MI'))
        from session_overrides o join groups g on g.id = split_part(o.session_id, '@', 1)::uuid join teachers t on t.id = g.teacher_id
        join kids k on k.id = (n.ref->>'kid_id')::uuid
        where o.session_id = n.ref->>'session_id')
      when 'move_proposed' then (
        select jsonb_build_object('kid', k.name, 'subject', coalesce(s.name_pl, l.instrument), 'subject_en', coalesce(nullif(s.name_en, ''), s.name_pl, l.instrument),
          'note', r.note, 'status', r.status,
          'items', (select jsonb_agg(jsonb_build_object('old_date', i.old_date, 'old_start', to_char(i.old_start, 'HH24:MI'),
                      'new_date', i.new_date, 'new_start', to_char(i.new_start, 'HH24:MI'), 'teacher', t2.name,
                      'place', coalesce(rm.name || ', ', '') || coalesce(lo.address, '')) order by i.new_date)
                    from move_items i join teachers t2 on t2.id = i.new_teacher left join rooms rm on rm.id = i.new_room
                    left join locations lo on lo.id = rm.location_id where i.request_id = r.id))
        from move_requests r join lessons l on l.id = r.lesson_id join kids k on k.id = l.kid_id left join subjects s on s.id = l.instrument
        where r.id = (n.ref->>'request_id')::uuid)
    end
  from notifications n
  join profiles p on p.id = n.user_id
  join auth.users u on u.id = n.user_id
  where n.sent_at is null and n.channel = 'email' and n.tries < 5 and p.notify_email
  order by n.created_at
  limit p_limit;
$$;

create or replace function public.notify_mark(p_ids uuid[], p_error text default null)
returns void language sql security definer set search_path = public as $$
  update notifications set tries = tries + 1, error = p_error,
         sent_at = case when p_error is null then now() else sent_at end
  where id = any(p_ids);
$$;

revoke execute on function public.notify_pending(int) from public, anon, authenticated;
revoke execute on function public.notify_mark(uuid[], text) from public, anon, authenticated;
grant execute on function public.notify_pending(int) to service_role;
grant execute on function public.notify_mark(uuid[], text) to service_role;
revoke execute on function public.notify_lesson_cancel() from public, anon, authenticated;
revoke execute on function public.notify_session_cancel() from public, anon, authenticated;
revoke execute on function public.notify_move() from public, anon, authenticated;

commit;
