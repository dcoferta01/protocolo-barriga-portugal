import crypto from 'node:crypto';
import { isLoggedIn } from '../../../lib/auth.js';
import { readAll } from '../../../lib/store.js';
import { aggregate, combineOffers } from '../../../lib/aggregate.js';
import { readMeta, metaMetrics, metaConfigured, anyMetaConfigured } from '../../../lib/meta.js';
import { readUtmify, utmifyConfigured, anyUtmifyConfigured } from '../../../lib/utmify.js';
import { OFFERS } from '../../../lib/offers.js';
import { fetchOfferSummary } from '../../../lib/ugc.js';
import { buildRecs, stampStatus } from '../../../lib/recommend.js';
import { readActions } from '../../../lib/actions.js';

// marca de conferência completa: um "lote" a cada 40 visitas
function reviewOf(view) {
  const v = Number(view?.totals?.visitors || 0);
  const level = Math.floor(v / 40);
  return { visitors: v, level, next: (level + 1) * 40, faltam: Math.max(0, (level + 1) * 40 - v) };
}

function keyEq(got, k) {
  return !!k && !!got && got.length === k.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(k));
}
function apiKeyOk(req) {
  const got = (req.headers.get('x-api-key') || (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''));
  // chave geral ou chave de automação (ambas segredos no Vercel) — leitura do resumo
  return keyEq(got, process.env.CLAUDE_API_KEY) || keyEq(got, process.env.AUTOMATION_KEY);
}

// As vendas de TODAS as ofertas chegam pelo webhook da Hotmart ao próprio dashboard
// (guardadas no store local com offer='ugc' etc.). O funil da UGC vem remoto (sem vendas).
// Esta função mantém o funil remoto mas repõe as vendas vindas do store local.
function keepLocalSales(remote, local) {
  if (!local) return remote;
  const r = { ...remote };
  r.totals = { ...r.totals, sales: local.totals?.sales || 0, revenue: local.totals?.revenue || 0 };
  // vendas por idioma: soma as locais ao perLoc remoto
  r.perLoc = { ...(r.perLoc || {}) };
  for (const [loc, row] of Object.entries(local.perLoc || {})) {
    const base = r.perLoc[loc] || { visitors: 0, started: 0, half: 0, leads: 0, result: 0, offer: 0, checkout: 0, sales: 0, revenue: 0 };
    r.perLoc[loc] = { ...base, sales: row.sales || 0, revenue: row.revenue || 0 };
  }
  r.globe = { ...(r.globe || {}), sales: (local.globe && local.globe.sales) || [] };
  r.recentSales = local.recentSales || [];
  // vendas por dia: funde a coluna 'sales' local no 'daily' remoto
  const salesByDay = new Map();
  for (const d of local.daily || []) salesByDay.set(d.date, d.sales || 0);
  r.daily = (r.daily || []).map((d) => ({ ...d, sales: salesByDay.get(d.date) || 0 }));
  return r;
}

// soma os snapshots Meta de cada oferta num só (para a visão "Todas")
function combineMeta(byOffer) {
  const metas = Object.values(byOffer).map((o) => o?.meta).filter(Boolean);
  if (!metas.length) return null;
  const sum = (f) => metas.reduce((t, m) => t + Number(m.totals?.[f] || 0), 0);
  const spend = sum('spend'), impressions = sum('impressions'), clicks = sum('clicks'), purchases = sum('purchases'), leads = sum('leads');
  const revenue = Object.values(byOffer).reduce((t, o) => t + Number(o?.totals?.revenue || 0), 0);
  const siteLeads = Object.values(byOffer).reduce((t, o) => t + Number(o?.totals?.leads || 0), 0);
  const siteSales = Object.values(byOffer).reduce((t, o) => t + Number(o?.totals?.sales || 0), 0);
  const totals = {
    spend, impressions, clicks, purchases, leads,
    ctr: impressions ? (clicks / impressions) * 100 : null,
    cpc: clicks ? spend / clicks : null,
    cpm: impressions ? (spend / impressions) * 1000 : null,
    cpa: purchases ? spend / purchases : null,
    cpl: leads ? spend / leads : null,
    custoPorLeadSite: siteLeads ? spend / siteLeads : null,
    custoPorVendaSite: siteSales ? spend / siteSales : null,
    roas: spend ? revenue / spend : null,
  };
  const first = metas[0];
  return {
    ts: Date.now(), since: first.since, until: first.until, currency: first.currency || 'EUR', fx: first.fx || null,
    totals,
    campaigns: metas.flatMap((m) => m.campaigns || []).sort((a, b) => b.spend - a.spend).slice(0, 50),
    ads: metas.flatMap((m) => m.ads || []).sort((a, b) => b.spend - a.spend).slice(0, 50),
  };
}

// soma os snapshots UTMify de cada oferta num só (para a visão "Todas")
function combineUtmify(byOffer) {
  const us = Object.values(byOffer).map((o) => o?.utmify).filter(Boolean);
  if (!us.length) return null;
  const sum = (f) => us.reduce((t, u) => t + Number(u.totals?.[f] || 0), 0);
  const spend = sum('spend'), sales = sum('sales'), revenue = sum('revenue');
  const clicks = sum('clicks'), leads = sum('leads'), pageViews = sum('pageViews');
  const first = us[0];
  return {
    ts: Date.now(), source: 'utmify', currency: first.currency || 'EUR',
    since: first.since, until: first.until,
    totals: {
      spend, sales, revenue, clicks, leads, pageViews,
      initiateCheckouts: sum('initiateCheckouts'),
      profit: sum('profit'),
      cpa: sales ? spend / sales : null,
      cpc: clicks ? spend / clicks : null,
      roas: spend ? revenue / spend : null,
    },
    byPlatform: {},
  };
}

const g = globalThis;

export async function GET(req) {
  if (!(await isLoggedIn()) && !apiKeyOk(req)) return Response.json({ erro: 'não autorizado' }, { status: 401 });
  try {
    if (!g.__sum || Date.now() - g.__sumAt > 300000) {
      const agg = aggregate(await readAll());

      // ofertas com dados remotos (ex.: UGC): funil vem remoto, vendas ficam do store local
      for (const o of OFFERS) {
        if (o.source === 'remote') {
          const local = agg.byOffer[o.id];
          const remote = await fetchOfferSummary(o);
          agg.byOffer[o.id] = keepLocalSales(remote, local);
        }
      }
      // Métricas por oferta: UTMify (principal) + Meta (opcional)
      for (const o of OFFERS) {
        const bo = agg.byOffer[o.id];
        if (!bo) continue;
        bo.meta = metaMetrics(await readMeta(o.id), bo);
        bo.metaOn = metaConfigured(o.id);
        bo.utmify = await readUtmify(o.id);
        bo.utmifyOn = utmifyConfigured(o.id);
      }
      // combinado reconstruído a partir das ofertas (já com remoto)
      agg.combined = combineOffers(agg.byOffer);
      agg.combined.meta = combineMeta(agg.byOffer);
      agg.combined.metaOn = anyMetaConfigured();
      agg.combined.utmify = combineUtmify(agg.byOffer);
      agg.combined.utmifyOn = anyUtmifyConfigured();
      agg.metaOn = anyMetaConfigured();
      agg.utmifyOn = anyUtmifyConfigured();

      // recomendações + estado (confirmar/dispensar) + marca de conferência a cada 40 visitas
      const actions = await readActions();
      for (const o of OFFERS) {
        const bo = agg.byOffer[o.id];
        if (!bo) continue;
        bo.recs = stampStatus(buildRecs(bo, o.id), actions.items);
        bo.review = reviewOf(bo);
      }
      agg.combined.recs = stampStatus(buildRecs(agg.combined, 'all'), actions.items);
      agg.combined.review = reviewOf(agg.combined);
      agg.actionsUpdatedAt = actions.updatedAt;

      agg.updatedAt = new Date().toISOString();

      g.__sum = agg;
      g.__sumAt = Date.now();
    }
    return Response.json(g.__sum);
  } catch (e) {
    return Response.json({ erro: 'falha ao ler dados', detalhe: String(e?.message || e) }, { status: 500 });
  }
}
