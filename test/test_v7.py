"""v7: many studios on one platform — every studio sees only its own data."""
import psycopg2, json, sys, datetime as dt
from zoneinfo import ZoneInfo
conn = psycopg2.connect(host='/tmp/pg', port=5544, user='postgres', dbname='gag'); conn.autocommit = True
ADM, PA, PB, PLAT, ST = [f'e000000{i}-0000-4000-8000-000000000000' for i in (1, 2, 3, 5, 4)]
ANNA = '11111111-1111-4111-8111-111111111111'
FR = 'a0000000-0000-4000-8000-000000000001'
ok = bad = 0
def q(sql, a=(), who=None, st='grab'):
    with conn.cursor() as c:
        c.execute("reset role; select set_config('request.jwt.claim.sub', '', false), set_config('request.headers', '', false)")
        if st: c.execute("select set_config('request.headers', %s, false)", (json.dumps({'x-studio': st}),))
        if who: c.execute("set role authenticated; select set_config('request.jwt.claim.sub', %s, false)", (who,))
        try:
            c.execute(sql, a)
            try: return c.fetchall()
            except psycopg2.ProgrammingError: return None
        finally: c.execute("reset role; select set_config('request.jwt.claim.sub', '', false), set_config('request.headers', '', false)")
one = lambda *a, **k: q(*a, **k)[0][0]
def check(n, c):
    global ok, bad
    print(('  ok   ' if c else '  FAIL ') + n); ok += bool(c); bad += (not c)
def raises(n, sql, a=(), text='', **k):
    try: q(sql, a, **k); check(n + ' (should be refused)', False)
    except psycopg2.Error as e: m = str(e).split('\n')[0]; check(f'{n} -> refused: {m[:70]}', text in m)

for u, e in [(ADM, 'adm@x.pl'), (PA, 'pa@x.pl'), (PLAT, 'owner@x.pl'), (ST, 'st@x.pl')]:
    q("insert into auth.users (id,email,raw_user_meta_data) values (%s,%s,'{}')", (u, e), st=None)
q("update profiles set role='admin' where id=%s", (ADM,), st=None)
check('old way (SQL editor) still makes an admin of the default studio', one("select role from studio_members where user_id=%s", (ADM,)) == 'admin')
q("select set_role('st@x.pl','staff')", who=ADM)
q("insert into platform_admins values (%s)", (PLAT,), st=None)

print('opening a new studio')
raises('studio admin opens a studio', "select create_studio('nova','Nova','b@x.pl','Haslo-12345')", who=ADM, text='platform admins only')
r = one("select create_studio('nova','Nova Art','b@x.pl','Haslo-12345')", who=PLAT)
NOVA = r['studio']; ADMB = r['admin']
check('platform owner opens "nova" with an admin account', r['created_account'] and one("select role from studio_members where user_id=%s and studio_id=%s", (ADMB, NOVA), st=None) == 'admin')
check('the new admin has nothing in GRAB', one("select count(*) from studio_members where user_id=%s", (ADMB,), st=None) == 1)
check('nova got its own settings and subjects', one("select count(*) from settings where studio_id=%s", (NOVA,), st=None) == 1 and one("select count(*) from subjects where studio_id=%s", (NOVA,), st=None) >= 6)
raises('slug taken', "select create_studio('nova','X','c@x.pl','Haslo-12345')", who=PLAT, text='slug taken')
q("insert into auth.users (id,email,raw_user_meta_data) values (%s,'pb@x.pl',%s)", (PB, json.dumps({'name': 'Basia', 'studio': 'nova', 'rodo': '1'})), st=None)
check('family registering from the nova link lands in nova only', q("select studio_id::text, role from studio_members where user_id=%s", (PB,), st=None) == [(NOVA, 'parent')])

print('\nnova sets itself up')
tn = one("insert into teachers (name, instr, color, loc_hours) values ('Ola Nova', array['piano'], '#aa3366', '{}') returning id", who=ADMB, st='nova')
ln = one("insert into locations (name, address) values ('Nova Centrum','ul. Długa 1') returning id", who=ADMB, st='nova')
rn = one("insert into rooms (location_id, name) values (%s, 'Pracownia') returning id", (ln,), who=ADMB, st='nova')
q("update teachers set loc_hours=%s where id=%s", (json.dumps({str(ln): {str(d): [9, 21] for d in range(7)}}), tn), who=ADMB, st='nova')
check('rows created in nova carry nova', one("select studio_id::text from teachers where id=%s", (tn,), st=None) == NOVA and one("select studio_id::text from rooms where id=%s", (rn,), st=None) == NOVA)
q("update settings set price = '{\"30\":90,\"45\":120,\"60\":150}' where true", who=ADMB, st='nova')
check('nova prices do not touch GRAB prices', one("select price->>'45' from settings where studio_id=%s", (NOVA,), st=None) == '120' and one("select price->>'45' from settings where studio_id=current_studio()") == '100')
q("insert into subjects (id, name_pl, kind) values ('ceramika','Ceramika','art')", who=ADMB, st='nova')
check('subjects are per studio', one("select count(*) from subjects where id='ceramika'", who=ADM) == 0 and one("select count(*) from subjects where id='ceramika'", who=ADMB, st='nova') == 1)
q("update studios set brand='#0055aa', name='Nova Art Studio', slug='hacked' where true", who=ADMB, st='nova')
check('studio admin edits own branding, not the link, not other studios', one("select brand||'|'||slug from studios where id=%s", (NOVA,), st=None) == '#0055aa|nova'
      and one("select brand from studios where slug='grab'", st=None) == '#1e2f23')

print('\nfamilies and lessons stay apart')
now = dt.datetime.now(ZoneInfo('Europe/Warsaw')).date(); D = now + dt.timedelta(days=5)
kb = one("insert into kids (parent_id,name,instrument) values (%s,'Ewa','piano') returning id", (PB,), who=PB, st='nova')
r = one("select book_lessons(%s,%s,'piano',45,'10:00',%s)", (kb, tn, [D]), who=PB, st='nova')
lnova = one("select id from lessons where kid_id=%s", (kb,), st=None)
check(f'nova family books with the nova teacher at nova price ({r["made"]})', r['made'] == 1 and one("select price from lessons where id=%s", (lnova,), st=None) == 120)
q("update teachers set loc_hours=%s where id=%s", (json.dumps({FR: {str(d): [9, 21] for d in range(7)}}), ANNA), who=ADM)
ka = one("insert into kids (parent_id,name,instrument) values (%s,'Zoe','piano') returning id", (PA,), who=PA)
q("select book_lessons(%s,%s,'piano',45,'10:00',%s)", (ka, ANNA, [D]), who=PA)
lgrab = one("select id from lessons where kid_id=%s", (ka,), st=None)
check('GRAB admin sees only GRAB lessons, kids, teachers', one("select count(*) from lessons", who=ADM) == 1 and one("select count(*) from kids", who=ADM) == 1
      and one("select count(*) from teachers where name='Ola Nova'", who=ADM) == 0)
check('nova admin sees only nova', one("select count(*) from lessons", who=ADMB, st='nova') == 1 and one("select count(*) from kids", who=ADMB, st='nova') == 1)
check('GRAB admin cannot read nova by switching the header', one("select count(*) from kids", who=ADM, st='nova') == 0 and one("select count(*) from payments", who=ADM, st='nova') == 0)
raises('GRAB admin runs admin actions in nova', "select set_role('pb@x.pl','staff')", who=ADM, st='nova', text='admins only')
raises('nova admin cancels a GRAB lesson by id', "select cancel_lesson(%s,'x')", (lgrab,), who=ADMB, st='nova', text='not found')
raises('nova admin moves a GRAB lesson by id', "select request_move(%s,'one',%s,'12:00',null,null,null,true)", (lgrab, D), who=ADMB, st='nova', text='not found')
raises('nova admin records a payment for a GRAB family', "select record_payment(%s,%s,'cash')", (PA, [f'les:{lgrab}']), who=ADMB, st='nova', text='not found')
raises('nova family pays a GRAB lesson', "select pay_stub(%s,false)", ([f'les:{lgrab}'],), who=PB, st='nova', text='invalid')
check('busy times do not leak between studios', one("select count(*) from busy_slots(%s,%s)", (now, D), who=PB, st='nova') == 1 and one("select count(*) from busy_slots(%s,%s)", (now, D), who=PA) == 1)
check('staff list shows only own studio', one("select count(*) from staff_people()", who=ADMB, st='nova') == 2)
raises('nova admin gives a nova login to a GRAB teacher record', "select admin_create_user('t@x.pl','Haslo-12345','T','teacher',%s)", (ANNA,), who=ADMB, st='nova', text='not found')
check('GRAB admin cannot see nova people', one("select count(*) from profiles where id=%s", (PB,), who=ADM) == 0)

print('\none person, two studios')
check('GRAB parent opening the nova link is not a member yet', one("select count(*) from studio_members where studio_id=%s", (NOVA,), who=PA, st='nova') == 0)
check('joins nova as a parent', one("select join_studio(true)", who=PA, st='nova') == 'parent')
check('…and still sees only nova data there', one("select count(*) from kids", who=PA, st='nova') == 0 and one("select count(*) from kids", who=PA) == 1)
check('lists both studios', one("select count(*) from studio_members where user_id=%s", (PA,), who=PA) == 2)
q("select cancel_lesson(%s,'Pracownia zamknięta')", (lnova,), who=ADMB, st='nova')
q("update lessons set paid=true where id=%s", (lgrab,), st=None)
q("select cancel_lesson(%s,'zwrot')", (lgrab,), who=ADM)
check('balance is per studio', one("select credit from studio_members where user_id=%s and studio_id=%s", (PA, one("select current_studio()")), st=None) == 100
      and one("select coalesce(sum(credit),0) from studio_members where user_id=%s and studio_id=%s", (PA, NOVA), st=None) == 0)
row = [r for r in q("select kind, studio from notify_pending()", st=None) if r[1]['slug'] == 'nova']
check('the e-mail about the nova cancellation carries nova branding', row and row[0][1]['name'] == 'Nova Art Studio' and row[0][1]['brand'] == '#0055aa')
q("insert into gcal_calendars (studio_id, entity, entity_id, calendar_id) values (%s,'teacher',%s,'nova@g'), (current_studio(),'teacher',%s,'grab@g')", (NOVA, tn, ANNA), st=None)
q("update lessons set status='booked' where id in (%s,%s)", (lnova, lgrab), st=None)
check('Google sync covers every studio, each lesson in its own calendar', sorted(x[0] for x in q("select calendar_id from gcal_desired(%s,%s) where key like 'les:%%'", (now, D), st=None)) == ['grab@g', 'nova@g'])

print('\nfiles')
check('nova admin uploads into nova/ only', one("select studio_file_ok('nova/logo.png')", who=ADMB, st='nova') and not one("select studio_file_ok('grab/x.jpg')", who=ADMB, st='nova') and not one("select studio_file_ok('x.jpg')", who=ADMB, st='nova'))
check('GRAB admin: grab/ and old top-level photos, not nova/', one("select studio_file_ok('grab/x.jpg') and studio_file_ok('x.jpg') and not studio_file_ok('nova/x.png')", who=ADM))
check('families cannot upload', not one("select studio_file_ok('nova/x.png')", who=PB, st='nova'))

print('\nunknown studio link')
check('unknown studio: nothing visible', one("select count(*) from teachers", who=PA, st='nope') == 0 and one("select current_studio() is null", st='nope'))
raises('unknown studio: cannot join', "select join_studio()", who=PA, st='nope', text='studio not found')
print(f'\n{ok} passed, {bad} failed'); sys.exit(1 if bad else 0)
