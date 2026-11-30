// Transforma a lista de eventos e vendas no resumo que o dashboard mostra.
const LOCS = ['pt-PT', 'it', 'fr'];

export function aggregate({ events, sales }) {
  const perLoc = {};
  for (const loc of LOCS) perLoc[loc] = blank();

  // conjuntos de visitantes por marco, por país
  const sets = {};
  for (const loc of LOCS) sets[loc] = { visitors: new Set(), started: new Set(), lead: new Set(), result: new Set(), offer: new Set(), checkout: new Set(), maxStep: new Map() };

  const drop = {}; for (const loc of LOCS) drop[loc] = new Map(); // idx -> Set(v)
  const globe = { visitors: [], leads: [], checkouts: [], sales: [] };
  const recentLeads = [];
  const byAd = new Map();   // utm_content -> {visitors,leads,checkouts}
  const byCmp = new Map();  // utm_campaign -> {visitors,leads,checkouts}
  const bump = (map, key, field, v) => {
    if (!key) return;
    if (!map.has(key)) map.set(key, { visitors: new Set(), leads: new Set(), checkouts: new Set() });
    map.get(key)[field].add(v);
  };

  for (const e of events) {
    const loc = LOCS.includes(e.loc) ? e.loc : null;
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
    const loc = LOCS.includes(s.loc) ? s.loc : null;
    if (loc) { salesByLoc[loc].n++; salesByLoc[loc].total += Number(s.value || 0); }
    if (s.lat != null && s.lon != null && globe.sales.length < 250) globe.sales.push({ lat: s.lat, lon: s.lon, loc: s.loc });
    if (recentSales.length < 60) recentSales.push({ loc: s.loc, value: Number(s.value || 0), country: s.country, ts: s.ts });
  }
  recentSales.sort((a, b) => b.ts - a.ts);
  recentLeads.sort((a, b) => b.ts - a.ts);

  const totals = blank();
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

  const dropByLoc = {};
  for (const loc of LOCS) {
    dropByLoc[loc] = [...drop[loc].entries()].map(([idx, set]) => ({ idx, n: set.size })).sort((a, b) => a.idx - b.idx);
  }

  // evolução dos últimos 14 dias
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

  return { updatedAt: new Date().toISOString(), locs: LOCS, perLoc, totals, dropByLoc, globe, creatives, campaigns, daily, recentLeads, recentSales };
}

function blank() { return { visitors: 0, started: 0, half: 0, leads: 0, result: 0, offer: 0, checkout: 0, sales: 0, revenue: 0 }; }
