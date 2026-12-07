// Integração com o UTMify (API Oficial de leitura — "Data Query").
// Puxa as métricas de cada oferta (gasto, CPA, ROAS, cliques, leads, vendas)
// direto do dashboard do UTMify. A chave NÃO expira.
//
// Env necessários:
//   UTMIFY_API_KEY               -> token gerado em: Avançado -> API Oficial -> Novo Token
//   UTMIFY_DASHBOARD_<SUFIXO>    -> ID do dashboard de cada oferta (ex: UTMIFY_DASHBOARD_BARRIGA)
//                                   (também aceita UTMIFY_DASHBOARD_ID como global)
// Opcional (filtro quando as ofertas partilham o mesmo dashboard):
//   UTMIFY_PRODUCTS_<SUFIXO>     -> nomes de produto separados por vírgula
//
// Guarda um snapshot no Blob (utmify/<oferta>.json) lido pelo dashboard.
import { put, list } from '@vercel/blob';
import { getOffer, OFFERS, DEFAULT_OFFER } from './offers.js';

const BASE = process.env.UTMIFY_QUERY_URL || 'https://query-api.utmify.com.br';
const KEY = () => process.env.UTMIFY_API_KEY || '';
const sfx = (offer) => getOffer(offer).metaEnvSuffix || '';
const DASH = (offer) =>
  process.env[`UTMIFY_DASHBOARD_${sfx(offer)}`] || process.env.UTMIFY_DASHBOARD_ID || '';
const PRODUCTS = (offer) => {
  const raw = process.env[`UTMIFY_PRODUCTS_${sfx(offer)}`] || '';
  return raw ? raw.split(',').map((s) => s.trim()).filter(Boolean) : null;
};
const BLOB = () => process.env.BLOB_READ_WRITE_TOKEN || '';

export function utmifyConfigured(offer = DEFAULT_OFFER) {
  return KEY().length > 0 && DASH(offer).length > 0;
}
export function anyUtmifyConfigured() {
  return OFFERS.some((o) => utmifyConfigured(o.id));
}

const c = (v) => (Number.isFinite(Number(v)) ? Number(v) / 100 : 0); // cêntimos -> unidade
const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

// Puxa o resumo de uma oferta no UTMify e guarda o snapshot normalizado.
export async function syncUtmify({ days = 14, offer = DEFAULT_OFFER } = {}) {
  if (!utmifyConfigured(offer)) throw new Error('UTMify não configurado (falta chave e/ou dashboard).');
  const until = new Date();
  const since = new Date(Date.now() - days * 86400000);
  const iso = (d) => d.toISOString();
  const body = { from: iso(since), to: iso(until) };
  const prods = PRODUCTS(offer);
  if (prods) body.productNames = prods;

  const url = `${BASE}/public-api/v1/dashboards/${encodeURIComponent(DASH(offer))}/summary`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'x-api-key': KEY(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const reason = data?.reason || data?.message || `HTTP ${res.status}`;
    throw new Error(`UTMify: ${reason}`);
  }

  const ads = data.ads || {};
  const orders = data.orders || {};
  const revenue = data.revenue || {};
  const result = data.result || {};
  const currency = data.currency || 'EUR';

  const spend = c(ads.spend);
  const sales = n(orders.approved);
  const snapshot = {
    ts: Date.now(),
    offer,
    source: 'utmify',
    currency,
    since: iso(since).slice(0, 10),
    until: iso(until).slice(0, 10),
    totals: {
      spend,
      clicks: n(ads.clicks),
      pageViews: n(ads.pageViews),
      initiateCheckouts: n(ads.initiateCheckouts),
      leads: n(ads.leads),
      sales,
      ordersTotal: n(orders.total),
      refunded: n(orders.refunded),
      revenue: c(revenue.gross),
      revenueNet: c(revenue.net),
      profit: c(result.profit),
      // derivadas: usa as do UTMify quando vêm; senão calcula
      cpa: result.cpa != null ? c(result.cpa) : sales ? spend / sales : null,
      cpc: ads.clicks ? spend / n(ads.clicks) : null,
      roas: result.roas != null ? n(result.roas) : spend ? c(revenue.gross) / spend : null,
      roi: result.roi != null ? n(result.roi) : null,
      avgTicket: result.avgTicket != null ? c(result.avgTicket) : null,
    },
    byPlatform: ads.byPlatform
      ? Object.fromEntries(Object.entries(ads.byPlatform).map(([k, v]) => [k, c(v)]))
      : {},
  };

  await put(`utmify/${offer}.json`, JSON.stringify(snapshot), {
    access: 'public', addRandomSuffix: false, token: BLOB(),
    contentType: 'application/json', cacheControlMaxAge: 0,
  });
  return { offer, spend: snapshot.totals.spend, sales: snapshot.totals.sales };
}

export async function readUtmify(offer = DEFAULT_OFFER) {
  if (!BLOB()) return null;
  try {
    const r = await list({ prefix: `utmify/${offer}`, limit: 1, token: BLOB() });
    const b = r.blobs[0];
    if (!b) return null;
    const res = await fetch(b.url + '?t=' + Date.now());
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}
