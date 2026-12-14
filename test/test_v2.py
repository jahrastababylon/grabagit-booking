"""v2 rules: staff role without money, news, analytics events, student archive."""
import psycopg2, json, sys, datetime as dt
from zoneinfo import ZoneInfo
conn = psycopg2.connect(host='/tmp/pg', port=5544, user='postgres', dbname='gag'); conn.autocommit = True
ADM, STF, PA, PB = ['d000000%d-0000-4000-8000-000000000000' % i for i in range(1, 5)]
ANNA = '11111111-1111-4111-8111-111111111111'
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
    except psycopg2.Error as e: m = str(e).split('\n')[0]; check(f'{n} -> refused: {m[:60]}', text in m)

for uid, mail in [(ADM, 'adm@x.pl'), (STF, 'staff@x.pl'), (PA, 'pa@x.pl'), (PB, 'pb@x.pl')]:
    q("insert into auth.users (id,email,raw_user_meta_data) values (%s,%s,'{}')", (uid, mail))
q("update profiles set role='admin' where id=%s", (ADM,))
q("select set_role('staff@x.pl','staff')", who=ADM)
check('admin gives staff role by e-mail', q("select role from studio_members where user_id=%s", (STF,))[0][0] == 'staff')
raises('staff gives roles', "select set_role('pb@x.pl','admin')", who=STF, text='admins only')
raises('admin removes own admin role', "select set_role('adm@x.pl','parent')", who=ADM, text='own admin')
raises('unknown e-mail', "select set_role('nobody@x.pl','staff')", who=ADM, text='no account')

now = dt.datetime.now(ZoneInfo('Europe/Warsaw'))
d = now.date() + dt.timedelta(days=4)
while d.isoweekday() not in (1, 2, 3, 4): d += dt.timedelta(days=1)
k = q("insert into kids (parent_id,name,instrument) values (%s,'Ala','piano') returning id", (PA,), who=PA)[0][0]
k2 = q("insert into kids (parent_id,name,instrument) values (%s,'Ola','violin') returning id", (PA,), who=PA)[0][0]
print('\nstaff')
r = q("select book_lessons(%s,%s,'piano',45,'14:00',%s)", (k, ANNA, [d, d + dt.timedelta(7)]), who=STF)[0][0]
check(f'staff books for a family: {r}', r['made'] == 2)
check('staff sees all kids', q("select count(*) from kids", who=STF)[0][0] == 2)
check('staff cannot select lessons table (prices)', q("select count(*) from lessons", who=STF)[0][0] == 0)
check('staff gets lessons without money via staff_lessons', len(q("select * from staff_lessons(%s,%s)", (d, d + dt.timedelta(7)), who=STF)) == 2)
cols = [r[0] for r in q("select unnest(proargnames) from pg_proc where proname='staff_lessons'")]
check(f'staff_lessons returns no price/paid: {cols[2:]}', 'price' not in cols and 'paid' not in cols)
check('staff cannot read payments', q("select count(*) from payments", who=STF)[0][0] == 0)
check('staff cannot read other profiles (credit)', q("select count(*) from profiles", who=STF)[0][0] == 1)
check('staff_people lists everyone without credit', len(q("select * from staff_people()", who=STF)) == 4)
raises('staff takes cash', "select cash_payment(%s,%s)", (PA, []), who=STF, text='admins only')
check('staff cannot change prices', q("update settings set rent=1 where id=1 returning rent", who=STF) == [])
raises('parent calls staff_lessons', "select * from staff_lessons(%s,%s)", (d, d), who=PA, text='staff only')
g = q("select id from groups where billing='month' limit 1")[0][0]
q("select join_group(%s,%s,to_char(now(),'YYYY-MM'))", (g, k2), who=STF)
check('staff adds a child to a group', q("select count(*) from enrollments where kid_id=%s", (k2,))[0][0] == 1)

print('\nnews')
q("insert into news (title, body) values ('Koncert', 'W czerwcu')", who=STF)
q("insert into news (title, published) values ('Szkic', false)", who=ADM)
check('parent reads published news only', q("select count(*) from news", who=PA)[0][0] == 2)  # seed + Koncert
check('staff reads drafts too', q("select count(*) from news", who=STF)[0][0] == 3)
raises('parent writes news', "insert into news (title) values ('x')", who=PA, text='row-level security')

print('\nanalytics')
q("insert into app_events (name, props, app) values ('booking_created', '{\"n\":2}', 'parent')", who=PA)
q("set role anon; insert into app_events (name, app) values ('error', 'parent'); reset role")
raises('parent writes event as someone else', "insert into app_events (user_id, name) values (%s,'x')", (PB,), who=PA, text='row-level security')
check('parent cannot read events', q("select count(*) from app_events", who=PA)[0][0] == 0)
check('staff cannot read events', q("select count(*) from app_events", who=STF)[0][0] == 0)
pay = q("select pay_stub(array(select 'les:'||id::text from lessons where kid_id=%s limit 1), false)", (k,), who=PA)[0][0]
ev = q("select props->>'method', (props->>'total')::int from app_events where name='payment_recorded'", who=ADM)
check(f'payment logged as event automatically: {ev}', ev == [('stripe_test', 100)])

print('\narchive student')
lid = q("select id from lessons where kid_id=%s and paid", (k,))[0][0]
raises('other parent archives my child', "select archive_kid(%s)", (k,), who=PB, text='not your child')
r = q("select archive_kid(%s)", (k,), who=PA)[0][0]
check(f'parent archives own child: {r}', r['cancelled'] == 2)
check('paid future lesson refunded to balance', q("select credit from studio_members where user_id=%s", (PA,))[0][0] == 100)
check('kid kept (history) but archived', q("select archived_at is not null from kids where id=%s", (k,))[0][0])
check('payment history kept', q("select count(*) from payments where id=%s", (pay,))[0][0] == 1)
check('parent direct delete of kid row touches 0 rows', q("delete from kids where id=%s returning id", (k2,), who=PA) == [])
check('direct delete did nothing', q("select count(*) from kids where id=%s", (k2,))[0][0] == 1)
r2 = q("select archive_kid(%s)", (k2,), who=PA)[0][0]
check('archiving ends group membership this month', q("select to_month from enrollments where kid_id=%s", (k2,))[0][0] == now.strftime('%Y-%m'))

print(f'\n{ok} passed, {bad} failed'); sys.exit(1 if bad else 0)
