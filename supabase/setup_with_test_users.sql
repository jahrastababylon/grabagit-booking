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
-- GRAB A GIT · test accounts and sample data (run after setup_all.sql; safe to run again).
-- Accounts are created already confirmed, so no e-mail is needed.
--   studio.test@example.com / GrabStudio-2026   (admin: studio panel)
--   marta.test@example.com  / GrabRodzic-2026   (parent: Zosia, Kuba)
--   piotr.test@example.com  / GrabRodzic-2026   (parent: Lena, Olek)
--   olena.test@example.com  / GrabRodzic-2026   (parent: Mila)
-- Remove them before going live:  delete from auth.users where email like '%.test@example.com';
begin;

do $$
declare
  u record;
begin
  for u in select * from (values
    ('a0000000-0000-4000-8000-000000000001'::uuid, 'studio.test@example.com', 'GrabStudio-2026', 'Studio GRAB A GIT (test)', '+48 667 932 476'),
    ('a0000000-0000-4000-8000-000000000002'::uuid, 'marta.test@example.com',  'GrabRodzic-2026', 'Marta Kowalska', '+48 555 010 200'),
    ('a0000000-0000-4000-8000-000000000003'::uuid, 'piotr.test@example.com',  'GrabRodzic-2026', 'Piotr Nowak',    '+48 555 030 400'),
    ('a0000000-0000-4000-8000-000000000004'::uuid, 'olena.test@example.com',  'GrabRodzic-2026', 'Olena Shevchenko','+48 555 070 800')
  ) as t(id, email, pass, name, phone)
  loop
    if not exists (select 1 from auth.users where id = u.id or email = u.email) then
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                              raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                              confirmation_token, recovery_token, email_change_token_new, email_change)
      values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
              extensions.crypt(u.pass, extensions.gen_salt('bf')), now(),
              '{"provider":"email","providers":["email"]}',
              jsonb_build_object('name', u.name, 'phone', u.phone, 'lang', 'pl'), now(), now(), '', '', '', '');
      insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      values (gen_random_uuid(), u.id, u.id::text,
              jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
              'email', now(), now(), now());
    end if;
  end loop;
end $$;

update public.profiles set role = 'admin' where id = 'a0000000-0000-4000-8000-000000000001';

-- children
insert into public.kids (id, parent_id, name, birth_year, instrument, color) values
 ('b0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000002','Zosia',2017,'piano',0),
 ('b0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000002','Kuba', 2014,'drums',1),
 ('b0000000-0000-4000-8000-000000000003','a0000000-0000-4000-8000-000000000003','Lena', 2012,'vocal',2),
 ('b0000000-0000-4000-8000-000000000004','a0000000-0000-4000-8000-000000000003','Olek', 2015,'guitar',3),
 ('b0000000-0000-4000-8000-000000000005','a0000000-0000-4000-8000-000000000004','Mila', 2016,'vocal',4)
on conflict (id) do nothing;

-- weekly individual lessons for this month and next (only if the test families have none yet)
do $$
declare
  m0 date := date_trunc('month', (now() at time zone 'Europe/Warsaw'))::date;
  m1 date := (date_trunc('month', (now() at time zone 'Europe/Warsaw')) + interval '2 month - 1 day')::date;
  p record;
begin
  if exists (select 1 from public.lessons where kid_id::text like 'b0000000-%') then return; end if;
  for p in select * from (values
    ('b0000000-0000-4000-8000-000000000001'::uuid,'11111111-1111-4111-8111-111111111111'::uuid,'piano', 2,'16:00'::time,45,100),
    ('b0000000-0000-4000-8000-000000000001'::uuid,'11111111-1111-4111-8111-111111111111'::uuid,'piano', 4,'16:00'::time,45,100),
    ('b0000000-0000-4000-8000-000000000002'::uuid,'22222222-2222-4222-8222-222222222222'::uuid,'drums', 5,'17:00'::time,45,100),
    ('b0000000-0000-4000-8000-000000000003'::uuid,'33333333-3333-4333-8333-333333333333'::uuid,'vocal', 5,'17:30'::time,60,130),
    ('b0000000-0000-4000-8000-000000000004'::uuid,'11111111-1111-4111-8111-111111111111'::uuid,'guitar',3,'15:00'::time,30,70)
  ) as t(kid, teacher, instr, dow, st, dur, price)
  loop
    insert into public.lessons (kid_id, teacher_id, instrument, date, start, dur, price, paid)
    select p.kid, p.teacher, p.instr, d::date, p.st, p.dur, p.price,
           d::date < (now() at time zone 'Europe/Warsaw')::date
    from generate_series(m0, m1, interval '1 day') d
    where extract(dow from d)::int = p.dow;
  end loop;
  -- one unpaid past lesson so Marta has something overdue
  update public.lessons set paid = false
  where id = (select id from public.lessons where kid_id = 'b0000000-0000-4000-8000-000000000002'
              and date < (now() at time zone 'Europe/Warsaw')::date order by date desc limit 1);
  -- a payment record for the lessons already marked paid
  insert into public.payments (parent_id, date, items, total, method, invoice)
  select k.parent_id, m0, array_agg('les:' || l.id), sum(l.price), 'stripe_test', null
  from public.lessons l join public.kids k on k.id = l.kid_id
  where l.paid and k.id::text like 'b0000000-%'
  group by k.parent_id;
end $$;

-- group enrollments from this month
insert into public.enrollments (id, group_id, kid_id, from_month, since)
select v.id, g.id, v.kid, to_char(now() at time zone 'Europe/Warsaw','YYYY-MM'), date_trunc('month', now() at time zone 'Europe/Warsaw')::date
from (values
  ('c0000000-0000-4000-8000-000000000001'::uuid,'Ukulele od zera',   'b0000000-0000-4000-8000-000000000001'::uuid),
  ('c0000000-0000-4000-8000-000000000002'::uuid,'Wokal dzieci 7–10', 'b0000000-0000-4000-8000-000000000003'::uuid),
  ('c0000000-0000-4000-8000-000000000003'::uuid,'Wokal dzieci 7–10', 'b0000000-0000-4000-8000-000000000005'::uuid),
  ('c0000000-0000-4000-8000-000000000004'::uuid,'Gitara w parze',    'b0000000-0000-4000-8000-000000000004'::uuid)
) as v(id, gname, kid)
join public.groups g on g.name = v.gname
on conflict (id) do nothing;

commit;
