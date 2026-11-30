import { q } from '../../../lib/db.js';
import { isLoggedIn } from '../../../lib/auth.js';
import crypto from 'node:crypto';

const LOCS = ['pt-PT', 'it', 'fr'];
const APPROVED = `status IN ('APPROVED','COMPLETE','PURCHASE_APPROVED','PURCHASE_COMPLETE')`;

function apiKeyOk(req) {
  const k = process.env.CLAUDE_API_KEY;
  if (!k) return false;
  const got = (req.headers.get('x-api-key') || (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''));
  return got.length === k.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(k));
}

export async function GET(req) {
  if (!(await isLoggedIn()) && !apiKeyOk(req)) return Response.json({ erro: 'não autorizado' }, { status: 401 });

  const [base, half, leadsByLoc, salesByLoc, drop, gViz, gLead, gChk, gSale, recentLeads, recentSales] = await Promise.all([
    q(`SELECT loc,
         count(DISTINCT visitor_id) FILTER (WHERE type='pageview') AS visitors,
         count(DISTINCT visitor_id) FILTER (WHERE type='start') AS started,
         count(DISTINCT visitor_id) FILTER (WHERE type='result') AS result,
         count(DISTINCT visitor_id) FILTER (WHERE type='checkout') AS checkout,
         count(DISTINCT visitor_id) FILTER (WHERE type='step' AND step_idx=95) AS offer
       FROM events GROUP BY loc`),
    q(`SELECT loc, count(*) AS n FROM (
         SELECT loc, visitor_id, max(step_idx) FILTER (WHERE step_idx < 90) AS mx
         FROM events WHERE type='step' GROUP BY loc, visitor_id) t WHERE mx >= 15 GROUP BY loc`),
    q(`SELECT loc, count(*) AS n FROM leads GROUP BY loc`),
    q(`SELECT loc, count(*) AS n, coalesce(sum(value),0) AS total FROM sales WHERE ${APPROVED} GROUP BY loc`),
    q(`SELECT loc, step_idx, count(DISTINCT visitor_id) AS n FROM events WHERE type='step' AND step_idx BETWEEN 1 AND 40 GROUP BY loc, step_idx ORDER BY step_idx`),
    q(`SELECT lat, lon, loc FROM events WHERE type='pageview' AND lat IS NOT NULL ORDER BY ts DESC LIMIT 400`),
    q(`SELECT lat, lon, loc FROM leads WHERE lat IS NOT NULL ORDER BY ts DESC LIMIT 200`),
    q(`SELECT lat, lon, loc FROM events WHERE type='checkout' AND lat IS NOT NULL ORDER BY ts DESC LIMIT 200`),
    q(`SELECT lat, lon, loc, value FROM sales WHERE lat IS NOT NULL AND ${APPROVED} ORDER BY ts DESC LIMIT 200`),
    q(`SELECT loc, name, email, whatsapp, country, city, ts FROM leads ORDER BY ts DESC LIMIT 60`),
    q(`SELECT loc, value, currency, country, city, ts FROM sales WHERE ${APPROVED} ORDER BY ts DESC LIMIT 60`),
  ]);

  const by = (rows) => Object.fromEntries(rows.map((r) => [r.loc || '?', r]));
  const B = by(base), H = by(half), L = by(leadsByLoc), SA = by(salesByLoc);
  const n = (x) => Number(x || 0);

  const perLoc = {};
  const totals = { visitors: 0, started: 0, half: 0, leads: 0, result: 0, offer: 0, checkout: 0, sales: 0, revenue: 0 };
  for (const loc of LOCS) {
    const row = {
      visitors: n(B[loc]?.visitors), started: n(B[loc]?.started), half: n(H[loc]?.n),
      leads: n(L[loc]?.n), result: n(B[loc]?.result), offer: n(B[loc]?.offer),
      checkout: n(B[loc]?.checkout), sales: n(SA[loc]?.n), revenue: n(SA[loc]?.total),
    };
    perLoc[loc] = row;
    for (const k of Object.keys(totals)) totals[k] += row[k];
  }

  const dropByLoc = {};
  for (const loc of LOCS) dropByLoc[loc] = [];
  for (const r of drop) if (dropByLoc[r.loc]) dropByLoc[r.loc].push({ idx: n(r.step_idx), n: n(r.n) });

  const clean = (rows) => rows.filter((r) => r.lat != null && r.lon != null).map((r) => ({ lat: Number(r.lat), lon: Number(r.lon), loc: r.loc }));

  return Response.json({
    updatedAt: new Date().toISOString(),
    locs: LOCS,
    perLoc, totals,
    dropByLoc,
    globe: { visitors: clean(gViz), leads: clean(gLead), checkouts: clean(gChk), sales: clean(gSale) },
    recentLeads: recentLeads.map((r) => ({ loc: r.loc, name: r.name, email: r.email, whatsapp: r.whatsapp, country: r.country, city: r.city, ts: r.ts })),
    recentSales: recentSales.map((r) => ({ loc: r.loc, value: n(r.value), currency: r.currency, country: r.country, city: r.city, ts: r.ts })),
  });
}
