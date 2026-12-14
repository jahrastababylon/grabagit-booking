// Integration test: the edge function's sync logic against the real local database and a fake Google Calendar.
import { syncAll, warsawMidnight } from './gcal.mjs';
import crypto from 'node:crypto';
import pg from '/home/claude/node_modules/pg/lib/index.js';
const db = new pg.Client({ host: '/tmp/pg', port: 5544, user: 'postgres', database: 'gag' }); await db.connect();
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
const SA = { client_email: 'sync@grab-studio.iam.gserviceaccount.com', private_key: privateKey };
let ok = 0, bad = 0; const check = (n, c) => { console.log((c ? '  ok   ' : '  FAIL ') + n); c ? ok++ : bad++; };
const cals = {}; let nid = 1, calls = { post: 0, patch: 0, del: 0 };
const res = (status, body) => ({ ok: status < 400, status, json: async () => body });
async function fakeFetch(url, opt = {}) {
  const u = new URL(url), m = opt.method || 'GET';
  if (u.host === 'oauth2.googleapis.com') {
    const jwt = new URLSearchParams(opt.body).get('assertion'), [h, c, s] = jwt.split('.');
    const v = crypto.verify('RSA-SHA256', Buffer.from(h + '.' + c), publicKey, Buffer.from(s, 'base64url'));
    const claims = JSON.parse(Buffer.from(c, 'base64url'));
    return v && claims.iss === SA.client_email ? res(200, { access_token: 'tok' }) : res(400, { error: 'invalid_grant' });
  }
  if (u.host === 'www.googleapis.com') {
    if (opt.headers.Authorization !== 'Bearer tok') return res(401, { error: { message: 'no auth' } });
    const p = decodeURIComponent(u.pathname).replace('/calendar/v3/calendars/', '').split('/events');
    const cal = (cals[p[0]] ??= []), evId = p[1] && p[1].slice(1);
    if (m === 'GET') return res(200, { items: cal.filter(e => e.status !== 'cancelled') });
    if (m === 'POST') { calls.post++; const e = { id: 'e' + nid++, ...JSON.parse(opt.body) }; cal.push(e); return res(200, e); }
    const i = cal.findIndex(e => e.id === evId); if (i < 0) return res(404, { error: { message: 'not found' } });
    if (m === 'PATCH') { calls.patch++; Object.assign(cal[i], JSON.parse(opt.body)); return res(200, cal[i]); }
    if (m === 'DELETE') { calls.del++; cal.splice(i, 1); return { ok: true, status: 204, json: async () => null }; }
  }
  if (u.host === 'db.local') {                      // Supabase REST rpc → real SQL
    const fn = u.pathname.split('/').pop(), a = JSON.parse(opt.body || '{}');
    const sql = { gcal_calendar_list: ['select * from gcal_calendar_list()', []],
      gcal_desired: ['select calendar_id,key,to_json(starts_at)#>>\'{}\' starts_at,to_json(ends_at)#>>\'{}\' ends_at,summary,description,location from gcal_desired($1,$2)', [a.p_from, a.p_to]],
      gcal_set_blocks: ['select gcal_set_blocks($1,$2,$3,$4) n', [a.p_calendar, a.p_from, a.p_to, JSON.stringify(a.p_blocks)]] }[fn];
    const r = await db.query(sql[0], sql[1]);
    return res(200, fn === 'gcal_set_blocks' ? r.rows[0].n : r.rows);
  }
  throw new Error('unexpected ' + url);
}
const env = { SUPABASE_URL: 'https://db.local', SUPABASE_SERVICE_ROLE_KEY: 'svc', GOOGLE_SA_JSON: JSON.stringify(SA) };
const q = async (s, a = []) => (await db.query(s, a)).rows;
const room = (await q("select calendar_id from gcal_calendars where entity='room'"))[0].calendar_id;
const tch = (await q("select calendar_id from gcal_calendars where entity='teacher'"))[0].calendar_id;
await q('delete from gcal_blocks');
const day = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10);
cals[room] = [{ id: 'foreign1', summary: 'Serwis pianina', status: 'confirmed', start: { dateTime: `${day}T12:00:00+01:00` }, end: { dateTime: `${day}T13:30:00+01:00` } },
              { id: 'free1', summary: 'Info (wolny)', status: 'confirmed', transparency: 'transparent', start: { dateTime: `${day}T08:00:00+01:00` }, end: { dateTime: `${day}T09:00:00+01:00` } }];
cals[tch] = [{ id: 'allday', summary: 'Urlop', status: 'confirmed', start: { date: day }, end: { date: day } }];

console.log('first sync');
let r = await syncAll(env, fakeFetch);
const want = await q("select calendar_id, count(*)::int n from gcal_desired(current_date - 1, current_date + 120) group by 1");
check('no errors: ' + JSON.stringify(r.map(x => x.error)), r.every(x => !x.error));
check(`every lesson/group/rehearsal is in Google (${want.map(w => w.n).join('+')} events)`, want.every(w => cals[w.calendar_id].filter(e => e.extendedProperties).length === w.n));
check('events carry the studio address and a key', cals[room].some(e => e.extendedProperties?.private?.gag_key?.startsWith('les:') && e.location.includes('Kraków')));
const blk = await q('select title, room_id is not null r, teacher_id is not null t from gcal_blocks order by title');
check('busy Google events became blocks (free events ignored): ' + JSON.stringify(blk.map(b => b.title)), blk.length === 2 && blk.some(b => b.title === 'Serwis pianina' && b.r) && blk.some(b => b.title === 'Urlop' && b.t));
check('all-day event blocks the Warsaw day', (await q("select (starts_at at time zone 'Europe/Warsaw')::time = '00:00' ok from gcal_blocks where title='Urlop'"))[0].ok);

console.log('\nsecond sync (nothing changed)');
calls = { post: 0, patch: 0, del: 0 };
r = await syncAll(env, fakeFetch);
check('idempotent: no writes to Google ' + JSON.stringify(calls), calls.post + calls.patch + calls.del === 0);

console.log('\nchanges in the CRM');
const [les] = await q(`select l.id from lessons l where teacher_id=(select entity_id from gcal_calendars where entity='teacher') and status='booked' and date > current_date order by date limit 1`);
const [les2] = await q(`select l.id from lessons l where teacher_id=(select entity_id from gcal_calendars where entity='teacher') and status='booked' and date > current_date and id <> $1 order by date limit 1`, [les.id]);
await q(`update lessons set start = start + interval '30 min' where id=$1`, [les.id]);
await q(`update lessons set status='cancelled' where id=$1`, [les2.id]);
calls = { post: 0, patch: 0, del: 0 };
r = await syncAll(env, fakeFetch);
check('moved lesson updated in Google ' + JSON.stringify(calls), calls.patch >= 1);
check('cancelled lesson removed from Google', !cals[tch].some(e => e.extendedProperties?.private?.gag_key === 'les:' + les2.id) && calls.del >= 1);
const ev = cals[tch].find(e => e.extendedProperties?.private?.gag_key === 'les:' + les.id);
const [st] = await q(`select to_json((date+start) at time zone 'Europe/Warsaw')#>>'{}' s from lessons where id=$1`, [les.id]);
check('Google time equals the new CRM time', Date.parse(ev.start.dateTime) === Date.parse(st.s));

console.log('\nchanges in Google');
cals[room] = cals[room].filter(e => e.id !== 'foreign1');
cals[tch].find(e => e.extendedProperties).summary = 'edited by hand';
calls = { post: 0, patch: 0, del: 0 };
r = await syncAll(env, fakeFetch);
check('block removed when the Google event is deleted', (await q("select count(*)::int n from gcal_blocks where title='Serwis pianina'"))[0].n === 0);
check('hand edits of studio events are put back', calls.patch === 1);
const dup = cals[tch].find(e => e.extendedProperties); cals[tch].push({ ...dup, id: 'dup1' });
calls = { post: 0, patch: 0, del: 0 }; await syncAll(env, fakeFetch);
check('duplicated studio event is removed', calls.del === 1 && !cals[tch].some(e => e.id === 'dup1'));
check('warsawMidnight handles summer/winter time', warsawMidnight('2027-07-01').endsWith('+02:00') && warsawMidnight('2027-01-10').endsWith('+01:00'));
const badEnv = { ...env, GOOGLE_SA_JSON: JSON.stringify({ ...SA, client_email: 'other@x' }) };
try { await syncAll(badEnv, fakeFetch); check('wrong service account is refused', false) } catch (e) { check('wrong service account is refused: ' + e.message, /sign-in failed/.test(e.message)) }
console.log(`\n${ok} passed, ${bad} failed`); await db.end(); process.exit(bad ? 1 : 0);
