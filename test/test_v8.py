"""v8: the studio adds its families; a family signs in and lands in its studio."""
import json, sys
exec(open('test/test_v7.py').read().split("print('opening a new studio')")[0])   # accounts: GRAB admin, GRAB staff, platform owner
r = one("select create_studio('nova','Nova Art','b@x.pl','Haslo-12345')", who=PLAT); NOVA, ADMB = r['studio'], r['admin']

print('GRAB staff adds a family')
f = one("select admin_add_family('Ania@Rodzina.pl','Ania Nowak','+48 600','Start-1234')", who=ST)
check('new account, parent of GRAB only', f['created'] and q("select s.slug, m.role from studio_members m join studios s on s.id=m.studio_id where user_id=%s", (f['user'],), st=None) == [('grab', 'parent')])
check('name, phone, lower-case e-mail, can sign in (confirmed, password set)', q("select p.name, p.phone, u.email, u.email_confirmed_at is not null, u.encrypted_password = extensions.crypt('Start-1234', u.encrypted_password) from profiles p join auth.users u on u.id=p.id where p.id=%s", (f['user'],), st=None) == [('Ania Nowak', '+48 600', 'ania@rodzina.pl', True, True)])
check('RODO left for the parent (or paper) to confirm', one("select rodo_at is null from studio_members where user_id=%s", (f['user'],), st=None))
k = one("insert into kids (parent_id, name, instrument) values (%s,'Ola','piano') returning id", (f['user'],), who=ST)
check('staff adds a student to that family', one("select parent_id::text from kids where id=%s", (k,), st=None) == f['user'])
check('the parent sees the student', one("select count(*) from kids", who=f['user']) == 1)
raises('staff adds a student to a non-family account', "insert into kids (parent_id, name, instrument) values (%s,'X','piano')", (ADM,), who=ST, text='row-level security')
raises('a parent adds a family', "select admin_add_family('z@x.pl','Z',null,'Start-1234')", who=f['user'], text='studio staff only')
raises('short password', "select admin_add_family('y@x.pl','Y',null,'abc')", who=ST, text='at least 8')
raises('no name', "select admin_add_family('y@x.pl',' ',null,'Start-1234')", who=ST, text='name required')
again = one("select admin_add_family('ania@rodzina.pl','Ania N',null,null)", who=ADM)
check('same e-mail again: no new account, password untouched', not again['created'] and again['user'] == f['user'] and one("select encrypted_password = extensions.crypt('Start-1234', encrypted_password) from auth.users where id=%s", (f['user'],), st=None))

print('\nanother studio stays apart')
check('nova admin does not see GRAB families', one("select count(*) from kids", who=ADMB, st='nova') == 0 and one("select count(*) from profiles where id=%s", (f['user'],), who=ADMB, st='nova') == 0)
raises('nova admin adds a student to a GRAB family', "insert into kids (parent_id, name, instrument) values (%s,'X','piano')", (f['user'],), who=ADMB, st='nova', text='row-level security')
g = one("select admin_add_family('kasia@x.pl','Kasia',null,'Start-1234')", who=ADMB, st='nova')
check('nova family lands in nova only', q("select s.slug from studio_members m join studios s on s.id=m.studio_id where user_id=%s", (g['user'],), st=None) == [('nova',)])
check('the family can list its studio to sign in there', q("select s.slug from studio_members m join studios s on s.id=m.studio_id", who=g['user'], st=None) == [('nova',)])
check('staff role of the account is kept if it is added as a family', one("select admin_add_family('st@x.pl','Ola',null,null)", who=ADM)['role'] == 'staff')
print(f'\n{ok} passed, {bad} failed'); sys.exit(1 if bad else 0)
