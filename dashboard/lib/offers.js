// Registo das ofertas que o dashboard acompanha.
// Cada oferta tem a sua origem de dados do funil e o seu mapeamento de vendas (Hotmart).
// Acrescentar uma oferta = acrescentar uma entrada aqui (e os env vars que ela usa).

export const OFFERS = [
  {
    id: 'barriga',
    label: 'Protocolo Barriga',
    emoji: '🔥',
    // funil vem dos eventos gravados no próprio dashboard (/api/collect -> Blob)
    source: 'local',
    // só Portugal (Itália e França removidos do painel)
    locs: ['pt-PT'],
    // ID(s) do produto Hotmart desta oferta (separa a venda no webhook). Vem do env.
    hotmartProduct: process.env.HOTMART_PRODUCT_BARRIGA || '',
    // Meta Ads desta oferta (env com sufixo _BARRIGA, senão usa o global)
    metaEnvSuffix: 'BARRIGA',
    // conta partilhada com a UGC: separa o gasto pelo NOME da campanha (regex, i)
    metaCampaignMatch: process.env.META_CAMPAIGN_MATCH_BARRIGA || 'EMG|EMAGRE',
    // pixel desta oferta (público; usado no site, aqui só para referência)
    pixelId: '1129937942985856',
  },
  {
    id: 'ugc',
    label: 'Trilha UGC',
    emoji: '🎬',
    // funil vem de um resumo remoto (a app da UGC expõe /api/resumo)
    source: 'remote',
    remoteUrl: process.env.UGC_SUMMARY_URL || '',
    remoteKey: process.env.UGC_SUMMARY_KEY || '',
    locs: ['pt-PT'],
    hotmartProduct: process.env.HOTMART_PRODUCT_UGC || '',
    metaEnvSuffix: 'UGC',
    metaCampaignMatch: process.env.META_CAMPAIGN_MATCH_UGC || 'TRILHA|UGC',
    pixelId: '1008240232291877',
  },
];

export const OFFER_IDS = OFFERS.map((o) => o.id);
export const DEFAULT_OFFER = 'barriga';
export function getOffer(id) { return OFFERS.find((o) => o.id === id) || OFFERS[0]; }
export function isOffer(id) { return OFFER_IDS.includes(id); }

// Qual oferta uma venda da Hotmart pertence, pelo ID do produto.
export function offerOfProduct(productId) {
  const pid = String(productId || '');
  if (!pid) return DEFAULT_OFFER;
  for (const o of OFFERS) { if (o.hotmartProduct && o.hotmartProduct === pid) return o.id; }
  return DEFAULT_OFFER;
}

// metadados leves para enviar ao cliente (sem segredos)
export function offersPublic() {
  return OFFERS.map((o) => ({ id: o.id, label: o.label, emoji: o.emoji, locs: o.locs, source: o.source }));
}
