"""v5: addresses & rooms, subjects, series with this/following, move requests, rehearsal rooms,
Google blocks, paper consents, teacher pay, payments recorded by the studio."""
import psycopg2, json, sys, datetime as dt
from zoneinfo import ZoneInfo
conn = psycopg2.connect(host='/tmp/pg', port=5544, user='postgres', dbname='gag'); conn.autocommit = True
ADM, PA, PB, ST = [f'e000000{i}-0000-4000-8000-000000000000' for i in (1, 2, 3, 4)]
ANNA, ED, SOF = '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333'
FR, GE = 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002'
R1, RP, G1 = 'b1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000003'
ok = bad = 0
def q(sql, a=(), who=None):
    with conn.cursor() as c:
        c.execute("reset role; select set_config('request.jwt.claim.sub', '', false)")
        if who: c.execute("set role authenticated; select set_config('request.jwt.claim.sub', %s, false)", (who,))
        try:
            c.execute(sql, a)
            try: return c.fetchall()
            except psycopg2.ProgrammingError: return None
        finally: c.execute("reset role; select set_config('request.jwt.claim.sub', '', false)")
def check(n, c):
    global ok, bad
    print(('  ok   ' if c else '  FAIL ') + n); ok += bool(c); bad += (not c)
def raises(n, sql, a=(), who=None, text=''):
    try: q(sql, a, who); check(n + ' (should be refused)', False)
    except psycopg2.Error as e: m = str(e).split('\n')[0]; check(f'{n} -> refused: {m[:70]}', text in m)
one = lambda sql, a=(), who=None: q(sql, a, who)[0][0]

for u, e in [(ADM, 'adm@x.pl'), (PA, 'pa@x.pl'), (PB, 'pb@x.pl'), (ST, 'st@x.pl')]:
    q("insert into auth.users (id,email,raw_user_meta_data) values (%s,%s,'{}')", (u, e))
q("update profiles set role='admin' where id=%s", (ADM,)); q("select set_role('st@x.pl','staff')", who=ADM)
now = dt.datetime.now(ZoneInfo('Europe/Warsaw')).date()
def nxt(dow, after=3):          # dow: 0 = Sunday
    d = now + dt.timedelta(days=after)
    while (d.isoweekday() % 7) != dow: d += dt.timedelta(days=1)
    return d
TUE, WED, THU, SAT = nxt(2), nxt(3), nxt(4), nxt(6)
W = lambda d, n: d + dt.timedelta(days=7 * n)

print('subjects, addresses, rooms')
check('6 music subjects + art subject (off) seeded', one("select count(*) from subjects") == 7 and one("select active from subjects where id='drawing'") is False)
raises('parent adds a subject', "insert into subjects (id,name_pl) values ('flute','Flet')", who=PA, text='row-level security')
q("insert into subjects (id,name_pl,kind) values ('ceramics','Ceramika','art')", who=ADM)
check('admin adds a subject (art school)', one("select kind from subjects where id='ceramics'") == 'art')
check('2 addresses, 3 rooms seeded', one("select count(*) from locations") == 2 and one("select count(*) from rooms") == 3)
raises('parent adds a room', "insert into rooms (location_id,name) values (%s,'X')", (FR,), who=PA, text='row-level security')
q("insert into rooms (location_id,name,color) values (%s,'Sala 2','#aa3366')", (GE,), who=ADM)
check('admin adds a room with a colour', one("select color from rooms where name='Sala 2'") == '#aa3366')
check('everyone can read rooms (rehearsal tab)', one("select count(*) from rooms", who=PB) == 4)
check('old hours moved to the first address', one("select loc_hours ? %s from teachers where id=%s", (FR, ANNA)))

print('\nteacher hours per address')
hrs = lambda m: json.dumps(m)
q("update teachers set loc_hours=%s where id=%s", (hrs({FR: {'2': [14, 20], '3': [14, 20]}, GE: {'4': [10, 14]}}), ANNA), who=ADM)
q("update teachers set loc_hours=%s, instr=array['drums','guitar'] where id=%s", (hrs({FR: {'2': [14, 20]}}), ED), who=ADM)
q("update teachers set loc_hours=%s where id=%s", (hrs({FR: {'2': [14, 20]}}), SOF), who=ADM)
kA = one("insert into kids (parent_id,name,instrument) values (%s,'Zoe','piano') returning id", (PA,), who=PA)
kB = one("insert into kids (parent_id,name,instrument) values (%s,'Tom','guitar') returning id", (PB,), who=PB)
kC = one("insert into kids (parent_id,name,instrument) values (%s,'Ida','vocal') returning id", (PB,), who=PB)
r = one("select book_lessons(%s,%s,'piano',45,'11:00',%s)", (kA, ANNA, [THU]), who=PA)
check(f'Thursday 11:00 is at Św. Gertrudy -> room there ({r["made"]})', one("select r.location_id::text from lessons l join rooms r on r.id=l.room_id where l.kid_id=%s and l.date=%s", (kA, THU)) == GE)
r = one("select book_lessons(%s,%s,'piano',45,'15:00',%s)", (kA, ANNA, [THU]), who=PA)
check('Thursday 15:00: Anna does not work then -> skipped', r['made'] == 0)

print('\nseries and rooms')
r = one("select book_lessons(%s,%s,'piano',45,'15:00',%s)", (kA, ANNA, [TUE, W(TUE, 1), W(TUE, 2)]), who=PA)
L = [x[0] for x in q("select id from lessons where kid_id=%s and start='15:00' order by date", (kA,))]
check(f'3 weekly lessons booked as one series ({r["made"]})', r['made'] == 3 and one("select count(distinct series_id) from lessons where id = any(%s::uuid[])", (L,)) == 1)
check('they got Sala 1 (first room by order)', one("select bool_and(room_id=%s) from lessons where id = any(%s::uuid[])", (R1, L)))
q("select book_lessons(%s,%s,'guitar',45,'15:00',%s)", (kB, ED, [TUE]), who=PB)
check('Ed at the same time gets the other free room', one("select room_id::text from lessons where kid_id=%s", (kB,)) == RP)
r = one("select book_lessons(%s,%s,'vocal',45,'15:00',%s)", (kC, SOF, [TUE]), who=PB)
check('third teacher at the same time: no free room at the address -> skipped', r['made'] == 0)
raises('parent picks a room', "select book_lessons(%s,%s,'vocal',45,'17:00',%s,false,%s)", (kC, SOF, [TUE], R1), who=PB, text='only the studio')
r = one("select book_lessons(%s,%s,'vocal',45,'17:00',%s,false,%s)", (kC, SOF, [TUE], G1), who=ADM)
check('studio picks a room at another address -> skipped', r['made'] == 0)
r = one("select book_lessons(%s,%s,'vocal',45,'17:00',%s,false,%s)", (kC, SOF, [TUE], RP), who=ADM)
check('studio picks a free room at the right address', r['made'] == 1 and one("select room_id::text from lessons where kid_id=%s and start='17:00'", (kC,)) == RP)
raises('old direct move is gone', "select move_lesson(%s,%s,'16:00',%s)", (L[0], WED, ANNA), who=PA, text='does not exist')

print('\nmove requests (this and following)')
rq = one("select request_move(%s,'following',%s,'16:00',null,null,'Zmiana planu w szkole')", (L[1], WED + dt.timedelta(days=7)), who=PA)
check(f'parent asks to move lesson 2 and the following: pending, {rq["count"]} lessons', rq['applied'] is False and rq['count'] == 2)
check('lessons stay at the old time until confirmed', one("select count(*) from lessons where id = any(%s::uuid[]) and start='15:00'", (L,)) == 3)
r = one("select book_lessons(%s,%s,'guitar',45,'16:00',%s)", (kB, ANNA, [W(WED, 1)]), who=PB) if False else None
q("update teachers set instr=array['piano','violin','guitar','ukulele'] where id=%s", (ANNA,), who=ADM)
r = one("select book_lessons(%s,%s,'guitar',45,'16:00',%s)", (kB, ANNA, [W(WED, 1)]), who=PB)
check('the requested new time is held for the family (others cannot take it)', r['made'] == 0)
check('busy times show the hold to other families', one("select count(*) from busy_slots(%s,%s) where date=%s and start='16:00'", (now, W(now, 5), W(WED, 1)), who=PB) >= 1)
raises('other family decides', "select decide_move(%s,true)", (rq['request'],), who=PB, text='not found')
raises('family accepts its own request', "select decide_move(%s,true)", (rq['request'],), who=PA, text='not allowed')
t_anna = one("select admin_create_user('anna.t@x.pl','Nauka-2026!','Anna','teacher',%s)", (ANNA,), who=ADM)
check('teacher sees the request', one("select count(*) from move_requests where id=%s", (rq['request'],), who=t_anna) == 1)
check('teacher accepts', one("select decide_move(%s,true,'OK')", (rq['request'],), who=t_anna) == 'accepted')
rows = q("select date, start from lessons where id = any(%s::uuid[]) order by date", (L,))
check(f'lesson 1 unchanged, 2 and 3 moved to Wed 16:00', rows[0] == (TUE, dt.time(15, 0)) and rows[1] == (W(WED, 1), dt.time(16, 0)) and rows[2] == (W(WED, 2), dt.time(16, 0)))
rq2 = one("select request_move(%s,'one',%s,'18:00',null,null,'Nauczycielka chora')", (L[0], TUE), who=ST)
check('studio proposes a new time: pending for the family', rq2['applied'] is False and one("select by_role from move_requests where id=%s", (rq2['request'],)) == 'studio')
raises('staff accepts its own proposal', "select decide_move(%s,true)", (rq2['request'],), who=ST, text='not allowed')
check('family declines with a message', one("select decide_move(%s,false,'Nie pasuje nam')", (rq2['request'],), who=PA) == 'declined')
check('lesson stays', one("select start from lessons where id=%s", (L[0],)) == dt.time(15, 0))
sala2 = one("select id from rooms where name='Sala 2'")
r = one("select request_move(%s,'one',%s,'15:00',%s)", (L[0], TUE, R1), who=ST)
check('studio changes only the room (same address): applied at once', r['applied'] is True)
raises('room at another address', "select request_move(%s,'one',%s,'15:00',%s)", (L[0], TUE, G1), who=ST, text='another address')
r = one("select request_move(%s,'one',%s,'19:00',null,null,null,true)", (L[0], TUE), who=ADM)
check('admin moves without asking (override)', r['applied'] is True and one("select start from lessons where id=%s", (L[0],)) == dt.time(19, 0))
raises('staff cannot skip the confirmation', "select request_move(%s,'one',%s,'18:00',null,null,null,true)", (L[0], TUE), who=ST, text='admins only')
soon = one("insert into lessons (kid_id,teacher_id,instrument,date,start,dur,price) values (%s,%s,'piano',%s,'23:30',30,70) returning id", (kA, ANNA, now))
raises('family asks to move a lesson <24h ahead', "select request_move(%s,'one',%s,'15:00')", (soon, TUE), who=PA, text='too late')
rq3 = one("select request_move(%s,'one',%s,'17:00')", (L[1], W(WED, 1)), who=PA)
check('a new request on the same lesson replaces nothing until cancelled', one("select status from move_requests where id=%s", (rq3['request'],)) == 'pending')

print('\ncancel this / this and following')
q("select cancel_lesson(%s,'Przerwa świąteczna','following')", (L[1],), who=PA)
rows = q("select status, cancel_note from lessons where id = any(%s::uuid[]) order by date", (L,))
check('lesson 1 still booked, 2 and 3 cancelled with the message', rows[0][0] == 'booked' and rows[1] == ('cancelled', 'Przerwa świąteczna') and rows[2] == ('cancelled', 'Przerwa świąteczna'))
check('pending request on a cancelled lesson is closed', one("select status from move_requests where id=%s", (rq3['request'],)) == 'void')

print('\nrehearsal rooms')
q("update rooms set price_small=30, price_group=55, capacity=6 where id=%s", (RP,), who=ADM)
b1 = one("select book_room(%s,%s,'10:00',2,2,'Duet')", (RP, SAT), who=PB)
check('1–2 people: small price per hour', q("select price, people from room_bookings where id=%s", (b1,))[0] == (60, 2))
b2 = one("select book_room(%s,%s,'13:00',2,4,'Band')", (RP, SAT), who=PA)
check('band (3+): group price per hour', one("select price from room_bookings where id=%s", (b2,)) == 110)
check('any room can be rented (lesson room too)', one("select book_room(%s,%s,'16:00',1,1,'')", (R1, SAT), who=PA) is not None)
q("update rooms set active=false where id=%s", (G1,), who=ADM)
raises('hidden room cannot be rented', "select book_room(%s,%s,'16:00',1,1,'')", (G1, SAT), who=PA, text='not available')
q("update rooms set active=true where id=%s", (G1,), who=ADM)
raises('more people than the room holds', "select book_room(%s,%s,'16:00',1,9,'')", (RP, SAT), who=PA, text='too many')
raises('rehearsal over a lesson in that room', "select book_room(%s,%s,'15:00',1,1,'')", (RP, TUE), who=PA, text='slot taken')
check('room busy times (no names) for the rehearsal tab', one("select count(*) from room_busy(%s,%s) where room_id=%s", (now, W(now, 3), RP), who=PB) >= 3)
check('rehearsal booking is payable like before', one("select charge_price(%s,%s)", (f'room:{b1}', PB)) == 60)

print('\nGoogle Calendar')
q("insert into gcal_calendars values ('room',%s,'sala1@group.calendar.google.com'),('teacher',%s,'anna@group.calendar.google.com')", (R1, ANNA))
check('parents cannot read calendar ids', one("select count(*) from gcal_calendars", who=PA) == 0)
raises('parent calls the sync function', "select * from gcal_desired(%s,%s)", (now, W(now, 4)), who=PA, text='permission denied')
ev = q("select key, summary from gcal_desired(%s,%s) where calendar_id='anna@group.calendar.google.com'", (now, W(now, 4)))
check(f'lessons of Anna go to her calendar ({len(ev)})', any(k.startswith('les:') for k, _ in ev))
ev = q("select key from gcal_desired(%s,%s) where calendar_id='sala1@group.calendar.google.com'", (now, W(now, 4)))
check('lessons in Sala 1 go to the room calendar', len(ev) >= 1)
blk = json.dumps([{'id': 'g1', 'start': f'{W(TUE, 1)}T14:00:00+01:00', 'end': f'{W(TUE, 1)}T17:00:00+01:00', 'title': 'Serwis pianina'}])
n = one("select gcal_set_blocks('sala1@group.calendar.google.com', now(), now() + interval '60 days', %s::jsonb)", (blk,))
check('blocks from Google stored for the room', n == 1)
q("select book_lessons(%s,%s,'piano',45,'15:00',%s)", (kA, ANNA, [W(TUE, 1)]), who=PA)
check('booking during a Google block in Sala 1 goes to another room', one("select room_id::text from lessons where kid_id=%s and date=%s and status='booked'", (kA, W(TUE, 1))) != R1)
blk = json.dumps([{'id': 'g2', 'start': f'{W(TUE, 2)}T14:00:00+01:00', 'end': f'{W(TUE, 2)}T20:00:00+01:00', 'title': 'Urlop'}])
one("select gcal_set_blocks('anna@group.calendar.google.com', now(), now() + interval '60 days', %s::jsonb)", (blk,))
r = one("select book_lessons(%s,%s,'piano',45,'16:00',%s)", (kA, ANNA, [W(TUE, 2)]), who=PA)
check('Google block in the teacher calendar: slot skipped', r['made'] == 0)
check('teacher sees own blocks, parents do not', one("select count(*) from gcal_blocks", who=t_anna) == 1 and one("select count(*) from gcal_blocks", who=PA) == 0)
one("select gcal_set_blocks('anna@group.calendar.google.com', now(), now() + interval '60 days', '[]'::jsonb)")
check('block removed in Google -> removed here', one("select count(*) from gcal_blocks where teacher_id=%s", (ANNA,)) == 0)

print('\npaper documents per student')
q("update kids set doc_image=true, doc_regulamin=true where id=%s", (kA,), who=PA)
check('family cannot tick paper documents', one("select doc_image or doc_regulamin from kids where id=%s", (kA,)) is False)
q("update kids set doc_image=true where id=%s", (kA,), who=ST)
check('staff cannot tick them either', one("select doc_image from kids where id=%s", (kA,)) is False)
q("update kids set doc_image=true, doc_regulamin=true where id=%s", (kA,), who=ADM)
check('admin ticks both', one("select doc_image and doc_regulamin from kids where id=%s", (kA,)))
q("update kids set name='Zoe K.' where id=%s", (kA,), who=PA)
check('family edits the name, ticks stay', one("select doc_image and doc_regulamin and name='Zoe K.' from kids where id=%s", (kA,)))
td = one("select teacher_data(%s,%s)", (now, W(now, 6)), who=t_anna)
check('teacher sees image consent of own students', any(k.get('doc_image') is True for k in td['kids']))

print('\nteacher pay')
q("insert into teacher_pay values (%s,60,40)", (ANNA,), who=ADM)
check('admin sets pay %', one("select pay_indiv from teacher_pay where teacher_id=%s", (ANNA,)) == 60)
check('staff and teachers cannot read pay', one("select count(*) from teacher_pay", who=ST) == 0 and one("select count(*) from teacher_pay", who=t_anna) == 0)

print('\npayments recorded in the panel')
lid = one("select id from lessons where kid_id=%s and status='booked' and not paid order by date limit 1", (kA,))
pr = one("select price from lessons where id=%s", (lid,))
pid = one("select record_payment(%s,%s,'transfer',%s,'Przelew 12.12')", (PA, [f'les:{lid}'], pr + 50), who=ADM)
check('transfer recorded, lesson paid, extra goes to balance', one("select paid from lessons where id=%s", (lid,)) and one("select credit from studio_members where user_id=%s", (PA,)) == 50
      and one("select method||'|'||note from payments where id=%s", (pid,)) == 'transfer|Przelew 12.12')
raises('amount lower than items', "select record_payment(%s,%s,'cash',1)", (PA, [f'room:{b2}']), who=ADM, text='lower')
raises('staff records a payment', "select record_payment(%s,'{}','cash',100)", (PA,), who=ST, text='admins only')
q("select record_payment(%s,'{}','card',100,'Doładowanie')", (PA,), who=ADM)
check('top-up without items adds to balance', one("select credit from studio_members where user_id=%s", (PA,)) == 150)
check('old cash button still works', one("select cash_payment(%s,%s)", (PA, [f'room:{b2}']), who=ADM) is not None)

print(f'\n{ok} passed, {bad} failed'); sys.exit(1 if bad else 0)
