// Integração com o Gerenciador de Anúncios (Meta Marketing API).
// Precisa de META_ACCESS_TOKEN (permissão ads_read) e META_AD_ACCOUNT_ID (só o número).
// O resultado é guardado num snapshot no Blob (meta/latest.json) e lido pelo dashboard.
import { put, list } from '@vercel/blob';
import { getOffer, OFFERS, DEFAULT_OFFER } from './offers.js';

// env por oferta: META_ACCESS_TOKEN_UGC tem prioridade; senão usa o global.
// (As duas ofertas partilham a mesma conta/token; a separação é pelo NOME da campanha.)
const sfx = (offer) => getOffer(offer).metaEnvSuffix || '';
const envFor = (base, offer) => process.env[`${base}_${sfx(offer)}`] || process.env[base] || '';
const TOKEN = (offer) => envFor('META_ACCESS_TOKEN', offer);
const ACCOUNT = (offer) => String(envFor('META_AD_ACCOUNT_ID', offer)).replace(/^act_/, '');
const VERSION = process.env.META_API_VERSION || 'v21.0';
const BLOB = () => process.env.BLOB_READ_WRITE_TOKEN || '';

export function metaConfigured(offer = DEFAULT_OFFER) { return TOKEN(offer).length > 0 && ACCOUNT(offer).length > 0; }
export function anyMetaConfigured() { return OFFERS.some((o) => metaConfigured(o.id)); }

const PURCHASE = ['omni_purchase', 'purchase', 'offsite_conversion.fb_pixel_purchase'];
const LEADS = ['lead', 'offsite_conversion.fb_pixel_lead'];
function pick(actions, types) {
  if (!Array.isArray(actions)) return 0;
  for (const t of types) { const h = actions.find((a) => a.action_type === t); if (h) return Number(h.value) || 0; }
  return 0;
}

async function fetchAll(url) {
  const out = []; let next = url; let guard = 0;
  while (next && guard++ < 40) {
    const res = await fetch(next);
    const body = await res.json();
    if (!res.ok || body.error) throw new Error(body.error?.message || `HTTP ${res.status}`);
    out.push(...(body.data || []));
    next = body.paging?.next || null;
  }
  return out;
}

export async function syncMeta({ days = 14, offer = DEFAULT_OFFER } = {}) {
  if (!metaConfigured(offer)) throw new Error('META não configurada (falta token e/ou ID da conta).');
  const base = `https://graph.facebook.com/${VERSION}/act_${ACCOUNT(offer)}`;
  const tk = encodeURIComponent(TOKEN(offer));
  const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  const until = new Date().toISOString().slice(0, 10);
  const tr = encodeURIComponent(JSON.stringify({ since, until }));
  const fields = 'ad_id,ad_name,campaign_id,campaign_name,spend,impressions,clicks,inline_link_clicks,actions';
  let currency = 'EUR';
  try { const acc = await (await fetch(`${base}?fields=currency&access_token=${tk}`)).json(); if (acc.currency) currency = acc.currency; } catch {}
  const rows = await fetchAll(`${base}/insights?level=ad&time_range=${tr}&fields=${fields}&limit=400&access_token=${tk}`);

  const allAds = rows.map((r) => ({
    ad_id: r.ad_id, ad_name: r.ad_name, campaign_id: r.campaign_id, campaign_name: r.campaign_name,
    spend: Number(r.spend || 0), impressions: Number(r.impressions || 0),
    clicks: Number(r.inline_link_clicks ?? r.clicks ?? 0),
    purchases: Math.round(pick(r.actions, PURCHASE)), leads: Math.round(pick(r.actions, LEADS)),
  }));
  // conta partilhada: fica só com as campanhas desta oferta (pelo nome). Sem regra = tudo.
  const matchSrc = getOffer(offer).metaCampaignMatch;
  let re = null; try { re = matchSrc ? new RegExp(matchSrc, 'i') : null; } catch { re = null; }
  const ads = re ? allAds.filter((a) => re.test(a.campaign_name || '')) : allAds;
  const campaigns = {};
  for (const a of ads) {
    const c = campaigns[a.campaign_id] || (campaigns[a.campaign_id] = { id: a.campaign_id, name: a.campaign_name, spend: 0, impressions: 0, clicks: 0, purchases: 0, leads: 0 });
    for (const k of ['spend', 'impressions', 'clicks', 'purchases', 'leads']) c[k] += a[k];
  }
  const totals = ads.reduce((t, a) => { for (const k of ['spend', 'impressions', 'clicks', 'purchases', 'leads']) t[k] += a[k]; return t; }, { spend: 0, impressions: 0, clicks: 0, purchases: 0, leads: 0 });

  // câmbio para real (BRL): usa FX_BRL fixo se existir, senão busca o câmbio do dia
  let fxRate = null;
  const fxEnv = Number(process.env.FX_BRL);
  if (Number.isFinite(fxEnv) && fxEnv > 0) fxRate = fxEnv;
  else if (currency === 'BRL') fxRate = 1;
  else { try { const fr = await (await fetch(`https://open.er-api.com/v6/latest/${currency}`)).json(); if (fr?.rates?.BRL) fxRate = fr.rates.BRL; } catch {} }

  const snapshot = { ts: Date.now(), offer, account: ACCOUNT(offer), currency, since, until, totals, campaigns: Object.values(campaigns), ads, fx: { to: 'BRL', rate: fxRate } };
  await put(`meta/${offer}.json`, JSON.stringify(snapshot), { access: 'public', addRandomSuffix: false, token: BLOB(), contentType: 'application/json', cacheControlMaxAge: 0 });
  // retrocompat: mantém o nome antigo para a oferta principal
  if (offer === DEFAULT_OFFER) await put('meta/latest.json', JSON.stringify(snapshot), { access: 'public', addRandomSuffix: false, token: BLOB(), contentType: 'application/json', cacheControlMaxAge: 0 });
  return { offer, ads: ads.length };
}

export async function readMeta(offer = DEFAULT_OFFER) {
  if (!BLOB()) return null;
  const tryPrefix = async (prefix) => {
    try {
      const r = await list({ prefix, limit: 1, token: BLOB() });
      const b = r.blobs[0];
      if (!b) return null;
      const res = await fetch(b.url + '?t=' + Date.now());
      if (!res.ok) return null;
      return await res.json();
    } catch { return null; }
  };
  return (await tryPrefix(`meta/${offer}`)) || (offer === DEFAULT_OFFER ? await tryPrefix('meta/latest') : null);
}

// métricas derivadas, combinando o gasto do Meta com leads/vendas do site
export function metaMetrics(snapshot, site) {
  if (!snapshot) return null;
  const rate = (row) => ({
    ...row,
    ctr: row.impressions ? (row.clicks / row.impressions) * 100 : null,
    cpc: row.clicks ? row.spend / row.clicks : null,
    cpm: row.impressions ? (row.spend / row.impressions) * 1000 : null,
    cpa: row.purchases ? row.spend / row.purchases : null,
    cpl: row.leads ? row.spend / row.leads : null,
  });
  const totals = rate(snapshot.totals);
  // custo por lead/venda do SITE (mais fiel): gasto total ÷ e-mails/vendas do site
  const siteLeads = site?.totals?.leads || 0;
  const siteSales = site?.totals?.sales || 0;
  const revenue = site?.totals?.revenue || 0;
  totals.custoPorLeadSite = siteLeads ? snapshot.totals.spend / siteLeads : null;
  totals.custoPorVendaSite = siteSales ? snapshot.totals.spend / siteSales : null;
  totals.roas = snapshot.totals.spend ? revenue / snapshot.totals.spend : null;
  return {
    ts: snapshot.ts, since: snapshot.since, until: snapshot.until, currency: snapshot.currency || 'EUR', fx: snapshot.fx || null,
    totals,
    campaigns: snapshot.campaigns.map(rate).sort((a, b) => b.spend - a.spend),
    ads: snapshot.ads.map(rate).sort((a, b) => b.spend - a.spend).slice(0, 50),
  };
}
