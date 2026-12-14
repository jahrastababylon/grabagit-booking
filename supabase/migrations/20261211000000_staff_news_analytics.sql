-- GRAB A GIT · v2: staff role, news, analytics
-- staff = studio helpers: calendar, groups, families, news; no prices paid, balances or payments.
begin;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('parent','teacher','staff','admin'));   -- teacher comes in the next update; listed here so a re-run keeps working

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('staff','admin'));
$$;

-- calendar functions: studio staff may act for any family
create or replace function public.book_lessons(p_kid uuid, p_teacher uuid, p_instrument text, p_dur int, p_start time, p_dates date[])
returns json language plpgsql security definer set search_path = public as $$
declare d date; made int := 0; skipped int := 0; v_price int; adm boolean := is_staff();
begin
  if not (adm or owns_kid(p_kid)) then raise exception 'not your child'; end if;
  if not exists (select 1 from teachers where id = p_teacher and active and p_instrument = any(instr)) then
    raise exception 'teacher does not teach this instrument'; end if;
  select (price ->> p_dur::text)::int into v_price from settings where id = 1;
  if v_price is null then raise exception 'no price for % min', p_dur; end if;
  if array_length(p_dates, 1) > 12 then raise exception 'too many dates'; end if;
  foreach d in array p_dates loop
    if (not adm and (d + p_start) < local_now() + interval '1 hour')
       or (adm and (d + p_start) < local_now())
       or not slot_free(p_teacher, p_kid, d, p_start, p_dur) then
      skipped := skipped + 1;
    else
      insert into lessons (kid_id, teacher_id, instrument, date, start, dur, price)
      values (p_kid, p_teacher, p_instrument, d, p_start, p_dur, v_price);
      made := made + 1;
    end if;
  end loop;
  return json_build_object('made', made, 'skipped', skipped);
end $$;

create or replace function public.move_lesson(p_id uuid, p_date date, p_start time, p_teacher uuid)
returns void language plpgsql security definer set search_path = public as $$
declare l lessons; adm boolean := is_staff(); ch int;
begin
  select * into l from lessons where id = p_id for update;
  if l is null or not (adm or owns_kid(l.kid_id)) then raise exception 'not found'; end if;
  select cancel_h into ch from settings where id = 1;
  if not adm then
    if l.status <> 'booked' then raise exception 'lesson is not active'; end if;
    if (l.date + l.start) < local_now() + make_interval(hours => ch) then raise exception 'too late to move'; end if;
    if (p_date + p_start) < local_now() + interval '1 hour' then raise exception 'new time is in the past'; end if;
  end if;
  if not exists (select 1 from teachers where id = p_teacher and active and l.instrument = any(instr)) then raise exception 'wrong teacher'; end if;
  if not slot_free(p_teacher, l.kid_id, p_date, p_start, l.dur, l.id) then raise exception 'slot taken'; end if;
  update lessons set date = p_date, start = p_start, teacher_id = p_teacher, status = 'booked' where id = p_id;
end $$;

create or replace function public.cancel_lesson(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare l lessons; adm boolean := is_staff(); ch int; pid uuid; res text;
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
  return res;
end $$;

create or replace function public.join_group(p_group uuid, p_kid uuid, p_month text)
returns uuid language plpgsql security definer set search_path = public as $$
declare g groups; n int; cur text := month_of(local_now()::date); prev enrollments; new_id uuid; adm boolean := is_staff();
begin
  if not (adm or owns_kid(p_kid)) then raise exception 'not your child'; end if;
  if not adm and p_month not in (cur, to_char(local_now()::date + interval '1 month', 'YYYY-MM')) then raise exception 'bad month'; end if;
  select * into g from groups where id = p_group and active for update;
  if g is null then raise exception 'group not found'; end if;
  if exists (select 1 from enrollments where group_id = p_group and kid_id = p_kid
             and from_month <= p_month and (to_month is null or to_month >= p_month)) then raise exception 'already in group'; end if;
  select count(*) into n from enrollments where group_id = p_group and from_month <= p_month and (to_month is null or to_month >= p_month);
  if n >= g.cap then raise exception 'group is full'; end if;
  select * into prev from enrollments where group_id = p_group and kid_id = p_kid
    and to_month = to_char(to_date(p_month||'-01','YYYY-MM-DD') - interval '1 month', 'YYYY-MM');
  if prev.id is not null then
    update enrollments set to_month = null where id = prev.id; return prev.id;
  end if;
  insert into enrollments (group_id, kid_id, from_month, since)
  values (p_group, p_kid, p_month, case when p_month = cur then local_now()::date else to_date(p_month||'-01','YYYY-MM-DD') end)
  returning id into new_id;
  return new_id;
end $$;

create or replace function public.leave_group(p_enr uuid)
returns void language plpgsql security definer set search_path = public as $$
declare e enrollments; cur text := month_of(local_now()::date);
begin
  select * into e from enrollments where id = p_enr for update;
  if e is null or not (is_staff() or owns_kid(e.kid_id)) then raise exception 'not found'; end if;
  if e.from_month > cur then delete from enrollments where id = p_enr;
  else update enrollments set to_month = cur where id = p_enr; end if;
end $$;

create or replace function public.cancel_session(p_session text)
returns void language plpgsql security definer set search_path = public as $$
declare g groups; d date := split_part(p_session,'@',2)::date; r record;
begin
  if not is_staff() then raise exception 'studio staff only'; end if;
  select * into g from groups where id = split_part(p_session,'@',1)::uuid;
  insert into session_overrides (session_id, cancelled) values (p_session, true)
    on conflict (session_id) do update set cancelled = true;
  if g.billing = 'lesson' then
    perform set_config('gag.internal', '1', true);
    for r in delete from paid_items where key like 'ses:' || p_session || ':%' returning parent_id loop
      update profiles set credit = credit + g.price where id = r.parent_id;
    end loop;
  end if;
end $$;

-- reads for staff
drop policy if exists kids_read on public.kids;
create policy kids_read on public.kids for select to authenticated using (parent_id = auth.uid() or is_staff());
drop policy if exists enr_read on public.enrollments;
create policy enr_read on public.enrollments for select to authenticated using (owns_kid(kid_id) or is_staff());
drop policy if exists enr_admin on public.enrollments;
create policy enr_admin on public.enrollments for all to authenticated using (is_staff()) with check (is_staff());
drop policy if exists abs_read on public.absences;
create policy abs_read on public.absences for select to authenticated using (owns_kid(kid_id) or is_staff());
drop policy if exists abs_insert on public.absences;
create policy abs_insert on public.absences for insert to authenticated with check (owns_kid(kid_id) or is_staff());
drop policy if exists abs_delete on public.absences;
create policy abs_delete on public.absences for delete to authenticated using (owns_kid(kid_id) or is_staff());
drop policy if exists ovr_admin on public.session_overrides;
create policy ovr_admin on public.session_overrides for all to authenticated using (is_staff()) with check (is_staff());
drop policy if exists teachers_admin on public.teachers;
create policy teachers_admin on public.teachers for all to authenticated using (is_staff()) with check (is_staff());
drop policy if exists groups_admin on public.groups;
create policy groups_admin on public.groups for all to authenticated using (is_staff()) with check (is_staff());

-- staff see lessons and people without any money fields
drop function if exists public.staff_lessons(date, date);
create or replace function public.staff_lessons(p_from date, p_to date)
returns table (id uuid, kid_id uuid, teacher_id uuid, instrument text, date date, start time, dur int, status text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'studio staff only'; end if;
  return query select l.id, l.kid_id, l.teacher_id, l.instrument, l.date, l.start, l.dur, l.status
               from lessons l where l.date between p_from and p_to;
end $$;

drop function if exists public.staff_people();
create or replace function public.staff_people()
returns table (id uuid, role text, name text, phone text, email text, lang text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'studio staff only'; end if;
  return query select p.id, p.role, p.name, p.phone, p.email, p.lang, p.created_at from profiles p;
end $$;

-- admin gives a role to an existing account (by e-mail)
create or replace function public.set_role(p_email text, p_role text)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_admin() then raise exception 'admins only'; end if;
  if p_role not in ('parent','staff','admin') then raise exception 'bad role'; end if;
  if lower(p_email) = lower((select email from profiles where id = auth.uid())) and p_role <> 'admin' then
    raise exception 'you cannot remove your own admin role'; end if;
  update profiles set role = p_role where lower(email) = lower(trim(p_email));
  get diagnostics n = row_count;
  if n = 0 then raise exception 'no account with this e-mail'; end if;
end $$;

-- ============ removing a student from an account (archive, keeps payment history) ============
alter table public.kids add column if not exists archived_at timestamptz;
create or replace function public.archive_kid(p_kid uuid)
returns json language plpgsql security definer set search_path = public as $$
declare k kids; ch int; l lessons; cancelled int := 0; kept int := 0; cur text := month_of(local_now()::date);
begin
  select * into k from kids where id = p_kid for update;
  if k is null or not (is_staff() or k.parent_id = auth.uid()) then raise exception 'not your child'; end if;
  if k.archived_at is not null then return json_build_object('cancelled',0,'kept',0); end if;
  select cancel_h into ch from settings where id = 1;
  perform set_config('gag.internal', '1', true);
  for l in select * from lessons where kid_id = p_kid and status = 'booked' and (date + start) > local_now() for update loop
    if is_staff() or (l.date + l.start) >= local_now() + make_interval(hours => ch) then
      update lessons set status = 'cancelled', paid = false where id = l.id;
      if l.paid then update profiles set credit = credit + l.price where id = k.parent_id; end if;
      cancelled := cancelled + 1;
    else
      kept := kept + 1;          -- less than 24 h away: stays, as with a normal cancellation
    end if;
  end loop;
  delete from enrollments where kid_id = p_kid and from_month > cur;
  update enrollments set to_month = cur where kid_id = p_kid and (to_month is null or to_month > cur);
  update kids set archived_at = now() where id = p_kid;
  return json_build_object('cancelled', cancelled, 'kept', kept);
end $$;
-- parents remove students only through archive_kid
drop policy if exists kids_delete on public.kids;
create policy kids_delete on public.kids for delete to authenticated using (is_admin());

-- ============ news ============
create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  body text not null default '' check (char_length(body) <= 4000),
  pinned boolean not null default false,
  published boolean not null default true,
  author uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.news enable row level security;
drop policy if exists news_read on public.news;
create policy news_read on public.news for select to authenticated using (published or is_staff());
drop policy if exists news_write on public.news;
create policy news_write on public.news for all to authenticated using (is_staff()) with check (is_staff());
grant select, insert, update, delete on public.news to authenticated;

-- ============ analytics & crash reports ============
create table if not exists public.app_events (
  id bigserial primary key,
  user_id uuid default auth.uid(),
  name text not null check (char_length(name) <= 64),
  props jsonb not null default '{}',
  app text check (app in ('parent','admin')),
  path text,
  ua text,
  created_at timestamptz not null default now()
);
create index if not exists app_events_time on public.app_events (created_at desc);
create index if not exists app_events_name on public.app_events (name, created_at desc);
alter table public.app_events enable row level security;
drop policy if exists ev_insert on public.app_events;
create policy ev_insert on public.app_events for insert to anon, authenticated
  with check ((user_id is null or user_id = auth.uid()) and pg_column_size(props) < 4000);
drop policy if exists ev_read on public.app_events;
create policy ev_read on public.app_events for select to authenticated using (is_admin());
grant insert on public.app_events to anon, authenticated;
grant select on public.app_events to authenticated;
grant usage, select on sequence public.app_events_id_seq to anon, authenticated;

-- every payment also lands in the event log (stub, Stripe or cash)
create or replace function public.log_payment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into app_events (user_id, name, props, app)
  values (new.parent_id, 'payment_recorded',
          jsonb_build_object('payment_id', new.id, 'total', new.total, 'credit', new.credit, 'method', new.method, 'items', coalesce(array_length(new.items,1),0)),
          case when new.method = 'cash' then 'admin' else 'parent' end);
  return new;
end $$;
drop trigger if exists payments_log on public.payments;
create trigger payments_log after insert on public.payments for each row execute function public.log_payment();

grant execute on all functions in schema public to authenticated;
revoke execute on function public.finalize_checkout(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.charge_price(text, uuid) from public, anon, authenticated;
grant execute on function public.finalize_checkout(uuid, text, text) to service_role;

insert into public.news (title, body, pinned)
select 'Witamy w nowym kalendarzu lekcji!', 'Tu zapiszesz dziecko na lekcje i do grup, przełożysz lub odwołasz zajęcia i zapłacisz online. Zacznij od dodania ucznia w Profilu.', true
where not exists (select 1 from public.news where title = 'Witamy w nowym kalendarzu lekcji!');
commit;
