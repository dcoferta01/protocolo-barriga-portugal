import crypto from 'node:crypto';
import { writeSale } from '../../../lib/store.js';
import { offerOfProduct, isOffer } from '../../../lib/offers.js';

// Webhook da Hotmart (2.0). Variável HOTMART_HOTTOK. A localização (país/lat/lon) da venda
// pode ser enviada no "sck" pelo próprio quiz; caso contrário fica sem ponto no globo.
const LOC_OF = { 'pt-pt': 'pt-PT', pt: 'pt-PT', it: 'it', fr: 'fr' };
const APPROVED = new Set(['APPROVED', 'COMPLETE', 'PURCHASE_APPROVED', 'PURCHASE_COMPLETE']);

export async function POST(req) {
  const expected = process.env.HOTMART_HOTTOK || '';
  const got = req.headers.get('x-hotmart-hottok') || '';
  if (!expected || got.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected))) {
    return new Response('não autorizado', { status: 401 });
  }
  let body;
  try { body = await req.json(); } catch { return new Response('json', { status: 400 }); }
  const p = body?.data?.purchase || {};
  if (!p.transaction) return new Response('sem transação', { status: 200 });
  const status = String(p.status || body.event || '').toUpperCase();
  if (!APPROVED.has(status)) return new Response('ok', { status: 200 });

  const loc = LOC_OF[String(p.origin?.src || '').toLowerCase()] || null;
  // oferta: 1º pelo ?offer= do URL do webhook; senão pelo ID do produto Hotmart
  const qOffer = new URL(req.url).searchParams.get('offer');
  const productId = body?.data?.product?.id ?? body?.data?.product?.ucode ?? p.product?.id;
  const offer = isOffer(qOffer) ? qOffer : offerOfProduct(productId);
  try {
    await writeSale({
      tx: String(p.transaction).slice(0, 24),
      loc,
      value: Number(p.price?.value ?? 0),
      lat: null, lon: null, country: null,
      offer,
    });
  } catch { /* ignora falhas de escrita */ }
  return new Response('ok', { status: 200 });
}
