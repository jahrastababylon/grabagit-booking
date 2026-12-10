"""Checks the schema's rules as real Supabase roles would hit them."""
import psycopg2, datetime as dt, json, sys
from zoneinfo import ZoneInfo

conn = psycopg2.connect(host='/tmp/pg', port=5544, user='postgres', dbname='gag')
conn.autocommit = True
A, B, ADM = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
ANNA, ED, SOF = '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333'
passed = failed = 0

def q(sql, args=(), who=None):
    with conn.cursor() as c:
        c.execute('reset role; reset request.jwt.claim.sub')
        if who:
            c.execute("set role authenticated; select set_config('request.jwt.claim.sub', %s, false)", (who,))
        c.execute(sql, args)
        try:
            return c.fetchall()
        except psycopg2.ProgrammingError:
            return None
        finally:
            c.execute('reset role')

def check(name, cond):
    global passed, failed
    if cond: passed += 1; print('  ok  ', name)
    else: failed += 1; print('  FAIL', name)

def raises(name, sql, args=(), who=None, text=''):
    try:
        q(sql, args, who); check(name + ' (should be refused)', False)
    except psycopg2.Error as e:
        msg = str(e).split('\n')[0]
        check(f'{name} -> refused: {msg[:70]}', text in msg)

# users (the trigger makes profiles)
for uid, mail, name in [(A, 'a@x.pl', 'Anna Kowal'), (B, 'b@x.pl', 'Bartek Nowak'), (ADM, 'studio@grabagit.pl', 'Studio')]:
    q("insert into auth.users (id,email,raw_user_meta_data) values (%s,%s,%s)", (uid, mail, json.dumps({'name': name, 'phone': '+48 555'})))
q("update profiles set role='admin' where id=%s", (ADM,))
check('signup trigger created 3 profiles', q("select count(*) from profiles")[0][0] == 3)

print('\nprofiles & kids')
q("update profiles set role='admin', credit=999, name='Anna K.' where id=%s", (A,), who=A)
r = q("select role, credit, name from profiles where id=%s", (A,))[0]
check('parent cannot make herself admin or add credit, can rename', r == ('parent', 0, 'Anna K.'))
kA = q("insert into kids (parent_id,name,instrument) values (%s,'Zosia','piano') returning id", (A,), who=A)[0][0]
kA2 = q("insert into kids (parent_id,name,instrument) values (%s,'Kuba','guitar') returning id", (A,), who=A)[0][0]
kB = q("insert into kids (parent_id,name,instrument) values (%s,'Olek','guitar') returning id", (B,), who=B)[0][0]
check('parent B does not see parent A kids', q("select count(*) from kids", who=B)[0][0] == 1)
raises('B adds a kid under A', "insert into kids (parent_id,name) values (%s,'X')", (A,), who=B, text='row-level security')
check('admin sees all kids', q("select count(*) from kids", who=ADM)[0][0] == 3)
check('parent sees other profiles? no', q("select count(*) from profiles", who=B)[0][0] == 1)

print('\nbooking')
now = dt.datetime.now(ZoneInfo('Europe/Warsaw'))
def next_dow(dow, min_days=3):
    d = now.date() + dt.timedelta(days=min_days)
    while (d.isoweekday() % 7) != dow: d += dt.timedelta(days=1)
    return d
tue = next_dow(2)
r = q("select book_lessons(%s,%s,'piano',45,'18:00',%s)", (kA, ANNA, [tue, tue + dt.timedelta(7)]), who=A)[0][0]
check(f'A books 2 weekly piano lessons on {tue} 18:00 -> {r}', r == {'made': 2, 'skipped': 0})
r = q("select book_lessons(%s,%s,'piano',45,'17:15',%s)", (kA, ANNA, [tue]), who=A)[0][0]
check('slot overlapping Anna\'s ukulele group (17:00–17:45) is skipped', r == {'made': 0, 'skipped': 1})
r = q("select book_lessons(%s,%s,'guitar',30,'18:15',%s)", (kB, ANNA, [tue]), who=B)[0][0]
check('B cannot take a slot overlapping A\'s lesson with same teacher', r == {'made': 0, 'skipped': 1})
r = q("select book_lessons(%s,%s,'guitar',30,'18:45',%s)", (kB, ANNA, [tue]), who=B)[0][0]
check('B books right after A\'s lesson (18:45)', r == {'made': 1, 'skipped': 0})
r = q("select book_lessons(%s,%s,'piano',45,'20:00',%s)", (kA, ANNA, [tue]), who=A)[0][0]
check('outside teacher hours (ends 20:45 > 20:00) is skipped', r['made'] == 0)
raises('A books for B\'s child', "select book_lessons(%s,%s,'guitar',30,'15:00',%s)", (kB, ANNA, [tue]), who=A, text='not your child')
raises('teacher without that instrument', "select book_lessons(%s,%s,'drums',30,'15:00',%s)", (kA, ANNA, [tue]), who=A, text='does not teach')
raises('parent inserts a lesson directly', "insert into lessons (kid_id,teacher_id,instrument,date,start,dur,price) values (%s,%s,'piano',%s,'15:00',45,1)", (kA, ANNA, tue), who=A, text='row-level security')
check('B sees only own lessons', q("select count(*) from lessons", who=B)[0][0] == 1)
check('B sees busy times of all families (no names)', q("select count(*) from busy_slots(%s,%s)", (tue, tue), who=B)[0][0] == 2)

print('\nmove & cancel')
lid = q("select id from lessons where kid_id=%s order by date limit 1", (kA,))[0][0]
q("select move_lesson(%s,%s,'15:00',%s)", (lid, tue, ANNA), who=A)
check('A moves her lesson to 15:00', str(q("select start from lessons where id=%s", (lid,))[0][0]) == '15:00:00')
raises('B moves A\'s lesson', "select move_lesson(%s,%s,'16:00',%s)", (lid, tue, ANNA), who=B, text='not found')
check('cancel >24h ahead is free', q("select cancel_lesson(%s)", (lid,), who=A)[0][0] == 'cancelled')
# a lesson in 3 hours (admin adds it directly) -> late cancel
soon = now + dt.timedelta(hours=3)
lsoon = q("insert into lessons (kid_id,teacher_id,instrument,date,start,dur,price) values (%s,%s,'piano',%s,%s,45,100) returning id",
          (kA, ANNA, soon.date(), soon.strftime('%H:00')), who=ADM)[0][0]
check('admin can add a lesson directly', lsoon is not None)
check('cancel <24h ahead stays payable ("late")', q("select cancel_lesson(%s)", (lsoon,), who=A)[0][0] == 'late')
raises('move a lesson <24h ahead', "select move_lesson(%s,%s,'15:00',%s)", (lsoon, tue, ANNA), who=A, text='')

print('\ngroups')
cur = now.strftime('%Y-%m'); nxt = (now.replace(day=1) + dt.timedelta(days=32)).strftime('%Y-%m')
pair = q("select id from groups where billing='lesson'")[0][0]
uke = q("select id from groups where name like 'Ukulele%%'")[0][0]
e1 = q("select join_group(%s,%s,%s)", (pair, kA2, cur), who=A)[0][0]
e2 = q("select join_group(%s,%s,%s)", (pair, kB, cur), who=B)[0][0]
check('two kids join the pair group (cap 2)', e1 and e2)
raises('third kid joins a full pair group', "select join_group(%s,%s,%s)", (pair, kA, cur), who=A, text='full')
raises('same kid twice', "select join_group(%s,%s,%s)", (pair, kA2, cur), who=A, text='already')
raises('join for someone else\'s kid', "select join_group(%s,%s,%s)", (uke, kB, cur), who=A, text='not your child')
raises('join 3 months ahead', "select join_group(%s,%s,'2099-01')", (uke, kA), who=A, text='bad month')
eU = q("select join_group(%s,%s,%s)", (uke, kA, cur), who=A)[0][0]
counts = {(str(g), m): n for g, m, n in q("select * from group_counts(%s,%s)", (cur, nxt), who=B)}
check(f'group_counts visible to any parent: pair={counts.get((str(pair), cur))}', counts.get((str(pair), cur)) == 2)
check('kid in Tuesday ukulele group cannot get an individual lesson at the same time',
      q("select book_lessons(%s,%s,'piano',30,'17:00',%s)", (kA, ED if False else ANNA, [tue]), who=A)[0][0]['made'] == 0)
check('B cannot see A\'s enrollments', q("select count(*) from enrollments", who=B)[0][0] == 1)

print('\npayments')
keys = [f'sub:{eU}:{cur}', f'les:{lsoon}']
co = q("select checkout_create(%s,true)", (keys,), who=A)[0][0]
check(f'server prices the checkout: {co["subtotal"]} zł (280 sub + 100 late lesson + 50 rent)', co['subtotal'] == 430)
pay = q("select pay_stub(%s,false)", (keys,), who=A)[0][0]
check('test payment recorded', q("select total, method from payments where id=%s", (pay,))[0] == (380, 'stripe_test'))
check('late lesson now paid', q("select paid from lessons where id=%s", (lsoon,))[0][0] is True)
raises('pay the same items twice', "select pay_stub(%s,false)", (keys,), who=A, text='already paid')
raises('B pays A\'s items', "select pay_stub(%s,false)", ([f'les:{q("select id from lessons where kid_id=%s and status=%s limit 1", (kA, "booked"))[0][0]}'],), who=B, text='invalid')
raises('parent calls finalize_checkout directly', "select finalize_checkout(%s,'stripe','x')", (co['id'],), who=A, text='permission denied')
raises('parent calls charge_price directly', "select charge_price(%s,%s)", (keys[0], A), who=A, text='permission denied')
check('B cannot read A\'s payments', q("select count(*) from payments", who=B)[0][0] == 0)
# pair group: pay a session, then studio cancels it -> credit
sat = next_dow(6)
sid = f'{pair}@{sat}'
q("select pay_stub(%s,false)", ([f'ses:{sid}:{kA2}'],), who=A)
q("select cancel_session(%s)", (sid,), who=ADM)
check('studio cancels paid pair session -> 50 zł back to balance', q("select credit from profiles where id=%s", (A,))[0][0] == 50)
raises('parent cancels a group session', "select cancel_session(%s)", (sid,), who=A, text='admins only')
# credit applies on next payment
nxt_l = q("select id from lessons where kid_id=%s and status='booked' and not paid limit 1", (kA,))[0][0]
co2 = q("select checkout_create(%s,false)", ([f'les:{nxt_l}'],), who=A)[0][0]
check(f'balance applied at checkout: {co2["subtotal"]} - {co2["credit"]} = {co2["total"]}', co2['credit'] == 50 and co2['total'] == co2['subtotal'] - 50)
q("select pay_stub(%s,false)", ([f'les:{nxt_l}'],), who=A)
check('balance spent after payment', q("select credit from profiles where id=%s", (A,))[0][0] == 0)
cash = q("select cash_payment(%s,%s)", (B, [f'ses:{pair}@{next_dow(6, 10)}:{kB}']), who=ADM)[0][0]
check('admin records cash payment', q("select method from payments where id=%s", (cash,))[0][0] == 'cash')
raises('parent records cash payment', "select cash_payment(%s,%s)", (A, []), who=A, text='admins only')
q("select request_invoice(%s)", (pay,), who=A)
check('invoice request saved', q("select invoice from payments where id=%s", (pay,))[0][0] == 'req')
check('parent update of settings touches 0 rows (RLS)', q("update settings set rent=0 where id=1 returning rent", who=A) == [])
check('settings unchanged', q("select rent from settings")[0][0] == 50)
q("update settings set stub_payments=false where id=1", who=ADM)
raises('test payments off -> refused', "select pay_stub(%s,false)", ([f'les:{nxt_l}'],), who=A, text='switched off')
q("update settings set stub_payments=true where id=1", who=ADM)

print('\nleave & absence')
q("select leave_group(%s)", (eU,), who=A)
check('leaving ends at the current month', q("select to_month from enrollments where id=%s", (eU,))[0][0] == cur)
q("insert into absences (session_id,kid_id) values (%s,%s)", (f'{uke}@{tue}', kA), who=A)
raises('B marks absence for A\'s kid', "insert into absences (session_id,kid_id) values (%s,%s)", (f'{uke}@{tue}', kA), who=B, text='row-level security')
check('admin sees absences', q("select count(*) from absences", who=ADM)[0][0] == 1)

print(f'\n{passed} passed, {failed} failed')
sys.exit(1 if failed else 0)
