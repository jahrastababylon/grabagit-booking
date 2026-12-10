-- GRAB A GIT · v4: optional message when a lesson is cancelled
-- The family (or the studio) may leave a short note; giving a reason is never required.
begin;

alter table public.lessons add column if not exists cancel_note text not null default '';
alter table public.lessons add column if not exists cancelled_by text;          -- 'parent' | 'studio'
alter table public.lessons add column if not exists cancelled_at timestamptz;

drop function if exists public.cancel_lesson(uuid);
drop function if exists public.cancel_lesson(uuid, text);
create function public.cancel_lesson(p_id uuid, p_note text default null)
returns text language plpgsql security definer set search_path = public as $$
declare l lessons; adm boolean := is_staff(); ch int; pid uuid; res text;
        msg text := left(btrim(coalesce(p_note, '')), 500);
begin
  select * into l from lessons where id = p_id for update;
  if l is null or not (adm or owns_kid(l.kid_id)) then raise exception 'not found'; end if;
  if l.status <> 'booked' then raise exception 'lesson is not active'; end if;
  select cancel_h into ch from settings where id = 1;
  select parent_id into pid from kids where id = l.kid_id;
  if adm or (l.date + l.start) >= local_now() + make_interval(hours => ch) then
    update lessons set status = 'cancelled', paid = false where id = p_id;
    if l.paid then
      perform set_config('gag.internal', '1', true);
      update profiles set credit = credit + l.price where id = pid;
    end if;
    res := 'cancelled';
  else
    update lessons set status = 'late' where id = p_id;   -- still payable, per studio rules
    res := 'late';
  end if;
  update lessons set cancel_note = msg, cancelled_by = case when adm then 'studio' else 'parent' end, cancelled_at = now()
   where id = p_id;
  return res;
end $$;
revoke execute on function public.cancel_lesson(uuid, text) from public, anon;
grant execute on function public.cancel_lesson(uuid, text) to authenticated;

drop function if exists public.staff_lessons(date, date);
create function public.staff_lessons(p_from date, p_to date)
returns table (id uuid, kid_id uuid, teacher_id uuid, instrument text, date date, start time, dur int, status text, trial boolean, attended boolean, note text,
               cancel_note text, cancelled_by text, cancelled_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'studio staff only'; end if;
  return query select l.id, l.kid_id, l.teacher_id, l.instrument, l.date, l.start, l.dur, l.status, l.trial, l.attended, l.note,
                      l.cancel_note, l.cancelled_by, l.cancelled_at
               from lessons l where l.date between p_from and p_to;
end $$;
revoke execute on function public.staff_lessons(date, date) from public, anon;
grant execute on function public.staff_lessons(date, date) to authenticated;

create or replace function public.teacher_data(p_from date, p_to date)
returns json language plpgsql stable security definer set search_path = public as $$
declare tid uuid := my_teacher();
begin
  if tid is null then raise exception 'teachers only'; end if;
  return json_build_object(
    'teacher_id', tid,
    'lessons', coalesce((select json_agg(json_build_object('id',l.id,'kid_id',l.kid_id,'teacher_id',l.teacher_id,'instrument',l.instrument,'date',l.date,'start',l.start,'dur',l.dur,'status',l.status,'attended',l.attended,'note',l.note,'trial',l.trial,'cancel_note',l.cancel_note,'cancelled_by',l.cancelled_by,'cancelled_at',l.cancelled_at))
                         from lessons l where l.teacher_id = tid and l.date between p_from and p_to), '[]'),
    'enrollments', coalesce((select json_agg(json_build_object('id',e.id,'group_id',e.group_id,'kid_id',e.kid_id,'from_month',e.from_month,'since',e.since,'to_month',e.to_month))
                         from enrollments e join groups g on g.id = e.group_id where g.teacher_id = tid), '[]'),
    'kids', coalesce((select json_agg(distinct jsonb_build_object('id',k.id,'parent_id',k.parent_id,'name',k.name,'birth_year',k.birth_year,'instrument',k.instrument,'color',k.color))
                         from kids k where k.id in (select kid_id from lessons where teacher_id = tid
                                                   union select e.kid_id from enrollments e join groups g on g.id = e.group_id where g.teacher_id = tid)), '[]'),
    'parents', coalesce((select json_agg(distinct jsonb_build_object('id',p.id,'name',p.name,'phone',p.phone,'email',p.email,'photo_consent',p.photo_consent))
                         from profiles p where p.id in (select parent_id from kids where id in (select kid_id from lessons where teacher_id = tid
                                                   union select e.kid_id from enrollments e join groups g on g.id = e.group_id where g.teacher_id = tid))), '[]'),
    'absences', coalesce((select json_agg(json_build_object('session_id',a.session_id,'kid_id',a.kid_id))
                         from absences a join groups g on g.id::text = split_part(a.session_id,'@',1) where g.teacher_id = tid), '[]'),
    'notes', coalesce((select json_agg(json_build_object('session_id',n.session_id,'note',n.note))
                         from session_notes n join groups g on g.id::text = split_part(n.session_id,'@',1) where g.teacher_id = tid), '[]'));
end $$;
revoke execute on function public.teacher_data(date, date) from public, anon;
grant execute on function public.teacher_data(date, date) to authenticated;

commit;
