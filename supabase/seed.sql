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
