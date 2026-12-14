"""v6: e-mail notifications when the studio cancels or proposes a new time."""
import psycopg2, json, sys, datetime as dt
from zoneinfo import ZoneInfo
conn = psycopg2.connect(host='/tmp/pg', port=5544, user='postgres', dbname='gag'); conn.autocommit = True
ADM, PA, PB, ST = [f'e000000{i}-0000-4000-8000-000000000000' for i in (1, 2, 3, 4)]
ANNA = '11111111-1111-4111-8111-111111111111'
FR = 'a0000000-0000-4000-8000-000000000001'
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
one = lambda sql, a=(), who=None: q(sql, a, who)[0][0]
def check(n, c):
    global ok, bad
    print(('  ok   ' if c else '  FAIL ') + n); ok += bool(c); bad += (not c)
def raises(n, sql, a=(), who=None, text=''):
    try: q(sql, a, who); check(n + ' (should be refused)', False)
    except psycopg2.Error as e: m = str(e).split('\n')[0]; check(f'{n} -> refused: {m[:70]}', text in m)
for u, e in [(ADM, 'adm@x.pl'), (PA, 'pa@x.pl'), (PB, 'pb@x.pl'), (ST, 'st@x.pl')]:
    q("insert into auth.users (id,email,raw_user_meta_data) values (%s,%s,'{}')", (u, e))
q("update profiles set role='admin' where id=%s", (ADM,)); q("select set_role('st@x.pl','staff')", who=ADM)
q("update profiles set name='Ala Rodzic' where id=%s", (PA,))
now = dt.datetime.now(ZoneInfo('Europe/Warsaw')).date()
def nxt(dow, after=3):
    d = now + dt.timedelta(days=after)
    while (d.isoweekday() % 7) != dow: d += dt.timedelta(days=1)
    return d
TUE = nxt(2); W = lambda d, n: d + dt.timedelta(days=7 * n)
q("update teachers set loc_hours=%s where id=%s", (json.dumps({FR: {'2': [14, 20], '3': [14, 20]}}), ANNA), who=ADM)
kA = one("insert into kids (parent_id,name,instrument) values (%s,'Zoe','piano') returning id", (PA,), who=PA)
q("select book_lessons(%s,%s,'piano',45,'15:00',%s)", (kA, ANNA, [TUE, W(TUE, 1), W(TUE, 2)]), who=PA)
L = [x[0] for x in q("select id from lessons where kid_id=%s order by date", (kA,))]
cnt = lambda kind=None: one("select count(*) from notifications" + (" where kind=%s" if kind else ""), (kind,) if kind else ())

print('who gets notified')
q("select cancel_lesson(%s,'sama odwołuję')", (L[0],), who=PA)
check('family cancels itself: no e-mail', cnt() == 0)
q("select cancel_lesson(%s,'Choroba nauczycielki','following')", (L[1],), who=ST)
check('studio cancels 2 lessons of a series: 2 notifications for the family', cnt('lesson_cancelled') == 2 and one("select bool_and(user_id=%s) from notifications", (PA,)))
q("update lessons set note='x' where id=%s", (L[1],))
check('later edits of a cancelled lesson do not notify again', cnt('lesson_cancelled') == 2)

gid = one("select id from groups where billing='month' and teacher_id=%s limit 1", (ANNA,))
q("select join_group(%s,%s,to_char(now(),'YYYY-MM'))", (gid, kA), who=PA)
dows = one("select days from groups where id=%s", (gid,))
dw = dows[0]['dow']; sd = nxt(dw)
if sd.strftime('%Y-%m') != now.strftime('%Y-%m'): sd = nxt(dw, 0)
sid = f'{gid}@{sd}'
q("select cancel_session(%s)", (sid,), who=ST)
check(f'studio cancels a group class: family of the member notified ({sd})', cnt('session_cancelled') == (1 if sd >= now else 0) and (sd < now or one("select ref->>'session_id' from notifications where kind='session_cancelled'") == sid))
q("update session_overrides set cancelled=true where session_id=%s", (sid,))
check('cancelling again does not duplicate', cnt('session_cancelled') <= 1)

L2 = [x[0] for x in q("select id from lessons where kid_id=%s and status='booked' order by date", (kA,))]
if not L2:
    q("select book_lessons(%s,%s,'piano',45,'16:00',%s)", (kA, ANNA, [W(TUE, 3)]), who=PA); L2 = [one("select id from lessons where kid_id=%s and status='booked'", (kA,))]
rq = one("select request_move(%s,'one',%s,'18:30',null,null,'Koncert w studiu')", (L2[0], one("select date from lessons where id=%s", (L2[0],))), who=ST)
check('studio proposes a new time: one notification', cnt('move_proposed') == 1)
rq2 = one("select request_move(%s,'one',%s,'19:00')", (L2[0], one("select date from lessons where id=%s", (L2[0],))), who=PA)
check('family asking the studio: no e-mail to the family', cnt('move_proposed') == 1)

print('\nsending')
rows = q("select id, email, name, lang, kind, details from notify_pending()")
check(f'pending list has address, name and details ({len(rows)})', all(r[1] for r in rows) and any(r[2] == 'Ala Rodzic' for r in rows))
lc = [r for r in rows if r[4] == 'lesson_cancelled']
check('cancel details: student, subject, time, teacher, place, message', lc and lc[0][5]['kid'] == 'Zoe' and lc[0][5]['subject'] == 'Pianino' and lc[0][5]['teacher'] and 'Kraków' in lc[0][5]['place'] and lc[0][5]['note'] == 'Choroba nauczycielki')
mp = [r for r in rows if r[4] == 'move_proposed']
check('proposal details list the new time', mp and mp[0][5]['items'][0]['new_start'] == '18:30' and mp[0][5]['note'] == 'Koncert w studiu')
raises('families cannot read the outbox function', "select * from notify_pending()", who=PA, text='permission denied')
check('a family sees only its own notifications', one("select count(*) from notifications", who=PB) == 0 and one("select count(*) from notifications", who=PA) == cnt())
ids = [r[0] for r in rows]
q("select notify_mark(%s::uuid[], 'smtp down')", (ids[:1],))
check('failed send stays pending with the error', one("select count(*) from notify_pending()") == len(rows) and one("select error from notifications where id=%s", (ids[0],)) == 'smtp down')
q("select notify_mark(%s::uuid[])", (ids,))
check('sent ones leave the queue', one("select count(*) from notify_pending()") == 0)
q("select cancel_lesson(%s,null)", (L2[0],), who=ST)
q("update profiles set notify_email=false where id=%s", (PA,), who=PA)
check('family switched e-mails off: nothing to send', one("select count(*) from notify_pending()") == 0 and cnt('lesson_cancelled') >= 3)
print(f'\n{ok} passed, {bad} failed'); sys.exit(1 if bad else 0)
