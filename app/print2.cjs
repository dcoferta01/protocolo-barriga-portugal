// Gerador PREMIUM (luxo escuro + dourado) — PDF A4 com cara de app.
// Uso: node print2.cjs <contentFile> <outName>   (sem args: amostra PT principal)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'pdf');
const ICON = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'src', 'icon-512.png')).toString('base64');
const MONICA = 'data:image/webp;base64,' + fs.readFileSync(path.join(ROOT, 'src', 'monica.webp')).toString('base64');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const tipWord = (l) => (l === 'it' ? 'Consiglio' : l === 'fr' ? 'Astuce' : 'Dica');
const pageWord = (l) => (l === 'it' ? 'Pag.' : l === 'fr' ? 'Page' : 'Pág.');
const appWord = (l) => (l === 'it' ? "APRI L'APPLICAZIONE" : l === 'fr' ? "OUVRIR L'APPLICATION" : 'ABRIR O APLICATIVO');
const appHelp = (l) => (l === 'it'
  ? 'Tocca per aprire la tua guida interattiva — e installala sul telefono.'
  : l === 'fr'
  ? "Touchez pour ouvrir votre guide interactif — et installez-le sur le téléphone."
  : 'Toque para abrir o seu guia interativo — e instale no telemóvel.');
const ctaTitle = (l) => (l === 'it' ? 'La tua guida è nell’app' : l === 'fr' ? 'Votre guide est dans l’app' : 'O seu guia está no aplicativo');
const ctaSub = (l) => (l === 'it'
  ? 'Interattiva, con contatore d’acqua e checklist. Tocca, apri e installa.'
  : l === 'fr'
  ? 'Interactif, avec compteur d’eau et checklist. Touchez, ouvrez et installez.'
  : 'Interativo, com marcador de água e checklist. Toque, abra e instale.');

function buildHTML(c, appUrl) {
  const h = c.home || {};
  const cov = c.cover || { kicker: c.brand, title: h.title, sub: h.subtitle, badges: [] };
  const badges = (cov.badges || []).map((b) => `<span class="badge">${esc(b)}</span>`).join('');

  const wins = (c.wins?.items || []).map((w, i) => `
    <div class="win"><div class="wtag">${esc(w.tag)}</div>
      <div class="wbody"><div class="wnum">0${i + 1}</div><div><h3>${esc(w.title)}</h3><p>${esc(w.text)}</p></div></div></div>`).join('');

  const steps = (h.how?.steps || []).map((s, i) => `
    <div class="step"><div class="sn">${i + 1}</div><div><b>${esc(s.title)}</b><span>${esc(s.text)}</span></div></div>`).join('');

  const days = (c.days?.items || []).map((d, i) => {
    const blocks = (d.blocks || []).map((b) => `
      <div class="block"><div class="bh">${esc(b.label)}</div><ul>${(b.items || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');
    return `<div class="day">
      <div class="dhead"><div class="dnum"><small>${esc(c.days?.dayWord || 'DIA')}</small><b>${i + 1}</b></div>
        <div><h3>${esc(d.title)}</h3><p class="focus">${esc(d.focus || '')}</p></div></div>
      <div class="dgrid">${blocks}</div>
      ${d.tip ? `<div class="tip"><b>${esc(tipWord(c.lang))}</b> ${esc(d.tip)}</div>` : ''}</div>`;
  }).join('');

  const meals = (c.menu?.meals || []).map((m) => `
    <div class="meal"><div class="mh"><b>${esc(m.name)}</b><span>${esc(m.time || '')}</span></div>
      <ul>${(m.options || []).map((o) => `<li>${esc(o)}</li>`).join('')}</ul></div>`).join('');

  const swaps = (c.swaps?.items || []).map((x) => `
    <div class="swap"><span class="from">${esc(x.from)}</span><span class="arr">→</span><span class="to">${esc(x.to)}</span></div>`).join('');

  const checks = (c.progress?.checklist?.items || []).map((x) => `<div class="chk"><span class="bx"></span>${esc(x)}</div>`).join('');

  return `<!doctype html><html lang="${esc(c.lang)}"><head><meta charset="utf-8"><style>${CSS}</style></head><body>

  <section class="cover">
    <div class="frame"></div>
    <div class="glow"></div>
    <img class="logo" src="${ICON}" alt="">
    <div class="kicker">${esc(cov.kicker || '')}</div>
    <h1 class="display">${esc(cov.title || '')}</h1>
    <div class="rule"></div>
    <p class="csub">${esc(cov.sub || '')}</p>
    <div class="badges">${badges}</div>
    ${appUrl ? `<a class="appbtn" href="${esc(appUrl)}">▸&nbsp;&nbsp;${esc(appWord(c.lang))}</a><div class="apphelp">${esc(appHelp(c.lang))}</div>` : ''}
    ${c.author ? `<div class="author"><img src="${MONICA}" alt=""><div class="ainfo"><span class="alabel">${esc(c.author.label || '')}</span><b>${esc(c.author.name || '')}</b><span class="arole">${esc(c.author.role || '')}</span></div></div>` : ''}
    <div class="coverfoot">${esc(c.brand || '')} · GUIA DIGITAL</div>
  </section>

  <section class="page">
    <div class="eyebrow">${esc(c.wins?.title ? 'A SUA TRANSFORMAÇÃO' : '')}</div>
    <h2 class="display sec">${esc(c.wins?.title || '')}</h2>
    ${c.wins?.lead ? `<p class="lead">${esc(c.wins.lead)}</p>` : ''}
    <div class="wins">${wins}</div>
    ${h.promise ? `<div class="promise"><div class="pk">★ ${esc(tipWord(c.lang) === 'Dica' ? 'A REGRA DE OURO' : 'RULE')}</div><h3>${esc(h.promise.title)}</h3><p>${esc(h.promise.text)}</p></div>` : ''}
  </section>

  <section class="page">
    <div class="eyebrow">COMO COMEÇAR</div>
    <h2 class="display sec">${esc(h.how?.title || '')}</h2>
    ${h.welcome ? `<div class="welcome"><p>${esc(h.welcome.text)}</p></div>` : ''}
    <div class="steps">${steps}</div>
  </section>

  <section class="page">
    <div class="eyebrow">O MÉTODO</div>
    <h2 class="display sec">${esc(c.days?.title || '')}</h2>
    ${days}
  </section>

  <section class="page">
    <div class="eyebrow">À MESA</div>
    <h2 class="display sec">${esc(c.menu?.title || '')}</h2>
    <div class="meals">${meals}</div>
    <div class="eyebrow" style="margin-top:20px">TROCAS</div>
    <h2 class="display sec">${esc(c.swaps?.title || '')}</h2>
    <div class="swaps">${swaps}</div>
  </section>

  <section class="page">
    <div class="eyebrow">TODOS OS DIAS</div>
    <h2 class="display sec">${esc(c.progress?.checklist?.title || '')}</h2>
    <div class="checks">${checks}</div>
    ${appUrl ? `<a class="ctaband" href="${esc(appUrl)}"><div class="ctatxt"><b>${esc(ctaTitle(c.lang))}</b><span>${esc(ctaSub(c.lang))}</span></div><span class="ctabtn">▸&nbsp;${esc(appWord(c.lang))}</span></a>` : ''}
    <div class="note">${esc(c.note || '')}</div>
    <div class="endmark"><img src="${ICON}" alt=""><span>${esc(c.brand || '')}</span></div>
  </section>
  </body></html>`;
}

const CSS = `
*{box-sizing:border-box}
@page{size:A4;margin:0}
html,body{margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:13px/1.6 -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#eae4d6;background:#0d1411}
.display{font-family:Georgia,"Times New Roman",serif;letter-spacing:.2px}
h1,h2,h3{margin:0}
.cover,.page{padding:24mm 18mm;background:#0d1411}
/* ---------- CAPA ---------- */
.cover{position:relative;height:283mm;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;
  background:radial-gradient(90% 55% at 50% 12%,#1c3328 0,#0d1411 62%)}
.cover .frame{position:absolute;inset:10mm;border:1px solid rgba(217,180,91,.45);border-radius:6px;pointer-events:none}
.cover .frame::after{content:"";position:absolute;inset:2.4mm;border:1px solid rgba(217,180,91,.16);border-radius:4px}
.cover .glow{position:absolute;top:0;left:0;right:0;height:120mm;background:radial-gradient(60% 100% at 50% 0,rgba(217,180,91,.16),transparent 70%)}
.cover .logo{width:86px;height:86px;border-radius:22px;margin-bottom:22px;box-shadow:0 0 0 2px rgba(217,180,91,.5),0 14px 40px rgba(0,0,0,.5);position:relative}
.kicker{letter-spacing:.34em;text-transform:uppercase;font-size:11px;color:#d9b45b;font-weight:700}
.cover h1{font-size:40px;line-height:1.1;margin:14px 0 0;color:#f6f1e6;max-width:13em;font-weight:700}
.cover .rule{width:66px;height:2px;background:linear-gradient(90deg,transparent,#d9b45b,transparent);margin:16px 0 14px}
.cover .csub{font-size:14.5px;color:#c3cabf;max-width:25em;line-height:1.6;margin:0}
.badges{display:flex;gap:9px;flex-wrap:wrap;justify-content:center;margin-top:20px}
.badge{border:1px solid rgba(217,180,91,.55);color:#edd79f;border-radius:99px;padding:6px 14px;font-size:10.5px;font-weight:700;letter-spacing:.12em}
.coverfoot{position:absolute;bottom:14mm;left:0;right:0;color:#8aa093;font-size:10px;letter-spacing:.24em;font-weight:600}
.appbtn{display:inline-block;margin-top:24px;background:linear-gradient(90deg,#f0d79a,#d9b45b 55%,#b98f3c);color:#241a06;
  text-decoration:none;font-weight:800;font-size:15px;letter-spacing:.06em;padding:15px 34px;border-radius:99px;
  box-shadow:0 10px 26px rgba(217,180,91,.35),inset 0 1px 0 rgba(255,255,255,.4)}
.apphelp{margin-top:11px;color:#c3cabf;font-size:12px;letter-spacing:.02em}
.ctaband{display:flex;align-items:center;gap:16px;text-decoration:none;margin-top:24px;
  border:1px solid rgba(217,180,91,.5);border-radius:16px;padding:18px 20px;
  background:radial-gradient(120% 140% at 0 0,rgba(217,180,91,.16),transparent 70%),#131c16}
.ctaband .ctatxt{flex:1}
.ctaband .ctatxt b{display:block;font-size:16px;color:#f6f1e6}
.ctaband .ctatxt span{color:#aebbb0;font-size:12.5px}
.ctaband .ctabtn{flex:none;background:linear-gradient(90deg,#f0d79a,#d9b45b 55%,#b98f3c);color:#241a06;
  font-weight:800;font-size:12.5px;letter-spacing:.04em;padding:12px 20px;border-radius:99px;white-space:nowrap}
.cover .author{display:flex;align-items:center;gap:14px;margin-top:26px;border:1px solid rgba(217,180,91,.4);border-radius:16px;padding:12px 18px;background:rgba(20,30,24,.7);position:relative}
.cover .author img{width:64px;height:64px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 2px #d9b45b,0 6px 18px rgba(0,0,0,.5)}
.cover .author .ainfo{display:flex;flex-direction:column;text-align:left;line-height:1.3}
.cover .author .alabel{font-size:9.5px;letter-spacing:.2em;text-transform:uppercase;color:#d9b45b;font-weight:800}
.cover .author b{font-size:15px;color:#f6f1e6;margin:1px 0}
.cover .author .arole{font-size:11.5px;color:#c3cabf}
/* ---------- PÁGINAS ---------- */
.page{page-break-before:always}
.eyebrow{color:#d9b45b;font-size:11px;letter-spacing:.26em;font-weight:700;text-transform:uppercase;margin-bottom:6px}
.sec{font-size:26px;color:#f3eee2;padding-bottom:12px;margin-bottom:16px;border-bottom:1px solid #27352c;position:relative}
.sec::after{content:"";position:absolute;left:0;bottom:-1px;width:54px;height:2px;background:#d9b45b}
.lead{color:#aebbb0;margin:-8px 0 18px;font-size:14px}
/* wins */
.wins{display:grid;gap:12px}
.win{border:1px solid #2a3a31;border-radius:16px;overflow:hidden;background:linear-gradient(180deg,#141e18,#111912);page-break-inside:avoid}
.wtag{background:linear-gradient(90deg,#d9b45b,#b98f3c);color:#2a1e07;font-weight:800;font-size:11.5px;letter-spacing:.14em;padding:7px 16px;text-transform:uppercase}
.wbody{display:flex;gap:16px;align-items:center;padding:15px 18px}
.wnum{font-family:Georgia,serif;font-size:34px;color:#d9b45b;font-weight:700;flex:none;width:52px;text-align:center;opacity:.9}
.win h3{font-size:17px;color:#f3eee2;margin-bottom:3px}
.win p{margin:0;color:#aebbb0;font-size:13px}
.promise{margin-top:18px;border:1px solid rgba(217,180,91,.4);border-radius:16px;padding:18px 20px;background:radial-gradient(120% 120% at 0 0,rgba(217,180,91,.12),transparent)}
.promise .pk{color:#d9b45b;font-size:10.5px;letter-spacing:.2em;font-weight:800;margin-bottom:6px}
.promise h3{font-size:17px;color:#f3eee2;margin-bottom:5px}
.promise p{margin:0;color:#c3cabf}
/* steps */
.welcome{border-left:2px solid #d9b45b;padding:4px 0 4px 16px;margin-bottom:20px}
.welcome p{margin:0;color:#c3cabf;font-size:14px;line-height:1.7}
.steps{display:grid;gap:11px}
.step{display:flex;gap:14px;align-items:flex-start;border:1px solid #2a3a31;border-radius:14px;padding:14px 16px;background:#131c16}
.step .sn{width:30px;height:30px;border-radius:50%;background:transparent;border:1.5px solid #d9b45b;color:#d9b45b;font-weight:800;display:flex;align-items:center;justify-content:center;flex:none;font-family:Georgia,serif}
.step b{display:block;font-size:14.5px;color:#f3eee2}
.step span{color:#aebbb0;font-size:13px}
/* days */
.day{border:1px solid #2a3a31;border-radius:16px;padding:15px 17px;margin-bottom:13px;background:#131c16;page-break-inside:avoid}
.dhead{display:flex;gap:14px;align-items:center;margin-bottom:11px}
.dnum{width:50px;height:50px;border-radius:14px;background:linear-gradient(145deg,#d9b45b,#a9802f);color:#241a06;
  display:flex;flex-direction:column;align-items:center;justify-content:center;flex:none;line-height:1}
.dnum small{font-size:8px;letter-spacing:.12em;font-weight:800;opacity:.8}
.dnum b{font-size:21px;font-family:Georgia,serif}
.day h3{font-size:17px;color:#f3eee2}
.focus{margin:2px 0 0;color:#d9b45b;font-size:12px;font-weight:600;letter-spacing:.02em}
.dgrid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:13px}
.block{border-top:1px solid #27352c;padding-top:9px}
.block .bh{font-weight:800;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:#d9b45b;margin-bottom:5px}
.block ul{margin:0;padding-left:15px;color:#d4ddd5}
.block li{margin:3px 0;font-size:12px}
.tip{margin-top:12px;border:1px solid rgba(217,180,91,.3);border-radius:10px;padding:10px 13px;font-size:12px;color:#d6ddd3;background:rgba(217,180,91,.06)}
.tip b{color:#d9b45b;text-transform:uppercase;font-size:10px;letter-spacing:.1em;margin-right:6px}
/* menu */
.meals{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.meal{border:1px solid #2a3a31;border-radius:14px;padding:14px 16px;background:#131c16;page-break-inside:avoid}
.meal .mh b{font-size:15px;color:#f3eee2}
.meal .mh span{display:block;color:#d9b45b;font-size:11px;margin-bottom:5px;font-weight:600}
.meal ul{margin:6px 0 0;padding-left:16px;color:#d4ddd5}
.meal li{margin:3px 0;font-size:12.5px}
/* swaps */
.swaps{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.swap{display:flex;align-items:center;gap:9px;border:1px solid #2a3a31;border-radius:11px;padding:10px 13px;font-size:12.5px;background:#131c16}
.swap .from{flex:1;color:#8aa093;text-decoration:line-through}
.swap .arr{color:#d9b45b;font-weight:800;font-size:15px}
.swap .to{flex:1;font-weight:700;color:#f0ede3}
/* checklist */
.checks{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.chk{display:flex;align-items:center;gap:11px;border:1px solid #2a3a31;border-radius:11px;padding:11px 14px;font-size:12.5px;color:#e4e9e0;background:#131c16}
.chk .bx{width:18px;height:18px;border:1.5px solid #d9b45b;border-radius:5px;flex:none}
.note{margin-top:22px;color:#8aa093;font-size:10.5px;line-height:1.5;border-top:1px solid #27352c;padding-top:12px}
.endmark{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:20px;color:#d9b45b;font-weight:700;letter-spacing:.06em;font-size:12px}
.endmark img{width:26px;height:26px;border-radius:8px}
`;

async function render(b, contentFile, outName, appUrl) {
  const c = JSON.parse(fs.readFileSync(contentFile, 'utf8'));
  const page = await b.newPage();
  await page.setContent(buildHTML(c, appUrl), { waitUntil: 'networkidle' });
  const file = path.join(OUT, outName + '.pdf');
  await page.pdf({
    path: file, format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: `<div style="width:100%;font-size:8px;color:#6f8578;padding:0 16mm;display:flex;justify-content:space-between">
      <span>${esc(c.brand)}</span><span>${pageWord(c.lang)} <span class="pageNumber"></span>/<span class="totalPages"></span></span></div>`,
    margin: { top: '0', bottom: '13mm', left: '0', right: '0' },
  });
  await page.close();
  console.log(`✓ ${outName}.pdf (${Math.round(fs.statSync(file).size / 1024)} KB)`);
}

const SET = [
  ['pt-PT.json', '1-Principal-Barriga-7dias-PT'],
  ['it.json', '1-Principal-Pancia-7giorni-IT'],
  ['fr.json', '1-Principal-Ventre-7jours-FR'],
  ['bump-pt-PT.json', '2-Bump-Choque-3dias-PT'],
  ['bump-it.json', '2-Bump-Scossa-3giorni-IT'],
  ['bump-fr.json', '2-Bump-Choc-3jours-FR'],
  ['upsell-pt-PT.json', '3-Upsell-Avancado-30dias-PT'],
  ['upsell-it.json', '3-Upsell-Avanzato-30giorni-IT'],
  ['upsell-fr.json', '3-Upsell-Avance-30jours-FR'],
];

// Só os PRINCIPAIS levam botão do app (entrega em formato de aplicativo).
const BASE = 'https://metodo18h.vercel.app';
const APPS = [
  ['pt-PT.json', '1-Principal-Barriga-7dias-PT', `${BASE}/principal/pt/#home`],
  ['it.json', '1-Principal-Pancia-7giorni-IT', `${BASE}/principal/it/#home`],
  ['fr.json', '1-Principal-Ventre-7jours-FR', `${BASE}/principal/fr/#home`],
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const args = process.argv.slice(2);
  const b = await chromium.launch();
  if (args[0] === '--apps') {               // regera só os 3 principais, com botão
    for (const [f, name, url] of APPS) await render(b, path.join(ROOT, 'content', f), name, url);
  } else if (args.length >= 2) {
    await render(b, args[0], args[1], args[2]);
  } else {
    for (const [f, name] of SET) await render(b, path.join(ROOT, 'content', f), name);
  }
  await b.close();
})();
