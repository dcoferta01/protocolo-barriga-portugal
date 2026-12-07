'use client';
import { useEffect, useRef, useState } from 'react';
import CopyField from './CopyField.js';

// metadados de idioma (bandeira/nome/cor) — usados conforme os idiomas da oferta
const COUNTRY_META = {
  'pt-PT': { flag: '🇵🇹', name: 'Portugal', color: '#34c759' },
  it: { flag: '🇮🇹', name: 'Itália', color: '#5ac8fa' },
  fr: { flag: '🇫🇷', name: 'França', color: '#ff9f0a' },
  'pt-BR': { flag: '🇧🇷', name: 'Brasil', color: '#2fe08a' },
  br: { flag: '🇧🇷', name: 'Brasil', color: '#2fe08a' },
};
const metaOf = (loc) => COUNTRY_META[loc] || { flag: '🌐', name: loc || '—', color: '#8a93a6' };
const countriesFor = (locs) => (locs && locs.length ? locs : ['pt-PT']).map((loc) => ({ loc, ...metaOf(loc) }));

// base dos links de anúncio por oferta
const OFFER_AD_BASE = {
  barriga: (loc) => `https://protocolo-barriga-${loc === 'pt-PT' ? 'pt' : loc}.vercel.app/`,
  ugc: () => 'https://trilha-ugc.vercel.app/',
};
const AD_PARAMS = '?utm_source=facebook&utm_campaign={{campaign.name}}&utm_medium={{adset.name}}&utm_content={{ad.name}}';

const STAGES = [
  ['Visitantes', 'visitors'], ['Começaram', 'started'],
  ['Deixou e-mail', 'leads'], ['Viu o resultado', 'result'], ['Viu a oferta', 'offer'],
  ['Clicou checkout', 'checkout'], ['Comprou', 'sales'],
];
const PT_COLOR = { visit: '#7b8aa0', lead: '#4a9eff', checkout: '#ff9f0a', sale: '#2fe08a' };
const TABS = [['geral', 'Visão geral'], ['paises', 'Países'], ['criativos', 'Criativos'], ['funil', 'Funil'], ['analise', 'Análise']];
const money = (v, cur = 'EUR') => { if (v == null) return '—'; const n = Number(v || 0); const sym = cur === 'BRL' ? 'R$' : cur === 'USD' ? 'US$' : '€'; return `${sym} ${n.toFixed(2).replace('.', ',')}`; };
const num1 = (v) => (v == null ? '—' : Number(v).toFixed(1).replace('.', ','));
const fmt = (n) => Number(n || 0).toLocaleString('pt-PT');
const pct = (a, b) => (b ? `${Math.round((Number(a || 0) / b) * 100)}%` : '—');
const when = (ts) => { if (!ts) return '—'; try { return new Date(ts).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch { return '—'; } };

function loadGlobe() {
  return new Promise((resolve) => {
    if (window.Globe) return resolve(window.Globe);
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/globe.gl@2.32.0/dist/globe.gl.min.js';
    s.onload = () => resolve(window.Globe || null);
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);
  const [tab, setTab] = useState('geral');
  const [offer, setOffer] = useState('barriga');
  const globeEl = useRef(null);
  const worldRef = useRef(null);
  const dataRef = useRef(null);
  const offerRef = useRef('barriga');
  const pullRef = useRef(() => {});

  useEffect(() => {
    const fromHash = () => { const h = (location.hash || '').replace('#', ''); if (TABS.some((t) => t[0] === h)) setTab(h); };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, []);

  useEffect(() => {
    let alive = true;
    const pull = async () => {
      try {
        const r = await fetch('/api/summary', { cache: 'no-store' });
        if (!r.ok) throw new Error();
        const j = await r.json();
        if (!alive) return;
        dataRef.current = j; setData(j); setErr(false); paint(sliceFor(j, offerRef.current));
      } catch { if (alive) setErr(true); }
    };
    pullRef.current = pull;
    pull();
    const t = setInterval(pull, 300000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  useEffect(() => {
    let disposed = false;
    loadGlobe().then((Globe) => {
      if (disposed || !Globe || !globeEl.current || worldRef.current) return;
      const el = globeEl.current;
      const world = Globe()(el)
        .globeImageUrl('//unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
        .bumpImageUrl('//unpkg.com/three-globe/example/img/earth-topology.png')
        .backgroundColor('rgba(0,0,0,0)')
        .showAtmosphere(true).atmosphereColor('#8fb6ff').atmosphereAltitude(0.24)
        .pointLat('lat').pointLng('lon').pointAltitude('alt').pointRadius('r').pointColor('color')
        .ringLat('lat').ringLng('lon').ringColor(() => (t) => `rgba(47,224,138,${1 - t})`)
        .ringMaxRadius(6).ringPropagationSpeed(1.8).ringRepeatPeriod(800);
      const size = () => world.width(el.clientWidth).height(el.clientHeight);
      size();
      world.controls().autoRotate = true;
      world.controls().autoRotateSpeed = 0.5;
      world.pointOfView({ lat: 44, lng: 6, altitude: 2.1 }, 0);
      worldRef.current = world;
      window.addEventListener('resize', size);
      if (dataRef.current) paint(sliceFor(dataRef.current, offerRef.current));
    });
    return () => { disposed = true; };
  }, []);

  useEffect(() => { if (tab === 'geral' && worldRef.current && globeEl.current) { const el = globeEl.current; setTimeout(() => worldRef.current.width(el.clientWidth).height(el.clientHeight), 50); } }, [tab]);
  useEffect(() => { offerRef.current = offer; if (dataRef.current) paint(sliceFor(dataRef.current, offer)); }, [offer]);

  function paint(v) {
    const world = worldRef.current;
    if (!world || !v) return;
    const pts = [];
    for (const p of v.globe.visitors) pts.push({ ...p, color: PT_COLOR.visit, alt: 0.01, r: 0.18 });
    for (const p of v.globe.leads) pts.push({ ...p, color: PT_COLOR.lead, alt: 0.02, r: 0.28 });
    for (const p of v.globe.checkouts) pts.push({ ...p, color: PT_COLOR.checkout, alt: 0.04, r: 0.34 });
    for (const p of v.globe.sales) pts.push({ ...p, color: PT_COLOR.sale, alt: 0.09, r: 0.55 });
    world.pointsData(pts);
    world.ringsData(v.globe.sales.map((p) => ({ lat: p.lat, lon: p.lon })));
  }

  if (err && !data) return <div className="banner">A ligar ao servidor de dados… recarregue daqui a instantes.</div>;

  const offersList = data?.offers || [];
  const view = sliceFor(data, offer);
  const t = view?.totals || { visitors: 0, started: 0, half: 0, leads: 0, result: 0, offer: 0, checkout: 0, sales: 0, revenue: 0 };
  const countries = countriesFor(view?.locs);

  return (
    <>
      {/* ---------- SELETOR DE OFERTA ---------- */}
      {offersList.length > 0 && (
        <div className="offerbar">
          {offersList.map((o) => (
            <button key={o.id} className={`offerchip ${offer === o.id ? 'on' : ''}`} onClick={() => setOffer(o.id)}>
              {o.emoji} {o.label}
              {data?.byOffer?.[o.id]?.remote && data.byOffer[o.id].remote.on === false ? <span className="offwarn" title="sem ligação">•</span> : null}
            </button>
          ))}
        </div>
      )}

      <nav className="tabs">
        {TABS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</a>
        ))}
      </nav>

      {/* ---------- VISÃO GERAL ---------- */}
      <div hidden={tab !== 'geral'}>
        <section className="kpis">
          <Kpi icon="eye" label="Visitantes" value={fmt(t.visitors)} sub={`${countries.length} ${countries.length === 1 ? 'país' : 'países'}`} />
          <Kpi icon="mail" label="Deixaram e-mail" value={fmt(t.leads)} sub={`${pct(t.leads, t.visitors)} dos visitantes`} />
          <Kpi icon="cart" label="Checkout" value={fmt(t.checkout)} sub={`${pct(t.checkout, t.visitors)} dos visitantes`} />
          <Kpi icon="trend" label="Conversão" value={pct(t.sales, t.visitors)} sub="visita → venda" />
        </section>

        <div className="section-head"><h2 style={{ margin: 0 }}>Mapa ao vivo</h2><span className="muted" style={{ fontSize: 12 }}>cada ponto é uma pessoa · anéis verdes = vendas</span></div>
        <div className="globe-wrap">
          <div className="globe-card"><div id="globe" ref={globeEl} />
            <div className="legend">
              <span><i style={{ background: PT_COLOR.visit }} />Visita</span>
              <span><i style={{ background: PT_COLOR.lead }} />E-mail</span>
              <span><i style={{ background: PT_COLOR.checkout }} />Checkout</span>
              <span><i style={{ background: PT_COLOR.sale }} />Venda</span>
            </div>
          </div>
          <SalesTicker sales={t.sales} revenue={t.revenue} />
        </div>

        <h2>Evolução (14 dias)</h2>
        <div className="card"><Trend daily={view?.daily || []} /></div>

        <h2>O que fazer agora</h2>
        <Recs recs={view?.recs} limit={3} />
      </div>

      {/* ---------- PAÍSES ---------- */}
      <div hidden={tab !== 'paises'}>
        <div className="grid3" style={{ marginTop: 16 }}>
          {countries.map((c) => {
            const d = view?.perLoc?.[c.loc] || {};
            const max = Math.max(1, d.visitors || 0);
            return (
              <div className="country" key={c.loc}>
                <div className="top">
                  <h3><span className="accent" style={{ background: c.color }} />{c.flag} {c.name}</h3>
                  <div className="big">{fmt(d.sales)} <small>vendas</small></div>
                </div>
                <div className="cstat"><span>Conversão visita→venda</span><b>{pct(d.sales, d.visitors)}</b></div>
                <div className="funnel">
                  {STAGES.map(([label, key]) => (
                    <div className="frow" key={key}>
                      <span className="muted">{label}</span>
                      <div className="ftrack"><div className="ffill" style={{ width: `${Math.max(2, ((d[key] || 0) / max) * 100)}%`, background: c.color, opacity: key === 'sales' ? 1 : 0.75 }} /></div>
                      <span className="fv"><b>{fmt(d[key])}</b> {key !== 'visitors' ? pct(d[key], d.visitors) : ''}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ---------- CRIATIVOS ---------- */}
      <div hidden={tab !== 'criativos'}>
        <CreativeHub view={view} offer={offer} data={data} onChange={() => pullRef.current()} />
        <h2>Por anúncio (criativo)</h2>
        <p className="muted" style={{ marginTop: -4, fontSize: 12 }}>Vem do <code>utm_content</code> do link. Mostra qual criativo traz mais visita, e-mail e checkout.</p>
        <Table rows={view?.creatives} empty="Ainda sem dados por criativo — aparece assim que entrar tráfego novo com o utm_content do UTMify." cols={[['Criativo', (r) => r.key], ['Visitantes', (r) => fmt(r.visitors)], ['E-mails', (r) => fmt(r.leads)], ['Taxa e-mail', (r) => pct(r.leads, r.visitors)], ['Checkout', (r) => fmt(r.checkouts)]]} />
        <h2>Por campanha</h2>
        <Table rows={view?.campaigns} empty="Ainda sem dados de campanha." cols={[['Campanha', (r) => r.key], ['Visitantes', (r) => fmt(r.visitors)], ['E-mails', (r) => fmt(r.leads)], ['Checkout', (r) => fmt(r.checkouts)]]} />
      </div>

      {/* ---------- FUNIL ---------- */}
      <div hidden={tab !== 'funil'}>
        <h2>Funil completo</h2>
        <p className="muted" style={{ marginTop: -4, fontSize: 12 }}>Do primeiro clique até à compra. Em cada etapa: quantos chegaram, a % do total e quantos % seguem da etapa anterior. A maior queda está destacada a vermelho.</p>
        <FunnelView view={view} />
      </div>

      {/* ---------- ANÁLISE (conferência + confirmar) ---------- */}
      <div hidden={tab !== 'analise'}>
        <ReviewPanel view={view} offer={offer} data={data} onChange={() => pullRef.current()} />
      </div>

      <p className="muted" style={{ marginTop: 22, fontSize: 12 }}>Atualiza sozinho a cada 5 min. {data ? `Última atualização: ${when(data.updatedAt)}.` : ''}</p>
    </>
  );
}

// devolve a fatia de dados da oferta escolhida ('all' = combinado)
function sliceFor(data, offer) {
  if (!data) return null;
  if (offer === 'all') return data.combined || null;
  return data.byOffer?.[offer] || data.combined || null;
}

function OffersCompare({ data, onPick }) {
  const rows = (data.offers || []).map((o) => ({ ...o, d: data.byOffer?.[o.id] || {} }));
  return (
    <div className="compare">
      {rows.map((o) => {
        const t = o.d.totals || {};
        const spend = o.d.meta?.totals?.spend;
        const cur = o.d.meta?.currency || 'EUR';
        const off = o.d.remote && o.d.remote.on === false;
        return (
          <button className="ocard" key={o.id} onClick={() => onPick(o.id)} title="Ver só esta oferta">
            <div className="ocard-head">{o.emoji} {o.label}{off ? <span className="muted" style={{ fontSize: 11 }}> · sem ligação</span> : null}</div>
            <div className="ocard-grid">
              <div><b>{fmt(t.visitors)}</b><span>visitantes</span></div>
              <div><b>{fmt(t.leads)}</b><span>e-mails</span></div>
              <div><b>{fmt(t.checkout)}</b><span>checkout</span></div>
              <div><b>{fmt(t.sales)}</b><span>vendas</span></div>
              <div><b>{money(t.revenue, 'EUR')}</b><span>faturado</span></div>
              <div><b>{spend == null ? '—' : money(spend, cur)}</b><span>gasto</span></div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function AdLinks({ offer, offersList, countries }) {
  // mostra os links por oferta (só da oferta escolhida, ou de todas)
  const list = offer === 'all' ? offersList.map((o) => o.id) : [offer];
  const links = [];
  for (const oid of list) {
    const baseFn = OFFER_AD_BASE[oid];
    if (!baseFn) continue;
    const label = offersList.find((o) => o.id === oid)?.label || oid;
    const locs = ['pt-PT'];
    for (const loc of locs) {
      const m = metaOf(loc);
      links.push({ key: `${oid}-${loc}`, name: `${label} · ${m.flag} ${m.name}`, url: baseFn(loc) + AD_PARAMS });
    }
  }
  return (
    <>
      <div className="section-head"><h2 style={{ margin: 0 }}>🔗 Links para os anúncios</h2></div>
      <p className="muted" style={{ marginTop: -4, fontSize: 13 }}>Cole no campo <b>URL do site</b> do anúncio no Facebook. Ele troca sozinho o nome da campanha e do criativo, e eles aparecem nas tabelas acima.</p>
      <div className="adlinks">
        {links.map((a) => (<div className="adlink" key={a.key}><div className="adlink-name">{a.name}</div><CopyField value={a.url} /></div>))}
      </div>
    </>
  );
}

function Kpi({ icon, label, value, sub }) {
  return <div className="kpi"><div className="kicon"><Icon name={icon} /></div><div className="kbody"><div className="label">{label}</div><div className="value">{value}</div><div className="sub">{sub}</div></div></div>;
}
function Icon({ name }) {
  const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const g = {
    eye: <><path {...P} d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle {...P} cx="12" cy="12" r="3" /></>,
    mail: <><rect {...P} x="3" y="5" width="18" height="14" rx="2" /><path {...P} d="m3 7 9 6 9-6" /></>,
    cart: <><circle {...P} cx="9" cy="20" r="1" /><circle {...P} cx="18" cy="20" r="1" /><path {...P} d="M2 4h2l2.3 11.2a1 1 0 0 0 1 .8h8.6a1 1 0 0 0 1-.8L20 8H6" /></>,
    trend: <><path {...P} d="m3 17 6-6 4 4 8-8" /><path {...P} d="M15 7h6v6" /></>,
    wallet: <><rect {...P} x="3" y="6" width="18" height="13" rx="2" /><path {...P} d="M3 10h18" /><circle cx="17" cy="14" r="1.1" fill="currentColor" /></>,
    bars: <path {...P} d="M6 20v-6M12 20V5M18 20v-9" />,
    cursor: <path {...P} d="m5 4 6 15 2.2-6.8L20 10Z" />,
    target: <><circle {...P} cx="12" cy="12" r="8" /><circle {...P} cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="1.1" fill="currentColor" /></>,
    euro: <><path {...P} d="M16 7a6 6 0 1 0 0 10" /><path {...P} d="M5 10h8M5 14h8" /></>,
  };
  return <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">{g[name] || null}</svg>;
}

function SalesTicker({ sales, revenue }) {
  const [shown, setShown] = useState(0);
  const [flash, setFlash] = useState(false);
  const prev = useRef(0);
  useEffect(() => {
    const target = Number(sales || 0);
    if (target > prev.current && prev.current !== 0) { setFlash(true); setTimeout(() => setFlash(false), 1200); }
    const from = shown; const diff = target - from; if (diff === 0) { prev.current = target; return; }
    const steps = Math.min(20, Math.abs(diff)); let i = 0;
    const id = setInterval(() => { i++; setShown(Math.round(from + (diff * i) / steps)); if (i >= steps) { clearInterval(id); setShown(target); } }, 40);
    prev.current = target;
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sales]);
  return (
    <div className={`ticker ${flash ? 'flash' : ''}`}>
      <div className="ticker-label">💶 Vendas</div>
      <div className="ticker-num">{fmt(shown)}</div>
      <div className="ticker-sub">{fmt(revenue)} € faturado</div>
      <div className="ticker-foot">sobe a cada venda</div>
    </div>
  );
}

function Trend({ daily }) {
  const total = daily.reduce((a, d) => a + d.visitors + d.sales, 0);
  if (!daily.length || total === 0) return <div className="muted">Os números por dia vão aparecer aqui conforme o tráfego chega.</div>;
  const W = 760, H = 160, pad = 24;
  const max = Math.max(1, ...daily.map((d) => d.visitors));
  const bw = (W - pad * 2) / daily.length;
  const y = (v) => H - pad - (v / max) * (H - pad * 2);
  const saleMax = Math.max(1, ...daily.map((d) => d.sales));
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" preserveAspectRatio="xMidYMid meet" style={{ minWidth: 520 }}>
        {daily.map((d, i) => {
          const x = pad + i * bw;
          const h = (d.visitors / max) * (H - pad * 2);
          return <g key={d.date}>
            <rect x={x + bw * 0.18} y={H - pad - h} width={bw * 0.64} height={Math.max(0, h)} rx="3" fill="#2b6fd6" opacity="0.85" />
            {d.sales > 0 ? <circle cx={x + bw / 2} cy={y(0) - 6 - (d.sales / saleMax) * 20} r="4" fill="#2fe08a" /> : null}
            {i % 2 === 0 ? <text x={x + bw / 2} y={H - 6} fill="#93a0b5" fontSize="9" textAnchor="middle">{d.date.slice(8)}/{d.date.slice(5, 7)}</text> : null}
          </g>;
        })}
      </svg>
      <div className="muted" style={{ fontSize: 12, display: 'flex', gap: 16 }}><span>▮ visitantes/dia</span><span style={{ color: '#2fe08a' }}>● vendas/dia</span></div>
    </div>
  );
}

function FunnelView({ view }) {
  const t = view?.totals || {};
  const stages = STAGES.map(([label, key]) => ({ label, key, n: Number(t[key] || 0) }));
  const top = Math.max(1, stages[0].n);
  let worst = -1, worstDrop = 0;
  for (let i = 1; i < stages.length; i++) {
    const prev = stages[i - 1].n;
    const drop = prev ? (prev - stages[i].n) / prev : 0;
    if (drop > worstDrop) { worstDrop = drop; worst = i; }
  }
  const col = ['#6b7a90', '#5b8fd6', '#4a9eff', '#3f9be8', '#f0a93b', '#ff9f0a', '#ff7a3d', '#2fe08a'];
  if (!stages[0].n) return <div className="banner" style={{ marginTop: 14 }}>Sem visitas ainda para montar o funil.</div>;
  return (
    <div className="funnelwrap">
      {stages.map((s, i) => {
        const w = Math.max(10, Math.round((s.n / top) * 100));
        const keepPrev = i ? (stages[i - 1].n ? Math.round((s.n / stages[i - 1].n) * 100) : 0) : null;
        const ofTop = Math.round((s.n / top) * 100);
        const bad = i === worst && worstDrop >= 0.2;
        return (
          <div className="fstage" key={s.key}>
            {i > 0 ? <div className={'fconv' + (bad ? ' bad' : '')}>▼ {keepPrev}% seguem{bad ? ' · maior queda aqui' : ''}</div> : null}
            <div className="fhead2"><span>{s.label}</span><b>{fmt(s.n)}<small>{ofTop}%</small></b></div>
            <div className="fbar2" style={{ width: w + '%', '--c': col[i] }} />
          </div>
        );
      })}
    </div>
  );
}

function StepDrop({ c, rows }) {
  const first = rows[0]?.n || 0;
  const base = Math.max(1, first);
  const worst = biggestDrop(rows);
  return (
    <div className="country">
      <h3 style={{ marginBottom: 10 }}><span className="accent" style={{ background: c.color }} />{c.flag} {c.name}</h3>
      {!rows.length ? <div className="muted">Sem dados do quiz ainda.</div> : (
        <div className="funnel">
          {rows.map((r) => (
            <div className="frow" key={r.idx} style={{ gridTemplateColumns: '58px 1fr 54px' }}>
              <span className="muted">passo {r.idx}</span>
              <div className="ftrack"><div className="ffill" style={{ width: `${Math.max(2, (r.n / base) * 100)}%`, background: worst && worst.idx === r.idx ? '#ff6b6b' : c.color, opacity: 0.8 }} /></div>
              <span className="fv">{pct(r.n, first)}</span>
            </div>
          ))}
        </div>
      )}
      {worst ? <p className="muted" style={{ fontSize: 12, marginBottom: 0 }}>Maior queda no <b style={{ color: '#ff6b6b' }}>passo {worst.idx}</b>.</p> : null}
    </div>
  );
}
function biggestDrop(rows) {
  let worst = null;
  for (let i = 1; i < rows.length; i++) {
    const d = (rows[i - 1].n - rows[i].n) / Math.max(1, rows[i - 1].n);
    if (!worst || d > worst.d) worst = { idx: rows[i].idx, d };
  }
  return worst && worst.d > 0.15 ? worst : null;
}

// Lista curta (texto) — usada na Visão geral. Mostra primeiro as que exigem acção.
function Recs({ recs, limit }) {
  const order = { acao: 0, atencao: 1, bom: 2 };
  const list = [...(recs || [])]
    .filter((r) => r.status !== 'dispensada')
    .sort((a, b) => (order[a.lvl] ?? 9) - (order[b.lvl] ?? 9))
    .slice(0, limit);
  if (!list.length) return <div className="muted">Sem recomendações no momento.</div>;
  return <div className="recs">{list.map((r) => (
    <div className={`rec ${r.lvl}`} key={r.id}><span className="rec-dot" /><b>{r.title}.</b> {r.detail}</div>
  ))}</div>;
}

// Painel de Análise: conferência por lote de 40 visitas + confirmar/dispensar cada acção.
const LVL_TXT = { acao: 'Ação', atencao: 'Atenção', bom: 'Positivo' };
// Guarda o estado das confirmações no próprio navegador (localStorage), para
// não depender do servidor: confirmaste/dispensaste → fica lembrado neste
// dispositivo e não volta a perguntar, mesmo que o armazenamento do servidor
// esteja indisponível. Continua a enviar para o servidor como reforço.
const LS_KEY = 'barriga:acoes';
const lsLoad = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch { return {}; } };
const lsSave = (m) => { try { localStorage.setItem(LS_KEY, JSON.stringify(m)); } catch { /* modo privado */ } };

function ReviewPanel({ view, offer, data, onChange }) {
  const [busy, setBusy] = useState('');
  const [ov, setOv] = useState({});   // override otimista (esta sessão)
  const [ls, setLs] = useState({});   // estado lembrado no navegador
  useEffect(() => { setLs(lsLoad()); }, []);
  if (!view) return <div className="muted">A carregar…</div>;
  const review = view.review || { visitors: 0, level: 0, faltam: 40 };
  const offerName = offer === 'all' ? 'todas as ofertas' : (data?.offers?.find((o) => o.id === offer)?.label || offer);
  // prioridade: override desta sessão > navegador > servidor > pendente
  const recs = (view.recs || []).map((r) => ({ ...r, status: ov[r.id] || ls[r.id] || r.status || 'pendente' }));

  const act = async (r, status) => {
    setBusy(r.id + status);
    setOv((p) => ({ ...p, [r.id]: status })); // move o cartão já
    setLs((p) => { const n = { ...p, [r.id]: status }; lsSave(n); return n; }); // lembra no navegador
    try {
      // reforço no servidor (se estiver disponível); não bloqueia se falhar
      await fetch('/api/actions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: r.id, status, rec: r }) }).catch(() => {});
      await onChange();
    } finally { setBusy(''); }
  };

  const pend = recs.filter((r) => r.status === 'pendente');
  const confirmed = recs.filter((r) => r.status === 'confirmada');
  const done = recs.filter((r) => r.status === 'feita');
  const dismissed = recs.filter((r) => r.status === 'dispensada');

  return (
    <>
      <div className="review-head">
        <div>
          <h2 style={{ margin: 0 }}>Análise — {offerName}</h2>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
            Conferência automática a cada <b>40 visitas</b>. Lote atual: <b>#{review.level}</b> ·
            {review.faltam === 0 ? ' nova conferência agora' : ` faltam ${review.faltam} visitas para a próxima`} ({review.visitors} no total).
          </p>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>
        Carrega em <b>Confirmar</b> no que queres que eu faça. O que confirmares entra numa fila que eu executo; o que dispensares desaparece. Nada é feito sem a tua confirmação.
      </p>

      {pend.length === 0 && confirmed.length === 0 ? <div className="banner">Sem ações pendentes neste lote. Está tudo saudável. ✅</div> : null}

      {pend.map((r) => (
        <div className={`review-card ${r.lvl}`} key={r.id}>
          <div className="review-card-top"><span className={`tag ${r.lvl}`}>{LVL_TXT[r.lvl] || '•'}</span><b>{r.title}</b></div>
          <div className="review-detail">{r.detail}</div>
          <div className="review-action"><span className="muted">Se confirmares, eu:</span> {r.action}</div>
          <div className="review-btns">
            <button className="btn go" disabled={!!busy} onClick={() => act(r, 'confirmada')}>{busy === r.id + 'confirmada' ? '…' : '✓ Confirmar'}</button>
            <button className="btn ghost" disabled={!!busy} onClick={() => act(r, 'dispensada')}>{busy === r.id + 'dispensada' ? '…' : '✕ Dispensar'}</button>
          </div>
        </div>
      ))}

      {confirmed.length ? <><h3 style={{ marginTop: 22 }}>Na fila (vou fazer)</h3>
        {confirmed.map((r) => (
          <div className="review-card queued" key={r.id}>
            <div className="review-card-top"><span className="tag go">Na fila</span><b>{r.title}</b></div>
            <div className="review-action">{r.action}</div>
            <div className="review-btns"><button className="btn ghost" disabled={!!busy} onClick={() => act(r, 'dispensada')}>Cancelar</button></div>
          </div>
        ))}</> : null}

      {done.length ? <><h3 style={{ marginTop: 22 }}>Feitas</h3>
        {done.map((r) => <div className="review-card ok" key={r.id}><span className="tag ok">Feito ✓</span> <b>{r.title}</b>{r.rec?.note || r.note ? <div className="review-detail">{r.note || r.rec?.note}</div> : null}</div>)}</> : null}

      {dismissed.length ? <p className="muted" style={{ marginTop: 18, fontSize: 12 }}>{dismissed.length} dispensada(s).</p> : null}
    </>
  );
}

// Central de Criativos: cruza funil do site (por utm_content) com o Meta (gasto/compras por anúncio),
// dá veredito e sugere variações dos vencedores, com botão para pedir a produção.
const normK = (s) => String(s || '').trim().toLowerCase();
function variationsFor(key) {
  return [
    { t: 'Vídeo', d: `Mesma estrutura do “${key}”, mas troca os 3 primeiros segundos por um gancho novo (pergunta ou choque). O miolo que já converte fica igual.` },
    { t: 'Carrossel', d: 'Versão em 4–5 cards: card 1 = promessa, cards 2–4 = prova/passo a passo, card 5 = chamada para o quiz.' },
    { t: 'Imagem', d: 'Imagem estática: headline da promessa + antes/depois + selo de garantia de 14 dias.' },
  ];
}
function CreativeHub({ view, offer, data, onChange }) {
  const [busy, setBusy] = useState('');
  const [sent, setSent] = useState({});
  if (!view) return null;
  const metaOn = view.metaOn && view.meta && Array.isArray(view.meta.ads);
  const cur = view.meta?.currency || 'EUR';
  const adByKey = new Map();
  if (metaOn) for (const a of view.meta.ads) adByKey.set(normK(a.ad_name), a);

  const rows = (view.creatives || []).map((c) => {
    const m = adByKey.get(normK(c.key)) || null;
    const leadRate = c.visitors ? c.leads / c.visitors : 0;
    const purchases = m ? Number(m.purchases || 0) : null;
    const spend = m ? Number(m.spend || 0) : null;
    const cpa = m && purchases ? spend / purchases : null;
    let verdict = 'testar';
    if ((purchases != null && purchases >= 2) || (c.visitors >= 25 && leadRate >= 0.25)) verdict = 'escalar';
    else if ((c.visitors >= 25 && c.leads === 0) || (spend != null && spend > 0 && purchases === 0 && c.visitors >= 40)) verdict = 'cortar';
    return { ...c, m, leadRate, purchases, spend, cpa, verdict };
  }).sort((a, b) => {
    const rank = { escalar: 0, testar: 1, cortar: 2 };
    return (rank[a.verdict] - rank[b.verdict]) || ((b.purchases || 0) - (a.purchases || 0)) || (b.visitors - a.visitors);
  });

  if (!rows.length) {
    return (
      <div className="banner" style={{ lineHeight: 1.5 }}>
        <b>Ainda sem dados por criativo.</b> Se usas o <b>UTMify</b>, ele já envia o <code>utm_content</code> (formato <code>nome|id</code>) automaticamente — <b>não precisas colar nada</b>.<br /><br />
        Assim que entrarem <b>visitas novas pelos anúncios</b> (com o UTMify ativo), cada criativo aparece aqui com o veredito <b>Escalar / Testar / Cortar</b>. As visitas antigas vieram sem <code>utm_content</code>, por isso não contam.
      </div>
    );
  }

  const pedir = async (c) => {
    const id = `criativo:${offer}:${normK(c.key)}`;
    setBusy(id); setSent((p) => ({ ...p, [id]: true }));
    const rec = {
      id, offer, lvl: 'bom',
      title: `Variações do criativo “${c.key}”`,
      detail: `${c.visitors} visitas · ${c.leads} e-mails${c.purchases != null ? ` · ${c.purchases} compras` : ''}${c.cpa != null ? ` · CPA ${money(c.cpa, cur)}` : ''}.`,
      action: `Produzir 2 variações (vídeo com gancho novo + carrossel) do criativo “${c.key}” e deixar na Central de Criativos para download.`,
    };
    try {
      await fetch('/api/actions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, status: 'confirmada', rec }) });
      await onChange();
    } finally { setBusy(''); }
  };

  const V = { escalar: 'Escalar', testar: 'Testar', cortar: 'Cortar' };
  return (
    <>
      <div className="section-head"><h2 style={{ margin: 0 }}>🎬 Central de Criativos</h2><span className="muted" style={{ fontSize: 12 }}>vencedor = escalar + pedir variação · fraco = cortar</span></div>
      {!metaOn ? <p className="muted" style={{ marginTop: -2, fontSize: 12 }}>Sem o Meta ligado desta oferta, mostro o funil do site (visitas/e-mails). Com o Meta, entram gasto, compras e CPA por criativo.</p> : null}
      <div className="chub">
        {rows.map((c) => (
          <div className={`ccard ${c.verdict}`} key={c.key}>
            <div className="ccard-head">
              <span className={`tag ${c.verdict === 'escalar' ? 'bom' : c.verdict === 'cortar' ? 'acao' : 'atencao'}`}>{V[c.verdict]}</span>
              <b title={c.key}>{c.key}</b>
            </div>
            <div className="ccard-stats">
              <div><b>{fmt(c.visitors)}</b><span>visitas</span></div>
              <div><b>{fmt(c.leads)}</b><span>e-mails ({pct(c.leads, c.visitors)})</span></div>
              <div><b>{fmt(c.checkouts)}</b><span>checkout</span></div>
              {c.purchases != null ? <div><b>{fmt(c.purchases)}</b><span>compras</span></div> : null}
              {c.spend != null ? <div><b>{money(c.spend, cur)}</b><span>gasto</span></div> : null}
              {c.cpa != null ? <div><b>{money(c.cpa, cur)}</b><span>CPA</span></div> : null}
            </div>
            {c.verdict === 'escalar' ? (
              <div className="ccard-var">
                <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>Está a ganhar — sugestões de variação:</div>
                <ul>{variationsFor(c.key).map((v) => <li key={v.t}><b>{v.t}:</b> {v.d}</li>)}</ul>
                <button className="btn go" disabled={!!busy || sent[`criativo:${offer}:${normK(c.key)}`]} onClick={() => pedir(c)}>
                  {sent[`criativo:${offer}:${normK(c.key)}`] ? 'Pedido ✓ (na fila)' : '＋ Pedir variações'}
                </button>
              </div>
            ) : c.verdict === 'cortar' ? (
              <div className="ccard-var"><div className="muted" style={{ fontSize: 12 }}>Gasta sem retorno — sugestão: pausar e substituir por um criativo novo.</div></div>
            ) : (
              <div className="ccard-var"><div className="muted" style={{ fontSize: 12 }}>Ainda em teste — precisa de mais volume para decidir.</div></div>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

// Painel de métricas do UTMify (fonte principal: gasto/CPA/ROAS/cliques/leads/vendas)
function UtmifyPanel({ view }) {
  const u = view?.utmify;
  if (!view?.utmifyOn || !u) return null;
  const cur = u.currency || 'EUR'; const t = u.totals || {};
  const plats = Object.entries(u.byPlatform || {}).filter(([, v]) => Number(v) > 0);
  return (
    <>
      <div className="section-head" style={{ marginTop: 14 }}>
        <span className="muted" style={{ fontSize: 12 }}>UTMify · {u.since} a {u.until} · atualiza sozinho 1×/dia</span>
        <RefreshMeta />
      </div>
      <section className="kpis">
        <div className="kpi"><div className="kicon"><Icon name="wallet" /></div><div className="kbody"><div className="label">Gasto</div><div className="value">{money(t.spend, cur)}</div><div className="sub">{fmt(t.clicks)} cliques · {fmt(t.pageViews)} pageviews</div></div></div>
        <Kpi icon="target" label="CPA" value={money(t.cpa, cur)} sub={`${fmt(t.sales)} vendas`} />
        <Kpi icon="euro" label="ROAS" value={t.roas != null ? num1(t.roas) : '—'} sub={`Faturamento ${money(t.revenue, cur)}`} />
        <Kpi icon="cursor" label="CPC" value={money(t.cpc, cur)} sub={`${fmt(t.clicks)} cliques`} />
        <Kpi icon="mail" label="Leads / Checkouts" value={fmt(t.leads)} sub={`${fmt(t.initiateCheckouts)} checkouts iniciados`} />
        <Kpi icon="euro" label="Lucro" value={money(t.profit, cur)} sub={t.avgTicket != null ? `ticket ${money(t.avgTicket, cur)}` : 'faturamento − custos'} />
      </section>
      {plats.length ? (
        <p className="muted" style={{ fontSize: 12, marginTop: -4 }}>Gasto por plataforma: {plats.map(([k, v]) => `${k}: ${money(v, cur)}`).join(' · ')}</p>
      ) : null}
    </>
  );
}

function MetaView({ view }) {
  const m = view?.meta;
  if (!view) return null;
  const utmOn = view.utmifyOn && view.utmify;
  const metaOn = view.metaOn && m;
  if (!utmOn && !metaOn) return (
    <div className="banner" style={{ marginTop: 16 }}>
      <b>Falta ligar as métricas desta oferta.</b><br />
      Liga o <b>UTMify</b> (gera a chave da API Oficial e dá o ID do dashboard) e aparecem aqui: <b>Gasto, CPA, ROAS, CPC, leads e vendas</b>.<br />
      <span className="muted">Opcional: o Meta traz também CTR/CPM e o detalhe por campanha e criativo.</span>
    </div>
  );
  // UTMify é a fonte principal; se só o UTMify estiver ligado, mostra só ele.
  if (utmOn && !metaOn) return <UtmifyPanel view={view} />;
  const cur = m.currency; const t = m.totals;
  const rate = m.fx?.rate || null;
  const brl = (v) => (rate ? money(Number(v || 0) * rate, 'BRL') : null);
  return (
    <>
      <UtmifyPanel view={view} />
      <div className="section-head" style={{ marginTop: 14 }}>
        <span className="muted" style={{ fontSize: 12 }}>Meta (detalhe) · {m.since} a {m.until}{rate ? ` · câmbio US$ 1 = R$ ${rate.toFixed(2).replace('.', ',')}` : ''} · atualiza sozinho 1×/dia</span>
        <RefreshMeta />
      </div>
      <section className="kpis">
        <div className="kpi"><div className="kicon"><Icon name="wallet" /></div><div className="kbody"><div className="label">Gasto</div><div className="value">{money(t.spend, cur)}</div><div className="sub">{rate ? <b style={{ color: 'var(--fg)' }}>{brl(t.spend)}</b> : `${fmt(t.impressions)} impressões`}</div></div></div>
        <Kpi icon="bars" label="CPM" value={money(t.cpm, cur)} sub="por mil impressões" />
        <Kpi icon="cursor" label="CPC" value={money(t.cpc, cur)} sub={`CTR ${num1(t.ctr)}%`} />
        <Kpi icon="target" label="CPA (pixel)" value={money(t.cpa, cur)} sub={`${fmt(t.purchases)} compras`} />
        <Kpi icon="mail" label="Custo por e-mail" value={money(t.custoPorLeadSite, cur)} sub="gasto ÷ e-mails do site" />
        <Kpi icon="euro" label="Custo por venda" value={money(t.custoPorVendaSite, cur)} sub={t.roas ? `ROAS ${num1(t.roas)}` : 'gasto ÷ vendas'} />
      </section>
      <h2>Por campanha</h2>
      <Table rows={m.campaigns} empty="Sem campanhas no período." cols={[['Campanha', (r) => r.name], ['Gasto (US$)', (r) => money(r.spend, cur)], ['Gasto (R$)', (r) => brl(r.spend) || '—'], ['CPM', (r) => money(r.cpm, cur)], ['CPC', (r) => money(r.cpc, cur)], ['CTR', (r) => r.ctr == null ? '—' : num1(r.ctr) + '%'], ['Compras', (r) => fmt(r.purchases)], ['CPA', (r) => money(r.cpa, cur)]]} />
      <h2>Por anúncio (criativo)</h2>
      <Table rows={m.ads} empty="Sem anúncios no período." cols={[['Anúncio', (r) => r.ad_name], ['Gasto (US$)', (r) => money(r.spend, cur)], ['Gasto (R$)', (r) => brl(r.spend) || '—'], ['CPC', (r) => money(r.cpc, cur)], ['CTR', (r) => r.ctr == null ? '—' : num1(r.ctr) + '%'], ['Compras', (r) => fmt(r.purchases)], ['CPA', (r) => money(r.cpa, cur)]]} />
    </>
  );
}

function RefreshMeta() {
  const [st, setSt] = useState('');
  return (
    <button className="btn" type="button" disabled={st === 'load'} onClick={async () => {
      setSt('load');
      try { const r = await (await fetch('/api/sync')).json(); setSt(r.ok ? 'ok' : 'erro'); if (r.ok) setTimeout(() => window.location.reload(), 900); }
      catch { setSt('erro'); }
    }}>{st === 'load' ? 'Atualizando…' : st === 'ok' ? 'Pronto ✓' : st === 'erro' ? 'Erro — tente de novo' : 'Atualizar agora'}</button>
  );
}

function Table({ rows, cols, empty }) {
  if (!rows || !rows.length) return <div className="banner">{empty}</div>;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{cols.map((c) => <th key={c[0]}>{c[0]}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c[0]}>{c[1](r)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
