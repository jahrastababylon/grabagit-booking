"""v3: trial lesson, teacher accounts & cabinet, rehearsal room, consents."""
import psycopg2, json, sys, datetime as dt
from zoneinfo import ZoneInfo
conn = psycopg2.connect(host='/tmp/pg', port=5544, user='postgres', dbname='gag'); conn.autocommit = True
ADM, PA, PB = 'e0000001-0000-4000-8000-000000000000', 'e0000002-0000-4000-8000-000000000000', 'e0000003-0000-4000-8000-000000000000'
ANNA, ED = '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'
ok = bad = 0
def q(sql, a=(), who=None):
    with conn.cursor() as c:
        c.execute('reset role')
        if who: c.execute("set role authenticated; select set_config('request.jwt.claim.sub', %s, false)", (who,))
        c.execute(sql, a)
        try: return c.fetchall()
        except psycopg2.ProgrammingError: return None
        finally: c.execute('reset role')
def check(n, c):
    global ok, bad
    print(('  ok   ' if c else '  FAIL ') + n); ok += c; bad += (not c)
def raises(n, sql, a=(), who=None, text=''):
    try: q(sql, a, who); check(n + ' (should be refused)', False)
    except psycopg2.Error as e: m = str(e).split('\n')[0]; check(f'{n} -> refused: {m[:64]}', text in m)

q("insert into auth.users (id,email,raw_user_meta_data) values (%s,'adm@x.pl','{}')", (ADM,)); q("update profiles set role='admin' where id=%s", (ADM,))
print('consents at signup')
q("insert into auth.users (id,email,raw_user_meta_data) values (%s,'pa@x.pl',%s)", (PA, json.dumps({'name': 'Ala Rodzic', 'rodo': '1', 'photo': '1'})))
q("insert into auth.users (id,email,raw_user_meta_data) values (%s,'pb@x.pl',%s)", (PB, json.dumps({'name': 'Bob', 'rodo': '1', 'photo': '0'})))
r = q("select rodo_at is not null, photo_consent from profiles where id=%s", (PA,))[0]
check(f'RODO + photo consent stored from signup: {r}', r == (True, True))
check('photo consent "no" stored', q("select photo_consent from profiles where id=%s", (PB,))[0][0] is False)
q("update profiles set photo_consent=true where id=%s", (PB,), who=PB)
check('parent changes own photo consent', q("select photo_consent from profiles where id=%s", (PB,))[0][0] is True)
q("update profiles set teacher_id=%s where id=%s", (ANNA, PB), who=PB)
check('parent cannot link herself to a teacher', q("select teacher_id from profiles where id=%s", (PB,))[0][0] is None)

now = dt.datetime.now(ZoneInfo('Europe/Warsaw'))
def nd(dow, min_days=3):
    d = now.date() + dt.timedelta(days=min_days)
    while d.isoweekday() % 7 != dow: d += dt.timedelta(days=1)
    return d
mon = nd(1)
print('\ntrial lesson')
k = q("insert into kids (parent_id,name,instrument) values (%s,'Zoe','piano') returning id", (PA,), who=PA)[0][0]
r = q("select book_lessons(%s,%s,'piano',45,'15:00',%s,true)", (k, ANNA, [mon, mon + dt.timedelta(7)]), who=PA)[0][0]
rows = q("select price, trial, paid from lessons where kid_id=%s order by date", (k,))
check(f'first lesson free, second paid: {rows}', rows == [(0, True, True), (100, False, False)])
raises('second trial for the same student', "select book_lessons(%s,%s,'piano',45,'18:00',%s,true)", (k, ANNA, [mon + dt.timedelta(14)]), who=PA, text='new student')
tid = q("select id from lessons where kid_id=%s and trial", (k,))[0][0]
q("select cancel_lesson(%s)", (tid,), who=PA)
q("select cancel_lesson(id) from lessons where kid_id=%s and status='booked'", (k,), who=PA)
r = q("select book_lessons(%s,%s,'piano',45,'15:00',%s,true)", (k, ANNA, [mon + dt.timedelta(14)]), who=PA)[0][0]
check('trial available again after cancelling it in time', q("select count(*) from lessons where kid_id=%s and trial and status='booked'", (k,))[0][0] == 1)
q("update settings set trial_enabled=false where id=1", who=ADM)
k2 = q("insert into kids (parent_id,name,instrument) values (%s,'Max','drums') returning id", (PA,), who=PA)[0][0]
raises('trial when studio switched it off', "select book_lessons(%s,%s,'drums',45,'16:00',%s,true)", (k2, ED, [nd(2)]), who=PA, text='switched off')
q("update settings set trial_enabled=true where id=1", who=ADM)

print('\nteacher accounts')
t_uid = q("select admin_create_user('anna.t@grabagit.pl','Nauka-2026!','Anna H.','teacher',%s)", (ANNA,), who=ADM)[0][0]
r = q("select role, teacher_id::text, rodo_at is not null from profiles where id=%s", (t_uid,))[0]
check(f'admin creates teacher login linked to Anna: {r}', r == ('teacher', ANNA, True))
check('password stored hashed and valid', q("select encrypted_password = extensions.crypt('Nauka-2026!', encrypted_password) from auth.users where id=%s", (t_uid,))[0][0])
raises('parent creates logins', "select admin_create_user('x@x.pl','12345678','X','teacher',null)", who=PA, text='admins only')
raises('short password', "select admin_create_user('y@x.pl','123','Y','teacher',%s)", (ANNA,), who=ADM, text='8 characters')
raises('duplicate e-mail', "select admin_create_user('anna.t@grabagit.pl','12345678x','Y','teacher',%s)", (ANNA,), who=ADM, text='already registered')
q("select admin_set_password(%s,'Nowe-Haslo-1')", (t_uid,), who=ADM)
check('admin resets teacher password', q("select encrypted_password = extensions.crypt('Nowe-Haslo-1', encrypted_password) from auth.users where id=%s", (t_uid,))[0][0])
raises('admin resets a parent password', "select admin_set_password(%s,'12345678x')", (PA,), who=ADM, text='own password')

print('\nteacher cabinet')
d = q("select teacher_data(%s,%s)", (now.date(), now.date() + dt.timedelta(60)), who=t_uid)[0][0]
check(f"teacher sees own lessons ({len(d['lessons'])}) with kids and parent phone", len(d['lessons']) >= 1 and bool(d['kids']) and bool(d['parents']))
check('teacher data has no prices', all('price' not in l for l in d['lessons']) and all('credit' not in p for p in d['parents']))
check('teacher cannot select lessons table', q("select count(*) from lessons", who=t_uid)[0][0] == 0)
check('teacher cannot read payments', q("select count(*) from payments", who=t_uid)[0][0] == 0)
lid = d['lessons'][0]['id']
q("select set_lesson_note(%s,true,'Gamy C-dur, ćwiczyć 10 min dziennie')", (lid,), who=t_uid)
check('teacher marks attendance + homework; parent sees it', q("select attended, note from lessons where id=%s", (lid,), who=PA)[0] == (True, 'Gamy C-dur, ćwiczyć 10 min dziennie'))
ed_kid = q("insert into kids (parent_id,name,instrument) values (%s,'Tom','drums') returning id", (PB,), who=PB)[0][0]
q("select book_lessons(%s,%s,'drums',45,'16:00',%s)", (ed_kid, ED, [nd(2)]), who=PB)
ed_l = q("select id from lessons where kid_id=%s", (ed_kid,))[0][0]
raises("teacher notes another teacher's lesson", "select set_lesson_note(%s,true,'x')", (ed_l,), who=t_uid, text='not your lesson')
d2 = q("select teacher_data(%s,%s)", (now.date(), now.date() + dt.timedelta(60)), who=t_uid)[0][0]
check("teacher does not see other teachers' students", all(k['name'] != 'Tom' for k in d2['kids']))
uke = q("select id from groups where teacher_id=%s and billing='month'", (ANNA,))[0][0]
q("select join_group(%s,%s,to_char(now(),'YYYY-MM'))", (uke, k), who=PA)
sid = f"{uke}@{nd(2)}"
q("select set_session_note(%s,'Akordy C, G, Am')", (sid,), who=t_uid)
check('group note visible to member family', q("select note from session_notes where session_id=%s", (sid,), who=PA) == [('Akordy C, G, Am',)])
check('group note hidden from non-member family', q("select count(*) from session_notes", who=PB)[0][0] == 0)
raises('parent calls teacher_data', "select teacher_data(%s,%s)", (now.date(), now.date()), who=PA, text='teachers only')

print('\nrehearsal room')
sat = nd(6)
r1 = q("select book_room(%s,'18:00',2,'','Rock Band')", (sat,), who=PB)[0][0]
check('band books 2 h at 50 zł/h = 100 zł', q("select price, promo from room_bookings where id=%s", (r1,))[0] == (100, False))
r2 = q("select book_room(%s,'20:00',1,'SOLO','')", (sat,), who=PA)[0][0]
check('promo "solo" (any case) gives 30 zł/h', q("select price, promo from room_bookings where id=%s", (r2,))[0] == (30, True))
raises('overlapping room booking', "select book_room(%s,'19:00',1,'','')", (sat,), who=PA, text='slot taken')
raises('outside opening hours', "select book_room(%s,'21:00',2,'','')", (sat,), who=PA, text='opening hours')
check('room busy times visible to others (no names)', len(q("select * from room_busy(%s,%s)", (sat, sat), who=PA)) == 2)
check('parent sees only own room bookings', q("select count(*) from room_bookings", who=PA)[0][0] == 1)
pay = q("select pay_stub(%s,false)", ([f'room:{r2}'],), who=PA)[0][0]
check('room booking paid through checkout', q("select paid from room_bookings where id=%s", (r2,))[0][0] is True)
raises('pay someone else\'s room booking', "select pay_stub(%s,false)", ([f'room:{r1}'],), who=PA, text='invalid')
q("select cancel_room(%s)", (r2,), who=PA)
check('cancel paid room >24h: refund to balance', q("select credit from profiles where id=%s", (PA,))[0][0] == 30)
q("select cash_payment(%s,%s)", (PB, [f'room:{r1}']), who=ADM)
check('admin takes cash for room', q("select paid from room_bookings where id=%s", (r1,))[0][0] is True)

print(f'\n{ok} passed, {bad} failed'); sys.exit(1 if bad else 0)
