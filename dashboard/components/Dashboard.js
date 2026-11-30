'use client';
import { useEffect, useRef, useState } from 'react';
import CopyField from './CopyField.js';

const AD_PARAMS = '?utm_source=facebook&utm_campaign={{campaign.name}}&utm_medium={{adset.name}}&utm_content={{ad.name}}';
const AD_LINKS = [
  { flag: '🇵🇹', name: 'Portugal', url: 'https://protocolo-barriga-pt.vercel.app/' + AD_PARAMS },
  { flag: '🇮🇹', name: 'Itália', url: 'https://protocolo-barriga-it.vercel.app/' + AD_PARAMS },
  { flag: '🇫🇷', name: 'França', url: 'https://protocolo-barriga-fr.vercel.app/' + AD_PARAMS },
];

const COUNTRIES = [
  { loc: 'pt-PT', flag: '🇵🇹', name: 'Portugal', color: '#34c759' },
  { loc: 'it', flag: '🇮🇹', name: 'Itália', color: '#5ac8fa' },
  { loc: 'fr', flag: '🇫🇷', name: 'França', color: '#ff9f0a' },
];
const STAGES = [
  ['Visitantes', 'visitors'],
  ['Começaram', 'started'],
  ['Metade do quiz', 'half'],
  ['Deixou e-mail', 'leads'],
  ['Viu o resultado', 'result'],
  ['Viu a oferta', 'offer'],
  ['Clicou checkout', 'checkout'],
  ['Comprou', 'sales'],
];
const PT_COLOR = { visit: '#6b7a90', lead: '#4a9eff', checkout: '#ff9f0a', sale: '#2fe08a' };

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

function fmt(n) { return Number(n || 0).toLocaleString('pt-PT'); }

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);
  const globeEl = useRef(null);
  const worldRef = useRef(null);
  const dataRef = useRef(null);

  // busca periódica
  useEffect(() => {
    let alive = true;
    const pull = async () => {
      try {
        const r = await fetch('/api/summary', { cache: 'no-store' });
        if (!r.ok) throw new Error();
        const j = await r.json();
        if (!alive) return;
        dataRef.current = j; setData(j); setErr(false);
        paint(j);
      } catch { if (alive) setErr(true); }
    };
    pull();
    const t = setInterval(pull, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  // inicializa o globo
  useEffect(() => {
    let disposed = false;
    loadGlobe().then((Globe) => {
      if (disposed || !Globe || !globeEl.current || worldRef.current) return;
      const el = globeEl.current;
      const world = Globe()(el)
        .globeImageUrl('//unpkg.com/three-globe/example/img/earth-night.jpg')
        .backgroundColor('rgba(0,0,0,0)')
        .showAtmosphere(true).atmosphereColor('#3a6ea5').atmosphereAltitude(0.18)
        .pointLat('lat').pointLng('lon').pointAltitude('alt').pointRadius('r').pointColor('color').pointsMerge(false)
        .ringLat('lat').ringLng('lon').ringColor(() => (t) => `rgba(47,224,138,${1 - t})`)
        .ringMaxRadius(5).ringPropagationSpeed(1.6).ringRepeatPeriod(900);
      const size = () => { world.width(el.clientWidth).height(el.clientHeight); };
      size();
      world.controls().autoRotate = true;
      world.controls().autoRotateSpeed = 0.55;
      world.pointOfView({ lat: 44, lng: 6, altitude: 2.1 }, 0);
      worldRef.current = world;
      window.addEventListener('resize', size);
      if (dataRef.current) paint(dataRef.current);
    });
    return () => { disposed = true; };
  }, []);

  function paint(j) {
    const world = worldRef.current;
    if (!world || !j) return;
    const pts = [];
    for (const p of j.globe.visitors) pts.push({ ...p, color: PT_COLOR.visit, alt: 0.01, r: 0.18 });
    for (const p of j.globe.leads) pts.push({ ...p, color: PT_COLOR.lead, alt: 0.02, r: 0.28 });
    for (const p of j.globe.checkouts) pts.push({ ...p, color: PT_COLOR.checkout, alt: 0.04, r: 0.34 });
    for (const p of j.globe.sales) pts.push({ ...p, color: PT_COLOR.sale, alt: 0.08, r: 0.5 });
    world.pointsData(pts);
    world.ringsData(j.globe.sales.map((p) => ({ lat: p.lat, lon: p.lon })));
  }

  if (err && !data) return <div className="banner">A ligar ao servidor de dados… Se continuar, recarregue a página daqui a instantes.</div>;
  const t = data?.totals || { visitors: 0, leads: 0, checkout: 0, sales: 0, revenue: 0 };

  return (
    <>
      <section className="kpis">
        <div className="kpi"><div className="kicon" style={{ background: 'rgba(107,122,144,.18)' }}>👁️</div><div className="kbody"><div className="label">Visitantes</div><div className="value">{fmt(t.visitors)}</div><div className="sub">3 países</div></div></div>
        <div className="kpi"><div className="kicon" style={{ background: 'rgba(74,158,255,.18)' }}>✉️</div><div className="kbody"><div className="label">Deixaram e-mail</div><div className="value">{fmt(t.leads)}</div><div className="sub">{pct(t.leads, t.visitors)} dos visitantes</div></div></div>
        <div className="kpi"><div className="kicon" style={{ background: 'rgba(255,159,10,.18)' }}>🛒</div><div className="kbody"><div className="label">Checkout</div><div className="value">{fmt(t.checkout)}</div><div className="sub">{pct(t.checkout, t.visitors)} dos visitantes</div></div></div>
        <div className="kpi"><div className="kicon" style={{ background: 'rgba(47,224,138,.18)' }}>💶</div><div className="kbody"><div className="label">Compras</div><div className="value">{fmt(t.sales)}</div><div className="sub">{fmt(t.revenue)} € em vendas</div></div></div>
        <div className="kpi"><div className="kicon" style={{ background: 'rgba(47,224,138,.18)' }}>📈</div><div className="kbody"><div className="label">Conversão</div><div className="value">{pct(t.sales, t.visitors)}</div><div className="sub">visita → venda</div></div></div>
      </section>

      <div className="section-head"><h2 style={{ margin: 0 }}>Mapa ao vivo</h2><span className="muted" style={{ fontSize: 12 }}>cada ponto é uma pessoa · anéis verdes = vendas</span></div>
      <div className="globe-card">
        <div id="globe" ref={globeEl} />
        <div className="legend">
          <span><i style={{ background: PT_COLOR.visit }} />Visita</span>
          <span><i style={{ background: PT_COLOR.lead }} />E-mail deixado</span>
          <span><i style={{ background: PT_COLOR.checkout }} />Checkout</span>
          <span><i style={{ background: PT_COLOR.sale }} />Venda</span>
        </div>
      </div>

      <h2>Por país</h2>
      <div className="grid3">
        {COUNTRIES.map((c) => {
          const d = data?.perLoc?.[c.loc] || {};
          const max = Math.max(1, d.visitors || 0);
          return (
            <div className="country" key={c.loc}>
              <div className="top">
                <h3><span className="accent" style={{ background: c.color }} />{c.flag} {c.name}</h3>
                <div className="big">{fmt(d.sales)} <small>vendas</small></div>
              </div>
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

      <h2>Por anúncio (criativo)</h2>
      <p className="muted" style={{ marginTop: -4, fontSize: 12 }}>Vem do <code>utm_content</code> do link do anúncio. Mostra qual criativo traz mais visita, e-mail e checkout.</p>
      <Table rows={data?.creatives} empty="Ainda sem dados de anúncios — adicione os UTM nos links (veja abaixo)." cols={[['Criativo', (r) => r.key], ['Visitantes', (r) => fmt(r.visitors)], ['E-mails', (r) => fmt(r.leads)], ['Checkout', (r) => fmt(r.checkouts)]]} />

      <h2>Por campanha</h2>
      <Table rows={data?.campaigns} empty="Ainda sem dados de campanha." cols={[['Campanha', (r) => r.key], ['Visitantes', (r) => fmt(r.visitors)], ['E-mails', (r) => fmt(r.leads)], ['Checkout', (r) => fmt(r.checkouts)]]} />

      <h2>Últimas vendas</h2>
      <Table rows={data?.recentSales} empty="Ainda sem vendas registadas." cols={[['País', (r) => flag(r.loc)], ['Valor', (r) => `${fmt(r.value)} €`], ['Local', (r) => r.country || '—'], ['Quando', (r) => when(r.ts)]]} />

      <h2>Últimos que deixaram e-mail</h2>
      <p className="muted" style={{ marginTop: -4, fontSize: 12 }}>Os e-mails em si não ficam guardados aqui — eles vão direto para o seu CRM/planilha (variável <code>LEAD_WEBHOOK</code> no quiz).</p>
      <Table rows={data?.recentLeads} empty="Ainda sem e-mails deixados." cols={[['País', (r) => flag(r.loc)], ['Local', (r) => r.country || '—'], ['Quando', (r) => when(r.ts)]]} />

      <div className="section-head"><h2 style={{ margin: 0 }}>🔗 Links para os anúncios</h2></div>
      <p className="muted" style={{ marginTop: -4, fontSize: 13 }}>Cole no campo <b>URL do site</b> ao criar o anúncio no Facebook. O Facebook troca sozinho o <code>{'{{campaign.name}}'}</code> e o <code>{'{{ad.name}}'}</code> pelos nomes reais — e aí o criativo aparece nas tabelas acima.</p>
      <div className="adlinks">
        {AD_LINKS.map((a) => (
          <div className="adlink" key={a.name}>
            <div className="adlink-name">{a.flag} {a.name}</div>
            <CopyField value={a.url} />
          </div>
        ))}
      </div>

      <p className="muted" style={{ marginTop: 20, fontSize: 12 }}>Atualiza sozinho a cada 30 s. {data ? `Última atualização: ${when(data.updatedAt)}.` : ''}</p>
    </>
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
function pct(a, b) { return b ? `${Math.round((Number(a || 0) / b) * 100)}%` : '—'; }
function flag(loc) { const c = COUNTRIES.find((x) => x.loc === loc); return c ? `${c.flag} ${c.name}` : (loc || '—'); }
function when(ts) { if (!ts) return '—'; try { return new Date(ts).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch { return '—'; } }
