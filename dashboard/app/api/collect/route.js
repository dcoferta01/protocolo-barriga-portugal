import { q } from '../../../lib/db.js';
import { geoFrom } from '../../../lib/auth.js';

const TYPES = new Set(['pageview', 'start', 'step', 'lead', 'checkout', 'result']);
const LOCS = new Set(['pt-PT', 'it', 'fr']);
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
};
const cut = (v, n = 160) => (v == null ? null : String(v).slice(0, n));

export function OPTIONS() { return new Response(null, { status: 204, headers: CORS }); }

export async function POST(req) {
  let b;
  try { b = JSON.parse(await req.text()); } catch { return new Response('json', { status: 400, headers: CORS }); }
  if (!b || !b.v || !TYPES.has(b.type)) return new Response('evento', { status: 400, headers: CORS });

  const geo = geoFrom(req);
  const ua = req.headers.get('user-agent') || '';
  const device = /mobi|android|iphone|ipad/i.test(ua) ? 'mobile' : 'desktop';
  const loc = LOCS.has(b.loc) ? b.loc : null;

  let step_idx = null, step_key = null;
  if (b.type === 'step' && typeof b.step === 'string') {
    const m = b.step.match(/^(\d+)\|(.+)$/);
    if (m) { step_idx = Number(m[1]); step_key = cut(m[2], 40); }
  }
  const level = Number.isFinite(Number(b.level)) ? Number(b.level) : null;

  await q(
    `INSERT INTO events (visitor_id, loc, type, step_idx, step_key, level, country, city, region, lat, lon, device)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [cut(b.v, 64), loc, b.type, step_idx, step_key, level, geo.country, cut(geo.city, 80), geo.region, geo.lat, geo.lon, device],
  );

  if (b.type === 'lead' && b.email) {
    await q(
      `INSERT INTO leads (visitor_id, loc, name, email, whatsapp, country, city, lat, lon)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (visitor_id) DO UPDATE SET name=EXCLUDED.name, email=EXCLUDED.email, whatsapp=EXCLUDED.whatsapp`,
      [cut(b.v, 64), loc, cut(b.name, 80), cut(b.email, 160), cut(b.whatsapp, 40), geo.country, cut(geo.city, 80), geo.lat, geo.lon],
    );
  }
  return new Response(null, { status: 204, headers: CORS });
}
