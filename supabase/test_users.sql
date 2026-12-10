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
