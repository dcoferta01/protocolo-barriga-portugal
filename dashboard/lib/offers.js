// Registo das ofertas que o dashboard acompanha.
// Cada oferta tem a sua origem de dados do funil e o seu mapeamento de vendas (Hotmart).
// Acrescentar uma oferta = acrescentar uma entrada aqui (e os env vars que ela usa).

export const OFFERS = [
  {
    id: 'ugc',
    label: 'Trilha UGC · Portugal',
    emoji: '🇵🇹',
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
  {
    id: 'ugc-br',
    label: 'Trilha UGC · Brasil',
    emoji: '🇧🇷',
    // funil vem do resumo remoto da app Brasil (trilha-ugc-br expõe /api/resumo)
    source: 'remote',
    remoteUrl: process.env.UGC_BR_SUMMARY_URL || 'https://trilha-ugc-br.vercel.app/api/resumo',
    remoteKey: process.env.UGC_BR_SUMMARY_KEY || '',
    locs: ['pt-BR'],
    // produto no Hotmart Brasil (checkout B108926358P); separa a venda no webhook
    hotmartProduct: process.env.HOTMART_PRODUCT_UGC_BR || 'B108926358P',
    metaEnvSuffix: 'UGC_BR',
    metaCampaignMatch: process.env.META_CAMPAIGN_MATCH_UGC_BR || 'TRILHA|UGC|BR',
    // mesmo pixel da versão de Portugal, como pedido
    pixelId: '1008240232291877',
  },
];

export const OFFER_IDS = OFFERS.map((o) => o.id);
export const DEFAULT_OFFER = 'ugc';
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
