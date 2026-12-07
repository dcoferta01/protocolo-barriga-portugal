// Motor de análise: lê a fatia de dados de uma oferta (funil + Meta Ads) e devolve
// recomendações accionáveis, cada uma com um id estável (para o estado "confirmar/dispensar"
// sobreviver às actualizações) e um campo `action` = o que eu faço se for confirmado.

const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const pctTxt = (a, b) => (b ? `${Math.round((Number(a || 0) / b) * 100)}%` : '—');
const money = (v, cur = 'EUR') => { const n = Number(v || 0); const sym = cur === 'BRL' ? 'R$' : cur === 'USD' ? 'US$' : '€'; return `${sym} ${n.toFixed(2).replace('.', ',')}`; };

const LABELS = { visitors: 'início', started: 'começar', half: 'metade', leads: 'deixar e-mail', result: 'resultado', offer: 'oferta', checkout: 'checkout', sales: 'compra' };
const STAGES = ['visitors', 'started', 'half', 'leads', 'result', 'offer', 'checkout', 'sales'];

// view = fatia de uma oferta (byOffer[id] ou combined). offerId identifica a oferta.
export function buildRecs(view, offerId = 'all') {
  const out = [];
  if (!view) return out;
  const t = view.totals || {};
  const m = view.meta && view.metaOn ? view.meta : null;
  // UTMify é a fonte principal de métricas (gasto/CPA/ROAS); Meta entra só se o UTMify não estiver.
  const U = view.utmify && view.utmifyOn ? view.utmify : null;
  const cur = U?.currency || m?.currency || 'EUR';
  const add = (lvl, key, title, detail, action) => out.push({ id: `${offerId}:${slug(key)}`, offer: offerId, lvl, title, detail, action });

  // 1) checkout sem venda — problema de pagamento
  if (t.checkout >= 3 && t.sales === 0) {
    add('acao', 'checkout-sem-venda', 'Checkout sem vendas',
      `${t.checkout} pessoas clicaram no checkout e ninguém comprou. Pode ser o link de pagamento partido ou o preço/país errado.`,
      'Verifico o link de pagamento (Hotmart) e a página de checkout desta oferta e reporto o que está a travar a compra.');
  }

  // 2) melhor criativo (escalar)
  const vol = (view.creatives || []).filter((c) => c.visitors >= 20).map((c) => ({ ...c, lr: c.leads / Math.max(1, c.visitors) }));
  const best = [...vol].sort((a, b) => b.lr - a.lr)[0];
  if (best && best.lr > 0.15) {
    add('bom', `escalar-${best.key}`, `Escalar o criativo “${best.key}”`,
      `${Math.round(best.lr * 100)}% dos visitantes deixam e-mail (${best.leads}/${best.visitors}) — é o teu melhor criativo.`,
      `Marco para subir o orçamento do criativo “${best.key}” e duplicá-lo em novos conjuntos de anúncios.`);
  }

  // 3) criativo a gastar sem converter (cortar)
  const bad = vol.find((c) => c.leads === 0 && c.visitors >= 25);
  if (bad) {
    add('acao', `cortar-${bad.key}`, `Cortar o criativo “${bad.key}”`,
      `${bad.visitors} visitantes e 0 e-mails. Está a gastar sem retorno.`,
      `Marco o criativo “${bad.key}” para pausar e preparo 1–2 variações novas para o substituir.`);
  }

  // 3b) anúncios sem rastreio de criativo (utm_content ausente)
  if ((!view.creatives || view.creatives.length === 0) && t.visitors >= 30) {
    add('atencao', 'sem-rastreio-criativo', 'Sem dados por criativo ainda',
      `${t.visitors} visitantes, mas nenhum trouxe utm_content — provavelmente visitas antigas, de antes do UTMify.`,
      'Confirmo se as visitas novas (via UTMify) já trazem o utm_content; assim que trouxerem, a Central de Criativos popula sozinha.');
  }

  // 4) maior queda no funil
  let big = null;
  for (let i = 1; i < STAGES.length; i++) { const a = t[STAGES[i - 1]], b = t[STAGES[i]]; if (a >= 30) { const drop = (a - b) / a; if (!big || drop > big.drop) big = { from: LABELS[STAGES[i - 1]], to: LABELS[STAGES[i]], drop, key: STAGES[i] }; } }
  if (big && big.drop > 0.6) {
    add('atencao', `queda-${big.key}`, `Grande queda: ${big.from} → ${big.to}`,
      `${Math.round(big.drop * 100)}% desistem entre “${big.from}” e “${big.to}”. É o maior ponto de fuga do funil.`,
      `Reviso e simplifico essa parte do quiz/oferta (menos fricção, copy mais clara) e testo a mudança.`);
  }

  // 5) CPA / ROAS — fonte: UTMify (principal) ou Meta
  // CPA por venda: usa o do UTMify; senão o custo-por-venda-site do Meta.
  const cpaVenda = (U?.totals?.cpa != null ? U.totals.cpa : (m?.totals?.custoPorVendaSite ?? null));
  const spend = (U?.totals?.spend != null ? U.totals.spend : (m?.totals?.spend ?? null));
  const roas = (U?.totals?.roas != null ? U.totals.roas : (m?.totals?.roas ?? null));
  if (cpaVenda != null && t.revenue > 0 && t.sales > 0) {
    const ticket = t.revenue / t.sales;
    if (cpaVenda > ticket) {
      add('acao', 'cpa-acima-ticket', 'Custo por venda acima do ticket',
        `Cada venda custa ${money(cpaVenda, cur)} em anúncios, mas o ticket médio é ${money(ticket, 'EUR')}. Estás a pagar para vender.`,
        'Reviso segmentação e criativos para baixar o CPA, e sugiro order bump / upsell para subir o ticket.');
    }
  }
  // ROAS abaixo de 1 com gasto relevante (a oferta está no prejuízo)
  if (roas != null && roas > 0 && roas < 1 && spend != null && spend >= 20) {
    add('acao', 'roas-baixo', 'ROAS abaixo de 1',
      `Cada ${money(1, cur)} gasto traz ${money(roas, cur)} de retorno (ROAS ${roas.toFixed(2)}). Estás a perder dinheiro no tráfego atual.`,
      'Corto os conjuntos/criativos mais caros, concentro no que converte e reviso a oferta para subir o retorno.');
  }
  // CTR baixo — só o Meta traz impressões; o UTMify não tem CTR
  if (m && m.totals && m.totals.ctr != null && m.totals.ctr < 1 && m.totals.impressions > 2000) {
    add('atencao', 'ctr-baixo', 'CTR baixo nos anúncios',
      `CTR de ${m.totals.ctr.toFixed(1)}% com ${Number(m.totals.impressions).toLocaleString('pt-PT')} impressões. O criativo não está a chamar atenção.`,
      'Preparo novos ganchos/thumbnails para subir o CTR e reduzir o CPM efectivo.');
  }
  // Nenhuma fonte de métricas ligada
  if (!U && !m && (t.checkout > 0 || t.visitors >= 40)) {
    add('atencao', 'ligar-metricas', 'Ligar as métricas (UTMify)',
      'Esta oferta ainda não tem o UTMify ligado, por isso não vês gasto, CPA nem ROAS reais.',
      'Assim que gerares a chave da API Oficial do UTMify e me deres o ID do dashboard desta oferta, ligo e as métricas passam a aparecer.');
  }

  // 6) conversão país a país fraca
  for (const [loc, p] of Object.entries(view.perLoc || {})) {
    if (p && p.visitors >= 30 && (p.checkout / p.visitors) < 0.02) {
      add('atencao', `pais-fraco-${loc}`, `Poucos checkouts (${loc})`,
        `Em ${loc}, ${pctTxt(p.checkout, p.visitors)} dos visitantes chegam ao checkout.`,
        `Testo criativos e oferta/preço específicos para ${loc}, ou realoco orçamento para os países que convertem.`);
    }
  }

  // 7) tráfego baixo
  if (t.visitors > 0 && t.visitors < 50) {
    add('atencao', 'trafego-baixo', 'Tráfego ainda baixo',
      `${t.visitors} visitantes — pouco para decidir com segurança.`,
      'Mantenho a observar; recomendo subir investimento e testar mais criativos antes de cortar seja o que for.');
  }

  // 8) tudo bem
  if (!out.length) {
    add('bom', 'tudo-ok', 'Sem alertas', 'Os números estão saudáveis para o volume atual.', 'Continuo a acompanhar e aviso-te no próximo lote de 40 visitas.');
  }
  return out;
}

// Marca cada recomendação com o estado guardado (pendente/confirmada/dispensada/feita).
export function stampStatus(recs, states) {
  return (recs || []).map((r) => ({ ...r, status: (states && states[r.id] && states[r.id].status) || 'pendente' }));
}
