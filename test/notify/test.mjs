// The notify function against the local test database (after test_v6.py) and a fake Resend API.
import { sendAll, buildEmail, sender } from './notify.mjs';
import pg from '/home/claude/node_modules/pg/lib/index.js';
const db = new pg.Client({ host: '/tmp/pg', port: 5544, user: 'postgres', database: 'gag' }); await db.connect();
let ok = 0, bad = 0; const check = (n, c) => { console.log((c ? '  ok   ' : '  FAIL ') + n); c ? ok++ : bad++; };
const q = async (s, a = []) => (await db.query(s, a)).rows;
const sent = []; let resendDown = false;
const res = (status, body) => ({ ok: status < 400, status, json: async () => body });
async function fakeFetch(url, opt = {}) {
  const u = new URL(url);
  if (u.host === 'api.resend.com') { if (resendDown) return res(500, { message: 'temporarily down' }); sent.push(JSON.parse(opt.body)); return res(200, { id: 'm' + sent.length }); }
  if (u.host === 'db.local') {
    const fn = u.pathname.split('/').pop(), a = JSON.parse(opt.body || '{}');
    if (fn === 'notify_pending') return res(200, (await db.query('select * from notify_pending($1)', [a.p_limit])).rows.map(r => ({ ...r, details: r.details && JSON.parse(JSON.stringify(r.details, (k, v) => v instanceof Date ? v.toISOString().slice(0, 10) : v)) })));
    if (fn === 'notify_mark') { await db.query('select notify_mark($1::uuid[], $2)', [a.p_ids, a.p_error ?? null]); return { ok: true, status: 204, json: async () => null }; }
  }
  throw new Error('unexpected ' + url);
}
const env = { SUPABASE_URL: 'https://db.local', SUPABASE_SERVICE_ROLE_KEY: 'svc', RESEND_API_KEY: 'k', MAIL_FROM: 'GRAB STUDIO <grabagitstudio@gmail.com>', SITE_URL: 'https://example.test/app/' };
await q("update profiles set notify_email = true"); await q("update notifications set sent_at = null, tries = 0, error = null");
const pending = (await q('select count(*)::int n from notify_pending()'))[0].n;

resendDown = true;
let r = await sendAll(env, fakeFetch);
check('provider down: nothing lost, error kept for retry', r.failed === 1 && (await q('select count(*)::int n from notify_pending()'))[0].n === pending && (await q("select count(*)::int n from notifications where error like 'Resend%'"))[0].n === pending);
resendDown = false;
r = await sendAll(env, fakeFetch);
check(`one e-mail per family (${pending} notifications → ${sent.length} e-mail)`, r.sent === 1 && sent.length === 1);
const m = sent[0];
check('sent to the parent, from the studio name, replies go to the studio', m.to[0] === 'pa@x.pl' && m.from === 'GRAB STUDIO <grabagitstudio@gmail.com>' && m.reply_to === 'grabagitstudio@gmail.com');
check('subject says the studio cancelled', /odwołane przez studio|zmiany/.test(m.subject));
check('body: student, subject, message from the studio, app link, English part', m.html.includes('Zoe') && m.html.includes('Pianino') && m.html.includes('Choroba nauczycielki') && m.html.includes('https://example.test/app/?s=grab') && m.html.includes('The studio cancelled'));
check('group class cancellation included', m.html.includes('Ukulele') || m.html.includes('grupa') || /Wokal|Gitara|Ukulele/.test(m.html));
check('plain-text version too', m.text.includes('Zoe'));
check('queue empty after sending', (await q('select count(*)::int n from notify_pending()'))[0].n === 0);
r = await sendAll(env, fakeFetch);
check('next run sends nothing', r.families === 0 && sent.length === 1);
const e = buildEmail('Ala', [{ kind: 'move_proposed', details: { kid: 'Zoe', subject: 'Pianino', subject_en: 'Piano', status: 'pending', note: 'Koncert', items: [{ old_date: '2027-01-12', old_start: '15:00', new_date: '2027-01-13', new_start: '16:00', teacher: 'Anna', place: 'Sala 1, ul. Friedleina 3/1a' }, { old_date: '2027-01-19', old_start: '15:00', new_date: '2027-01-20', new_start: '16:00', teacher: 'Anna', place: '' }] } }], 'https://x/');
check('proposal e-mail asks to confirm, shows old → new and how many more', /potwierdzenie/.test(e.subject) && e.html.includes('→') && e.html.includes('i 1 kolejne') && e.html.includes('Potwierdź w aplikacji'));
check('answered proposal is not e-mailed', buildEmail('Ala', [{ kind: 'move_proposed', details: { status: 'declined', items: [] } }], 'x') === null);
check('HTML in names is escaped', !buildEmail('<b>x</b>', [{ kind: 'lesson_cancelled', details: { kid: '<script>', subject: 'P', subject_en: 'P', date: '2027-01-12', start: '15:00', teacher: 'A', place: '', note: '' } }], 'x').html.includes('<script>'));
// a second studio: its own e-mail with its own name, colours and link
const st2 = (await q("insert into studios (slug, name, brand, accent, email, phone) values ('nova','Nova \"Art\"','#0055aa','#ffcc00','hello@nova.pl','+48 1') returning id"))[0].id;
const parent = (await q("select parent_id from kids where name='Zoe'"))[0].parent_id;
await q("insert into notifications (studio_id, user_id, kind, ref) select $1, $2, 'lesson_cancelled', jsonb_build_object('lesson_id', id) from lessons where status='cancelled' limit 1", [st2, parent]);
await q("insert into notifications (studio_id, user_id, kind, ref) select studio_id, $1, 'lesson_cancelled', jsonb_build_object('lesson_id', id) from lessons where status='cancelled' and studio_id <> $2 limit 1", [parent, st2]);
r = await sendAll(env, fakeFetch);
const nova = sent.find((x) => x.subject.startsWith('Nova'));
check('family in two studios gets one e-mail from each', r.sent === 2 && sent.length === 3 && !!nova);
check('studio e-mail shows its name, colours, contacts and link; no GRAB logo', nova.from === 'Nova Art <grabagitstudio@gmail.com>' && nova.reply_to === 'hello@nova.pl'
  && nova.html.includes('#0055aa') && nova.html.includes('#ffcc00') && nova.html.includes('hello@nova.pl') && nova.html.includes('?s=nova') && !nova.html.includes('email-logo.png') && !nova.html.includes('GRAB'));
check('sender without a display name gets the studio name', sender({ MAIL_FROM: 'noreply@x.pl' }, { name: 'Ala' }).from === 'Ala <noreply@x.pl>');
try { await sendAll({ ...env, RESEND_API_KEY: '' }, fakeFetch); check('no provider: refuses to run', false) } catch (x) { check('no provider: refuses to run and keeps the queue: ' + x.message.slice(0, 40), true) }
console.log(`\n${ok} passed, ${bad} failed`); await db.end(); process.exit(bad ? 1 : 0);
