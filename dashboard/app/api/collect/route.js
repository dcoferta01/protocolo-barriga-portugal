import { writeEvent } from '../../../lib/store.js';
import { geoFrom } from '../../../lib/auth.js';
import { isOffer, DEFAULT_OFFER } from '../../../lib/offers.js';

const TYPES = new Set(['pageview', 'start', 'step', 'lead', 'checkout', 'result']);
const LOCS = new Set(['pt-PT', 'it', 'fr']);
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
};

export function OPTIONS() { return new Response(null, { status: 204, headers: CORS }); }

export async function POST(req) {
  let b;
  try { b = JSON.parse(await req.text()); } catch { return new Response('json', { status: 400, headers: CORS }); }
  if (!b || !b.v || !TYPES.has(b.type)) return new Response('evento', { status: 400, headers: CORS });

  const geo = geoFrom(req);
  let step_idx = null;
  if (b.type === 'step' && typeof b.step === 'string') {
    const m = b.step.match(/^(\d+)\|/);
    if (m) step_idx = Number(m[1]);
  }
  // Poupança de armazenamento (plano grátis): dos "step" só guardamos o passo "viu a oferta" (95).
  // Os restantes marcos vêm em tipos próprios (pageview/start/lead/result/checkout).
  if (b.type === 'step' && step_idx !== 95) {
    return new Response(null, { status: 204, headers: CORS });
  }
  try {
    await writeEvent({
      v: String(b.v).slice(0, 24),
      loc: LOCS.has(b.loc) ? b.loc : null,
      type: b.type, step_idx,
      country: geo.country, lat: geo.lat, lon: geo.lon,
      cmp: b.cmp || null, ad: b.ad || null,
      offer: isOffer(b.offer) ? b.offer : DEFAULT_OFFER,
    });
  } catch { /* não bloqueia o visitante se o armazenamento falhar */ }
  // nome/e-mail do visitante NÃO são guardados aqui; vão para o LEAD_WEBHOOK (CRM) no próprio quiz.
  return new Response(null, { status: 204, headers: CORS });
}
