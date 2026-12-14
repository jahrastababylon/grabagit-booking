-- GRAB A GIT · v3: free trial lesson, teacher accounts, attendance & notes,
-- rehearsal room booking, RODO / photo consents.
begin;

-- ============ settings ============
alter table public.settings
  add column if not exists trial_enabled boolean not null default true,
  add column if not exists room_price int not null default 50,
  add column if not exists room_promo_price int not null default 30,
  add column if not exists room_promo_code text not null default 'solo',
  add column if not exists room_open int not null default 9,
  add column if not exists room_close int not null default 22;

-- ============ roles, teacher link, consents ============
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('parent','teacher','staff','admin'));
alter table public.profiles
  add column if not exists teacher_id uuid references public.teachers(id) on delete set null,
  add column if not exists rodo_at timestamptz,
  add column if not exists photo_consent boolean not null default false;

create or replace function public.my_teacher() returns uuid
language sql stable security definer set search_path = public as $$
  select teacher_id from profiles where id = auth.uid() and role = 'teacher';
$$;

create or replace function public.protect_profile() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null and coalesce(current_setting('gag.internal', true), '') <> '1' and not public.is_admin() then
    new.role := old.role; new.credit := old.credit; new.email := old.email; new.id := old.id; new.teacher_id := old.teacher_id;
  end if;
  return new;
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, name, phone, lang, rodo_at, photo_consent)
  values (new.id, coalesce(new.email,''),
          coalesce(new.raw_user_meta_data->>'name',''),
          coalesce(new.raw_user_meta_data->>'phone',''),
          coalesce(new.raw_user_meta_data->>'lang','pl'),
          case when new.raw_user_meta_data->>'rodo' = '1' then now() end,
          coalesce(new.raw_user_meta_data->>'photo','0') = '1');
  return new;
end $$;

-- ============ lessons: trial, attendance, teacher note ============
alter table public.lessons
  add column if not exists trial boolean not null default false,
  add column if not exists attended boolean,
  add column if not exists note text not null default '';

create table if not exists public.session_notes (
  session_id text primary key,
  note text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
alter table public.session_notes enable row level security;
drop policy if exists sn_read on public.session_notes;
create policy sn_read on public.session_notes for select to authenticated using (
  is_staff()
  or exists (select 1 from groups g where g.id::text = split_part(session_id,'@',1) and g.teacher_id = my_teacher())
  or exists (select 1 from enrollments e join kids k on k.id = e.kid_id
             where e.group_id::text = split_part(session_id,'@',1) and k.parent_id = auth.uid()));
grant select on public.session_notes to authenticated;

-- booking with an optional free trial for a student's very first lesson
drop function if exists public.book_lessons(uuid, uuid, text, int, time, date[]);
create or replace function public.book_lessons(p_kid uuid, p_teacher uuid, p_instrument text, p_dur int, p_start time, p_dates date[], p_trial boolean default false)
returns json language plpgsql security definer set search_path = public as $$
declare d date; made int := 0; skipped int := 0; v_price int; adm boolean := is_staff(); trial_left boolean := false;
begin
  if not (adm or owns_kid(p_kid)) then raise exception 'not your child'; end if;
  if not exists (select 1 from teachers where id = p_teacher and active and p_instrument = any(instr)) then
    raise exception 'teacher does not teach this instrument'; end if;
  select (price ->> p_dur::text)::int into v_price from settings where id = 1;
  if v_price is null then raise exception 'no price for % min', p_dur; end if;
  if array_length(p_dates, 1) > 12 then raise exception 'too many dates'; end if;
  if p_trial then
    if not (select trial_enabled from settings where id = 1) then raise exception 'trial lessons are switched off'; end if;
    if exists (select 1 from lessons where kid_id = p_kid and status <> 'cancelled') then raise exception 'trial only for a new student'; end if;
    trial_left := true;
  end if;
  foreach d in array p_dates loop
    if (not adm and (d + p_start) < local_now() + interval '1 hour')
       or (adm and (d + p_start) < local_now())
       or not slot_free(p_teacher, p_kid, d, p_start, p_dur) then
      skipped := skipped + 1;
    else
      insert into lessons (kid_id, teacher_id, instrument, date, start, dur, price, trial, paid)
      values (p_kid, p_teacher, p_instrument, d, p_start, p_dur,
              case when trial_left then 0 else v_price end, trial_left, trial_left);
      trial_left := false;
      made := made + 1;
    end if;
  end loop;
  return json_build_object('made', made, 'skipped', skipped);
end $$;

-- teacher: attendance and note on an individual lesson
create or replace function public.set_lesson_note(p_id uuid, p_attended boolean, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare l lessons;
begin
  select * into l from lessons where id = p_id;
  if l is null or not (is_staff() or l.teacher_id = my_teacher()) then raise exception 'not your lesson'; end if;
  update lessons set attended = p_attended, note = left(coalesce(p_note,''), 2000) where id = p_id;
end $$;

create or replace function public.set_session_note(p_session text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (is_staff() or exists (select 1 from groups g where g.id::text = split_part(p_session,'@',1) and g.teacher_id = my_teacher())) then
    raise exception 'not your group'; end if;
  insert into session_notes (session_id, note) values (p_session, left(coalesce(p_note,''), 2000))
  on conflict (session_id) do update set note = excluded.note, updated_at = now(), updated_by = auth.uid();
end $$;

-- teacher: everything about their own classes in one call, no money
create or replace function public.teacher_data(p_from date, p_to date)
returns json language plpgsql stable security definer set search_path = public as $$
declare tid uuid := my_teacher();
begin
  if tid is null then raise exception 'teachers only'; end if;
  return json_build_object(
    'teacher_id', tid,
    'lessons', coalesce((select json_agg(json_build_object('id',l.id,'kid_id',l.kid_id,'teacher_id',l.teacher_id,'instrument',l.instrument,'date',l.date,'start',l.start,'dur',l.dur,'status',l.status,'attended',l.attended,'note',l.note,'trial',l.trial))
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

-- ============ admin creates logins (teachers, staff) without e-mail confirmation ============
create or replace function public.admin_create_user(p_email text, p_password text, p_name text, p_role text, p_teacher uuid default null)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := gen_random_uuid(); em text := lower(trim(p_email));
begin
  if not is_admin() then raise exception 'admins only'; end if;
  if p_role not in ('teacher','staff','admin','parent') then raise exception 'bad role'; end if;
  if length(coalesce(p_password,'')) < 8 then raise exception 'Password should be at least 8 characters'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad e-mail'; end if;
  if exists (select 1 from auth.users where lower(email) = em) then raise exception 'User already registered'; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em,
          crypt(p_password, gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}',
          jsonb_build_object('name', p_name, 'lang', 'pl', 'rodo', '1'), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true), 'email', now(), now(), now());
  perform set_config('gag.internal', '1', true);
  update profiles set role = p_role, teacher_id = case when p_role = 'teacher' then p_teacher end, name = coalesce(nullif(p_name,''), name) where id = uid;
  return uid;
end $$;

create or replace function public.admin_set_password(p_user uuid, p_password text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not is_admin() then raise exception 'admins only'; end if;
  if length(coalesce(p_password,'')) < 8 then raise exception 'Password should be at least 8 characters'; end if;
  if (select role from profiles where id = p_user) = 'parent' then raise exception 'parents reset their own password'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where id = p_user;
end $$;

-- admin may link an existing account to a teacher
create or replace function public.set_role(p_email text, p_role text)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_admin() then raise exception 'admins only'; end if;
  if p_role not in ('parent','teacher','staff','admin') then raise exception 'bad role'; end if;
  if lower(p_email) = lower((select email from profiles where id = auth.uid())) and p_role <> 'admin' then
    raise exception 'you cannot remove your own admin role'; end if;
  update profiles set role = p_role, teacher_id = case when p_role = 'teacher' then teacher_id end where lower(email) = lower(trim(p_email));
  get diagnostics n = row_count;
  if n = 0 then raise exception 'no account with this e-mail'; end if;
end $$;

drop function if exists public.staff_people();
create or replace function public.staff_people()
returns table (id uuid, role text, name text, phone text, email text, lang text, created_at timestamptz, teacher_id uuid, rodo_at timestamptz, photo_consent boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'studio staff only'; end if;
  return query select p.id, p.role, p.name, p.phone, p.email, p.lang, p.created_at, p.teacher_id, p.rodo_at, p.photo_consent from profiles p;
end $$;
drop function if exists public.staff_lessons(date, date);
create or replace function public.staff_lessons(p_from date, p_to date)
returns table (id uuid, kid_id uuid, teacher_id uuid, instrument text, date date, start time, dur int, status text, trial boolean, attended boolean, note text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'studio staff only'; end if;
  return query select l.id, l.kid_id, l.teacher_id, l.instrument, l.date, l.start, l.dur, l.status, l.trial, l.attended, l.note
               from lessons l where l.date between p_from and p_to;
end $$;

-- ============ rehearsal room ============
create table if not exists public.room_bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  date date not null,
  start time not null,
  hours int not null check (hours between 1 and 4),
  price int not null,
  promo boolean not null default false,
  band text not null default '',
  status text not null default 'booked' check (status in ('booked','cancelled','late')),
  paid boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists room_date on public.room_bookings(date);
alter table public.room_bookings enable row level security;
drop policy if exists room_read on public.room_bookings;
create policy room_read on public.room_bookings for select to authenticated using (user_id = auth.uid() or is_staff());
drop policy if exists room_admin on public.room_bookings;
create policy room_admin on public.room_bookings for update to authenticated using (is_admin()) with check (is_admin());
grant select, update on public.room_bookings to authenticated;

drop function if exists public.room_busy(date, date);
create or replace function public.room_busy(p_from date, p_to date)
returns table (id uuid, date date, start time, hours int)
language sql stable security definer set search_path = public as $$
  select id, date, start, hours from room_bookings
  where status <> 'cancelled' and date between p_from and p_to and auth.uid() is not null;
$$;

create or replace function public.book_room(p_date date, p_start time, p_hours int, p_promo text, p_band text)
returns uuid language plpgsql security definer set search_path = public as $$
declare st settings; s int := extract(hour from p_start)*60 + extract(minute from p_start); e int; promo boolean; nid uuid;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select * into st from settings where id = 1;
  if p_hours not between 1 and 4 then raise exception 'bad length'; end if;
  e := s + p_hours*60;
  if s < st.room_open*60 or e > st.room_close*60 then raise exception 'outside opening hours'; end if;
  if (p_date + p_start) < local_now() then raise exception 'time is in the past'; end if;
  perform pg_advisory_xact_lock(hashtext('room' || p_date::text));
  if exists (select 1 from room_bookings r where r.date = p_date and r.status <> 'cancelled'
             and s < extract(hour from r.start)*60 + extract(minute from r.start) + r.hours*60
             and extract(hour from r.start)*60 + extract(minute from r.start) < e) then raise exception 'slot taken'; end if;
  promo := lower(trim(coalesce(p_promo,''))) = lower(st.room_promo_code) and st.room_promo_code <> '';
  insert into room_bookings (user_id, date, start, hours, price, promo, band)
  values (auth.uid(), p_date, p_start, p_hours, p_hours * case when promo then st.room_promo_price else st.room_price end, promo, left(coalesce(p_band,''),80))
  returning id into nid;
  return nid;
end $$;

create or replace function public.cancel_room(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare r room_bookings; ch int;
begin
  select * into r from room_bookings where id = p_id for update;
  if r is null or not (r.user_id = auth.uid() or is_staff()) then raise exception 'not found'; end if;
  if r.status <> 'booked' then raise exception 'booking is not active'; end if;
  select cancel_h into ch from settings where id = 1;
  if is_staff() or (r.date + r.start) >= local_now() + make_interval(hours => ch) then
    update room_bookings set status = 'cancelled', paid = false where id = p_id;
    if r.paid then perform set_config('gag.internal','1',true); update profiles set credit = credit + r.price where id = r.user_id; end if;
    return 'cancelled';
  end if;
  update room_bookings set status = 'late' where id = p_id;
  return 'late';
end $$;

-- money: room bookings join the same checkout
create or replace function public.charge_price(p_key text, p_parent uuid)
returns int language plpgsql stable security definer set search_path = public as $$
declare parts text[] := string_to_array(p_key, ':'); v int; sid text; gid uuid; d date; mk text;
begin
  if parts[1] = 'les' then
    select l.price into v from lessons l join kids k on k.id = l.kid_id
    where l.id = parts[2]::uuid and k.parent_id = p_parent and l.status <> 'cancelled' and not l.paid;
  elsif parts[1] = 'sub' then
    mk := parts[3];
    select g.price into v from enrollments e join kids k on k.id = e.kid_id join groups g on g.id = e.group_id
    where e.id = parts[2]::uuid and k.parent_id = p_parent and g.billing = 'month'
      and e.from_month <= mk and (e.to_month is null or e.to_month >= mk)
      and not exists (select 1 from paid_items where key = p_key);
  elsif parts[1] = 'ses' then
    sid := parts[2]; gid := split_part(sid, '@', 1)::uuid; d := split_part(sid, '@', 2)::date; mk := month_of(d);
    select g.price into v from enrollments e join kids k on k.id = e.kid_id join groups g on g.id = e.group_id
    where e.group_id = gid and e.kid_id = parts[3]::uuid and k.parent_id = p_parent and g.billing = 'lesson'
      and e.from_month <= mk and (e.to_month is null or e.to_month >= mk) and e.since <= d
      and not exists (select 1 from session_overrides o where o.session_id = sid and o.cancelled)
      and not exists (select 1 from paid_items where key = p_key);
  elsif parts[1] = 'room' then
    select r.price into v from room_bookings r where r.id = parts[2]::uuid and r.user_id = p_parent and r.status <> 'cancelled' and not r.paid;
  end if;
  if v is null then raise exception 'invalid or already paid item: %', p_key; end if;
  return v;
end $$;

create or replace function public.mark_items_paid(p_keys text[], p_parent uuid, p_payment uuid)
returns void language plpgsql security definer set search_path = public as $$
declare k text;
begin
  foreach k in array p_keys loop
    if k like 'les:%' then update lessons set paid = true where id = split_part(k, ':', 2)::uuid;
    elsif k like 'room:%' then update room_bookings set paid = true where id = split_part(k, ':', 2)::uuid;
    else insert into paid_items (key, parent_id, payment_id) values (k, p_parent, p_payment) on conflict (key) do nothing;
    end if;
  end loop;
end $$;
revoke execute on function public.mark_items_paid(text[], uuid, uuid) from public, anon, authenticated;

create or replace function public.finalize_checkout(p_checkout uuid, p_method text, p_ref text)
returns uuid language plpgsql security definer set search_path = public as $$
declare c checkouts; pay_id uuid;
begin
  select * into c from checkouts where id = p_checkout for update;
  if c is null or c.status <> 'open' then raise exception 'checkout not open'; end if;
  insert into payments (parent_id, items, rent, total, credit, method, ref)
  values (c.parent_id, c.keys, c.rent, c.total, c.credit, p_method, p_ref) returning id into pay_id;
  perform mark_items_paid(c.keys, c.parent_id, pay_id);
  perform set_config('gag.internal', '1', true);
  update profiles set credit = credit - c.credit where id = c.parent_id;
  update checkouts set status = 'paid', stripe_session = coalesce(p_ref, stripe_session) where id = p_checkout;
  return pay_id;
end $$;

create or replace function public.cash_payment(p_parent uuid, p_keys text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare k text; sub int := 0; pay_id uuid;
begin
  if not is_admin() then raise exception 'admins only'; end if;
  foreach k in array p_keys loop sub := sub + charge_price(k, p_parent); end loop;
  insert into payments (parent_id, items, total, method) values (p_parent, p_keys, sub, 'cash') returning id into pay_id;
  perform mark_items_paid(p_keys, p_parent, pay_id);
  return pay_id;
end $$;

grant execute on all functions in schema public to authenticated;
revoke execute on function public.finalize_checkout(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.charge_price(text, uuid) from public, anon, authenticated;
revoke execute on function public.mark_items_paid(text[], uuid, uuid) from public, anon, authenticated;
grant execute on function public.finalize_checkout(uuid, text, text) to service_role;
commit;
