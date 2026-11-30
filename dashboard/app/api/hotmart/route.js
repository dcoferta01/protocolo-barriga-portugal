import crypto from 'node:crypto';
import { q } from '../../../lib/db.js';

// Webhook da Hotmart (2.0). Variável HOTMART_HOTTOK. A localização da venda é
// recuperada do último evento do mesmo visitante (sck), para aparecer no globo.
const LOC_OF = { 'pt-pt': 'pt-PT', 'pt': 'pt-PT', it: 'it', fr: 'fr' };

export async function POST(req) {
  const expected = process.env.HOTMART_HOTTOK || '';
  const got = req.headers.get('x-hotmart-hottok') || '';
  if (!expected || got.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected))) {
    return new Response('não autorizado', { status: 401 });
  }
  let body;
  try { body = await req.json(); } catch { return new Response('json', { status: 400 }); }
  const p = body?.data?.purchase || {};
  const tx = p.transaction;
  if (!tx) return new Response('sem transação', { status: 200 });

  const sck = p.origin?.sck || null;
  const srcLoc = LOC_OF[String(p.origin?.src || '').toLowerCase()] || null;
  let geo = { country: null, city: null, lat: null, lon: null, loc: srcLoc };
  if (sck) {
    const rows = await q(`SELECT loc, country, city, lat, lon FROM events WHERE visitor_id=$1 AND lat IS NOT NULL ORDER BY ts DESC LIMIT 1`, [sck]);
    if (rows[0]) geo = { ...rows[0], loc: srcLoc || rows[0].loc };
  }
  await q(
    `INSERT INTO sales (transaction_id, ts, loc, value, currency, status, visitor_id, country, city, lat, lon, raw)
     VALUES ($1, to_timestamp($2/1000.0), $3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     ON CONFLICT (transaction_id) DO UPDATE SET status=EXCLUDED.status, raw=EXCLUDED.raw`,
    [String(tx), Number(p.approved_date || body.creation_date || Date.now()), geo.loc,
      Number(p.price?.value ?? 0), p.price?.currency_value || p.price?.currency_code || null,
      String(p.status || body.event || '').toUpperCase(), sck, geo.country, geo.city, geo.lat, geo.lon, JSON.stringify(body)],
  );
  return new Response('ok', { status: 200 });
}
