// GRAB STUDIO · two-way sync with Google Calendar
//
// CRM → Google: every lesson, group class and rehearsal booking is written to the Google calendar of its
//               room and of its teacher (calendars are linked in the studio panel).
// Google → CRM: any other event in those calendars (a service visit, a day off) blocks that time for booking.
//
// Runs every few minutes from pg_cron, or on demand by an admin ("Synchronizuj teraz").
// Secrets (Supabase → Edge Functions → Secrets):
//   GOOGLE_SA_JSON  – the JSON key of a Google service account; share each calendar with its e-mail
//                     ("Make changes to events")
//   CRON_SECRET     – any long random string; pg_cron sends it in the x-cron-secret header
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
// Deploy with JWT verification switched off (the function checks the caller itself).
// Plain JavaScript inside a .ts file on purpose: the same file runs in Deno and in the Node test.

const DAYS_BACK = 1;
const DAYS_AHEAD = 120;
const GAPI = 'https://www.googleapis.com/calendar/v3';

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlStr = (s) => b64url(new TextEncoder().encode(s));

export async function googleToken(sa, fetchImpl = fetch) {
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const head = b64urlStr(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64urlStr(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/calendar',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3300 }));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${claims}`));
  const r = await fetchImpl('https://oauth2.googleapis.com/token', { method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claims}.${b64url(sig)}` }) });
  const j = await r.json();
  if (!r.ok || !j.access_token) throw new Error('Google sign-in failed: ' + (j.error_description || j.error || r.status));
  return j.access_token;
}

// Europe/Warsaw midnight of a date (for all-day events)
export function warsawMidnight(dateStr) {
  const probe = new Date(dateStr + 'T12:00:00Z');
  const off = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Warsaw', timeZoneName: 'shortOffset' })
    .formatToParts(probe).find((p) => p.type === 'timeZoneName').value;          // "GMT+1"
  const m = off.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  const sign = m ? m[1] : '+', hh = m ? m[2].padStart(2, '0') : '00', mm = m && m[3] ? m[3] : '00';
  return `${dateStr}T00:00:00${sign}${hh}:${mm}`;
}

const same = (a, b) => Date.parse(a) === Date.parse(b);

export async function syncAll(env, fetchImpl = fetch) {
  const rest = async (fn, args) => {
    const r = await fetchImpl(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST',
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args || {}) });
    const j = await r.json();
    if (!r.ok) throw new Error(`${fn}: ${j.message || r.status}`);
    return j;
  };
  const sa = typeof env.GOOGLE_SA_JSON === 'string' ? JSON.parse(env.GOOGLE_SA_JSON) : env.GOOGLE_SA_JSON;
  const token = await googleToken(sa, fetchImpl);
  const g = async (method, path, body) => {
    const r = await fetchImpl(GAPI + path, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined });
    if (r.status === 204 || r.status === 410) return null;          // deleted / already gone
    const j = await r.json();
    if (!r.ok) throw new Error(`Google ${method} ${path.split('?')[0]}: ${(j.error && j.error.message) || r.status}`);
    return j;
  };

  const day = 864e5, from = new Date(Date.now() - DAYS_BACK * day), to = new Date(Date.now() + DAYS_AHEAD * day);
  const ymd = (d) => d.toISOString().slice(0, 10);
  const cals = await rest('gcal_calendar_list');
  const desired = await rest('gcal_desired', { p_from: ymd(from), p_to: ymd(to) });
  const report = [];

  for (const cal of cals) {
    const id = encodeURIComponent(cal.calendar_id);
    const out = { calendar: cal.calendar_id, created: 0, updated: 0, deleted: 0, blocks: 0, error: null };
    try {
      const events = [];
      let page = '';
      do {
        const q = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: 'true', maxResults: '2500', showDeleted: 'false' });
        if (page) q.set('pageToken', page);
        const j = await g('GET', `/calendars/${id}/events?${q}`);
        events.push(...(j.items || []));
        page = j.nextPageToken || '';
      } while (page);

      const want = new Map(desired.filter((d) => d.calendar_id === cal.calendar_id).map((d) => [d.key, d]));
      const ours = new Map(), blocks = [];
      for (const ev of events) {
        const key = ev.extendedProperties && ev.extendedProperties.private && ev.extendedProperties.private.gag_key;
        if (key) {
          if (ours.has(key) || !want.has(key)) { await g('DELETE', `/calendars/${id}/events/${encodeURIComponent(ev.id)}`); out.deleted++; }
          else ours.set(key, ev);
        } else if (ev.status !== 'cancelled' && ev.transparency !== 'transparent') {
          const start = ev.start.dateTime || warsawMidnight(ev.start.date);
          const end = ev.end.dateTime || warsawMidnight(ev.end.date);
          blocks.push({ id: ev.id, start, end, title: ev.summary || '' });
        }
      }
      for (const [key, d] of want) {
        const body = { summary: d.summary, description: d.description, location: d.location,
          start: { dateTime: d.starts_at, timeZone: 'Europe/Warsaw' }, end: { dateTime: d.ends_at, timeZone: 'Europe/Warsaw' },
          extendedProperties: { private: { gag_key: key } } };
        const ev = ours.get(key);
        if (!ev) { await g('POST', `/calendars/${id}/events`, body); out.created++; }
        else if (!same(ev.start.dateTime, d.starts_at) || !same(ev.end.dateTime, d.ends_at) || (ev.summary || '') !== d.summary
                 || (ev.location || '') !== (d.location || '') || (ev.description || '') !== (d.description || '')) {
          await g('PATCH', `/calendars/${id}/events/${encodeURIComponent(ev.id)}`, body); out.updated++;
        }
      }
      out.blocks = await rest('gcal_set_blocks', { p_calendar: cal.calendar_id, p_from: from.toISOString(), p_to: to.toISOString(), p_blocks: blocks });
    } catch (e) {
      out.error = String(e && e.message || e);
    }
    report.push(out);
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
  return (await q(`studio_members?select=role&user_id=eq.${uid}&role=in.(admin)`)).length > 0;
}

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret, x-studio' };

if (typeof Deno !== 'undefined') {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    const env = Deno.env.toObject();
    try {
      if (!(await allowed(req, env))) return new Response(JSON.stringify({ error: 'not allowed' }), { status: 401, headers: { ...cors, 'Content-Type': 'application/json' } });
      if (!env.GOOGLE_SA_JSON) return new Response(JSON.stringify({ error: 'GOOGLE_SA_JSON secret is missing' }), { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } });
      const report = await syncAll(env);
      return new Response(JSON.stringify({ ok: true, at: new Date().toISOString(), report }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    } catch (e) {
      return new Response(JSON.stringify({ error: String(e && e.message || e) }), { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } });
    }
  });
}
