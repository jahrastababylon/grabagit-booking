"""v4: optional message when a lesson is cancelled."""
import psycopg2, sys, datetime as dt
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
for u, e in [(ADM, 'adm@x.pl'), (PA, 'pa@x.pl'), (PB, 'pb@x.pl')]:
    q("insert into auth.users (id,email,raw_user_meta_data) values (%s,%s,'{}')", (u, e))
q("update profiles set role='admin' where id=%s", (ADM,))
now = dt.datetime.now(ZoneInfo('Europe/Warsaw')).date()
d = lambda n: now + dt.timedelta(days=n)
k = q("insert into kids (parent_id,name,instrument) values (%s,'Zoe','piano') returning id", (PA,), who=PA)[0][0]
def book(day, start):
    q("select book_lessons(%s,%s,'piano',45,%s,%s)", (k, ANNA, start, [day]), who=PA)
    return q("select id from lessons where kid_id=%s and date=%s and start=%s", (k, day, start))[0][0]
days = [x for x in (d(i) for i in range(3, 30)) if x.isoweekday() in (1, 2, 3, 4)]
l1, l2, l3 = book(days[0], '15:00'), book(days[1], '15:00'), book(days[2], '15:00')
print('cancel with and without a message')
q("select cancel_lesson(%s)", (l1,), who=PA)
check('cancel without message still works (old call)', q("select status, cancel_note, cancelled_by from lessons where id=%s", (l1,))[0] == ('cancelled', '', 'parent'))
q("select cancel_lesson(%s,%s)", (l2, '  Zoe jest chora, przepraszamy  '), who=PA)
check('parent message stored, trimmed', q("select cancel_note, cancelled_by, cancelled_at is not null from lessons where id=%s", (l2,))[0] == ('Zoe jest chora, przepraszamy', 'parent', True))
q("select cancel_lesson(%s,%s)", (l3, 'x' * 900), who=ADM)
check('studio cancel: message capped at 500, marked studio', q("select length(cancel_note), cancelled_by from lessons where id=%s", (l3,))[0] == (500, 'studio'))
check('family reads the studio message', q("select length(cancel_note) from lessons where id=%s", (l3,), who=PA) == [(500,)])
check('other family cannot see it', q("select count(*) from lessons where id=%s", (l3,), who=PB)[0][0] == 0)
try: q("select cancel_lesson(%s,'hi')", (l2,), who=PB); check('other family cannot cancel', False)
except psycopg2.Error: check('other family cannot cancel', True)
q("select set_role('pb@x.pl','staff')", who=ADM)
check('staff sees the message (no money)', q("select cancel_note from staff_lessons(%s,%s) where id=%s", (now, d(60), l2), who=PB) == [('Zoe jest chora, przepraszamy',)])
t = q("select admin_create_user('anna.t@x.pl','Nauka-2026!','Anna','teacher',%s)", (ANNA,), who=ADM)[0][0]
td = q("select teacher_data(%s,%s)", (now, d(60)), who=t)[0][0]
check('teacher sees the message', any(x['id'] == str(l2) and x['cancel_note'] == 'Zoe jest chora, przepraszamy' for x in td['lessons']))
check('only one cancel_lesson function (no ambiguous overload)', q("select count(*) from pg_proc where proname='cancel_lesson'")[0][0] == 1)
print(f'\n{ok} passed, {bad} failed'); sys.exit(1 if bad else 0)
