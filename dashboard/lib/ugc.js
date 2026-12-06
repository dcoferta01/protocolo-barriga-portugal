// Puxa o resumo do funil da Trilha UGC (app própria, dados em Redis/KV).
// A app da UGC expõe /api/resumo (protegido por chave) e devolve já o funil agregado,
// no mesmo formato que o aggregate() usa. Aqui só buscamos, validamos e normalizamos.

const blank = () => ({ visitors: 0, started: 0, half: 0, leads: 0, result: 0, offer: 0, checkout: 0, sales: 0, revenue: 0 });
const emptyShape = (locs) => ({ locs: locs || ['pt-PT'], perLoc: {}, totals: blank(), dropByLoc: {}, globe: { visitors: [], leads: [], checkouts: [], sales: [] }, creatives: [], campaigns: [], daily: [], recentLeads: [], recentSales: [] });

export async function fetchOfferSummary(offer) {
  if (!offer?.remoteUrl) return { ...emptyShape(offer?.locs), remote: { on: false, reason: 'sem_url' } };
  try {
    const res = await fetch(offer.remoteUrl, {
      headers: offer.remoteKey ? { 'x-api-key': offer.remoteKey } : {},
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { ...emptyShape(offer.locs), remote: { on: false, reason: `http_${res.status}` } };
    const j = await res.json();
    const shape = emptyShape(offer.locs);
    // aceita tanto { totals, daily, ... } como já o shape completo
    return {
      ...shape,
      ...j,
      totals: { ...shape.totals, ...(j.totals || {}) },
      globe: { ...shape.globe, ...(j.globe || {}) },
      remote: { on: true, at: Date.now() },
    };
  } catch (e) {
    return { ...emptyShape(offer.locs), remote: { on: false, reason: String(e?.message || e).slice(0, 60) } };
  }
}
