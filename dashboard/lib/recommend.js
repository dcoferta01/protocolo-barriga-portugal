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
  const cur = m?.currency || 'EUR';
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

  // 4) maior queda no funil
  let big = null;
  for (let i = 1; i < STAGES.length; i++) { const a = t[STAGES[i - 1]], b = t[STAGES[i]]; if (a >= 30) { const drop = (a - b) / a; if (!big || drop > big.drop) big = { from: LABELS[STAGES[i - 1]], to: LABELS[STAGES[i]], drop, key: STAGES[i] }; } }
  if (big && big.drop > 0.6) {
    add('atencao', `queda-${big.key}`, `Grande queda: ${big.from} → ${big.to}`,
      `${Math.round(big.drop * 100)}% desistem entre “${big.from}” e “${big.to}”. É o maior ponto de fuga do funil.`,
      `Reviso e simplifico essa parte do quiz/oferta (menos fricção, copy mais clara) e testo a mudança.`);
  }

  // 5) CPA alto vs preço (só com Meta ligado)
  if (m && m.totals) {
    const mt = m.totals;
    if (mt.custoPorVendaSite != null && t.revenue > 0 && t.sales > 0) {
      const ticket = t.revenue / t.sales;
      if (mt.custoPorVendaSite > ticket) {
        add('acao', 'cpa-acima-ticket', 'Custo por venda acima do ticket',
          `Cada venda custa ${money(mt.custoPorVendaSite, cur)} em anúncios, mas o ticket médio é ${money(ticket, 'EUR')}. Estás a pagar para vender.`,
          'Reviso segmentação e criativos para baixar o CPA, e sugiro order bump / upsell para subir o ticket.');
      }
    }
    if (mt.ctr != null && mt.ctr < 1 && mt.impressions > 2000) {
      add('atencao', 'ctr-baixo', 'CTR baixo nos anúncios',
        `CTR de ${mt.ctr.toFixed(1)}% com ${Number(mt.impressions).toLocaleString('pt-PT')} impressões. O criativo não está a chamar atenção.`,
        'Preparo novos ganchos/thumbnails para subir o CTR e reduzir o CPM efectivo.');
    }
  } else if (t.checkout > 0 || t.visitors >= 40) {
    add('atencao', 'ligar-meta', 'Ligar o Gerenciador de Anúncios',
      'Esta oferta ainda não tem o Meta ligado, por isso não vês CPA, CTR nem custo por venda reais.',
      'Assim que me passares o ID da conta e o token (ads_read) desta oferta, ligo e passam a aparecer todas as métricas.');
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
