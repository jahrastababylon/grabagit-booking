"""Builds supabase/migrations/20261216000000_multi_studio.sql — one platform, many studios.

Every tenant row gets studio_id (default = the studio from the request header x-studio, else the default studio).
A restrictive RLS policy on every tenant table keeps each studio's data to itself. Roles, balance and consents
move to studio_members (one person can be a parent in one studio and a teacher in another).
All functions are re-created from their latest version with studio checks added."""
import re, glob, pathlib
R = pathlib.Path('/home/claude/grabagit-booking')
latest = {}
for f in sorted(glob.glob(str(R/'supabase/migrations/*.sql'))):
    if '20261216' in f: continue
    s = open(f).read()
    for m in re.finditer(r'create (?:or replace )?function public\.(\w+)\((.*?)\$\$;', s, re.S):
        latest[m.group(1)] = m.group(0)

G = '5a000000-0000-4000-8000-000000000001'
TENANT = ['settings','teachers','kids','groups','enrollments','lessons','session_overrides','absences','payments','paid_items',
          'checkouts','news','app_events','session_notes','room_bookings','subjects','locations','rooms','teacher_pay',
          'gcal_calendars','gcal_blocks','move_requests','move_items','notifications']

MANUAL = {}
MANUAL['is_admin'] = """create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from studio_members where user_id = auth.uid() and studio_id = current_studio()), false) $$;"""
MANUAL['is_staff'] = """create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('staff','admin') from studio_members where user_id = auth.uid() and studio_id = current_studio()), false) $$;"""
MANUAL['my_teacher'] = """create or replace function public.my_teacher() returns uuid language sql stable security definer set search_path = public as $$
  select teacher_id from studio_members where user_id = auth.uid() and studio_id = current_studio() and role = 'teacher' $$;"""
MANUAL['owns_kid'] = """create or replace function public.owns_kid(k uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from kids where id = k and parent_id = auth.uid() and studio_id = current_studio()) $$;"""
MANUAL['can_see_lesson'] = """create or replace function public.can_see_lesson(p_lesson uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from lessons l where l.id = p_lesson and l.studio_id = current_studio()
    and (owns_kid(l.kid_id) or is_staff() or (my_teacher() is not null and l.teacher_id = my_teacher()))) $$;"""
MANUAL['handle_new_user'] = """create or replace function public.handle_new_user() returns trigger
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
end $$;"""
MANUAL['set_role'] = """create or replace function public.set_role(p_email text, p_role text)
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
end $$;"""
aca = latest['admin_create_user']
aca = aca.replace("if exists (select 1 from auth.users where lower(email) = em) then raise exception 'User already registered'; end if;",
  """if p_teacher is not null and not exists (select 1 from teachers where id = p_teacher and studio_id = current_studio()) then raise exception 'not found'; end if;
  select id into uid from auth.users where lower(email) = em;
  if uid is not null then          -- already has an account (e.g. teaches in another studio): add to this studio
    insert into studio_members (studio_id, user_id, role, teacher_id, rodo_at) values (current_studio(), uid, p_role, case when p_role = 'teacher' then p_teacher end, now())
    on conflict (studio_id, user_id) do update set role = p_role, teacher_id = case when p_role = 'teacher' then p_teacher end;
    return uid;
  end if;
  uid := gen_random_uuid();""")
aca = aca.replace("jsonb_build_object('name', p_name, 'lang', 'pl', 'rodo', '1')", "jsonb_build_object('name', p_name, 'lang', 'pl', 'rodo', '1', 'studio', (select slug from studios where id = current_studio()))")
aca = aca.replace("update profiles set role = p_role, teacher_id = case when p_role = 'teacher' then p_teacher end, name = coalesce(nullif(p_name,''), name) where id = uid;",
  "update studio_members set role = p_role, teacher_id = case when p_role = 'teacher' then p_teacher end where user_id = uid and studio_id = current_studio();\n  update profiles set name = coalesce(nullif(p_name,''), name) where id = uid;")
assert 'studio_members' in aca and "'studio'" in aca
MANUAL['admin_create_user'] = aca
MANUAL['admin_set_password'] = latest['admin_set_password'].replace(
  "if (select role from profiles where id = p_user) = 'parent' then raise exception 'parents reset their own password'; end if;",
  "if coalesce((select role from studio_members where user_id = p_user and studio_id = current_studio()), 'parent') = 'parent' then raise exception 'parents reset their own password'; end if;\n  if exists (select 1 from studio_members where user_id = p_user and studio_id <> current_studio()) then raise exception 'this account is used in another studio: the person resets the password'; end if;")
MANUAL['staff_people'] = """create or replace function public.staff_people()
returns table (id uuid, role text, name text, phone text, email text, lang text, created_at timestamptz, teacher_id uuid, rodo_at timestamptz, photo_consent boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'studio staff only'; end if;
  return query select p.id, m.role, p.name, p.phone, p.email, p.lang, m.created_at, m.teacher_id, m.rodo_at, m.photo_consent
               from studio_members m join profiles p on p.id = m.user_id where m.studio_id = current_studio();
end $$;"""
MANUAL['log_payment'] = latest['log_payment'].replace("insert into app_events (user_id, name, props, app)", "insert into app_events (studio_id, user_id, name, props, app)").replace("values (new.parent_id, 'payment_recorded',", "values (new.studio_id, new.parent_id, 'payment_recorded',")
MANUAL['finalize_checkout'] = """create or replace function public.finalize_checkout(p_checkout uuid, p_method text, p_ref text)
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
end $$;"""
MANUAL['mark_items_paid'] = """create or replace function public.mark_items_paid(p_keys text[], p_parent uuid, p_payment uuid)
returns void language plpgsql security definer set search_path = public as $$
declare k text; sid uuid := (select studio_id from payments where id = p_payment);
begin
  foreach k in array p_keys loop
    if k like 'les:%' then update lessons set paid = true where id = split_part(k, ':', 2)::uuid and studio_id = sid;
    elsif k like 'room:%' then update room_bookings set paid = true where id = split_part(k, ':', 2)::uuid and studio_id = sid;
    else insert into paid_items (studio_id, key, parent_id, payment_id) values (sid, k, p_parent, p_payment) on conflict (key) do nothing;
    end if;
  end loop;
end $$;"""
MANUAL['checkout_create'] = latest['checkout_create'].replace("select least(credit, sub) into cr from profiles where id = uid;",
  "select least(coalesce((select credit from studio_members where user_id = uid and studio_id = current_studio()), 0), sub) into cr;")
MANUAL['group_counts'] = latest['group_counts'].replace("and auth.uid() is not null", "and auth.uid() is not null and e.studio_id = current_studio()")
MANUAL['record_payment'] = latest['record_payment'].replace("if not exists (select 1 from profiles where id = p_parent) then raise exception 'not found'; end if;",
  "if not exists (select 1 from studio_members where user_id = p_parent and studio_id = current_studio()) then raise exception 'not found'; end if;")
MANUAL['teacher_data'] = latest['teacher_data'].replace(
  "'photo_consent',p.photo_consent))\n                         from profiles p where p.id in",
  "'photo_consent',(select m.photo_consent from studio_members m where m.user_id = p.id and m.studio_id = current_studio())))\n                         from profiles p where p.id in")
assert 'studio_members' in MANUAL['teacher_data']

# group classes of one studio (null = the studio of the request; service calls pass the studio explicitly)
MANUAL['group_sessions_on'] = """create function public.group_sessions_on(d date, p_studio uuid default null)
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
$$;"""
rb = latest['room_busy']
rb = rb.replace("from room_bookings r where r.status <> 'cancelled'", "from room_bookings r where r.studio_id = current_studio() and r.status <> 'cancelled'")
rb = rb.replace("from lessons l where l.room_id is not null and", "from lessons l where l.studio_id = current_studio() and l.room_id is not null and")
rb = rb.replace("join lessons l on l.id = mi.lesson_id where mi.new_room is not null", "join lessons l on l.id = mi.lesson_id where mi.studio_id = current_studio() and mi.new_room is not null")
rb = rb.replace("from gcal_blocks b where b.room_id is not null", "from gcal_blocks b where b.studio_id = current_studio() and b.room_id is not null")
assert rb.count('current_studio()') == 4; MANUAL['room_busy'] = rb
bs = latest['busy_slots']
bs = bs.replace("from lessons l where l.status <> 'cancelled' and l.date between", "from lessons l where l.studio_id = current_studio() and l.status <> 'cancelled' and l.date between")
bs = bs.replace("where mi.new_date between p_from and p_to", "where mi.studio_id = current_studio() and mi.new_date between p_from and p_to")
bs = bs.replace("from gcal_blocks b where b.teacher_id is not null", "from gcal_blocks b where b.studio_id = current_studio() and b.teacher_id is not null")
assert bs.count('current_studio()') == 3; MANUAL['busy_slots'] = bs

# triggers: write the studio of the source row explicitly (they may run in a service context)
MANUAL['notify_lesson_cancel'] = latest['notify_lesson_cancel'].replace("insert into notifications (user_id, kind, ref)\n    select k.parent_id,", "insert into notifications (studio_id, user_id, kind, ref)\n    select new.studio_id, k.parent_id,")
MANUAL['notify_session_cancel'] = latest['notify_session_cancel'].replace("insert into notifications (user_id, kind, ref)\n    select distinct k.parent_id,", "insert into notifications (studio_id, user_id, kind, ref)\n    select distinct new.studio_id, k.parent_id,")
MANUAL['notify_move'] = latest['notify_move'].replace("insert into notifications (user_id, kind, ref)\n    select k.parent_id,", "insert into notifications (studio_id, user_id, kind, ref)\n    select new.studio_id, k.parent_id,")
for n in ['notify_lesson_cancel','notify_session_cancel','notify_move','log_payment']: assert 'studio_id' in MANUAL[n], n
np = latest['notify_pending']
np = np.replace("returns table (id uuid, user_id uuid, email text, name text, lang text, kind text, created_at timestamptz, details jsonb)",
                "returns table (id uuid, user_id uuid, email text, name text, lang text, kind text, created_at timestamptz, details jsonb, studio jsonb)")
np = np.replace("    end\n  from notifications n", "    end,\n    (select jsonb_build_object('slug', s.slug, 'name', s.name, 'logo', s.logo_url, 'brand', s.brand, 'accent', s.accent, 'email', s.email, 'phone', s.phone) from studios s where s.id = n.studio_id)\n  from notifications n")
np = np.replace("where n.sent_at is null and n.channel = 'email' and n.tries < 5 and p.notify_email", "where n.sent_at is null and n.channel = 'email' and n.tries < 5 and p.notify_email and n.studio_id is not null")
assert 'jsonb_build_object(\'slug\'' in np; MANUAL['notify_pending'] = np
gd = latest['gcal_desired']
gd = gd.replace("from generate_series(p_from, p_to, interval '1 day') d cross join lateral group_sessions_on(d::date) gs",
                "from studios st cross join generate_series(p_from, p_to, interval '1 day') d cross join lateral group_sessions_on(d::date, st.id) gs")
assert 'st.id' in gd; MANUAL['gcal_desired'] = gd
gs_ = latest['gcal_set_blocks']
gs_ = gs_.replace("insert into gcal_blocks (calendar_id, event_id, room_id, teacher_id, starts_at, ends_at, title)\n  select p_calendar,",
                  "insert into gcal_blocks (studio_id, calendar_id, event_id, room_id, teacher_id, starts_at, ends_at, title)\n  select c.studio_id, p_calendar,")
assert 'c.studio_id' in gs_; MANUAL['gcal_set_blocks'] = gs_
MANUAL['protect_profile'] = latest['protect_profile']
MANUAL['set_session_note'] = latest['set_session_note'].replace(
  "if not (is_staff() or exists (select 1 from groups g where g.id::text = split_part(p_session,'@',1) and g.teacher_id = my_teacher())) then",
  "if not exists (select 1 from groups g where g.id::text = split_part(p_session,'@',1) and g.studio_id = current_studio() and (is_staff() or g.teacher_id = my_teacher())) then")
assert 'g.studio_id' in MANUAL['set_session_note']
MANUAL['staff_lessons'] = latest['staff_lessons'].replace("from lessons l where l.date between p_from and p_to;", "from lessons l where l.studio_id = current_studio() and l.date between p_from and p_to;")
assert 'l.studio_id' in MANUAL['staff_lessons']
cp = latest['charge_price']
for a, b in [("where l.id = parts[2]::uuid and k.parent_id = p_parent", "where l.id = parts[2]::uuid and l.studio_id = current_studio() and k.parent_id = p_parent"),
             ("where e.id = parts[2]::uuid and k.parent_id = p_parent", "where e.id = parts[2]::uuid and e.studio_id = current_studio() and k.parent_id = p_parent"),
             ("where e.group_id = gid and e.kid_id = parts[3]::uuid", "where e.group_id = gid and e.studio_id = current_studio() and e.kid_id = parts[3]::uuid"),
             ("where r.id = parts[2]::uuid and r.user_id = p_parent", "where r.id = parts[2]::uuid and r.studio_id = current_studio() and r.user_id = p_parent")]:
    assert cp.count(a) == 1, a; cp = cp.replace(a, b)
MANUAL['charge_price'] = cp
for n in ['mins','month_of','local_now','gcal_calendar_list','notify_mark','protect_kid_docs','blocked','void_requests','teacher_loc','slot_ok','slot_free','pick_room','move_lesson']:
    if n in latest: MANUAL.setdefault(n, None)   # unchanged (ids are unique per studio) or gone

ID = r"(?:[A-Za-z_][\w.]*(?:::uuid)?(?![\w.(\[])|split_part\([^()]*\)::uuid|\(n\.ref->>'\w+'\)::uuid)"
TBL = r'(lessons|room_bookings|move_requests|kids|groups|enrollments|payments|checkouts|teachers|rooms|locations|session_overrides)'
def scope(body):
    body = body.replace("from settings where id = 1", "from settings where studio_id = current_studio()")
    body = re.sub(r"update profiles set credit = credit ([+-]) (.+?) where id = ([\w.]+)",
                  r"update studio_members set credit = credit \1 \2 where user_id = \3 and studio_id = current_studio()", body)
    body = re.sub(r"(from %s where id = %s)" % (TBL, ID), r"\1 and studio_id = current_studio()", body)
    body = re.sub(r"(from %s (\w) where \3\.id = %s)" % (TBL, ID), lambda m: m.group(1) + f" and {m.group(3)}.studio_id = current_studio()", body)
    body = re.sub(r"(update %s set .*? where id = %s)" % (TBL, ID), r"\1 and studio_id = current_studio()", body)
    return body

out = []
changed, untouched = [], []
order = sorted(latest.items(), key=lambda kv: (kv[0] not in ('group_sessions_on','is_admin','is_staff','my_teacher','owns_kid'), kv[0]))
for name, body in order:
    if name in MANUAL:
        if MANUAL[name] is None: untouched.append(name); continue
        b = MANUAL[name] if name in ('finalize_checkout','mark_items_paid','gcal_desired','gcal_set_blocks','notify_pending','notify_lesson_cancel','notify_session_cancel','notify_move') else scope(MANUAL[name])
        out.append(b); changed.append(name + '*'); continue
    nb = scope(body)
    if nb != body: out.append(nb); changed.append(name)
    else: untouched.append(name)
# a few functions use the settings row of the studio through a declared variable
for i, b in enumerate(out):
    assert 'from settings where id = 1' not in b, b[:80]
    assert 'update profiles set credit' not in b, b[:80]

tenant_sql = []
for t in TENANT:
    tenant_sql.append(f"""alter table public.{t} add column if not exists studio_id uuid references public.studios(id) on delete cascade;
update public.{t} set studio_id = '{G}' where studio_id is null;
alter table public.{t} alter column studio_id set default public.current_studio();
alter table public.{t} alter column studio_id set not null;
create index if not exists {t}_studio_idx on public.{t} (studio_id);
drop policy if exists tenant on public.{t};
create policy tenant on public.{t} as restrictive for all to anon, authenticated using (studio_id = public.current_studio()) with check (studio_id = public.current_studio());""")

SQL = f"""-- GRAB STUDIO platform · v7: many studios on one platform
-- Each studio has its own data, back office, branding and link (…/?s=<slug>). GRAB is the first studio ('grab').
-- The browser sends the studio in the x-studio header; every tenant table is filtered by it in the database.
-- Re-runnable.
begin;

create table if not exists public.studios (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{{1,30}}$'),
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
values ('{G}', 'grab', 'GRAB STUDIO', 'Muzyka i plastyka · Kraków', 'grabagitstudio@gmail.com', '+48 667 932 476', 'https://grabagitstudio.pl/', 'https://grabagitstudio.pl/')
on conflict (id) do nothing;
create table if not exists public.platform (id int primary key default 1 check (id = 1), default_studio uuid references public.studios(id));
insert into public.platform (id, default_studio) values (1, '{G}') on conflict (id) do nothing;
create table if not exists public.platform_admins (user_id uuid primary key references auth.users(id) on delete cascade);

-- the studio of this request: x-studio header (slug), otherwise the default studio
create or replace function public.current_studio() returns uuid language sql stable security definer set search_path = public as $$
  select case when h.slug is null then (select default_studio from platform where id = 1)
              else (select s.id from studios s where s.slug = h.slug and s.active) end
  from (select nullif(btrim(coalesce(nullif(current_setting('request.headers', true), ''), '{{}}')::json->>'x-studio'), '') as slug) h $$;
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
select '{G}', id, role, teacher_id, credit, rodo_at, photo_consent, created_at from public.profiles
on conflict (studio_id, user_id) do nothing;

{chr(10).join(tenant_sql)}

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
{chr(10).join(out)}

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
  if p_slug !~ '^[a-z0-9][a-z0-9-]{{1,30}}$' then raise exception 'bad slug'; end if;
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
            '{{"provider":"email","providers":["email"]}}', jsonb_build_object('name', p_name, 'lang', 'pl', 'rodo', '1', 'studio', p_slug), now(), now(), '', '', '', '');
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
"""
SQL = SQL.replace('\ncreate function public.', '\ncreate or replace function public.')
SQL = SQL.replace('join subjects s on s.id = l.instrument', 'join subjects s on s.id = l.instrument and s.studio_id = l.studio_id')
(R/'supabase/migrations/20261216000000_multi_studio.sql').write_text(SQL)
print('changed:', ' '.join(changed))
print('untouched:', ' '.join(untouched))
