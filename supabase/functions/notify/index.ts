// Studio platform · e-mails to families (each e-mail carries the branding of the studio it is about)
// Sends what the database put in the `notifications` outbox: the studio cancelled a lesson or a group class,
// or proposed a new time that the family has to confirm. One e-mail per family per run, Polish + English.
//
// Secrets (Supabase → Edge Functions → Secrets), pick ONE way of sending:
//   RESEND_API_KEY                                  – resend.com (domain grabagitstudio.pl verified there)
//   SMTP_HOST, SMTP_PORT (465), SMTP_USER, SMTP_PASS – any mailbox with SMTP, e.g. Gmail with an app password
// and:
//   MAIL_FROM    – sender address, e.g. "GRAB STUDIO <powiadomienia@grabagitstudio.pl>"; the name shown is replaced by each studio's name
//   REPLY_TO     – optional fallback for replies; by default replies go to the studio's own e-mail (Studio tab)
//   SITE_URL     – the families' app, e.g. https://jahrastababylon.github.io/grabagit-booking/ (?s=<studio> is added)
//   CRON_SECRET  – the same random string pg_cron sends in x-cron-secret
// Deploy with JWT verification switched off (the function checks the caller itself).
// Plain JavaScript in a .ts file on purpose: the same file runs in Deno and in the Node test.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = (d, loc) => new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const hex = (c, d) => /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : d;
export function studioLink(site, st) { return st && st.slug ? `${site}${site.includes('?') ? '&' : '?'}s=${encodeURIComponent(st.slug)}` : site; }
export function buildEmail(name, rows, site, st = {}) {
  const brand = st.name || 'GRAB STUDIO', bg = hex(st.brand, '#1e2f23'), ac = hex(st.accent, '#f2ab26');
  const logo = st.logo || (st.slug && st.slug !== 'grab' ? '' : `${site}email-logo.png`), link = studioLink(site, st);
  const cancels = rows.filter((r) => r.kind !== 'move_proposed' && r.details);
  const moves = rows.filter((r) => r.kind === 'move_proposed' && r.details && r.details.status === 'pending');
  if (!cancels.length && !moves.length) return null;
  const pl = [], en = [], txt = [];
  for (const r of cancels) {
    const d = r.details, what = r.kind === 'session_cancelled' ? d.group : `${d.subject}`, whatEn = r.kind === 'session_cancelled' ? d.group : d.subject_en;
    pl.push(`<li><b>${esc(cap(day(d.date, 'pl-PL')))}, ${esc(d.start)}</b> · ${esc(d.kid)} · ${esc(what)}<br><span style="color:#5e675e">${esc(d.teacher)}${d.place ? ' · ' + esc(d.place) : ''}</span>${d.note ? `<br><i>„${esc(d.note)}”</i>` : ''}</li>`);
    en.push(`<li>${esc(cap(day(d.date, 'en-GB')))}, ${esc(d.start)} · ${esc(d.kid)} · ${esc(whatEn)}</li>`);
    txt.push(`- ${cap(day(d.date, 'pl-PL'))}, ${d.start} · ${d.kid} · ${what} (${d.teacher})${d.note ? ` — „${d.note}”` : ''}`);
  }
  const mv = [], mvEn = [];
  for (const r of moves) {
    const d = r.details, it = d.items || [], f = it[0];
    if (!f) continue;
    mv.push(`<li>${esc(d.kid)} · ${esc(d.subject)}: ${esc(cap(day(f.old_date, 'pl-PL')))} ${esc(f.old_start)} → <b>${esc(cap(day(f.new_date, 'pl-PL')))} ${esc(f.new_start)}</b>${it.length > 1 ? ` (i ${it.length - 1} kolejne)` : ''}<br><span style="color:#5e675e">${esc(f.teacher)}${f.place ? ' · ' + esc(f.place) : ''}</span>${d.note ? `<br><i>„${esc(d.note)}”</i>` : ''}</li>`);
    mvEn.push(`<li>${esc(d.kid)} · ${esc(d.subject_en)}: ${esc(cap(day(f.old_date, 'en-GB')))} ${esc(f.old_start)} → <b>${esc(cap(day(f.new_date, 'en-GB')))} ${esc(f.new_start)}</b></li>`);
    txt.push(`- Nowy termin do potwierdzenia: ${d.kid} · ${d.subject}: ${f.old_date} ${f.old_start} → ${f.new_date} ${f.new_start}`);
  }
  const subject = `${brand}: ` + (moves.length && cancels.length ? 'zmiany w zajęciach' : moves.length ? 'prosimy o potwierdzenie nowego terminu' : 'zajęcia odwołane przez studio');
  const btn = (label) => `<p style="margin:22px 0"><a href="${esc(link)}" style="background:${ac};color:#1b1404;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;display:inline-block">${label}</a></p>`;
  const html = `<!DOCTYPE html><html><body style="margin:0;background:#f2f3f0;font-family:Arial,Helvetica,sans-serif;color:#141a15">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#fff;border-radius:14px;overflow:hidden">
<tr><td style="background:${bg};padding:20px 24px">${logo ? `<img src="${esc(logo)}" alt="" height="36" style="vertical-align:middle"> ` : ''}<span style="color:#fff;font-weight:800;font-size:18px;vertical-align:middle;margin-left:8px">${esc(brand)}</span></td></tr>
<tr><td style="padding:24px;font-size:15px;line-height:1.55">
<p>Dzień dobry,</p>
${cancels.length ? `<p>Studio odwołało ${cancels.length === 1 ? 'zajęcia' : 'następujące zajęcia'}:</p><ul style="padding-left:18px">${pl.join('')}</ul><p>Jeśli zajęcia były opłacone, kwota wróciła na saldo w aplikacji.</p>` : ''}
${mv.length ? `<p>Studio proponuje nowy termin. Prosimy o potwierdzenie albo odrzucenie w aplikacji — do tego czasu zajęcia zostają w dotychczasowym terminie:</p><ul style="padding-left:18px">${mv.join('')}</ul>` : ''}
${btn(mv.length ? 'Potwierdź w aplikacji' : 'Otwórz aplikację')}
<hr style="border:0;border-top:1px solid #e2e5df;margin:20px 0">
<p style="color:#5e675e;font-size:13px">${cancels.length ? `The studio cancelled: </p><ul style="color:#5e675e;font-size:13px;padding-left:18px">${en.join('')}</ul>` : '</p>'}
${mvEn.length ? `<p style="color:#5e675e;font-size:13px">The studio suggests a new time — please confirm or decline in the app:</p><ul style="color:#5e675e;font-size:13px;padding-left:18px">${mvEn.join('')}</ul>` : ''}
<p style="color:#8a918a;font-size:12px">${[brand, st.email, st.phone].filter(Boolean).map(esc).join(' · ')}<br>Powiadomienia e-mail wyłączysz w aplikacji: Profil → Powiadomienia.</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = `Dzień dobry,\n\n${txt.join('\n')}\n\n${link}\n\n${brand}`;
  return { subject, html, text };
}

export function sender(env, st) {
  const from = env.MAIL_FROM || env.SMTP_USER || '', addr = (from.match(/<([^>]+)>/) || [null, from])[1].trim();
  const name = String((st && st.name) || '').replace(/["<>\r\n]/g, '').trim();
  return { from: name && addr ? `${name} <${addr}>` : from, replyTo: (st && st.email) || env.REPLY_TO || '' };
}
async function sendMail(env, to, mail, fetchImpl, st) {
  const who = sender(env, st);
  if (env.RESEND_API_KEY) {
    const r = await fetchImpl('https://api.resend.com/emails', { method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: who.from, to: [to], subject: mail.subject, html: mail.html, text: mail.text, ...(who.replyTo ? { reply_to: who.replyTo } : {}) }) });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error('Resend: ' + (j.message || r.status)); }
    return;
  }
  if (env.SMTP_HOST) {
    const { SMTPClient } = await import('https://deno.land/x/denomailer@1.6.0/mod.ts');
    const c = new SMTPClient({ connection: { hostname: env.SMTP_HOST, port: +(env.SMTP_PORT || 465), tls: true,
      auth: { username: env.SMTP_USER, password: env.SMTP_PASS } } });
    try { await c.send({ from: who.from, to, subject: mail.subject, content: mail.text, html: mail.html, ...(who.replyTo ? { replyTo: who.replyTo } : {}) }); }
    finally { await c.close(); }
    return;
  }
  throw new Error('no e-mail provider configured (RESEND_API_KEY or SMTP_HOST)');
}

export async function sendAll(env, fetchImpl = fetch) {
  const rest = async (fn, args) => {
    const r = await fetchImpl(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST',
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args || {}) });
    const j = r.status === 204 ? null : await r.json();
    if (!r.ok) throw new Error(`${fn}: ${(j && j.message) || r.status}`);
    return j;
  };
  if (!env.RESEND_API_KEY && !env.SMTP_HOST) throw new Error('no e-mail provider configured (RESEND_API_KEY or SMTP_HOST)');
  const site = env.SITE_URL || 'https://jahrastababylon.github.io/grabagit-booking/';
  const rows = await rest('notify_pending', { p_limit: 200 });
  const byUser = new Map();
  for (const r of rows) { const k = r.user_id + '|' + ((r.studio && r.studio.slug) || ''); if (!byUser.has(k)) byUser.set(k, []); byUser.get(k).push(r); }   // one e-mail per family per studio
  const report = { families: byUser.size, sent: 0, skipped: 0, failed: 0, errors: [] };
  for (const list of byUser.values()) {
    const ids = list.map((r) => r.id), st = list[0].studio || {}, mail = buildEmail(list[0].name, list, site, st);
    if (!mail) { await rest('notify_mark', { p_ids: ids }); report.skipped++; continue; }   // e.g. proposal already answered
    try { await sendMail(env, list[0].email, mail, fetchImpl, st); await rest('notify_mark', { p_ids: ids }); report.sent++; }
    catch (e) { const m = String(e && e.message || e).slice(0, 300); await rest('notify_mark', { p_ids: ids, p_error: m }); report.failed++; report.errors.push(m); }
  }
  return report;
}

async function allowed(req, env, fetchImpl = fetch) {
  if (env.CRON_SECRET && req.headers.get('x-cron-secret') === env.CRON_SECRET) return true;
  const auth = req.headers.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return false;
  const u = await fetchImpl(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: auth } });
  if (!u.ok) return false;
  const { id } = await u.json();
  const q = (path) => fetchImpl(`${env.SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` } }).then((r) => r.ok ? r.json() : []);
  const uid = encodeURIComponent(id);
  if ((await q(`platform_admins?select=user_id&user_id=eq.${uid}`)).length) return true;
  return (await q(`studio_members?select=role&user_id=eq.${uid}&role=in.(admin,staff)`)).length > 0;
}

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret, x-studio' };
if (typeof Deno !== 'undefined') {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    const env = Deno.env.toObject(), json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
    try {
      if (!(await allowed(req, env))) return json({ error: 'not allowed' }, 401);
      return json({ ok: true, at: new Date().toISOString(), ...(await sendAll(env)) });
    } catch (e) { return json({ error: String(e && e.message || e) }, 500); }
  });
}
