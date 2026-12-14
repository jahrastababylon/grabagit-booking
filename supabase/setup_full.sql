begin;
-- GRAB A GIT · lesson booking · initial schema
-- Tables, row-level security, and server-side rules for booking, cancelling,
-- group classes and payments. Every money and calendar rule is checked here,
-- not only in the browser.

create extension if not exists pgcrypto;

-- ============ tables ============
create table public.settings (
  id int primary key default 1 check (id = 1),
  price jsonb not null default '{"30":70,"45":100,"60":130}',
  rent int not null default 50,
  cancel_h int not null default 24,
  due_day int not null default 10 check (due_day between 1 and 28),
  stub_payments boolean not null default true   -- true until Stripe is live
);
insert into public.settings (id) values (1);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'parent' check (role in ('parent','admin')),
  name text not null default '',
  phone text not null default '',
  email text not null default '',
  credit int not null default 0,
  lang text not null default 'pl',
  created_at timestamptz not null default now()
);

create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  instr text[] not null default '{}',
  color text not null default '#2e8a62',
  hours jsonb not null default '{}',      -- {"1":[14,20], "6":[10,14]}  (0 = Sunday)
  bio text not null default '',
  active boolean not null default true,
  sort int not null default 0
);

create table public.kids (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  birth_year int,
  instrument text not null default 'piano',
  color int not null default 0,
  created_at timestamptz not null default now()
);
create index kids_parent on public.kids(parent_id);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  instrument text not null,
  teacher_id uuid not null references public.teachers(id),
  dur int not null default 45,
  cap int not null default 6 check (cap > 0),
  billing text not null default 'month' check (billing in ('month','lesson')),
  price int not null default 0 check (price >= 0),
  days jsonb not null default '[]',       -- [{"dow":2,"start":"17:00"}]
  active boolean not null default true
);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  kid_id uuid not null references public.kids(id) on delete cascade,
  from_month text not null check (from_month ~ '^\d{4}-\d{2}$'),
  since date not null,
  to_month text check (to_month ~ '^\d{4}-\d{2}$'),
  created_at timestamptz not null default now()
);
create index enr_group on public.enrollments(group_id);
create index enr_kid on public.enrollments(kid_id);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  kid_id uuid not null references public.kids(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id),
  instrument text not null,
  date date not null,
  start time not null,
  dur int not null check (dur in (30,45,60,90)),
  price int not null,
  status text not null default 'booked' check (status in ('booked','cancelled','late')),
  paid boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index lessons_date on public.lessons(date);
create index lessons_teacher_date on public.lessons(teacher_id, date);
create index lessons_kid on public.lessons(kid_id);

create table public.session_overrides (
  session_id text primary key check (session_id ~ '^[0-9a-f-]{36}@\d{4}-\d{2}-\d{2}$'),
  date date,
  start time,
  cancelled boolean not null default false
);

create table public.absences (
  session_id text not null,
  kid_id uuid not null references public.kids(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (session_id, kid_id)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id),
  date date not null default current_date,
  items text[] not null,
  rent boolean not null default false,
  total int not null,
  credit int not null default 0,
  method text not null check (method in ('stripe','stripe_test','cash')),
  ref text,
  invoice text check (invoice in ('req','done')),
  created_at timestamptz not null default now()
);
create index payments_parent on public.payments(parent_id);

create table public.paid_items (
  key text primary key,                    -- 'sub:<enrollment>:YYYY-MM' or 'ses:<group>@YYYY-MM-DD:<kid>'
  parent_id uuid not null references public.profiles(id),
  payment_id uuid references public.payments(id) on delete cascade
);

create table public.checkouts (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id),
  keys text[] not null,
  rent boolean not null default false,
  subtotal int not null,
  credit int not null,
  total int not null,
  status text not null default 'open' check (status in ('open','paid','expired')),
  stripe_session text,
  created_at timestamptz not null default now()
);

-- ============ helpers ============
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.owns_kid(k uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from kids where id = k and parent_id = auth.uid());
$$;

create or replace function public.month_of(d date) returns text
language sql immutable as $$ select to_char(d, 'YYYY-MM') $$;

-- Warsaw "now" as local date/time, so rules follow the studio's clock
create or replace function public.local_now() returns timestamp
language sql stable as $$ select (now() at time zone 'Europe/Warsaw') $$;

-- new auth user -> profile (role parent)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, name, phone, lang)
  values (new.id, coalesce(new.email,''),
          coalesce(new.raw_user_meta_data->>'name',''),
          coalesce(new.raw_user_meta_data->>'phone',''),
          coalesce(new.raw_user_meta_data->>'lang','pl'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- parents cannot change their own role, credit or email
create or replace function public.protect_profile() returns trigger
language plpgsql as $$
begin
  -- auth.uid() is null for the SQL editor and the service role: those are trusted
  if auth.uid() is not null and coalesce(current_setting('gag.internal', true), '') <> '1' and not public.is_admin() then
    new.role := old.role; new.credit := old.credit; new.email := old.email; new.id := old.id;
  end if;
  return new;
end $$;
create trigger protect_profile before update on public.profiles
  for each row execute function public.protect_profile();

-- group sessions that actually take place on day d (schedule + moves + cancellations)
create or replace function public.group_sessions_on(d date)
returns table (session_id text, group_id uuid, teacher_id uuid, start time, dur int)
language sql stable security definer set search_path = public as $$
  select g.id::text || '@' || to_char(d,'YYYY-MM-DD'), g.id, g.teacher_id,
         coalesce(o.start, (x->>'start')::time), g.dur
  from groups g
  cross join lateral jsonb_array_elements(g.days) x
  left join session_overrides o on o.session_id = g.id::text || '@' || to_char(d,'YYYY-MM-DD')
  where g.active and (x->>'dow')::int = extract(dow from d)::int
    and not coalesce(o.cancelled, false) and coalesce(o.date, d) = d
  union all
  select o.session_id, g.id, g.teacher_id, o.start, g.dur
  from session_overrides o
  join groups g on g.id::text = split_part(o.session_id, '@', 1)
  where g.active and o.date = d and not o.cancelled
    and split_part(o.session_id, '@', 2) <> to_char(d,'YYYY-MM-DD');
$$;

-- is [start, start+dur) free for this teacher and this kid on day d?
create or replace function public.slot_free(p_teacher uuid, p_kid uuid, d date, p_start time, p_dur int, p_exclude uuid default null)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  h jsonb; s int := extract(hour from p_start)*60 + extract(minute from p_start); e int := s + p_dur;
begin
  select hours -> (extract(dow from d)::int)::text into h from teachers where id = p_teacher and active;
  if h is null or jsonb_typeof(h) <> 'array' then return false; end if;
  if s < (h->>0)::int*60 or e > (h->>1)::int*60 then return false; end if;
  if exists (select 1 from lessons l where l.date = d and l.status <> 'cancelled'
             and (l.id is distinct from p_exclude)
             and (l.teacher_id = p_teacher or l.kid_id = p_kid)
             and s < extract(hour from l.start)*60 + extract(minute from l.start) + l.dur
             and extract(hour from l.start)*60 + extract(minute from l.start) < e) then return false; end if;
  if exists (select 1 from group_sessions_on(d) gs
             where (gs.teacher_id = p_teacher
                    or exists (select 1 from enrollments en where en.group_id = gs.group_id and en.kid_id = p_kid
                               and en.from_month <= month_of(d) and (en.to_month is null or en.to_month >= month_of(d)) and en.since <= d))
               and s < extract(hour from gs.start)*60 + extract(minute from gs.start) + gs.dur
               and extract(hour from gs.start)*60 + extract(minute from gs.start) < e) then return false; end if;
  return true;
end $$;

-- ============ read RPCs for parents (no other families' names) ============
create or replace function public.busy_slots(p_from date, p_to date)
returns table (id uuid, teacher_id uuid, date date, start time, dur int)
language sql stable security definer set search_path = public as $$
  select id, teacher_id, date, start, dur from lessons
  where status <> 'cancelled' and date between p_from and p_to and auth.uid() is not null;
$$;

create or replace function public.group_counts(p_from text, p_to text)
returns table (group_id uuid, month text, n int)
language sql stable security definer set search_path = public as $$
  select e.group_id, m.month, count(*)::int
  from enrollments e
  cross join lateral (
    select to_char(gs, 'YYYY-MM') as month
    from generate_series(to_date(p_from||'-01','YYYY-MM-DD'), to_date(p_to||'-01','YYYY-MM-DD'), interval '1 month') gs
  ) m
  where e.from_month <= m.month and (e.to_month is null or e.to_month >= m.month) and auth.uid() is not null
  group by e.group_id, m.month;
$$;

-- ============ write RPCs ============
create or replace function public.book_lessons(p_kid uuid, p_teacher uuid, p_instrument text, p_dur int, p_start time, p_dates date[])
returns json language plpgsql security definer set search_path = public as $$
declare d date; made int := 0; skipped int := 0; v_price int; adm boolean := is_admin();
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
declare l lessons; adm boolean := is_admin(); ch int;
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
declare l lessons; adm boolean := is_admin(); ch int; pid uuid; res text;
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
declare g groups; n int; cur text := month_of(local_now()::date); prev enrollments; new_id uuid; adm boolean := is_admin();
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
  if e is null or not (is_admin() or owns_kid(e.kid_id)) then raise exception 'not found'; end if;
  if e.from_month > cur then delete from enrollments where id = p_enr;
  else update enrollments set to_month = cur where id = p_enr; end if;
end $$;

create or replace function public.request_invoice(p_payment uuid)
returns void language sql security definer set search_path = public as $$
  update payments set invoice = 'req' where id = p_payment and parent_id = auth.uid() and invoice is null;
$$;

-- ============ money ============
-- price of one unpaid charge that belongs to this parent; raises if invalid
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
  end if;
  if v is null then raise exception 'invalid or already paid item: %', p_key; end if;
  return v;
end $$;

-- parent starts a payment: server prices every item, applies balance
create or replace function public.checkout_create(p_keys text[], p_rent boolean)
returns json language plpgsql security definer set search_path = public as $$
declare k text; sub int := 0; cr int; c checkouts; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in first'; end if;
  if coalesce(array_length(p_keys,1),0) = 0 and not p_rent then raise exception 'nothing to pay'; end if;
  foreach k in array coalesce(p_keys, '{}') loop sub := sub + charge_price(k, uid); end loop;
  if p_rent then sub := sub + (select rent from settings where id = 1); end if;
  select least(credit, sub) into cr from profiles where id = uid;
  insert into checkouts (parent_id, keys, rent, subtotal, credit, total)
  values (uid, coalesce(p_keys,'{}'), p_rent, sub, cr, sub - cr) returning * into c;
  return row_to_json(c);
end $$;

-- mark a checkout paid (Stripe webhook with service role, the test stub, or zero total)
create or replace function public.finalize_checkout(p_checkout uuid, p_method text, p_ref text)
returns uuid language plpgsql security definer set search_path = public as $$
declare c checkouts; pay_id uuid; k text;
begin
  select * into c from checkouts where id = p_checkout for update;
  if c is null or c.status <> 'open' then raise exception 'checkout not open'; end if;
  insert into payments (parent_id, items, rent, total, credit, method, ref)
  values (c.parent_id, c.keys, c.rent, c.total, c.credit, p_method, p_ref) returning id into pay_id;
  foreach k in array c.keys loop
    if k like 'les:%' then update lessons set paid = true where id = split_part(k, ':', 2)::uuid;
    else insert into paid_items (key, parent_id, payment_id) values (k, c.parent_id, pay_id) on conflict (key) do nothing;
    end if;
  end loop;
  perform set_config('gag.internal', '1', true);
  update profiles set credit = credit - c.credit where id = c.parent_id;
  update checkouts set status = 'paid', stripe_session = coalesce(p_ref, stripe_session) where id = p_checkout;
  return pay_id;
end $$;
revoke execute on function public.finalize_checkout(uuid, text, text) from public, anon, authenticated;

-- test-mode payment while Stripe is not live (switch off with settings.stub_payments = false)
create or replace function public.pay_stub(p_keys text[], p_rent boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare c json;
begin
  if not (select stub_payments from settings where id = 1) then raise exception 'test payments are switched off'; end if;
  c := checkout_create(p_keys, p_rent);
  return finalize_checkout((c->>'id')::uuid, 'stripe_test', 'stub_' || (c->>'id'));
end $$;

-- studio takes cash for a list of charges
create or replace function public.cash_payment(p_parent uuid, p_keys text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare k text; sub int := 0; pay_id uuid;
begin
  if not is_admin() then raise exception 'admins only'; end if;
  foreach k in array p_keys loop sub := sub + charge_price(k, p_parent); end loop;
  insert into payments (parent_id, items, total, method) values (p_parent, p_keys, sub, 'cash') returning id into pay_id;
  foreach k in array p_keys loop
    if k like 'les:%' then update lessons set paid = true where id = split_part(k, ':', 2)::uuid;
    else insert into paid_items (key, parent_id, payment_id) values (k, p_parent, pay_id) on conflict (key) do nothing;
    end if;
  end loop;
  return pay_id;
end $$;

-- studio cancels a group session; per-session payments go back to family balances
create or replace function public.cancel_session(p_session text)
returns void language plpgsql security definer set search_path = public as $$
declare g groups; d date := split_part(p_session,'@',2)::date; r record;
begin
  if not is_admin() then raise exception 'admins only'; end if;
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

-- ============ row-level security ============
alter table public.settings enable row level security;
alter table public.profiles enable row level security;
alter table public.teachers enable row level security;
alter table public.kids enable row level security;
alter table public.groups enable row level security;
alter table public.enrollments enable row level security;
alter table public.lessons enable row level security;
alter table public.session_overrides enable row level security;
alter table public.absences enable row level security;
alter table public.payments enable row level security;
alter table public.paid_items enable row level security;
alter table public.checkouts enable row level security;

create policy settings_read on public.settings for select to authenticated using (true);
create policy settings_admin on public.settings for update to authenticated using (is_admin()) with check (is_admin());

create policy profiles_read on public.profiles for select to authenticated using (id = auth.uid() or is_admin());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid() or is_admin()) with check (id = auth.uid() or is_admin());

create policy teachers_read on public.teachers for select to authenticated using (true);
create policy teachers_admin on public.teachers for all to authenticated using (is_admin()) with check (is_admin());

create policy groups_read on public.groups for select to authenticated using (true);
create policy groups_admin on public.groups for all to authenticated using (is_admin()) with check (is_admin());

create policy kids_read on public.kids for select to authenticated using (parent_id = auth.uid() or is_admin());
create policy kids_insert on public.kids for insert to authenticated with check (parent_id = auth.uid() or is_admin());
create policy kids_update on public.kids for update to authenticated using (parent_id = auth.uid() or is_admin()) with check (parent_id = auth.uid() or is_admin());
create policy kids_delete on public.kids for delete to authenticated using (parent_id = auth.uid() or is_admin());

create policy enr_read on public.enrollments for select to authenticated using (owns_kid(kid_id) or is_admin());
create policy enr_admin on public.enrollments for all to authenticated using (is_admin()) with check (is_admin());

create policy lessons_read on public.lessons for select to authenticated using (owns_kid(kid_id) or is_admin());
create policy lessons_admin on public.lessons for all to authenticated using (is_admin()) with check (is_admin());

create policy ovr_read on public.session_overrides for select to authenticated using (true);
create policy ovr_admin on public.session_overrides for all to authenticated using (is_admin()) with check (is_admin());

create policy abs_read on public.absences for select to authenticated using (owns_kid(kid_id) or is_admin());
create policy abs_insert on public.absences for insert to authenticated with check (owns_kid(kid_id) or is_admin());
create policy abs_delete on public.absences for delete to authenticated using (owns_kid(kid_id) or is_admin());

create policy pay_read on public.payments for select to authenticated using (parent_id = auth.uid() or is_admin());
create policy pay_admin on public.payments for update to authenticated using (is_admin()) with check (is_admin());

create policy paid_read on public.paid_items for select to authenticated using (parent_id = auth.uid() or is_admin());

create policy co_read on public.checkouts for select to authenticated using (parent_id = auth.uid() or is_admin());

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.finalize_checkout(uuid, text, text) from authenticated;
revoke execute on function public.charge_price(text, uuid) from public, anon, authenticated;
grant execute on function public.finalize_checkout(uuid, text, text) to service_role;
-- GRAB A GIT · starting data: teachers from grabagitstudio.pl and example groups.
-- Working hours and group prices are examples: change them in the studio panel.
insert into public.teachers (id, name, instr, color, hours, sort) values
 ('11111111-1111-4111-8111-111111111111','Anna Hrabovska', '{piano,violin,guitar,ukulele}','#2e8a62','{"1":[14,20],"2":[14,20],"3":[14,20],"4":[14,20],"5":[14,19],"6":[10,14]}',1),
 ('22222222-2222-4222-8222-222222222222','Ed Romanov',     '{drums,guitar}',               '#d2622a','{"2":[15,21],"4":[15,21],"5":[15,21],"6":[11,16]}',2),
 ('33333333-3333-4333-8333-333333333333','Sofiia Protsyk', '{vocal}',                      '#8a4fb8','{"1":[16,21],"3":[16,21],"5":[16,20]}',3)
on conflict (id) do nothing;

insert into public.groups (name, instrument, teacher_id, dur, cap, billing, price, days) values
 ('Wokal dzieci 7–10','vocal',  '33333333-3333-4333-8333-333333333333',60,6,'month',320,'[{"dow":1,"start":"16:00"},{"dow":3,"start":"16:00"}]'),
 ('Ukulele od zera',  'ukulele','11111111-1111-4111-8111-111111111111',45,6,'month',280,'[{"dow":2,"start":"17:00"},{"dow":4,"start":"17:00"}]'),
 ('Gitara w parze',   'guitar', '22222222-2222-4222-8222-222222222222',45,2,'lesson',50,'[{"dow":6,"start":"12:00"}]');

-- After the studio owner signs up in the app, make her account the admin:
--   update public.profiles set role = 'admin' where email = 'grabagitstudio@gmail.com';
commit;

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

-- GRAB STUDIO · v5
-- addresses & rooms, subjects (music + art), lesson series with "this / this and following",
-- move requests that the other side confirms, rooms per lesson, teacher hours per address,
-- teacher pay %, payments recorded by the studio, paper consents per student, Google Calendar blocks.
begin;

create or replace function public.mins(t time) returns int language sql immutable as $$
  select (extract(hour from t) * 60 + extract(minute from t))::int $$;

-- ---------------------------------------------------------------- subjects
create table if not exists public.subjects (
  id text primary key check (id ~ '^[a-z0-9_-]{2,30}$'),
  name_pl text not null, name_en text not null default '', name_uk text not null default '',
  kind text not null default 'music' check (kind in ('music','art','other')),
  sort int not null default 0, active boolean not null default true
);
insert into public.subjects (id, name_pl, name_en, name_uk, kind, sort) values
  ('piano','Pianino','Piano','Фортепіано','music',1), ('violin','Skrzypce','Violin','Скрипка','music',2),
  ('guitar','Gitara','Guitar','Гітара','music',3), ('ukulele','Ukulele','Ukulele','Укулеле','music',4),
  ('drums','Perkusja','Drums','Барабани','music',5), ('vocal','Wokal','Voice','Вокал','music',6)
on conflict do nothing;
insert into public.subjects (id, name_pl, name_en, name_uk, kind, sort, active) values
  ('drawing','Rysunek i malarstwo','Drawing & painting','Малювання і живопис','art',20,false)
on conflict do nothing;
alter table public.subjects enable row level security;
drop policy if exists subjects_read on public.subjects;
create policy subjects_read on public.subjects for select using (true);
drop policy if exists subjects_admin on public.subjects;
create policy subjects_admin on public.subjects for all to authenticated using (is_admin()) with check (is_admin());

-- ---------------------------------------------------------------- addresses & rooms
create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null, address text not null default '',
  sort int not null default 0, active boolean not null default true
);
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id),
  name text not null,
  color text not null default '#56607a',
  description text not null default '',
  photos text[] not null default '{}',
  rehearsal boolean not null default false,       -- unused: every active room can be rented
  price_small int not null default 30 check (price_small >= 0),   -- per hour, 1–2 people
  price_group int not null default 50 check (price_group >= 0),   -- per hour, band / 3+ people
  capacity int not null default 6 check (capacity > 0),
  sort int not null default 0, active boolean not null default true
);
insert into public.locations (id, name, address, sort) values
  ('a0000000-0000-4000-8000-000000000001','Friedleina','ul. Friedleina 3/1a, 30-009 Kraków',1),
  ('a0000000-0000-4000-8000-000000000002','Św. Gertrudy','ul. Św. Gertrudy 19/9, Kraków',2)
on conflict (id) do nothing;
insert into public.rooms (id, location_id, name, color, rehearsal, sort) values
  ('b1000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','Sala 1','#2e7d5b',false,1),
  ('b1000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000001','Sala prób','#c2552d',true,2),
  ('b1000000-0000-4000-8000-000000000003','a0000000-0000-4000-8000-000000000002','Sala 1','#3a62b8',false,1)
on conflict (id) do nothing;
alter table public.locations enable row level security;
alter table public.rooms enable row level security;
drop policy if exists locations_read on public.locations;
create policy locations_read on public.locations for select using (true);
drop policy if exists locations_admin on public.locations;
create policy locations_admin on public.locations for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists rooms_read on public.rooms;
create policy rooms_read on public.rooms for select using (true);
drop policy if exists rooms_admin on public.rooms;
create policy rooms_admin on public.rooms for all to authenticated using (is_admin()) with check (is_admin());

-- photos of rooms: public bucket, only admins upload (skipped where Storage is absent)
do $do$ begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public) values ('rooms', 'rooms', true) on conflict (id) do nothing;
    drop policy if exists "rooms photos insert" on storage.objects;
    create policy "rooms photos insert" on storage.objects for insert to authenticated with check (bucket_id = 'rooms' and public.is_admin());
    drop policy if exists "rooms photos update" on storage.objects;
    create policy "rooms photos update" on storage.objects for update to authenticated using (bucket_id = 'rooms' and public.is_admin());
    drop policy if exists "rooms photos delete" on storage.objects;
    create policy "rooms photos delete" on storage.objects for delete to authenticated using (bucket_id = 'rooms' and public.is_admin());
  end if;
end $do$;

-- ---------------------------------------------------------------- teachers: hours per address, pay
alter table public.teachers add column if not exists loc_hours jsonb not null default '{}';   -- {"<location id>": {"1":[14,20]}}
update public.teachers set loc_hours = jsonb_build_object('a0000000-0000-4000-8000-000000000001', hours)
 where loc_hours = '{}'::jsonb and hours <> '{}'::jsonb;

create table if not exists public.teacher_pay (
  teacher_id uuid primary key references public.teachers(id) on delete cascade,
  pay_indiv numeric(5,2) not null default 0 check (pay_indiv between 0 and 100),
  pay_group numeric(5,2) not null default 0 check (pay_group between 0 and 100)
);
alter table public.teacher_pay enable row level security;
drop policy if exists teacher_pay_admin on public.teacher_pay;
create policy teacher_pay_admin on public.teacher_pay for all to authenticated using (is_admin()) with check (is_admin());

-- Google calendar ids per room / teacher (admin only)
create table if not exists public.gcal_calendars (
  entity text not null check (entity in ('room','teacher')),
  entity_id uuid not null,
  calendar_id text not null,
  primary key (entity, entity_id)
);
alter table public.gcal_calendars enable row level security;
drop policy if exists gcal_calendars_admin on public.gcal_calendars;
create policy gcal_calendars_admin on public.gcal_calendars for all to authenticated using (is_admin()) with check (is_admin());

-- busy time that comes from Google Calendar
create table if not exists public.gcal_blocks (
  id uuid primary key default gen_random_uuid(),
  calendar_id text not null,
  event_id text not null,
  room_id uuid references public.rooms(id) on delete cascade,
  teacher_id uuid references public.teachers(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  title text not null default '',
  unique (calendar_id, event_id)
);
alter table public.gcal_blocks enable row level security;
drop policy if exists gcal_blocks_read on public.gcal_blocks;
create policy gcal_blocks_read on public.gcal_blocks for select to authenticated
  using (is_staff() or (my_teacher() is not null and teacher_id = my_teacher()));

-- ---------------------------------------------------------------- lessons, groups, room bookings
alter table public.lessons add column if not exists room_id uuid references public.rooms(id);
alter table public.lessons add column if not exists series_id uuid;
create index if not exists lessons_series on public.lessons (series_id, date);
create index if not exists lessons_room on public.lessons (room_id, date);
alter table public.groups add column if not exists room_id uuid references public.rooms(id);
alter table public.room_bookings add column if not exists room_id uuid references public.rooms(id);
alter table public.room_bookings add column if not exists people int not null default 1;
update public.room_bookings set room_id = 'b1000000-0000-4000-8000-000000000002' where room_id is null;

-- paper documents per student — only the admin ticks them
alter table public.kids add column if not exists doc_regulamin boolean not null default false;
alter table public.kids add column if not exists doc_image boolean not null default false;
create or replace function public.protect_kid_docs() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    if tg_op = 'INSERT' then new.doc_regulamin := false; new.doc_image := false;
    else new.doc_regulamin := old.doc_regulamin; new.doc_image := old.doc_image; end if;
  end if;
  return new;
end $$;
drop trigger if exists kids_protect_docs on public.kids;
create trigger kids_protect_docs before insert or update on public.kids for each row execute function public.protect_kid_docs();

-- payments recorded by hand: more methods + a note
alter table public.payments drop constraint if exists payments_method_check;
alter table public.payments add constraint payments_method_check check (method in ('stripe','stripe_test','cash','transfer','card','other'));
alter table public.payments add column if not exists note text not null default '';

-- ---------------------------------------------------------------- move requests
create table if not exists public.move_requests (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  scope text not null check (scope in ('one','following')),
  by_role text not null check (by_role in ('parent','studio')),
  requested_by uuid default auth.uid(),
  note text not null default '',
  status text not null default 'pending' check (status in ('pending','accepted','declined','withdrawn','void')),
  created_at timestamptz not null default now(),
  decided_by uuid, decided_at timestamptz, answer text not null default ''
);
create table if not exists public.move_items (
  request_id uuid not null references public.move_requests(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  old_date date not null, old_start time not null, old_room uuid, old_teacher uuid not null,
  new_date date not null, new_start time not null, new_room uuid, new_teacher uuid not null,
  primary key (request_id, lesson_id)
);
create index if not exists move_items_date on public.move_items (new_date);
alter table public.move_requests enable row level security;
alter table public.move_items enable row level security;
create or replace function public.can_see_lesson(p_lesson uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from lessons l where l.id = p_lesson
    and (owns_kid(l.kid_id) or is_staff() or (my_teacher() is not null and l.teacher_id = my_teacher()))) $$;
drop policy if exists move_requests_read on public.move_requests;
create policy move_requests_read on public.move_requests for select to authenticated using (can_see_lesson(lesson_id));
drop policy if exists move_items_read on public.move_items;
create policy move_items_read on public.move_items for select to authenticated using (can_see_lesson(lesson_id)
  or (my_teacher() is not null and new_teacher = my_teacher()));

-- ---------------------------------------------------------------- availability
drop function if exists public.group_sessions_on(date) cascade;
drop function if exists public.group_sessions_on(date, uuid) cascade;   -- newer studio-aware version, re-created by the multi-studio update
create function public.group_sessions_on(d date)
returns table (session_id text, group_id uuid, teacher_id uuid, start time, dur int, room_id uuid)
language sql stable security definer set search_path = public as $$
  select g.id::text || '@' || to_char(d,'YYYY-MM-DD'), g.id, g.teacher_id,
         coalesce(o.start, (x->>'start')::time), g.dur, g.room_id
  from groups g
  cross join lateral jsonb_array_elements(g.days) x
  left join session_overrides o on o.session_id = g.id::text || '@' || to_char(d,'YYYY-MM-DD')
  where g.active and (x->>'dow')::int = extract(dow from d)::int
    and not coalesce(o.cancelled, false) and coalesce(o.date, d) = d
  union all
  select o.session_id, g.id, g.teacher_id, o.start, g.dur, g.room_id
  from session_overrides o
  join groups g on g.id::text = split_part(o.session_id, '@', 1)
  where g.active and o.date = d and not o.cancelled
    and split_part(o.session_id, '@', 2) <> to_char(d,'YYYY-MM-DD');
$$;

-- which address the teacher works at for this time (null = not working)
create or replace function public.teacher_loc(p_teacher uuid, d date, s int, e int)
returns uuid language sql stable security definer set search_path = public as $$
  select x.key::uuid from teachers t
  cross join lateral jsonb_each(t.loc_hours) x
  join locations lo on lo.id::text = x.key and lo.active
  where t.id = p_teacher and t.active
    and jsonb_typeof(x.value -> extract(dow from d)::int::text) = 'array'
    and s >= ((x.value -> extract(dow from d)::int::text) ->> 0)::numeric * 60
    and e <= ((x.value -> extract(dow from d)::int::text) ->> 1)::numeric * 60
  order by lo.sort limit 1 $$;

create or replace function public.blocked(p_room uuid, p_teacher uuid, d date, p_start time, p_dur int)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from gcal_blocks b
    where ((p_room is not null and b.room_id = p_room) or (p_teacher is not null and b.teacher_id = p_teacher))
      and b.starts_at < ((d + p_start) + make_interval(mins => p_dur)) at time zone 'Europe/Warsaw'
      and b.ends_at > (d + p_start) at time zone 'Europe/Warsaw') $$;

-- teacher + student free (p_ex: lessons that are being moved together)
create or replace function public.slot_ok(p_teacher uuid, p_kid uuid, d date, p_start time, p_dur int, p_ex uuid[] default '{}')
returns boolean language plpgsql stable security definer set search_path = public as $$
declare s int := mins(p_start); e int := s + p_dur;
begin
  if teacher_loc(p_teacher, d, s, e) is null then return false; end if;
  if exists (select 1 from lessons l where l.date = d and l.status <> 'cancelled' and not (l.id = any(p_ex))
             and (l.teacher_id = p_teacher or l.kid_id = p_kid)
             and s < mins(l.start) + l.dur and mins(l.start) < e) then return false; end if;
  if exists (select 1 from group_sessions_on(d) gs
             where (gs.teacher_id = p_teacher
                    or exists (select 1 from enrollments en where en.group_id = gs.group_id and en.kid_id = p_kid
                               and en.from_month <= month_of(d) and (en.to_month is null or en.to_month >= month_of(d)) and en.since <= d))
               and s < mins(gs.start) + gs.dur and mins(gs.start) < e) then return false; end if;
  if exists (select 1 from move_items mi join move_requests mr on mr.id = mi.request_id and mr.status = 'pending'
             join lessons l on l.id = mi.lesson_id
             where mi.new_date = d and not (mi.lesson_id = any(p_ex)) and (mi.new_teacher = p_teacher or l.kid_id = p_kid)
               and s < mins(mi.new_start) + l.dur and mins(mi.new_start) < e) then return false; end if;
  if blocked(null, p_teacher, d, p_start, p_dur) then return false; end if;
  return true;
end $$;
create or replace function public.slot_free(p_teacher uuid, p_kid uuid, d date, p_start time, p_dur int, p_exclude uuid default null)
returns boolean language sql stable security definer set search_path = public as $$
  select slot_ok(p_teacher, p_kid, d, p_start, p_dur, case when p_exclude is null then '{}'::uuid[] else array[p_exclude] end) $$;

create or replace function public.room_ok(p_room uuid, d date, p_start time, p_dur int, p_ex uuid[] default '{}', p_ex_booking uuid default null)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare s int := mins(p_start); e int := s + p_dur;
begin
  if p_room is null then return true; end if;
  if not exists (select 1 from rooms where id = p_room and active) then return false; end if;
  if exists (select 1 from lessons l where l.room_id = p_room and l.date = d and l.status <> 'cancelled' and not (l.id = any(p_ex))
             and s < mins(l.start) + l.dur and mins(l.start) < e) then return false; end if;
  if exists (select 1 from group_sessions_on(d) gs where gs.room_id = p_room
             and s < mins(gs.start) + gs.dur and mins(gs.start) < e) then return false; end if;
  if exists (select 1 from room_bookings r where r.room_id = p_room and r.date = d and r.status <> 'cancelled'
             and r.id is distinct from p_ex_booking and s < mins(r.start) + r.hours * 60 and mins(r.start) < e) then return false; end if;
  if exists (select 1 from move_items mi join move_requests mr on mr.id = mi.request_id and mr.status = 'pending'
             join lessons l on l.id = mi.lesson_id
             where mi.new_room = p_room and mi.new_date = d and not (mi.lesson_id = any(p_ex))
               and s < mins(mi.new_start) + l.dur and mins(mi.new_start) < e) then return false; end if;
  if blocked(p_room, null, d, p_start, p_dur) then return false; end if;
  return true;
end $$;

-- first free room at the address (lesson rooms before rehearsal rooms); null when the address has no rooms
create or replace function public.pick_room(p_loc uuid, d date, p_start time, p_dur int, p_ex uuid[] default '{}')
returns uuid language plpgsql stable security definer set search_path = public as $$
declare r uuid;
begin
  if not exists (select 1 from rooms where location_id = p_loc and active) then return null; end if;
  select id into r from rooms where location_id = p_loc and active and room_ok(id, d, p_start, p_dur, p_ex)
   order by sort, name limit 1;
  if r is null then raise exception 'no free room'; end if;
  return r;
end $$;

-- give existing future lessons a room where one is free
do $do$ declare l record; r uuid; loc uuid;
begin
  for l in select * from lessons where room_id is null and status <> 'cancelled' and date >= current_date order by date, start loop
    loc := teacher_loc(l.teacher_id, l.date, mins(l.start), mins(l.start) + l.dur);
    if loc is null then loc := 'a0000000-0000-4000-8000-000000000001'; end if;
    select id into r from rooms where location_id = loc and active and room_ok(id, l.date, l.start, l.dur, array[l.id])
     order by sort limit 1;
    if r is not null then update lessons set room_id = r where id = l.id; end if;
  end loop;
end $do$;

-- ---------------------------------------------------------------- booking
drop function if exists public.book_lessons(uuid, uuid, text, int, time, date[]);
drop function if exists public.book_lessons(uuid, uuid, text, int, time, date[], boolean);
drop function if exists public.book_lessons(uuid, uuid, text, int, time, date[], boolean, uuid);
create function public.book_lessons(p_kid uuid, p_teacher uuid, p_instrument text, p_dur int, p_start time, p_dates date[],
                                    p_trial boolean default false, p_room uuid default null)
returns json language plpgsql security definer set search_path = public as $$
declare d date; made int := 0; skipped int := 0; v_price int; adm boolean := is_staff(); trial_left boolean := false;
        sid uuid := gen_random_uuid(); loc uuid; room uuid; s int := mins(p_start);
begin
  if not (adm or owns_kid(p_kid)) then raise exception 'not your child'; end if;
  if not exists (select 1 from teachers where id = p_teacher and active and p_instrument = any(instr)) then
    raise exception 'teacher does not teach this instrument'; end if;
  if p_room is not null and not adm then raise exception 'only the studio picks rooms'; end if;
  select (price ->> p_dur::text)::int into v_price from settings where id = 1;
  if v_price is null then raise exception 'no price for % min', p_dur; end if;
  if array_length(p_dates, 1) > 40 then raise exception 'too many dates'; end if;
  if p_trial then
    if not (select trial_enabled from settings where id = 1) then raise exception 'trial lessons are switched off'; end if;
    if exists (select 1 from lessons where kid_id = p_kid and status <> 'cancelled') then raise exception 'trial only for a new student'; end if;
    trial_left := true;
  end if;
  perform pg_advisory_xact_lock(7001);
  foreach d in array p_dates loop
    room := null; loc := teacher_loc(p_teacher, d, s, s + p_dur);
    if loc is not null and not slot_ok(p_teacher, p_kid, d, p_start, p_dur) then loc := null; end if;
    if loc is not null then
      if p_room is not null then
        if exists (select 1 from rooms where id = p_room and location_id = loc) and room_ok(p_room, d, p_start, p_dur) then room := p_room; else loc := null; end if;
      else
        begin room := pick_room(loc, d, p_start, p_dur); exception when others then loc := null; end;
      end if;
    end if;
    if loc is null or (not adm and (d + p_start) < local_now() + interval '1 hour') or (adm and (d + p_start) < local_now()) then
      skipped := skipped + 1;
    else
      insert into lessons (kid_id, teacher_id, instrument, date, start, dur, price, trial, paid, room_id, series_id)
      values (p_kid, p_teacher, p_instrument, d, p_start, p_dur,
              case when trial_left then 0 else v_price end, trial_left, trial_left, room, sid);
      trial_left := false; made := made + 1;
    end if;
  end loop;
  return json_build_object('made', made, 'skipped', skipped, 'series', sid);
end $$;

-- direct moves are gone: every change of time goes through a request the other side confirms
drop function if exists public.move_lesson(uuid, date, time, uuid);

create or replace function public.void_requests(p_lessons uuid[]) returns void language sql security definer set search_path = public as $$
  update move_requests set status = 'void', decided_at = now()
   where status = 'pending' and id in (select request_id from move_items where lesson_id = any(p_lessons)) $$;

create or replace function public.request_move(p_lesson uuid, p_scope text, p_date date, p_start time,
       p_room uuid default null, p_teacher uuid default null, p_note text default null, p_now boolean default false)
returns json language plpgsql security definer set search_path = public as $$
declare l lessons; x lessons; adm boolean := is_staff(); ch int; delta int; ids uuid[]; rid uuid; nd date; nt uuid; nr uuid; loc uuid;
        n int := 0; direct boolean;
begin
  select * into l from lessons where id = p_lesson for update;
  if l is null or not (adm or owns_kid(l.kid_id)) then raise exception 'not found'; end if;
  if l.status <> 'booked' then raise exception 'lesson is not active'; end if;
  if p_scope not in ('one','following') then raise exception 'bad scope'; end if;
  if (p_room is not null or p_now) and not adm then raise exception 'studio only'; end if;
  if p_now and not is_admin() then raise exception 'admins only'; end if;
  select cancel_h into ch from settings where id = 1;
  if not adm and (l.date + l.start) < local_now() + make_interval(hours => ch) then raise exception 'too late to move'; end if;
  nt := coalesce(p_teacher, l.teacher_id);
  if not exists (select 1 from teachers where id = nt and active and l.instrument = any(instr)) then raise exception 'wrong teacher'; end if;
  delta := p_date - l.date;
  select array_agg(id order by date) into ids from lessons
   where status = 'booked' and (id = l.id or (p_scope = 'following' and l.series_id is not null and series_id = l.series_id and date >= l.date));
  perform pg_advisory_xact_lock(7001);
  perform void_requests(ids);
  -- only the room changes, same address, studio side: no confirmation needed
  direct := p_now or (adm and delta = 0 and p_start = l.start and nt = l.teacher_id);
  if not direct then
    insert into move_requests (lesson_id, scope, by_role, note) values (l.id, p_scope, case when adm then 'studio' else 'parent' end, left(btrim(coalesce(p_note,'')), 500))
    returning id into rid;
  end if;
  for x in select * from lessons where id = any(ids) order by date loop
    nd := x.date + delta;
    if (nd + p_start) < local_now() + (case when adm then interval '0' else interval '1 hour' end) then raise exception 'new time is in the past: %', nd; end if;
    if not slot_ok(nt, x.kid_id, nd, p_start, x.dur, ids) then raise exception 'slot taken: %', nd; end if;
    loc := teacher_loc(nt, nd, mins(p_start), mins(p_start) + x.dur);
    if p_room is not null then
      if not exists (select 1 from rooms where id = p_room and location_id = loc) then raise exception 'room is at another address: %', nd; end if;
      if not room_ok(p_room, nd, p_start, x.dur, ids) then raise exception 'room taken: %', nd; end if;
      nr := p_room;
    elsif x.room_id is not null and exists (select 1 from rooms where id = x.room_id and location_id = loc) and room_ok(x.room_id, nd, p_start, x.dur, ids) then
      nr := x.room_id;
    else
      begin nr := pick_room(loc, nd, p_start, x.dur, ids); exception when others then raise exception 'no free room: %', nd; end;
    end if;
    if direct then
      update lessons set date = nd, start = p_start, room_id = nr, teacher_id = nt where id = x.id;
    else
      insert into move_items (request_id, lesson_id, old_date, old_start, old_room, old_teacher, new_date, new_start, new_room, new_teacher)
      values (rid, x.id, x.date, x.start, x.room_id, x.teacher_id, nd, p_start, nr, nt);
    end if;
    n := n + 1;
  end loop;
  return json_build_object('request', rid, 'applied', direct, 'count', n);
end $$;

create or replace function public.decide_move(p_request uuid, p_accept boolean, p_answer text default null)
returns text language plpgsql security definer set search_path = public as $$
declare r move_requests; l lessons; it move_items; ids uuid[]; mine boolean; can boolean;
begin
  select * into r from move_requests where id = p_request for update;
  if r is null or not can_see_lesson(r.lesson_id) then raise exception 'not found'; end if;
  if r.status <> 'pending' then raise exception 'request is closed'; end if;
  select * into l from lessons where id = r.lesson_id;
  mine := r.requested_by = auth.uid();
  can := case when r.by_role = 'parent' then is_staff() or (my_teacher() is not null and (l.teacher_id = my_teacher()
                    or exists (select 1 from move_items where request_id = r.id and new_teacher = my_teacher())))
              else owns_kid(l.kid_id) end;
  if not p_accept then
    if not (can or mine) then raise exception 'not allowed'; end if;
    update move_requests set status = case when mine and not can then 'withdrawn' else 'declined' end,
           decided_by = auth.uid(), decided_at = now(), answer = left(btrim(coalesce(p_answer,'')), 500) where id = r.id;
    return 'declined';
  end if;
  if not can then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(7001);
  select array_agg(lesson_id) into ids from move_items where request_id = r.id;
  update move_requests set status = 'void' where id = r.id;   -- release the hold while re-checking
  for it in select * from move_items where request_id = r.id loop
    select * into l from lessons where id = it.lesson_id;
    if l.status <> 'booked' then continue; end if;
    if (it.new_date + it.new_start) < local_now() then raise exception 'new time is in the past: %', it.new_date; end if;
    if not slot_ok(it.new_teacher, l.kid_id, it.new_date, it.new_start, l.dur, ids)
       or not room_ok(it.new_room, it.new_date, it.new_start, l.dur, ids) then raise exception 'slot taken: %', it.new_date; end if;
    update lessons set date = it.new_date, start = it.new_start, room_id = it.new_room, teacher_id = it.new_teacher where id = it.lesson_id;
  end loop;
  update move_requests set status = 'accepted', decided_by = auth.uid(), decided_at = now(),
         answer = left(btrim(coalesce(p_answer,'')), 500) where id = r.id;
  return 'accepted';
end $$;

-- cancel one lesson or this and the following ones of the series
drop function if exists public.cancel_lesson(uuid);
drop function if exists public.cancel_lesson(uuid, text);
drop function if exists public.cancel_lesson(uuid, text, text);
create function public.cancel_lesson(p_id uuid, p_note text default null, p_scope text default 'one')
returns text language plpgsql security definer set search_path = public as $$
declare l lessons; x lessons; adm boolean := is_staff(); ch int; pid uuid; res text := 'cancelled'; ids uuid[];
        msg text := left(btrim(coalesce(p_note, '')), 500);
begin
  select * into l from lessons where id = p_id for update;
  if l is null or not (adm or owns_kid(l.kid_id)) then raise exception 'not found'; end if;
  if l.status <> 'booked' then raise exception 'lesson is not active'; end if;
  select cancel_h into ch from settings where id = 1;
  select parent_id into pid from kids where id = l.kid_id;
  select array_agg(id) into ids from lessons
   where status = 'booked' and (id = l.id or (coalesce(p_scope,'one') = 'following' and l.series_id is not null and series_id = l.series_id and date >= l.date));
  perform void_requests(ids);
  for x in select * from lessons where id = any(ids) order by date for update loop
    if adm or (x.date + x.start) >= local_now() + make_interval(hours => ch) then
      update lessons set status = 'cancelled', paid = false where id = x.id;
      if x.paid and x.price > 0 then
        perform set_config('gag.internal', '1', true);
        update profiles set credit = credit + x.price where id = pid;
      end if;
    else
      update lessons set status = 'late' where id = x.id;   -- still payable, per studio rules
      if x.id = l.id then res := 'late'; end if;
    end if;
    update lessons set cancel_note = msg, cancelled_by = case when adm then 'studio' else 'parent' end, cancelled_at = now() where id = x.id;
  end loop;
  return res;
end $$;

-- ---------------------------------------------------------------- rehearsal rooms
drop function if exists public.book_room(date, time, int, text, text);
create or replace function public.book_room(p_room uuid, p_date date, p_start time, p_hours int, p_people int, p_band text)
returns uuid language plpgsql security definer set search_path = public as $$
declare st settings; rm rooms; s int := mins(p_start); e int; nid uuid;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select * into st from settings where id = 1;
  select * into rm from rooms where id = p_room and active;   -- every active room can be rented
  if rm is null then raise exception 'room not available'; end if;
  if p_hours not between 1 and 4 then raise exception 'bad length'; end if;
  if coalesce(p_people, 0) < 1 or p_people > rm.capacity then raise exception 'too many people'; end if;
  e := s + p_hours * 60;
  if s < st.room_open * 60 or e > st.room_close * 60 then raise exception 'outside opening hours'; end if;
  if (p_date + p_start) < local_now() then raise exception 'time is in the past'; end if;
  perform pg_advisory_xact_lock(7001);
  if not room_ok(p_room, p_date, p_start, p_hours * 60) then raise exception 'slot taken'; end if;
  insert into room_bookings (user_id, date, start, hours, price, promo, band, room_id, people)
  values (auth.uid(), p_date, p_start, p_hours, p_hours * case when p_people <= 2 then rm.price_small else rm.price_group end,
          false, left(coalesce(p_band, ''), 80), p_room, p_people)
  returning id into nid;
  return nid;
end $$;

drop function if exists public.room_busy(date, date);
create function public.room_busy(p_from date, p_to date)
returns table (room_id uuid, date date, start time, dur int)
language sql stable security definer set search_path = public as $$
  select x.room_id, x.date, x.start, x.dur from (
    select r.room_id, r.date, r.start, r.hours * 60 as dur from room_bookings r where r.status <> 'cancelled' and r.date between p_from and p_to
    union all select l.room_id, l.date, l.start, l.dur from lessons l where l.room_id is not null and l.status <> 'cancelled' and l.date between p_from and p_to
    union all select gs.room_id, d::date, gs.start, gs.dur from generate_series(p_from, p_to, interval '1 day') d
      cross join lateral group_sessions_on(d::date) gs where gs.room_id is not null
    union all select mi.new_room, mi.new_date, mi.new_start, l.dur from move_items mi join move_requests mr on mr.id = mi.request_id and mr.status = 'pending'
      join lessons l on l.id = mi.lesson_id where mi.new_room is not null and mi.new_date between p_from and p_to
    union all select b.room_id, (b.starts_at at time zone 'Europe/Warsaw')::date, (b.starts_at at time zone 'Europe/Warsaw')::time,
      greatest(1, least(1440, (extract(epoch from b.ends_at - b.starts_at) / 60)::int))
      from gcal_blocks b where b.room_id is not null and (b.starts_at at time zone 'Europe/Warsaw')::date between p_from and p_to
  ) x where auth.uid() is not null;
$$;

-- teacher, student-side busy times: lessons, pending moves and Google blocks (no names)
drop function if exists public.busy_slots(date, date);
create function public.busy_slots(p_from date, p_to date)
returns table (id uuid, teacher_id uuid, date date, start time, dur int, room_id uuid)
language sql stable security definer set search_path = public as $$
  select x.* from (
    select l.id, l.teacher_id, l.date, l.start, l.dur, l.room_id from lessons l where l.status <> 'cancelled' and l.date between p_from and p_to
    union all select mi.lesson_id, mi.new_teacher, mi.new_date, mi.new_start, l.dur, mi.new_room from move_items mi
      join move_requests mr on mr.id = mi.request_id and mr.status = 'pending' join lessons l on l.id = mi.lesson_id
      where mi.new_date between p_from and p_to
    union all select null::uuid, b.teacher_id, (b.starts_at at time zone 'Europe/Warsaw')::date, (b.starts_at at time zone 'Europe/Warsaw')::time,
      greatest(1, least(1440, (extract(epoch from b.ends_at - b.starts_at) / 60)::int)), null::uuid
      from gcal_blocks b where b.teacher_id is not null and (b.starts_at at time zone 'Europe/Warsaw')::date between p_from and p_to
  ) x where auth.uid() is not null;
$$;

-- ---------------------------------------------------------------- payments recorded in the panel
create or replace function public.record_payment(p_parent uuid, p_keys text[], p_method text, p_amount int default null,
                                                 p_note text default null, p_date date default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare k text; sub int := 0; pay_id uuid; amt int;
begin
  if not is_admin() then raise exception 'admins only'; end if;
  if p_method not in ('cash','transfer','card','other') then raise exception 'bad method'; end if;
  if not exists (select 1 from profiles where id = p_parent) then raise exception 'not found'; end if;
  foreach k in array coalesce(p_keys, '{}') loop sub := sub + charge_price(k, p_parent); end loop;
  amt := coalesce(p_amount, sub);
  if amt < sub then raise exception 'amount is lower than the selected items'; end if;
  if amt <= 0 then raise exception 'nothing to record'; end if;
  insert into payments (parent_id, items, total, method, note, date)
  values (p_parent, coalesce(p_keys, '{}'), amt, p_method, left(btrim(coalesce(p_note,'')), 300), coalesce(p_date, current_date))
  returning id into pay_id;
  perform mark_items_paid(coalesce(p_keys, '{}'), p_parent, pay_id);
  if amt > sub then
    perform set_config('gag.internal', '1', true);
    update profiles set credit = credit + (amt - sub) where id = p_parent;   -- the rest goes to the family balance
  end if;
  return pay_id;
end $$;
create or replace function public.cash_payment(p_parent uuid, p_keys text[])
returns uuid language sql security definer set search_path = public as $$ select record_payment(p_parent, p_keys, 'cash') $$;

-- ---------------------------------------------------------------- views for staff / teacher
drop function if exists public.staff_lessons(date, date);
create function public.staff_lessons(p_from date, p_to date)
returns table (id uuid, kid_id uuid, teacher_id uuid, instrument text, date date, start time, dur int, status text, trial boolean, attended boolean, note text,
               cancel_note text, cancelled_by text, cancelled_at timestamptz, room_id uuid, series_id uuid)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'studio staff only'; end if;
  return query select l.id, l.kid_id, l.teacher_id, l.instrument, l.date, l.start, l.dur, l.status, l.trial, l.attended, l.note,
                      l.cancel_note, l.cancelled_by, l.cancelled_at, l.room_id, l.series_id
               from lessons l where l.date between p_from and p_to;
end $$;

create or replace function public.teacher_data(p_from date, p_to date)
returns json language plpgsql stable security definer set search_path = public as $$
declare tid uuid := my_teacher();
begin
  if tid is null then raise exception 'teachers only'; end if;
  return json_build_object(
    'teacher_id', tid,
    'lessons', coalesce((select json_agg(json_build_object('id',l.id,'kid_id',l.kid_id,'teacher_id',l.teacher_id,'instrument',l.instrument,'date',l.date,'start',l.start,'dur',l.dur,'status',l.status,'attended',l.attended,'note',l.note,'trial',l.trial,'cancel_note',l.cancel_note,'cancelled_by',l.cancelled_by,'cancelled_at',l.cancelled_at,'room_id',l.room_id,'series_id',l.series_id))
                         from lessons l where l.teacher_id = tid and l.date between p_from and p_to), '[]'),
    'enrollments', coalesce((select json_agg(json_build_object('id',e.id,'group_id',e.group_id,'kid_id',e.kid_id,'from_month',e.from_month,'since',e.since,'to_month',e.to_month))
                         from enrollments e join groups g on g.id = e.group_id where g.teacher_id = tid), '[]'),
    'kids', coalesce((select json_agg(distinct jsonb_build_object('id',k.id,'parent_id',k.parent_id,'name',k.name,'birth_year',k.birth_year,'instrument',k.instrument,'color',k.color,'doc_image',k.doc_image,'doc_regulamin',k.doc_regulamin))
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

-- ---------------------------------------------------------------- Google Calendar sync (called by the gcal-sync edge function)
-- what each linked calendar should contain
create or replace function public.gcal_desired(p_from date, p_to date)
returns table (calendar_id text, key text, starts_at timestamptz, ends_at timestamptz, summary text, description text, location text)
language sql stable security definer set search_path = public as $$
  with items as (
    select 'les:' || l.id as key, l.room_id, l.teacher_id, l.date, l.start, l.dur,
           k.name || ' · ' || coalesce(s.name_pl, l.instrument) as summary,
           'GRAB STUDIO · ' || t.name || coalesce(' · ' || r.name, '') || case when l.trial then ' · lekcja próbna' else '' end as description,
           lo.address
    from lessons l join kids k on k.id = l.kid_id join teachers t on t.id = l.teacher_id
    left join subjects s on s.id = l.instrument left join rooms r on r.id = l.room_id left join locations lo on lo.id = r.location_id
    where l.status <> 'cancelled' and l.date between p_from and p_to
    union all
    select 'ses:' || gs.session_id, gs.room_id, gs.teacher_id, d::date, gs.start, gs.dur, g.name || ' (grupa)',
           'GRAB STUDIO · ' || t.name || coalesce(' · ' || r.name, ''), lo.address
    from generate_series(p_from, p_to, interval '1 day') d cross join lateral group_sessions_on(d::date) gs
    join groups g on g.id = gs.group_id join teachers t on t.id = gs.teacher_id
    left join rooms r on r.id = gs.room_id left join locations lo on lo.id = r.location_id
    union all
    select 'room:' || b.id, b.room_id, null, b.date, b.start, b.hours * 60, 'Próba' || coalesce(nullif(' · ' || b.band, ' · '), ''),
           'GRAB STUDIO · ' || coalesce(r.name, '') || ' · ' || b.people || ' os.', lo.address
    from room_bookings b left join rooms r on r.id = b.room_id left join locations lo on lo.id = r.location_id
    where b.status <> 'cancelled' and b.date between p_from and p_to
  )
  select c.calendar_id, i.key, (i.date + i.start) at time zone 'Europe/Warsaw', ((i.date + i.start) + make_interval(mins => i.dur)) at time zone 'Europe/Warsaw',
         i.summary, i.description, coalesce(i.address, '')
  from items i join gcal_calendars c on (c.entity = 'room' and c.entity_id = i.room_id) or (c.entity = 'teacher' and c.entity_id = i.teacher_id);
$$;

create or replace function public.gcal_calendar_list()
returns table (calendar_id text, entity text, entity_id uuid) language sql stable security definer set search_path = public as $$
  select calendar_id, entity, entity_id from gcal_calendars $$;

-- replace Google-side busy time for one calendar inside the synced window
create or replace function public.gcal_set_blocks(p_calendar text, p_from timestamptz, p_to timestamptz, p_blocks jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare c gcal_calendars; n int;
begin
  select * into c from gcal_calendars where calendar_id = p_calendar limit 1;
  if c is null then raise exception 'unknown calendar'; end if;
  delete from gcal_blocks where calendar_id = p_calendar and starts_at < p_to and ends_at > p_from;
  insert into gcal_blocks (calendar_id, event_id, room_id, teacher_id, starts_at, ends_at, title)
  select p_calendar, b->>'id', case when c.entity = 'room' then c.entity_id end, case when c.entity = 'teacher' then c.entity_id end,
         (b->>'start')::timestamptz, (b->>'end')::timestamptz, left(coalesce(b->>'title',''), 200)
  from jsonb_array_elements(coalesce(p_blocks, '[]')) b
  on conflict (calendar_id, event_id) do update set starts_at = excluded.starts_at, ends_at = excluded.ends_at, title = excluded.title;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------- grants
grant select on public.subjects, public.locations, public.rooms to anon, authenticated;
grant insert, update, delete on public.subjects, public.locations, public.rooms to authenticated;
grant select, insert, update, delete on public.teacher_pay, public.gcal_calendars to authenticated;
grant select on public.gcal_blocks, public.move_requests, public.move_items to authenticated;
grant all on public.subjects, public.locations, public.rooms, public.teacher_pay, public.gcal_calendars, public.gcal_blocks,
             public.move_requests, public.move_items to service_role;
revoke execute on function public.gcal_desired(date, date) from public, anon, authenticated;
revoke execute on function public.gcal_calendar_list() from public, anon, authenticated;
revoke execute on function public.gcal_set_blocks(text, timestamptz, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.gcal_desired(date, date) to service_role;
grant execute on function public.gcal_calendar_list() to service_role;
grant execute on function public.gcal_set_blocks(text, timestamptz, timestamptz, jsonb) to service_role;
revoke execute on function public.void_requests(uuid[]) from public, anon, authenticated;
revoke execute on function public.pick_room(uuid, date, time, int, uuid[]) from public, anon;
revoke execute on function public.record_payment(uuid, text[], text, int, text, date) from public, anon;
grant execute on function public.record_payment(uuid, text[], text, int, text, date) to authenticated;
revoke execute on function public.cancel_lesson(uuid, text, text) from public, anon;
grant execute on function public.cancel_lesson(uuid, text, text) to authenticated;
revoke execute on function public.book_lessons(uuid, uuid, text, int, time, date[], boolean, uuid) from public, anon;
grant execute on function public.book_lessons(uuid, uuid, text, int, time, date[], boolean, uuid) to authenticated;
revoke execute on function public.request_move(uuid, text, date, time, uuid, uuid, text, boolean) from public, anon;
grant execute on function public.request_move(uuid, text, date, time, uuid, uuid, text, boolean) to authenticated;
revoke execute on function public.decide_move(uuid, boolean, text) from public, anon;
grant execute on function public.decide_move(uuid, boolean, text) to authenticated;
revoke execute on function public.book_room(uuid, date, time, int, int, text) from public, anon;
grant execute on function public.book_room(uuid, date, time, int, int, text) to authenticated;
revoke execute on function public.staff_lessons(date, date) from public, anon;
grant execute on function public.staff_lessons(date, date) to authenticated;
revoke execute on function public.teacher_data(date, date) from public, anon;
grant execute on function public.teacher_data(date, date) to authenticated;
revoke execute on function public.busy_slots(date, date) from public, anon;
grant execute on function public.busy_slots(date, date) to authenticated;
revoke execute on function public.room_busy(date, date) from public, anon;
grant execute on function public.room_busy(date, date) to authenticated;

commit;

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

-- GRAB STUDIO platform · v7: many studios on one platform
-- Each studio has its own data, back office, branding and link (…/?s=<slug>). GRAB is the first studio ('grab').
-- The browser sends the studio in the x-studio header; every tenant table is filtered by it in the database.
-- Re-runnable.
begin;

create table if not exists public.studios (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,30}$'),
  name text not null,
  subtitle text not null default '',
  logo_url text not null default '',
  brand text not null default '#1e2f23',
  accent text not null default '#f2ab26',
  email text not null default '', phone text not null default '', website text not null default '', rules_url text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
insert into public.studios (id, slug, name, subtitle, email, phone, website, rules_url)
values ('5a000000-0000-4000-8000-000000000001', 'grab', 'GRAB STUDIO', 'Muzyka i plastyka · Kraków', 'grabagitstudio@gmail.com', '+48 667 932 476', 'https://grabagitstudio.pl/', 'https://grabagitstudio.pl/')
on conflict (id) do nothing;
create table if not exists public.platform (id int primary key default 1 check (id = 1), default_studio uuid references public.studios(id));
insert into public.platform (id, default_studio) values (1, '5a000000-0000-4000-8000-000000000001') on conflict (id) do nothing;
create table if not exists public.platform_admins (user_id uuid primary key references auth.users(id) on delete cascade);

-- the studio of this request: x-studio header (slug), otherwise the default studio
create or replace function public.current_studio() returns uuid language sql stable security definer set search_path = public as $$
  select case when h.slug is null then (select default_studio from platform where id = 1)
              else (select s.id from studios s where s.slug = h.slug and s.active) end
  from (select nullif(btrim(coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json->>'x-studio'), '') as slug) h $$;
create or replace function public.is_platform_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_admins where user_id = auth.uid()) $$;

-- roles, balance and consents per studio
create table if not exists public.studio_members (
  studio_id uuid not null references public.studios(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'parent' check (role in ('parent','teacher','staff','admin')),
  teacher_id uuid references public.teachers(id),
  credit int not null default 0,
  rodo_at timestamptz,
  photo_consent boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (studio_id, user_id)
);
insert into public.studio_members (studio_id, user_id, role, teacher_id, credit, rodo_at, photo_consent, created_at)
select '5a000000-0000-4000-8000-000000000001', id, role, teacher_id, credit, rodo_at, photo_consent, created_at from public.profiles
on conflict (studio_id, user_id) do nothing;

alter table public.settings add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.settings set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.settings alter column studio_id set default public.current_studio();
alter table public.settings alter column studio_id set not null;
create index if not exists settings_studio_idx on public.settings (studio_id);
drop policy if exists tenant on public.settings;
create policy tenant on public.settings as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.teachers add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.teachers set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.teachers alter column studio_id set default public.current_studio();
alter table public.teachers alter column studio_id set not null;
create index if not exists teachers_studio_idx on public.teachers (studio_id);
drop policy if exists tenant on public.teachers;
create policy tenant on public.teachers as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.kids add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.kids set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.kids alter column studio_id set default public.current_studio();
alter table public.kids alter column studio_id set not null;
create index if not exists kids_studio_idx on public.kids (studio_id);
drop policy if exists tenant on public.kids;
create policy tenant on public.kids as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.groups add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.groups set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.groups alter column studio_id set default public.current_studio();
alter table public.groups alter column studio_id set not null;
create index if not exists groups_studio_idx on public.groups (studio_id);
drop policy if exists tenant on public.groups;
create policy tenant on public.groups as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.enrollments add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.enrollments set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.enrollments alter column studio_id set default public.current_studio();
alter table public.enrollments alter column studio_id set not null;
create index if not exists enrollments_studio_idx on public.enrollments (studio_id);
drop policy if exists tenant on public.enrollments;
create policy tenant on public.enrollments as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.lessons add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.lessons set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.lessons alter column studio_id set default public.current_studio();
alter table public.lessons alter column studio_id set not null;
create index if not exists lessons_studio_idx on public.lessons (studio_id);
drop policy if exists tenant on public.lessons;
create policy tenant on public.lessons as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.session_overrides add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.session_overrides set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.session_overrides alter column studio_id set default public.current_studio();
alter table public.session_overrides alter column studio_id set not null;
create index if not exists session_overrides_studio_idx on public.session_overrides (studio_id);
drop policy if exists tenant on public.session_overrides;
create policy tenant on public.session_overrides as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.absences add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.absences set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.absences alter column studio_id set default public.current_studio();
alter table public.absences alter column studio_id set not null;
create index if not exists absences_studio_idx on public.absences (studio_id);
drop policy if exists tenant on public.absences;
create policy tenant on public.absences as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.payments add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.payments set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.payments alter column studio_id set default public.current_studio();
alter table public.payments alter column studio_id set not null;
create index if not exists payments_studio_idx on public.payments (studio_id);
drop policy if exists tenant on public.payments;
create policy tenant on public.payments as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.paid_items add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.paid_items set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.paid_items alter column studio_id set default public.current_studio();
alter table public.paid_items alter column studio_id set not null;
create index if not exists paid_items_studio_idx on public.paid_items (studio_id);
drop policy if exists tenant on public.paid_items;
create policy tenant on public.paid_items as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.checkouts add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.checkouts set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.checkouts alter column studio_id set default public.current_studio();
alter table public.checkouts alter column studio_id set not null;
create index if not exists checkouts_studio_idx on public.checkouts (studio_id);
drop policy if exists tenant on public.checkouts;
create policy tenant on public.checkouts as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.news add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.news set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.news alter column studio_id set default public.current_studio();
alter table public.news alter column studio_id set not null;
create index if not exists news_studio_idx on public.news (studio_id);
drop policy if exists tenant on public.news;
create policy tenant on public.news as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.app_events add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.app_events set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.app_events alter column studio_id set default public.current_studio();
alter table public.app_events alter column studio_id set not null;
create index if not exists app_events_studio_idx on public.app_events (studio_id);
drop policy if exists tenant on public.app_events;
create policy tenant on public.app_events as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.session_notes add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.session_notes set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.session_notes alter column studio_id set default public.current_studio();
alter table public.session_notes alter column studio_id set not null;
create index if not exists session_notes_studio_idx on public.session_notes (studio_id);
drop policy if exists tenant on public.session_notes;
create policy tenant on public.session_notes as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.room_bookings add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.room_bookings set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.room_bookings alter column studio_id set default public.current_studio();
alter table public.room_bookings alter column studio_id set not null;
create index if not exists room_bookings_studio_idx on public.room_bookings (studio_id);
drop policy if exists tenant on public.room_bookings;
create policy tenant on public.room_bookings as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.subjects add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.subjects set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.subjects alter column studio_id set default public.current_studio();
alter table public.subjects alter column studio_id set not null;
create index if not exists subjects_studio_idx on public.subjects (studio_id);
drop policy if exists tenant on public.subjects;
create policy tenant on public.subjects as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.locations add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.locations set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.locations alter column studio_id set default public.current_studio();
alter table public.locations alter column studio_id set not null;
create index if not exists locations_studio_idx on public.locations (studio_id);
drop policy if exists tenant on public.locations;
create policy tenant on public.locations as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.rooms add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.rooms set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.rooms alter column studio_id set default public.current_studio();
alter table public.rooms alter column studio_id set not null;
create index if not exists rooms_studio_idx on public.rooms (studio_id);
drop policy if exists tenant on public.rooms;
create policy tenant on public.rooms as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.teacher_pay add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.teacher_pay set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.teacher_pay alter column studio_id set default public.current_studio();
alter table public.teacher_pay alter column studio_id set not null;
create index if not exists teacher_pay_studio_idx on public.teacher_pay (studio_id);
drop policy if exists tenant on public.teacher_pay;
create policy tenant on public.teacher_pay as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.gcal_calendars add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.gcal_calendars set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.gcal_calendars alter column studio_id set default public.current_studio();
alter table public.gcal_calendars alter column studio_id set not null;
create index if not exists gcal_calendars_studio_idx on public.gcal_calendars (studio_id);
drop policy if exists tenant on public.gcal_calendars;
create policy tenant on public.gcal_calendars as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.gcal_blocks add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.gcal_blocks set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.gcal_blocks alter column studio_id set default public.current_studio();
alter table public.gcal_blocks alter column studio_id set not null;
create index if not exists gcal_blocks_studio_idx on public.gcal_blocks (studio_id);
drop policy if exists tenant on public.gcal_blocks;
create policy tenant on public.gcal_blocks as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.move_requests add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.move_requests set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.move_requests alter column studio_id set default public.current_studio();
alter table public.move_requests alter column studio_id set not null;
create index if not exists move_requests_studio_idx on public.move_requests (studio_id);
drop policy if exists tenant on public.move_requests;
create policy tenant on public.move_requests as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.move_items add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.move_items set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.move_items alter column studio_id set default public.current_studio();
alter table public.move_items alter column studio_id set not null;
create index if not exists move_items_studio_idx on public.move_items (studio_id);
drop policy if exists tenant on public.move_items;
create policy tenant on public.move_items as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());
alter table public.notifications add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.notifications set studio_id = '5a000000-0000-4000-8000-000000000001' where studio_id is null;
alter table public.notifications alter column studio_id set default public.current_studio();
alter table public.notifications alter column studio_id set not null;
create index if not exists notifications_studio_idx on public.notifications (studio_id);
drop policy if exists tenant on public.notifications;
create policy tenant on public.notifications as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());

-- one settings row per studio, subjects per studio
alter table public.settings drop constraint if exists settings_pkey;
alter table public.settings drop constraint if exists settings_id_check;
alter table public.settings alter column id drop not null;
alter table public.settings add primary key (studio_id);
alter table public.subjects drop constraint if exists subjects_pkey;
alter table public.subjects add primary key (studio_id, id);

-- profiles stay global (name, phone, e-mail); staff see only people of their studio
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (id = auth.uid()
  or (is_admin() and exists (select 1 from studio_members m where m.user_id = profiles.id and m.studio_id = current_studio())));
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()
  or (is_admin() and exists (select 1 from studio_members m where m.user_id = profiles.id and m.studio_id = current_studio())))
  with check (id = auth.uid() or is_admin());

alter table public.studio_members enable row level security;
drop policy if exists members_read on public.studio_members;
create policy members_read on public.studio_members for select to authenticated using (user_id = auth.uid() or (studio_id = current_studio() and is_admin()));
drop policy if exists members_update on public.studio_members;
create policy members_update on public.studio_members for update to authenticated
  using ((user_id = auth.uid() and studio_id = current_studio()) or (studio_id = current_studio() and is_admin()))
  with check (studio_id = current_studio());
create or replace function public.protect_member() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and coalesce(current_setting('gag.internal', true), '') <> '1' and not (is_admin() and new.studio_id = current_studio()) and not is_platform_admin() then
    new.role := old.role; new.credit := old.credit; new.teacher_id := old.teacher_id;
  end if;
  new.studio_id := old.studio_id; new.user_id := old.user_id;
  if new.user_id = auth.uid() and old.role = 'admin' and new.role <> 'admin' then new.role := old.role; end if;
  return new;
end $$;
drop trigger if exists members_protect on public.studio_members;
create trigger members_protect before update on public.studio_members for each row execute function public.protect_member();
grant select, update on public.studio_members to authenticated;
grant all on public.studio_members, public.studios, public.platform, public.platform_admins to service_role;

alter table public.studios enable row level security;
drop policy if exists studios_read on public.studios;
create policy studios_read on public.studios for select to anon, authenticated using (active or is_platform_admin());
drop policy if exists studios_update on public.studios;
create policy studios_update on public.studios for update to authenticated using ((id = current_studio() and is_admin()) or is_platform_admin())
  with check ((id = current_studio() and is_admin()) or is_platform_admin());
create or replace function public.protect_studio() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_platform_admin() then new.slug := old.slug; new.active := old.active; new.id := old.id; end if;
  return new;
end $$;
drop trigger if exists studios_protect on public.studios;
create trigger studios_protect before update on public.studios for each row execute function public.protect_studio();
grant select on public.studios to anon, authenticated;
grant update (name, subtitle, logo_url, brand, accent, email, phone, website, rules_url, slug, active) on public.studios to authenticated;
alter table public.platform enable row level security;
alter table public.platform_admins enable row level security;
drop policy if exists platform_admins_read on public.platform_admins;
create policy platform_admins_read on public.platform_admins for select to authenticated using (user_id = auth.uid());
grant select on public.platform_admins to authenticated;

-- old way to make someone admin from the SQL editor still works for the default studio
create or replace function public.sync_legacy_role() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null and new.role is distinct from old.role then
    insert into studio_members (studio_id, user_id, role, teacher_id) values ((select default_studio from platform where id = 1), new.id, new.role, new.teacher_id)
    on conflict (studio_id, user_id) do update set role = excluded.role, teacher_id = excluded.teacher_id;
  end if;
  return new;
end $$;
drop trigger if exists profiles_sync_role on public.profiles;
create trigger profiles_sync_role after update of role on public.profiles for each row execute function public.sync_legacy_role();

-- group classes now belong to one studio
drop function if exists public.group_sessions_on(date) cascade;
drop function if exists public.group_sessions_on(date, uuid) cascade;
drop function if exists public.notify_pending(int);

-- ---------------------------------------------------------------- functions, scoped to the studio
create or replace function public.group_sessions_on(d date, p_studio uuid default null)
returns table (session_id text, group_id uuid, teacher_id uuid, start time, dur int, room_id uuid)
language sql stable security definer set search_path = public as $$
  select g.id::text || '@' || to_char(d,'YYYY-MM-DD'), g.id, g.teacher_id,
         coalesce(o.start, (x->>'start')::time), g.dur, g.room_id
  from groups g
  cross join lateral jsonb_array_elements(g.days) x
  left join session_overrides o on o.session_id = g.id::text || '@' || to_char(d,'YYYY-MM-DD')
  where g.active and g.studio_id = coalesce(p_studio, current_studio()) and (x->>'dow')::int = extract(dow from d)::int
    and not coalesce(o.cancelled, false) and coalesce(o.date, d) = d
  union all
  select o.session_id, g.id, g.teacher_id, o.start, g.dur, g.room_id
  from session_overrides o
  join groups g on g.id::text = split_part(o.session_id, '@', 1)
  where g.active and g.studio_id = coalesce(p_studio, current_studio()) and o.date = d and not o.cancelled
    and split_part(o.session_id, '@', 2) <> to_char(d,'YYYY-MM-DD');
$$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from studio_members where user_id = auth.uid() and studio_id = current_studio()), false) $$;
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('staff','admin') from studio_members where user_id = auth.uid() and studio_id = current_studio()), false) $$;
create or replace function public.my_teacher() returns uuid language sql stable security definer set search_path = public as $$
  select teacher_id from studio_members where user_id = auth.uid() and studio_id = current_studio() and role = 'teacher' $$;
create or replace function public.owns_kid(k uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from kids where id = k and studio_id = current_studio() and parent_id = auth.uid() and studio_id = current_studio()) $$;
create or replace function public.admin_create_user(p_email text, p_password text, p_name text, p_role text, p_teacher uuid default null)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := gen_random_uuid(); em text := lower(trim(p_email));
begin
  if not is_admin() then raise exception 'admins only'; end if;
  if p_role not in ('teacher','staff','admin','parent') then raise exception 'bad role'; end if;
  if length(coalesce(p_password,'')) < 8 then raise exception 'Password should be at least 8 characters'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad e-mail'; end if;
  if p_teacher is not null and not exists (select 1 from teachers where id = p_teacher and studio_id = current_studio() and studio_id = current_studio()) then raise exception 'not found'; end if;
  select id into uid from auth.users where lower(email) = em;
  if uid is not null then          -- already has an account (e.g. teaches in another studio): add to this studio
    insert into studio_members (studio_id, user_id, role, teacher_id, rodo_at) values (current_studio(), uid, p_role, case when p_role = 'teacher' then p_teacher end, now())
    on conflict (studio_id, user_id) do update set role = p_role, teacher_id = case when p_role = 'teacher' then p_teacher end;
    return uid;
  end if;
  uid := gen_random_uuid();
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em,
          crypt(p_password, gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}',
          jsonb_build_object('name', p_name, 'lang', 'pl', 'rodo', '1', 'studio', (select slug from studios where id = current_studio())), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true), 'email', now(), now(), now());
  perform set_config('gag.internal', '1', true);
  update studio_members set role = p_role, teacher_id = case when p_role = 'teacher' then p_teacher end where user_id = uid and studio_id = current_studio();
  update profiles set name = coalesce(nullif(p_name,''), name) where id = uid;
  return uid;
end $$;
create or replace function public.admin_set_password(p_user uuid, p_password text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not is_admin() then raise exception 'admins only'; end if;
  if length(coalesce(p_password,'')) < 8 then raise exception 'Password should be at least 8 characters'; end if;
  if coalesce((select role from studio_members where user_id = p_user and studio_id = current_studio()), 'parent') = 'parent' then raise exception 'parents reset their own password'; end if;
  if exists (select 1 from studio_members where user_id = p_user and studio_id <> current_studio()) then raise exception 'this account is used in another studio: the person resets the password'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where id = p_user;
end $$;
create or replace function public.archive_kid(p_kid uuid)
returns json language plpgsql security definer set search_path = public as $$
declare k kids; ch int; l lessons; cancelled int := 0; kept int := 0; cur text := month_of(local_now()::date);
begin
  select * into k from kids where id = p_kid and studio_id = current_studio() for update;
  if k is null or not (is_staff() or k.parent_id = auth.uid()) then raise exception 'not your child'; end if;
  if k.archived_at is not null then return json_build_object('cancelled',0,'kept',0); end if;
  select cancel_h into ch from settings where studio_id = current_studio();
  perform set_config('gag.internal', '1', true);
  for l in select * from lessons where kid_id = p_kid and status = 'booked' and (date + start) > local_now() for update loop
    if is_staff() or (l.date + l.start) >= local_now() + make_interval(hours => ch) then
      update lessons set status = 'cancelled', paid = false where id = l.id and studio_id = current_studio();
      if l.paid then update studio_members set credit = credit + l.price where user_id = k.parent_id and studio_id = current_studio(); end if;
      cancelled := cancelled + 1;
    else
      kept := kept + 1;          -- less than 24 h away: stays, as with a normal cancellation
    end if;
  end loop;
  delete from enrollments where kid_id = p_kid and from_month > cur;
  update enrollments set to_month = cur where kid_id = p_kid and (to_month is null or to_month > cur);
  update kids set archived_at = now() where id = p_kid and studio_id = current_studio();
  return json_build_object('cancelled', cancelled, 'kept', kept);
end $$;
create or replace function public.book_lessons(p_kid uuid, p_teacher uuid, p_instrument text, p_dur int, p_start time, p_dates date[],
                                    p_trial boolean default false, p_room uuid default null)
returns json language plpgsql security definer set search_path = public as $$
declare d date; made int := 0; skipped int := 0; v_price int; adm boolean := is_staff(); trial_left boolean := false;
        sid uuid := gen_random_uuid(); loc uuid; room uuid; s int := mins(p_start);
begin
  if not (adm or owns_kid(p_kid)) then raise exception 'not your child'; end if;
  if not exists (select 1 from teachers where id = p_teacher and studio_id = current_studio() and active and p_instrument = any(instr)) then
    raise exception 'teacher does not teach this instrument'; end if;
  if p_room is not null and not adm then raise exception 'only the studio picks rooms'; end if;
  select (price ->> p_dur::text)::int into v_price from settings where studio_id = current_studio();
  if v_price is null then raise exception 'no price for % min', p_dur; end if;
  if array_length(p_dates, 1) > 40 then raise exception 'too many dates'; end if;
  if p_trial then
    if not (select trial_enabled from settings where studio_id = current_studio()) then raise exception 'trial lessons are switched off'; end if;
    if exists (select 1 from lessons where kid_id = p_kid and status <> 'cancelled') then raise exception 'trial only for a new student'; end if;
    trial_left := true;
  end if;
  perform pg_advisory_xact_lock(7001);
  foreach d in array p_dates loop
    room := null; loc := teacher_loc(p_teacher, d, s, s + p_dur);
    if loc is not null and not slot_ok(p_teacher, p_kid, d, p_start, p_dur) then loc := null; end if;
    if loc is not null then
      if p_room is not null then
        if exists (select 1 from rooms where id = p_room and studio_id = current_studio() and location_id = loc) and room_ok(p_room, d, p_start, p_dur) then room := p_room; else loc := null; end if;
      else
        begin room := pick_room(loc, d, p_start, p_dur); exception when others then loc := null; end;
      end if;
    end if;
    if loc is null or (not adm and (d + p_start) < local_now() + interval '1 hour') or (adm and (d + p_start) < local_now()) then
      skipped := skipped + 1;
    else
      insert into lessons (kid_id, teacher_id, instrument, date, start, dur, price, trial, paid, room_id, series_id)
      values (p_kid, p_teacher, p_instrument, d, p_start, p_dur,
              case when trial_left then 0 else v_price end, trial_left, trial_left, room, sid);
      trial_left := false; made := made + 1;
    end if;
  end loop;
  return json_build_object('made', made, 'skipped', skipped, 'series', sid);
end $$;
create or replace function public.book_room(p_room uuid, p_date date, p_start time, p_hours int, p_people int, p_band text)
returns uuid language plpgsql security definer set search_path = public as $$
declare st settings; rm rooms; s int := mins(p_start); e int; nid uuid;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select * into st from settings where studio_id = current_studio();
  select * into rm from rooms where id = p_room and studio_id = current_studio() and active;   -- every active room can be rented
  if rm is null then raise exception 'room not available'; end if;
  if p_hours not between 1 and 4 then raise exception 'bad length'; end if;
  if coalesce(p_people, 0) < 1 or p_people > rm.capacity then raise exception 'too many people'; end if;
  e := s + p_hours * 60;
  if s < st.room_open * 60 or e > st.room_close * 60 then raise exception 'outside opening hours'; end if;
  if (p_date + p_start) < local_now() then raise exception 'time is in the past'; end if;
  perform pg_advisory_xact_lock(7001);
  if not room_ok(p_room, p_date, p_start, p_hours * 60) then raise exception 'slot taken'; end if;
  insert into room_bookings (user_id, date, start, hours, price, promo, band, room_id, people)
  values (auth.uid(), p_date, p_start, p_hours, p_hours * case when p_people <= 2 then rm.price_small else rm.price_group end,
          false, left(coalesce(p_band, ''), 80), p_room, p_people)
  returning id into nid;
  return nid;
end $$;
create or replace function public.busy_slots(p_from date, p_to date)
returns table (id uuid, teacher_id uuid, date date, start time, dur int, room_id uuid)
language sql stable security definer set search_path = public as $$
  select x.* from (
    select l.id, l.teacher_id, l.date, l.start, l.dur, l.room_id from lessons l where l.studio_id = current_studio() and l.status <> 'cancelled' and l.date between p_from and p_to
    union all select mi.lesson_id, mi.new_teacher, mi.new_date, mi.new_start, l.dur, mi.new_room from move_items mi
      join move_requests mr on mr.id = mi.request_id and mr.status = 'pending' join lessons l on l.id = mi.lesson_id
      where mi.studio_id = current_studio() and mi.new_date between p_from and p_to
    union all select null::uuid, b.teacher_id, (b.starts_at at time zone 'Europe/Warsaw')::date, (b.starts_at at time zone 'Europe/Warsaw')::time,
      greatest(1, least(1440, (extract(epoch from b.ends_at - b.starts_at) / 60)::int)), null::uuid
      from gcal_blocks b where b.studio_id = current_studio() and b.teacher_id is not null and (b.starts_at at time zone 'Europe/Warsaw')::date between p_from and p_to
  ) x where auth.uid() is not null;
$$;
create or replace function public.can_see_lesson(p_lesson uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from lessons l where l.id = p_lesson and l.studio_id = current_studio() and l.studio_id = current_studio()
    and (owns_kid(l.kid_id) or is_staff() or (my_teacher() is not null and l.teacher_id = my_teacher()))) $$;
create or replace function public.cancel_lesson(p_id uuid, p_note text default null, p_scope text default 'one')
returns text language plpgsql security definer set search_path = public as $$
declare l lessons; x lessons; adm boolean := is_staff(); ch int; pid uuid; res text := 'cancelled'; ids uuid[];
        msg text := left(btrim(coalesce(p_note, '')), 500);
begin
  select * into l from lessons where id = p_id and studio_id = current_studio() for update;
  if l is null or not (adm or owns_kid(l.kid_id)) then raise exception 'not found'; end if;
  if l.status <> 'booked' then raise exception 'lesson is not active'; end if;
  select cancel_h into ch from settings where studio_id = current_studio();
  select parent_id into pid from kids where id = l.kid_id and studio_id = current_studio();
  select array_agg(id) into ids from lessons
   where status = 'booked' and (id = l.id or (coalesce(p_scope,'one') = 'following' and l.series_id is not null and series_id = l.series_id and date >= l.date));
  perform void_requests(ids);
  for x in select * from lessons where id = any(ids) order by date for update loop
    if adm or (x.date + x.start) >= local_now() + make_interval(hours => ch) then
      update lessons set status = 'cancelled', paid = false where id = x.id and studio_id = current_studio();
      if x.paid and x.price > 0 then
        perform set_config('gag.internal', '1', true);
        update studio_members set credit = credit + x.price where user_id = pid and studio_id = current_studio();
      end if;
    else
      update lessons set status = 'late' where id = x.id and studio_id = current_studio();   -- still payable, per studio rules
      if x.id = l.id then res := 'late'; end if;
    end if;
    update lessons set cancel_note = msg, cancelled_by = case when adm then 'studio' else 'parent' end, cancelled_at = now() where id = x.id and studio_id = current_studio();
  end loop;
  return res;
end $$;
create or replace function public.cancel_room(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare r room_bookings; ch int;
begin
  select * into r from room_bookings where id = p_id and studio_id = current_studio() for update;
  if r is null or not (r.user_id = auth.uid() or is_staff()) then raise exception 'not found'; end if;
  if r.status <> 'booked' then raise exception 'booking is not active'; end if;
  select cancel_h into ch from settings where studio_id = current_studio();
  if is_staff() or (r.date + r.start) >= local_now() + make_interval(hours => ch) then
    update room_bookings set status = 'cancelled', paid = false where id = p_id and studio_id = current_studio();
    if r.paid then perform set_config('gag.internal','1',true); update studio_members set credit = credit + r.price where user_id = r.user_id and studio_id = current_studio(); end if;
    return 'cancelled';
  end if;
  update room_bookings set status = 'late' where id = p_id and studio_id = current_studio();
  return 'late';
end $$;
create or replace function public.cancel_session(p_session text)
returns void language plpgsql security definer set search_path = public as $$
declare g groups; d date := split_part(p_session,'@',2)::date; r record;
begin
  if not is_staff() then raise exception 'studio staff only'; end if;
  select * into g from groups where id = split_part(p_session,'@',1)::uuid and studio_id = current_studio();
  insert into session_overrides (session_id, cancelled) values (p_session, true)
    on conflict (session_id) do update set cancelled = true;
  if g.billing = 'lesson' then
    perform set_config('gag.internal', '1', true);
    for r in delete from paid_items where key like 'ses:' || p_session || ':%' returning parent_id loop
      update studio_members set credit = credit + g.price where user_id = r.parent_id and studio_id = current_studio();
    end loop;
  end if;
end $$;
create or replace function public.charge_price(p_key text, p_parent uuid)
returns int language plpgsql stable security definer set search_path = public as $$
declare parts text[] := string_to_array(p_key, ':'); v int; sid text; gid uuid; d date; mk text;
begin
  if parts[1] = 'les' then
    select l.price into v from lessons l join kids k on k.id = l.kid_id
    where l.id = parts[2]::uuid and l.studio_id = current_studio() and k.parent_id = p_parent and l.status <> 'cancelled' and not l.paid;
  elsif parts[1] = 'sub' then
    mk := parts[3];
    select g.price into v from enrollments e join kids k on k.id = e.kid_id join groups g on g.id = e.group_id
    where e.id = parts[2]::uuid and e.studio_id = current_studio() and k.parent_id = p_parent and g.billing = 'month'
      and e.from_month <= mk and (e.to_month is null or e.to_month >= mk)
      and not exists (select 1 from paid_items where key = p_key);
  elsif parts[1] = 'ses' then
    sid := parts[2]; gid := split_part(sid, '@', 1)::uuid; d := split_part(sid, '@', 2)::date; mk := month_of(d);
    select g.price into v from enrollments e join kids k on k.id = e.kid_id join groups g on g.id = e.group_id
    where e.group_id = gid and e.studio_id = current_studio() and e.kid_id = parts[3]::uuid and k.parent_id = p_parent and g.billing = 'lesson'
      and e.from_month <= mk and (e.to_month is null or e.to_month >= mk) and e.since <= d
      and not exists (select 1 from session_overrides o where o.session_id = sid and o.cancelled)
      and not exists (select 1 from paid_items where key = p_key);
  elsif parts[1] = 'room' then
    select r.price into v from room_bookings r where r.id = parts[2]::uuid and r.studio_id = current_studio() and r.user_id = p_parent and r.status <> 'cancelled' and not r.paid;
  end if;
  if v is null then raise exception 'invalid or already paid item: %', p_key; end if;
  return v;
end $$;
create or replace function public.checkout_create(p_keys text[], p_rent boolean)
returns json language plpgsql security definer set search_path = public as $$
declare k text; sub int := 0; cr int; c checkouts; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in first'; end if;
  if coalesce(array_length(p_keys,1),0) = 0 and not p_rent then raise exception 'nothing to pay'; end if;
  foreach k in array coalesce(p_keys, '{}') loop sub := sub + charge_price(k, uid); end loop;
  if p_rent then sub := sub + (select rent from settings where studio_id = current_studio()); end if;
  select least(coalesce((select credit from studio_members where user_id = uid and studio_id = current_studio()), 0), sub) into cr;
  insert into checkouts (parent_id, keys, rent, subtotal, credit, total)
  values (uid, coalesce(p_keys,'{}'), p_rent, sub, cr, sub - cr) returning * into c;
  return row_to_json(c);
end $$;
create or replace function public.decide_move(p_request uuid, p_accept boolean, p_answer text default null)
returns text language plpgsql security definer set search_path = public as $$
declare r move_requests; l lessons; it move_items; ids uuid[]; mine boolean; can boolean;
begin
  select * into r from move_requests where id = p_request and studio_id = current_studio() for update;
  if r is null or not can_see_lesson(r.lesson_id) then raise exception 'not found'; end if;
  if r.status <> 'pending' then raise exception 'request is closed'; end if;
  select * into l from lessons where id = r.lesson_id and studio_id = current_studio();
  mine := r.requested_by = auth.uid();
  can := case when r.by_role = 'parent' then is_staff() or (my_teacher() is not null and (l.teacher_id = my_teacher()
                    or exists (select 1 from move_items where request_id = r.id and new_teacher = my_teacher())))
              else owns_kid(l.kid_id) end;
  if not p_accept then
    if not (can or mine) then raise exception 'not allowed'; end if;
    update move_requests set status = case when mine and not can then 'withdrawn' else 'declined' end,
           decided_by = auth.uid(), decided_at = now(), answer = left(btrim(coalesce(p_answer,'')), 500) where id = r.id;
    return 'declined';
  end if;
  if not can then raise exception 'not allowed'; end if;
  perform pg_advisory_xact_lock(7001);
  select array_agg(lesson_id) into ids from move_items where request_id = r.id;
  update move_requests set status = 'void' where id = r.id and studio_id = current_studio();   -- release the hold while re-checking
  for it in select * from move_items where request_id = r.id loop
    select * into l from lessons where id = it.lesson_id and studio_id = current_studio();
    if l.status <> 'booked' then continue; end if;
    if (it.new_date + it.new_start) < local_now() then raise exception 'new time is in the past: %', it.new_date; end if;
    if not slot_ok(it.new_teacher, l.kid_id, it.new_date, it.new_start, l.dur, ids)
       or not room_ok(it.new_room, it.new_date, it.new_start, l.dur, ids) then raise exception 'slot taken: %', it.new_date; end if;
    update lessons set date = it.new_date, start = it.new_start, room_id = it.new_room, teacher_id = it.new_teacher where id = it.lesson_id and studio_id = current_studio();
  end loop;
  update move_requests set status = 'accepted', decided_by = auth.uid(), decided_at = now(),
         answer = left(btrim(coalesce(p_answer,'')), 500) where id = r.id;
  return 'accepted';
end $$;
create or replace function public.finalize_checkout(p_checkout uuid, p_method text, p_ref text)
returns uuid language plpgsql security definer set search_path = public as $$
declare c checkouts; pay_id uuid;
begin
  select * into c from checkouts where id = p_checkout for update;            -- service role (Stripe) or pay_stub
  if c is null or c.status <> 'open' then raise exception 'checkout not open'; end if;
  insert into payments (studio_id, parent_id, items, rent, total, credit, method, ref)
  values (c.studio_id, c.parent_id, c.keys, c.rent, c.total, c.credit, p_method, p_ref) returning id into pay_id;
  perform mark_items_paid(c.keys, c.parent_id, pay_id);
  perform set_config('gag.internal', '1', true);
  update studio_members set credit = credit - c.credit where user_id = c.parent_id and studio_id = c.studio_id;
  update checkouts set status = 'paid', stripe_session = coalesce(p_ref, stripe_session) where id = p_checkout;
  return pay_id;
end $$;
create or replace function public.gcal_desired(p_from date, p_to date)
returns table (calendar_id text, key text, starts_at timestamptz, ends_at timestamptz, summary text, description text, location text)
language sql stable security definer set search_path = public as $$
  with items as (
    select 'les:' || l.id as key, l.room_id, l.teacher_id, l.date, l.start, l.dur,
           k.name || ' · ' || coalesce(s.name_pl, l.instrument) as summary,
           'GRAB STUDIO · ' || t.name || coalesce(' · ' || r.name, '') || case when l.trial then ' · lekcja próbna' else '' end as description,
           lo.address
    from lessons l join kids k on k.id = l.kid_id join teachers t on t.id = l.teacher_id
    left join subjects s on s.id = l.instrument and s.studio_id = l.studio_id left join rooms r on r.id = l.room_id left join locations lo on lo.id = r.location_id
    where l.status <> 'cancelled' and l.date between p_from and p_to
    union all
    select 'ses:' || gs.session_id, gs.room_id, gs.teacher_id, d::date, gs.start, gs.dur, g.name || ' (grupa)',
           'GRAB STUDIO · ' || t.name || coalesce(' · ' || r.name, ''), lo.address
    from studios st cross join generate_series(p_from, p_to, interval '1 day') d cross join lateral group_sessions_on(d::date, st.id) gs
    join groups g on g.id = gs.group_id join teachers t on t.id = gs.teacher_id
    left join rooms r on r.id = gs.room_id left join locations lo on lo.id = r.location_id
    union all
    select 'room:' || b.id, b.room_id, null, b.date, b.start, b.hours * 60, 'Próba' || coalesce(nullif(' · ' || b.band, ' · '), ''),
           'GRAB STUDIO · ' || coalesce(r.name, '') || ' · ' || b.people || ' os.', lo.address
    from room_bookings b left join rooms r on r.id = b.room_id left join locations lo on lo.id = r.location_id
    where b.status <> 'cancelled' and b.date between p_from and p_to
  )
  select c.calendar_id, i.key, (i.date + i.start) at time zone 'Europe/Warsaw', ((i.date + i.start) + make_interval(mins => i.dur)) at time zone 'Europe/Warsaw',
         i.summary, i.description, coalesce(i.address, '')
  from items i join gcal_calendars c on (c.entity = 'room' and c.entity_id = i.room_id) or (c.entity = 'teacher' and c.entity_id = i.teacher_id);
$$;
create or replace function public.gcal_set_blocks(p_calendar text, p_from timestamptz, p_to timestamptz, p_blocks jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare c gcal_calendars; n int;
begin
  select * into c from gcal_calendars where calendar_id = p_calendar limit 1;
  if c is null then raise exception 'unknown calendar'; end if;
  delete from gcal_blocks where calendar_id = p_calendar and starts_at < p_to and ends_at > p_from;
  insert into gcal_blocks (studio_id, calendar_id, event_id, room_id, teacher_id, starts_at, ends_at, title)
  select c.studio_id, p_calendar, b->>'id', case when c.entity = 'room' then c.entity_id end, case when c.entity = 'teacher' then c.entity_id end,
         (b->>'start')::timestamptz, (b->>'end')::timestamptz, left(coalesce(b->>'title',''), 200)
  from jsonb_array_elements(coalesce(p_blocks, '[]')) b
  on conflict (calendar_id, event_id) do update set starts_at = excluded.starts_at, ends_at = excluded.ends_at, title = excluded.title;
  get diagnostics n = row_count;
  return n;
end $$;
create or replace function public.group_counts(p_from text, p_to text)
returns table (group_id uuid, month text, n int)
language sql stable security definer set search_path = public as $$
  select e.group_id, m.month, count(*)::int
  from enrollments e
  cross join lateral (
    select to_char(gs, 'YYYY-MM') as month
    from generate_series(to_date(p_from||'-01','YYYY-MM-DD'), to_date(p_to||'-01','YYYY-MM-DD'), interval '1 month') gs
  ) m
  where e.from_month <= m.month and (e.to_month is null or e.to_month >= m.month) and auth.uid() is not null and e.studio_id = current_studio()
  group by e.group_id, m.month;
$$;
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  insert into profiles (id, email, name, phone, lang, rodo_at, photo_consent)
  values (new.id, coalesce(new.email,''), coalesce(new.raw_user_meta_data->>'name',''), coalesce(new.raw_user_meta_data->>'phone',''),
          coalesce(new.raw_user_meta_data->>'lang','pl'), case when new.raw_user_meta_data->>'rodo' = '1' then now() end,
          coalesce(new.raw_user_meta_data->>'photo','0') = '1')
  on conflict (id) do nothing;
  select id into sid from studios where slug = new.raw_user_meta_data->>'studio' and active;
  sid := coalesce(sid, (select default_studio from platform where id = 1));
  insert into studio_members (studio_id, user_id, role, rodo_at, photo_consent)
  values (sid, new.id, 'parent', case when new.raw_user_meta_data->>'rodo' = '1' then now() end, coalesce(new.raw_user_meta_data->>'photo','0') = '1')
  on conflict do nothing;
  return new;
end $$;
create or replace function public.join_group(p_group uuid, p_kid uuid, p_month text)
returns uuid language plpgsql security definer set search_path = public as $$
declare g groups; n int; cur text := month_of(local_now()::date); prev enrollments; new_id uuid; adm boolean := is_staff();
begin
  if not (adm or owns_kid(p_kid)) then raise exception 'not your child'; end if;
  if not adm and p_month not in (cur, to_char(local_now()::date + interval '1 month', 'YYYY-MM')) then raise exception 'bad month'; end if;
  select * into g from groups where id = p_group and studio_id = current_studio() and active for update;
  if g is null then raise exception 'group not found'; end if;
  if exists (select 1 from enrollments where group_id = p_group and kid_id = p_kid
             and from_month <= p_month and (to_month is null or to_month >= p_month)) then raise exception 'already in group'; end if;
  select count(*) into n from enrollments where group_id = p_group and from_month <= p_month and (to_month is null or to_month >= p_month);
  if n >= g.cap then raise exception 'group is full'; end if;
  select * into prev from enrollments where group_id = p_group and kid_id = p_kid
    and to_month = to_char(to_date(p_month||'-01','YYYY-MM-DD') - interval '1 month', 'YYYY-MM');
  if prev.id is not null then
    update enrollments set to_month = null where id = prev.id and studio_id = current_studio(); return prev.id;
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
  select * into e from enrollments where id = p_enr and studio_id = current_studio() for update;
  if e is null or not (is_staff() or owns_kid(e.kid_id)) then raise exception 'not found'; end if;
  if e.from_month > cur then delete from enrollments where id = p_enr and studio_id = current_studio();
  else update enrollments set to_month = cur where id = p_enr and studio_id = current_studio(); end if;
end $$;
create or replace function public.log_payment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into app_events (studio_id, user_id, name, props, app)
  values (new.studio_id, new.parent_id, 'payment_recorded',
          jsonb_build_object('payment_id', new.id, 'total', new.total, 'credit', new.credit, 'method', new.method, 'items', coalesce(array_length(new.items,1),0)),
          case when new.method = 'cash' then 'admin' else 'parent' end);
  return new;
end $$;
create or replace function public.mark_items_paid(p_keys text[], p_parent uuid, p_payment uuid)
returns void language plpgsql security definer set search_path = public as $$
declare k text; sid uuid := (select studio_id from payments where id = p_payment);
begin
  foreach k in array p_keys loop
    if k like 'les:%' then update lessons set paid = true where id = split_part(k, ':', 2)::uuid and studio_id = sid;
    elsif k like 'room:%' then update room_bookings set paid = true where id = split_part(k, ':', 2)::uuid and studio_id = sid;
    else insert into paid_items (studio_id, key, parent_id, payment_id) values (sid, k, p_parent, p_payment) on conflict (key) do nothing;
    end if;
  end loop;
end $$;
create or replace function public.notify_lesson_cancel() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.cancelled_by = 'studio' and old.cancelled_by is distinct from 'studio' and new.status <> 'booked'
     and (new.date + new.start) > local_now() then
    insert into notifications (studio_id, user_id, kind, ref)
    select new.studio_id, k.parent_id, 'lesson_cancelled', jsonb_build_object('lesson_id', new.id) from kids k where k.id = new.kid_id;
  end if;
  return new;
end $$;
create or replace function public.notify_move() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from move_requests r where r.id = new.request_id and r.by_role = 'studio')
     and not exists (select 1 from notifications n where n.kind = 'move_proposed' and n.ref->>'request_id' = new.request_id::text) then
    insert into notifications (studio_id, user_id, kind, ref)
    select new.studio_id, k.parent_id, 'move_proposed', jsonb_build_object('request_id', new.request_id)
    from lessons l join kids k on k.id = l.kid_id where l.id = new.lesson_id;
  end if;
  return new;
end $$;
create or replace function public.notify_pending(p_limit int default 200)
returns table (id uuid, user_id uuid, email text, name text, lang text, kind text, created_at timestamptz, details jsonb, studio jsonb)
language sql stable security definer set search_path = public as $$
  select n.id, n.user_id, u.email, p.name, coalesce(p.lang, 'pl'), n.kind, n.created_at,
    case n.kind
      when 'lesson_cancelled' then (
        select jsonb_build_object('kid', k.name, 'subject', coalesce(s.name_pl, l.instrument), 'subject_en', coalesce(nullif(s.name_en, ''), s.name_pl, l.instrument),
          'date', l.date, 'start', to_char(l.start, 'HH24:MI'), 'teacher', t.name, 'note', l.cancel_note,
          'place', coalesce(r.name || ', ', '') || coalesce(lo.address, ''))
        from lessons l join kids k on k.id = l.kid_id join teachers t on t.id = l.teacher_id
        left join subjects s on s.id = l.instrument and s.studio_id = l.studio_id left join rooms r on r.id = l.room_id left join locations lo on lo.id = r.location_id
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
        from move_requests r join lessons l on l.id = r.lesson_id join kids k on k.id = l.kid_id left join subjects s on s.id = l.instrument and s.studio_id = l.studio_id
        where r.id = (n.ref->>'request_id')::uuid)
    end,
    (select jsonb_build_object('slug', s.slug, 'name', s.name, 'logo', s.logo_url, 'brand', s.brand, 'accent', s.accent, 'email', s.email, 'phone', s.phone) from studios s where s.id = n.studio_id)
  from notifications n
  join profiles p on p.id = n.user_id
  join auth.users u on u.id = n.user_id
  where n.sent_at is null and n.channel = 'email' and n.tries < 5 and p.notify_email and n.studio_id is not null
  order by n.created_at
  limit p_limit;
$$;
create or replace function public.notify_session_cancel() returns trigger language plpgsql security definer set search_path = public as $$
declare gid uuid := split_part(new.session_id, '@', 1)::uuid; orig date := split_part(new.session_id, '@', 2)::date;
begin
  if new.cancelled and (tg_op = 'INSERT' or not old.cancelled) and coalesce(new.date, orig) >= current_date then
    insert into notifications (studio_id, user_id, kind, ref)
    select distinct new.studio_id, k.parent_id, 'session_cancelled', jsonb_build_object('session_id', new.session_id, 'kid_id', k.id)
    from enrollments e join kids k on k.id = e.kid_id
    where e.group_id = gid and e.from_month <= month_of(orig) and (e.to_month is null or e.to_month >= month_of(orig))
      and e.since <= orig and k.archived_at is null;
  end if;
  return new;
end $$;
create or replace function public.pay_stub(p_keys text[], p_rent boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare c json;
begin
  if not (select stub_payments from settings where studio_id = current_studio()) then raise exception 'test payments are switched off'; end if;
  c := checkout_create(p_keys, p_rent);
  return finalize_checkout((c->>'id')::uuid, 'stripe_test', 'stub_' || (c->>'id'));
end $$;
create or replace function public.protect_profile() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null and coalesce(current_setting('gag.internal', true), '') <> '1' and not public.is_admin() then
    new.role := old.role; new.credit := old.credit; new.email := old.email; new.id := old.id; new.teacher_id := old.teacher_id;
  end if;
  return new;
end $$;
create or replace function public.record_payment(p_parent uuid, p_keys text[], p_method text, p_amount int default null,
                                                 p_note text default null, p_date date default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare k text; sub int := 0; pay_id uuid; amt int;
begin
  if not is_admin() then raise exception 'admins only'; end if;
  if p_method not in ('cash','transfer','card','other') then raise exception 'bad method'; end if;
  if not exists (select 1 from studio_members where user_id = p_parent and studio_id = current_studio()) then raise exception 'not found'; end if;
  foreach k in array coalesce(p_keys, '{}') loop sub := sub + charge_price(k, p_parent); end loop;
  amt := coalesce(p_amount, sub);
  if amt < sub then raise exception 'amount is lower than the selected items'; end if;
  if amt <= 0 then raise exception 'nothing to record'; end if;
  insert into payments (parent_id, items, total, method, note, date)
  values (p_parent, coalesce(p_keys, '{}'), amt, p_method, left(btrim(coalesce(p_note,'')), 300), coalesce(p_date, current_date))
  returning id into pay_id;
  perform mark_items_paid(coalesce(p_keys, '{}'), p_parent, pay_id);
  if amt > sub then
    perform set_config('gag.internal', '1', true);
    update studio_members set credit = credit + (amt - sub) where user_id = p_parent and studio_id = current_studio();   -- the rest goes to the family balance
  end if;
  return pay_id;
end $$;
create or replace function public.request_invoice(p_payment uuid)
returns void language sql security definer set search_path = public as $$
  update payments set invoice = 'req' where id = p_payment and studio_id = current_studio() and parent_id = auth.uid() and invoice is null;
$$;
create or replace function public.request_move(p_lesson uuid, p_scope text, p_date date, p_start time,
       p_room uuid default null, p_teacher uuid default null, p_note text default null, p_now boolean default false)
returns json language plpgsql security definer set search_path = public as $$
declare l lessons; x lessons; adm boolean := is_staff(); ch int; delta int; ids uuid[]; rid uuid; nd date; nt uuid; nr uuid; loc uuid;
        n int := 0; direct boolean;
begin
  select * into l from lessons where id = p_lesson and studio_id = current_studio() for update;
  if l is null or not (adm or owns_kid(l.kid_id)) then raise exception 'not found'; end if;
  if l.status <> 'booked' then raise exception 'lesson is not active'; end if;
  if p_scope not in ('one','following') then raise exception 'bad scope'; end if;
  if (p_room is not null or p_now) and not adm then raise exception 'studio only'; end if;
  if p_now and not is_admin() then raise exception 'admins only'; end if;
  select cancel_h into ch from settings where studio_id = current_studio();
  if not adm and (l.date + l.start) < local_now() + make_interval(hours => ch) then raise exception 'too late to move'; end if;
  nt := coalesce(p_teacher, l.teacher_id);
  if not exists (select 1 from teachers where id = nt and studio_id = current_studio() and active and l.instrument = any(instr)) then raise exception 'wrong teacher'; end if;
  delta := p_date - l.date;
  select array_agg(id order by date) into ids from lessons
   where status = 'booked' and (id = l.id or (p_scope = 'following' and l.series_id is not null and series_id = l.series_id and date >= l.date));
  perform pg_advisory_xact_lock(7001);
  perform void_requests(ids);
  -- only the room changes, same address, studio side: no confirmation needed
  direct := p_now or (adm and delta = 0 and p_start = l.start and nt = l.teacher_id);
  if not direct then
    insert into move_requests (lesson_id, scope, by_role, note) values (l.id, p_scope, case when adm then 'studio' else 'parent' end, left(btrim(coalesce(p_note,'')), 500))
    returning id into rid;
  end if;
  for x in select * from lessons where id = any(ids) order by date loop
    nd := x.date + delta;
    if (nd + p_start) < local_now() + (case when adm then interval '0' else interval '1 hour' end) then raise exception 'new time is in the past: %', nd; end if;
    if not slot_ok(nt, x.kid_id, nd, p_start, x.dur, ids) then raise exception 'slot taken: %', nd; end if;
    loc := teacher_loc(nt, nd, mins(p_start), mins(p_start) + x.dur);
    if p_room is not null then
      if not exists (select 1 from rooms where id = p_room and studio_id = current_studio() and location_id = loc) then raise exception 'room is at another address: %', nd; end if;
      if not room_ok(p_room, nd, p_start, x.dur, ids) then raise exception 'room taken: %', nd; end if;
      nr := p_room;
    elsif x.room_id is not null and exists (select 1 from rooms where id = x.room_id and studio_id = current_studio() and location_id = loc) and room_ok(x.room_id, nd, p_start, x.dur, ids) then
      nr := x.room_id;
    else
      begin nr := pick_room(loc, nd, p_start, x.dur, ids); exception when others then raise exception 'no free room: %', nd; end;
    end if;
    if direct then
      update lessons set date = nd, start = p_start, room_id = nr, teacher_id = nt where id = x.id and studio_id = current_studio();
    else
      insert into move_items (request_id, lesson_id, old_date, old_start, old_room, old_teacher, new_date, new_start, new_room, new_teacher)
      values (rid, x.id, x.date, x.start, x.room_id, x.teacher_id, nd, p_start, nr, nt);
    end if;
    n := n + 1;
  end loop;
  return json_build_object('request', rid, 'applied', direct, 'count', n);
end $$;
create or replace function public.room_busy(p_from date, p_to date)
returns table (room_id uuid, date date, start time, dur int)
language sql stable security definer set search_path = public as $$
  select x.room_id, x.date, x.start, x.dur from (
    select r.room_id, r.date, r.start, r.hours * 60 as dur from room_bookings r where r.studio_id = current_studio() and r.status <> 'cancelled' and r.date between p_from and p_to
    union all select l.room_id, l.date, l.start, l.dur from lessons l where l.studio_id = current_studio() and l.room_id is not null and l.status <> 'cancelled' and l.date between p_from and p_to
    union all select gs.room_id, d::date, gs.start, gs.dur from generate_series(p_from, p_to, interval '1 day') d
      cross join lateral group_sessions_on(d::date) gs where gs.room_id is not null
    union all select mi.new_room, mi.new_date, mi.new_start, l.dur from move_items mi join move_requests mr on mr.id = mi.request_id and mr.status = 'pending'
      join lessons l on l.id = mi.lesson_id where mi.studio_id = current_studio() and mi.new_room is not null and mi.new_date between p_from and p_to
    union all select b.room_id, (b.starts_at at time zone 'Europe/Warsaw')::date, (b.starts_at at time zone 'Europe/Warsaw')::time,
      greatest(1, least(1440, (extract(epoch from b.ends_at - b.starts_at) / 60)::int))
      from gcal_blocks b where b.studio_id = current_studio() and b.room_id is not null and (b.starts_at at time zone 'Europe/Warsaw')::date between p_from and p_to
  ) x where auth.uid() is not null;
$$;
create or replace function public.room_ok(p_room uuid, d date, p_start time, p_dur int, p_ex uuid[] default '{}', p_ex_booking uuid default null)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare s int := mins(p_start); e int := s + p_dur;
begin
  if p_room is null then return true; end if;
  if not exists (select 1 from rooms where id = p_room and studio_id = current_studio() and active) then return false; end if;
  if exists (select 1 from lessons l where l.room_id = p_room and l.date = d and l.status <> 'cancelled' and not (l.id = any(p_ex))
             and s < mins(l.start) + l.dur and mins(l.start) < e) then return false; end if;
  if exists (select 1 from group_sessions_on(d) gs where gs.room_id = p_room
             and s < mins(gs.start) + gs.dur and mins(gs.start) < e) then return false; end if;
  if exists (select 1 from room_bookings r where r.room_id = p_room and r.date = d and r.status <> 'cancelled'
             and r.id is distinct from p_ex_booking and s < mins(r.start) + r.hours * 60 and mins(r.start) < e) then return false; end if;
  if exists (select 1 from move_items mi join move_requests mr on mr.id = mi.request_id and mr.status = 'pending'
             join lessons l on l.id = mi.lesson_id
             where mi.new_room = p_room and mi.new_date = d and not (mi.lesson_id = any(p_ex))
               and s < mins(mi.new_start) + l.dur and mins(mi.new_start) < e) then return false; end if;
  if blocked(p_room, null, d, p_start, p_dur) then return false; end if;
  return true;
end $$;
create or replace function public.set_lesson_note(p_id uuid, p_attended boolean, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare l lessons;
begin
  select * into l from lessons where id = p_id and studio_id = current_studio();
  if l is null or not (is_staff() or l.teacher_id = my_teacher()) then raise exception 'not your lesson'; end if;
  update lessons set attended = p_attended, note = left(coalesce(p_note,''), 2000) where id = p_id and studio_id = current_studio();
end $$;
create or replace function public.set_role(p_email text, p_role text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not is_admin() then raise exception 'admins only'; end if;
  if p_role not in ('parent','teacher','staff','admin') then raise exception 'bad role'; end if;
  select id into uid from profiles where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'no account with this e-mail'; end if;
  if uid = auth.uid() and p_role <> 'admin' then raise exception 'you cannot remove your own admin role'; end if;
  insert into studio_members (studio_id, user_id, role) values (current_studio(), uid, p_role)
  on conflict (studio_id, user_id) do update set role = p_role, teacher_id = case when p_role = 'teacher' then studio_members.teacher_id end;
end $$;
create or replace function public.set_session_note(p_session text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from groups g where g.id::text = split_part(p_session,'@',1) and g.studio_id = current_studio() and (is_staff() or g.teacher_id = my_teacher())) then
    raise exception 'not your group'; end if;
  insert into session_notes (session_id, note) values (p_session, left(coalesce(p_note,''), 2000))
  on conflict (session_id) do update set note = excluded.note, updated_at = now(), updated_by = auth.uid();
end $$;
create or replace function public.staff_lessons(p_from date, p_to date)
returns table (id uuid, kid_id uuid, teacher_id uuid, instrument text, date date, start time, dur int, status text, trial boolean, attended boolean, note text,
               cancel_note text, cancelled_by text, cancelled_at timestamptz, room_id uuid, series_id uuid)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'studio staff only'; end if;
  return query select l.id, l.kid_id, l.teacher_id, l.instrument, l.date, l.start, l.dur, l.status, l.trial, l.attended, l.note,
                      l.cancel_note, l.cancelled_by, l.cancelled_at, l.room_id, l.series_id
               from lessons l where l.studio_id = current_studio() and l.date between p_from and p_to;
end $$;
create or replace function public.staff_people()
returns table (id uuid, role text, name text, phone text, email text, lang text, created_at timestamptz, teacher_id uuid, rodo_at timestamptz, photo_consent boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'studio staff only'; end if;
  return query select p.id, m.role, p.name, p.phone, p.email, p.lang, m.created_at, m.teacher_id, m.rodo_at, m.photo_consent
               from studio_members m join profiles p on p.id = m.user_id where m.studio_id = current_studio();
end $$;
create or replace function public.teacher_data(p_from date, p_to date)
returns json language plpgsql stable security definer set search_path = public as $$
declare tid uuid := my_teacher();
begin
  if tid is null then raise exception 'teachers only'; end if;
  return json_build_object(
    'teacher_id', tid,
    'lessons', coalesce((select json_agg(json_build_object('id',l.id,'kid_id',l.kid_id,'teacher_id',l.teacher_id,'instrument',l.instrument,'date',l.date,'start',l.start,'dur',l.dur,'status',l.status,'attended',l.attended,'note',l.note,'trial',l.trial,'cancel_note',l.cancel_note,'cancelled_by',l.cancelled_by,'cancelled_at',l.cancelled_at,'room_id',l.room_id,'series_id',l.series_id))
                         from lessons l where l.teacher_id = tid and l.date between p_from and p_to), '[]'),
    'enrollments', coalesce((select json_agg(json_build_object('id',e.id,'group_id',e.group_id,'kid_id',e.kid_id,'from_month',e.from_month,'since',e.since,'to_month',e.to_month))
                         from enrollments e join groups g on g.id = e.group_id where g.teacher_id = tid), '[]'),
    'kids', coalesce((select json_agg(distinct jsonb_build_object('id',k.id,'parent_id',k.parent_id,'name',k.name,'birth_year',k.birth_year,'instrument',k.instrument,'color',k.color,'doc_image',k.doc_image,'doc_regulamin',k.doc_regulamin))
                         from kids k where k.id in (select kid_id from lessons where teacher_id = tid
                                                   union select e.kid_id from enrollments e join groups g on g.id = e.group_id where g.teacher_id = tid)), '[]'),
    'parents', coalesce((select json_agg(distinct jsonb_build_object('id',p.id,'name',p.name,'phone',p.phone,'email',p.email,'photo_consent',(select m.photo_consent from studio_members m where m.user_id = p.id and m.studio_id = current_studio())))
                         from profiles p where p.id in (select parent_id from kids where id in (select kid_id from lessons where teacher_id = tid
                                                   union select e.kid_id from enrollments e join groups g on g.id = e.group_id where g.teacher_id = tid))), '[]'),
    'absences', coalesce((select json_agg(json_build_object('session_id',a.session_id,'kid_id',a.kid_id))
                         from absences a join groups g on g.id::text = split_part(a.session_id,'@',1) where g.teacher_id = tid), '[]'),
    'notes', coalesce((select json_agg(json_build_object('session_id',n.session_id,'note',n.note))
                         from session_notes n join groups g on g.id::text = split_part(n.session_id,'@',1) where g.teacher_id = tid), '[]'));
end $$;

-- a family joins a studio from its link
create or replace function public.join_studio(p_rodo boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare r text;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if current_studio() is null then raise exception 'studio not found'; end if;
  insert into studio_members (studio_id, user_id, role, rodo_at) values (current_studio(), auth.uid(), 'parent', case when p_rodo then now() end)
  on conflict (studio_id, user_id) do nothing;
  select role into r from studio_members where studio_id = current_studio() and user_id = auth.uid();
  return r;
end $$;

-- the platform owner opens a new studio and gives it an admin
create or replace function public.create_studio(p_slug text, p_name text, p_admin_email text, p_password text default null)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare sid uuid; uid uuid; em text := lower(trim(p_admin_email)); created boolean := false;
begin
  if not is_platform_admin() then raise exception 'platform admins only'; end if;
  if p_slug !~ '^[a-z0-9][a-z0-9-]{1,30}$' then raise exception 'bad slug'; end if;
  if exists (select 1 from studios where slug = p_slug) then raise exception 'slug taken'; end if;
  insert into studios (slug, name) values (p_slug, p_name) returning id into sid;
  insert into settings (studio_id, stub_payments) values (sid, true);
  insert into subjects (studio_id, id, name_pl, name_en, name_uk, kind, sort)
  select sid, id, name_pl, name_en, name_uk, kind, sort from subjects where studio_id = (select default_studio from platform where id = 1)
  on conflict do nothing;
  select id into uid from auth.users where lower(email) = em;
  if uid is null then
    if length(coalesce(p_password, '')) < 8 then raise exception 'Password should be at least 8 characters'; end if;
    uid := gen_random_uuid(); created := true;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                            created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em, crypt(p_password, gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}', jsonb_build_object('name', p_name, 'lang', 'pl', 'rodo', '1', 'studio', p_slug), now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true), 'email', now(), now(), now());
  end if;
  insert into studio_members (studio_id, user_id, role, rodo_at) values (sid, uid, 'admin', now())
  on conflict (studio_id, user_id) do update set role = 'admin';
  return json_build_object('studio', sid, 'slug', p_slug, 'admin', uid, 'created_account', created);
end $$;

revoke execute on function public.create_studio(text, text, text, text) from public, anon;
grant execute on function public.create_studio(text, text, text, text) to authenticated;
revoke execute on function public.join_studio(boolean) from public, anon;
grant execute on function public.join_studio(boolean) to authenticated;
grant execute on function public.current_studio() to anon, authenticated, service_role;
revoke execute on function public.gcal_desired(date, date) from public, anon, authenticated;
revoke execute on function public.gcal_set_blocks(text, timestamptz, timestamptz, jsonb) from public, anon, authenticated;
revoke execute on function public.notify_pending(int) from public, anon, authenticated;
revoke execute on function public.finalize_checkout(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.mark_items_paid(text[], uuid, uuid) from public, anon, authenticated;
revoke execute on function public.charge_price(text, uuid) from public, anon, authenticated;
grant execute on function public.gcal_desired(date, date) to service_role;
grant execute on function public.gcal_set_blocks(text, timestamptz, timestamptz, jsonb) to service_role;
grant execute on function public.notify_pending(int) to service_role;
grant execute on function public.finalize_checkout(uuid, text, text) to service_role;

-- files (room photos, logos) live in <studio slug>/...; only that studio's admins upload; old files at the top level belong to the default studio
create or replace function public.studio_file_ok(p_name text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from studio_members m join studios s on s.id = m.studio_id
    where m.user_id = auth.uid() and m.role = 'admin'
      and s.slug = case when position('/' in p_name) > 0 then split_part(p_name, '/', 1)
                        else (select s2.slug from studios s2 join platform pl on pl.default_studio = s2.id) end) $$;
grant execute on function public.studio_file_ok(text) to authenticated;
do $do$ begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'objects') then
    drop policy if exists "rooms photos insert" on storage.objects;
    create policy "rooms photos insert" on storage.objects for insert to authenticated with check (bucket_id = 'rooms' and public.studio_file_ok(name));
    drop policy if exists "rooms photos update" on storage.objects;
    create policy "rooms photos update" on storage.objects for update to authenticated using (bucket_id = 'rooms' and public.studio_file_ok(name));
    drop policy if exists "rooms photos delete" on storage.objects;
    create policy "rooms photos delete" on storage.objects for delete to authenticated using (bucket_id = 'rooms' and public.studio_file_ok(name));
  end if;
end $do$;

commit;

-- GRAB STUDIO platform · v8: the studio adds its own families
-- The studio (admin or staff) creates parent accounts and their students; the parent signs in and lands in that studio.
-- Run after 20261216000000_multi_studio.sql. Safe to run again.
begin;

create or replace function public.is_family(p_user uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from studio_members where user_id = p_user and studio_id = current_studio() and role = 'parent') $$;

-- staff may add and edit students for families of their studio (documents stay admin-only via kids_protect_docs)
drop policy if exists kids_insert on public.kids;
create policy kids_insert on public.kids for insert to authenticated with check (parent_id = auth.uid() or (is_staff() and is_family(parent_id)));
drop policy if exists kids_update on public.kids;
create policy kids_update on public.kids for update to authenticated using (parent_id = auth.uid() or is_staff()) with check (parent_id = auth.uid() or (is_staff() and is_family(parent_id)));

-- a new family: account (already confirmed, starting password) + membership in this studio.
-- If the e-mail already has an account, it only joins this studio and keeps its own password.
create or replace function public.admin_add_family(p_email text, p_name text, p_phone text default null, p_password text default null)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid; em text := lower(trim(p_email)); created boolean := false; st uuid := current_studio(); r text;
begin
  if not is_staff() then raise exception 'studio staff only'; end if;
  if st is null then raise exception 'studio not found'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad e-mail'; end if;
  if coalesce(btrim(p_name), '') = '' then raise exception 'name required'; end if;
  select id into uid from auth.users where lower(email) = em;
  if uid is null then
    if length(coalesce(p_password, '')) < 8 then raise exception 'Password should be at least 8 characters'; end if;
    uid := gen_random_uuid(); created := true;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                            created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em, crypt(p_password, gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}',
            jsonb_build_object('name', btrim(p_name), 'phone', coalesce(btrim(p_phone), ''), 'lang', 'pl',
                               'studio', (select slug from studios where id = st), 'studio_name', (select name from studios where id = st)),
            now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true), 'email', now(), now(), now());
    update profiles set name = btrim(p_name), phone = coalesce(nullif(btrim(p_phone), ''), phone) where id = uid;
  end if;
  -- consent is collected by the studio on paper or by the parent at first sign-in, so rodo_at stays empty here
  insert into studio_members (studio_id, user_id, role) values (st, uid, 'parent') on conflict (studio_id, user_id) do nothing;
  select role into r from studio_members where studio_id = st and user_id = uid;
  return json_build_object('user', uid, 'created', created, 'role', r);
end $$;
revoke execute on function public.admin_add_family(text, text, text, text) from public, anon;
grant execute on function public.admin_add_family(text, text, text, text) to authenticated;

commit;
