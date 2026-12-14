// Creates a Stripe Checkout Session for a parent's selected charges.
// Prices are computed in the database (checkout_create), never taken from the browser.
// Secrets: STRIPE_SECRET_KEY, SITE_URL (comma-separated list of allowed return URLs).
import Stripe from 'npm:stripe@17';
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-studio',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', { httpClient: Stripe.createFetchHttpClient() });
const URL_ = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SB_PUBLISHABLE_KEY')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SB_SECRET_KEY')!;
const SITES = (Deno.env.get('SITE_URL') ?? '').split(',').map((s) => s.trim()).filter(Boolean);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { keys = [], rent = false, return_url = '' } = await req.json();
    const asUser = createClient(URL_, ANON, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '', 'x-studio': req.headers.get('x-studio') ?? '' } } });
    const { data: { user } } = await asUser.auth.getUser();
    if (!user) return json({ error: 'sign in first' }, 401);

    const { data: co, error } = await asUser.rpc('checkout_create', { p_keys: keys, p_rent: rent });
    if (error) return json({ error: error.message }, 400);

    const admin = createClient(URL_, SERVICE);
    if (co.total <= 0) { // fully covered by the family's balance
      const { error: e2 } = await admin.rpc('finalize_checkout', { p_checkout: co.id, p_method: 'stripe', p_ref: 'balance' });
      if (e2) return json({ error: e2.message }, 400);
      return json({ paid: true });
    }

    const { data: st } = await admin.from('checkouts').select('studios(name)').eq('id', co.id).single();
    const studioName = (st as any)?.studios?.name ?? 'GRAB STUDIO';
    const base = SITES.find((s) => String(return_url).startsWith(s)) ? String(return_url) : (SITES[0] ?? '');
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      currency: 'pln',
      customer_email: user.email,
      client_reference_id: co.id,
      metadata: { checkout_id: co.id },
      payment_method_types: ['card', 'blik', 'p24'],
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'pln',
          unit_amount: co.total * 100,
          product_data: { name: `${studioName} · zajęcia (${co.keys.length + (co.rent ? 1 : 0)} poz.)` },
        },
      }],
      success_url: `${base}${base.includes('?') ? '&' : '?'}paid=1`,
      cancel_url: `${base}${base.includes('?') ? '&' : '?'}paid=0`,
    });
    await admin.from('checkouts').update({ stripe_session: session.id }).eq('id', co.id);
    return json({ url: session.url });
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
