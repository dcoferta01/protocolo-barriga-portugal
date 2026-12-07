// Transforma a lista de eventos e vendas no resumo que o dashboard mostra.
// Agora é multi-oferta: devolve { offers, byOffer, combined }.
import { OFFERS } from './offers.js';

const DEFAULT_LOCS = ['pt-PT', 'it', 'fr'];

// ---- agregação de UM conjunto (uma oferta, ou tudo combinado) ----
export function aggregateOne({ events, sales }, locsIn) {
  // idiomas: se a oferta declara os seus, usa SÓ esses (ex.: só Portugal).
  // Senão, os de omissão + os que aparecem nos dados (não perde nada).
  let LOCS;
  if (locsIn && locsIn.length) {
    LOCS = [...new Set(locsIn)];
  } else {
    const seen = new Set();
    for (const e of events) if (e.loc) seen.add(e.loc);
    for (const s of sales) if (s.loc) seen.add(s.loc);
    LOCS = [...new Set([...DEFAULT_LOCS, ...seen])];
  }
  const inLoc = (l) => LOCS.includes(l);
  // mantém só os eventos dos idiomas desta oferta (os outros não entram no painel)
  events = events.filter((e) => inLoc(e.loc));

  const perLoc = {};
  for (const loc of LOCS) perLoc[loc] = blank();

  const sets = {};
  for (const loc of LOCS) sets[loc] = { visitors: new Set(), started: new Set(), lead: new Set(), result: new Set(), offer: new Set(), checkout: new Set(), maxStep: new Map() };

  const drop = {}; for (const loc of LOCS) drop[loc] = new Map();
  const globe = { visitors: [], leads: [], checkouts: [], sales: [] };
  const recentLeads = [];
  const byAd = new Map();
  const byCmp = new Map();
  const bump = (map, key, field, v) => {
    if (!key) return;
    if (!map.has(key)) map.set(key, { visitors: new Set(), leads: new Set(), checkouts: new Set() });
    map.get(key)[field].add(v);
  };

  for (const e of events) {
    const loc = inLoc(e.loc) ? e.loc : null;
    if (loc) {
      const S = sets[loc];
      if (e.type === 'pageview') S.visitors.add(e.v);
      else if (e.type === 'start') S.started.add(e.v);
      else if (e.type === 'result') S.result.add(e.v);
      else if (e.type === 'checkout') S.checkout.add(e.v);
      else if (e.type === 'lead') S.lead.add(e.v);
      if (e.type === 'step' && e.step_idx != null) {
        if (e.step_idx === 95) S.offer.add(e.v);
        if (e.step_idx < 90) S.maxStep.set(e.v, Math.max(S.maxStep.get(e.v) || 0, e.step_idx));
        if (e.step_idx >= 1 && e.step_idx <= 40) { if (!drop[loc].has(e.step_idx)) drop[loc].set(e.step_idx, new Set()); drop[loc].get(e.step_idx).add(e.v); }
      }
    }
    if (e.lat != null && e.lon != null) {
      const pt = { lat: e.lat, lon: e.lon, loc: e.loc };
      if (e.type === 'pageview' && globe.visitors.length < 500) globe.visitors.push(pt);
      else if (e.type === 'lead' && globe.leads.length < 250) globe.leads.push(pt);
      else if (e.type === 'checkout' && globe.checkouts.length < 250) globe.checkouts.push(pt);
    }
    if (e.type === 'lead' && recentLeads.length < 60) recentLeads.push({ loc: e.loc, country: e.country, ts: e.ts });
    if (e.type === 'pageview') { bump(byAd, e.ad, 'visitors', e.v); bump(byCmp, e.cmp, 'visitors', e.v); }
    else if (e.type === 'lead') { bump(byAd, e.ad, 'leads', e.v); bump(byCmp, e.cmp, 'leads', e.v); }
    else if (e.type === 'checkout') { bump(byAd, e.ad, 'checkouts', e.v); bump(byCmp, e.cmp, 'checkouts', e.v); }
  }
  const toRows = (map) => [...map.entries()]
    .map(([key, s]) => ({ key, visitors: s.visitors.size, leads: s.leads.size, checkouts: s.checkouts.size }))
    .sort((a, b) => b.visitors - a.visitors).slice(0, 20);
  const creatives = toRows(byAd);
  const campaigns = toRows(byCmp);

  const salesByLoc = {}; for (const loc of LOCS) salesByLoc[loc] = { n: 0, total: 0 };
  const recentSales = [];
  for (const s of sales) {
    const loc = inLoc(s.loc) ? s.loc : null;
    if (loc) { salesByLoc[loc].n++; salesByLoc[loc].total += Number(s.value || 0); }
    if (s.lat != null && s.lon != null && globe.sales.length < 250) globe.sales.push({ lat: s.lat, lon: s.lon, loc: s.loc });
    if (recentSales.length < 60) recentSales.push({ loc: s.loc, value: Number(s.value || 0), country: s.country, ts: s.ts });
  }
  recentSales.sort((a, b) => b.ts - a.ts);
  recentLeads.sort((a, b) => b.ts - a.ts);

  const totals = blank();
  // vendas que não casam com nenhum idioma ainda contam no total da oferta
  let salesN = 0, salesTotal = 0;
  for (const s of sales) { salesN++; salesTotal += Number(s.value || 0); }
  for (const loc of LOCS) {
    const S = sets[loc];
    let half = 0; for (const mx of S.maxStep.values()) if (mx >= 15) half++;
    const row = {
      visitors: S.visitors.size, started: S.started.size, half,
      leads: S.lead.size, result: S.result.size, offer: S.offer.size,
      checkout: S.checkout.size, sales: salesByLoc[loc].n, revenue: salesByLoc[loc].total,
    };
    perLoc[loc] = row;
    for (const k of Object.keys(totals)) totals[k] += row[k];
  }
  // garante que o total de vendas reflete todas as vendas (mesmo sem idioma)
  totals.sales = salesN;
  totals.revenue = salesTotal;

  const dropByLoc = {};
  for (const loc of LOCS) {
    dropByLoc[loc] = [...drop[loc].entries()].map(([idx, set]) => ({ idx, n: set.size })).sort((a, b) => a.idx - b.idx);
  }

  const days = {};
  const ensure = (d) => (days[d] = days[d] || { date: d, vis: new Set(), leads: 0, sales: 0 });
  const dk = (ts) => new Date(ts).toISOString().slice(0, 10);
  for (const e of events) {
    if (!e.ts) continue;
    if (e.type === 'pageview') ensure(dk(e.ts)).vis.add(e.v);
    else if (e.type === 'lead') ensure(dk(e.ts)).leads++;
  }
  for (const s of sales) if (s.ts) ensure(dk(s.ts)).sales++;
  const daily = [];
  const now = Date.now();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now - i * 86400000).toISOString().slice(0, 10);
    const x = days[d];
    daily.push({ date: d, visitors: x ? x.vis.size : 0, leads: x ? x.leads : 0, sales: x ? x.sales : 0 });
  }

  return { locs: LOCS, perLoc, totals, dropByLoc, globe, creatives, campaigns, daily, recentLeads, recentSales };
}

// ---- topo multi-oferta ----
export function aggregate({ events, sales }) {
  const ids = OFFERS.map((o) => o.id);
  const byOffer = {};
  for (const o of OFFERS) {
    const ev = events.filter((e) => (e.offer || 'barriga') === o.id);
    const sl = sales.filter((s) => (s.offer || 'barriga') === o.id);
    byOffer[o.id] = aggregateOne({ events: ev, sales: sl }, o.locs);
  }
  const combined = aggregateOne({ events, sales }, [...new Set(OFFERS.flatMap((o) => o.locs))]);
  return {
    updatedAt: new Date().toISOString(),
    offers: OFFERS.map((o) => ({ id: o.id, label: o.label, emoji: o.emoji, source: o.source })),
    offerIds: ids,
    byOffer,
    combined,
  };
}

function blank() { return { visitors: 0, started: 0, half: 0, leads: 0, result: 0, offer: 0, checkout: 0, sales: 0, revenue: 0 }; }

// Junta vários resumos de oferta num só (para a visão "Todas").
export function combineOffers(byOffer) {
  const list = Object.values(byOffer).filter(Boolean);
  const totals = blank();
  for (const o of list) for (const k of Object.keys(totals)) totals[k] += Number(o.totals?.[k] || 0);

  const perLoc = {};
  for (const o of list) for (const [loc, row] of Object.entries(o.perLoc || {})) {
    if (!perLoc[loc]) perLoc[loc] = blank();
    for (const k of Object.keys(perLoc[loc])) perLoc[loc][k] += Number(row[k] || 0);
  }
  const locs = [...new Set(list.flatMap((o) => o.locs || []))];

  const mergeRows = (field) => {
    const m = new Map();
    for (const o of list) for (const r of o[field] || []) {
      const c = m.get(r.key) || { key: r.key, visitors: 0, leads: 0, checkouts: 0 };
      c.visitors += r.visitors || 0; c.leads += r.leads || 0; c.checkouts += r.checkouts || 0;
      m.set(r.key, c);
    }
    return [...m.values()].sort((a, b) => b.visitors - a.visitors).slice(0, 20);
  };

  const dayMap = new Map();
  for (const o of list) for (const d of o.daily || []) {
    const c = dayMap.get(d.date) || { date: d.date, visitors: 0, leads: 0, sales: 0 };
    c.visitors += d.visitors || 0; c.leads += d.leads || 0; c.sales += d.sales || 0;
    dayMap.set(d.date, c);
  }
  const daily = [...dayMap.values()].sort((a, b) => a.date.localeCompare(b.date));

  const globe = { visitors: [], leads: [], checkouts: [], sales: [] };
  for (const o of list) for (const k of Object.keys(globe)) globe[k].push(...((o.globe && o.globe[k]) || []));
  for (const k of Object.keys(globe)) globe[k] = globe[k].slice(0, k === 'visitors' ? 500 : 250);

  const recentLeads = list.flatMap((o) => o.recentLeads || []).sort((a, b) => b.ts - a.ts).slice(0, 60);
  const recentSales = list.flatMap((o) => o.recentSales || []).sort((a, b) => b.ts - a.ts).slice(0, 60);

  const dropByLoc = {};
  for (const o of list) for (const [loc, rows] of Object.entries(o.dropByLoc || {})) {
    if (!dropByLoc[loc]) dropByLoc[loc] = {};
    for (const r of rows) dropByLoc[loc][r.idx] = (dropByLoc[loc][r.idx] || 0) + r.n;
  }
  for (const loc of Object.keys(dropByLoc)) dropByLoc[loc] = Object.entries(dropByLoc[loc]).map(([idx, n]) => ({ idx: Number(idx), n })).sort((a, b) => a.idx - b.idx);

  return { locs, perLoc, totals, dropByLoc, globe, creatives: mergeRows('creatives'), campaigns: mergeRows('campaigns'), daily, recentLeads, recentSales };
}
