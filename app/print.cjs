// Gera um PDF A4 (visual de app/site) por idioma, a partir de content/<loc>.json
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = __dirname;
const LOCS = ['pt-PT', 'it', 'fr'];
const OUT = path.join(ROOT, 'pdf');
const ICON = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'src', 'icon-512.png')).toString('base64');

const esc = (s) => String(s == null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const FILES = { 'pt-PT': 'Protocolo-Barriga-das-18h-PT', it: 'Protocollo-Pancia-delle-18-IT', fr: 'Protocole-Ventre-de-18h-FR' };
const PAGEWORD = { 'pt-PT': 'Pág.', it: 'Pag.', fr: 'Page' };

function buildHTML(c) {
  const h = c.home || {};
  const steps = (h.how?.steps || []).map((s, i) => `
    <div class="step"><div class="sn">${i + 1}</div><div><b>${esc(s.title)}</b><span>${esc(s.text)}</span></div></div>`).join('');

  const days = (c.days?.items || []).map((d, i) => {
    const blocks = (d.blocks || []).map((b) => `
      <div class="block"><div class="bh">${esc(b.label)}</div><ul>${(b.items || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');
    return `<div class="day">
      <div class="dhead"><div class="dnum"><small>${esc(c.days?.dayWord || 'DIA')}</small><b>${i + 1}</b></div>
        <div><h3>${esc(d.title)}</h3><p class="focus">${esc(d.focus || '')}</p></div></div>
      <div class="dgrid">${blocks}</div>
      ${d.tip ? `<div class="tip"><b>${esc(tipWord(c.lang))}:</b> ${esc(d.tip)}</div>` : ''}
    </div>`;
  }).join('');

  const meals = (c.menu?.meals || []).map((m) => `
    <div class="meal"><div class="mh"><b>${esc(m.name)}</b><span>${esc(m.time || '')}</span></div>
      <ul>${(m.options || []).map((o) => `<li>${esc(o)}</li>`).join('')}</ul></div>`).join('');

  const swaps = (c.swaps?.items || []).map((x) => `
    <div class="swap"><span class="from">${esc(x.from)}</span><span class="arr">→</span><span class="to">${esc(x.to)}</span></div>`).join('');

  const checks = (c.progress?.checklist?.items || []).map((x) => `<div class="chk"><span class="bx"></span>${esc(x)}</div>`).join('');

  return `<!doctype html><html lang="${esc(c.lang)}"><head><meta charset="utf-8"><style>${CSS}</style></head><body>
  <!-- CAPA -->
  <section class="cover">
    <img class="logo" src="${ICON}" alt="">
    <div class="kicker">${esc(c.brand || '')}</div>
    <h1>${esc(h.title || c.title || '')}</h1>
    <p class="sub">${esc(h.subtitle || '')}</p>
    <div class="seal">${esc(h.seal || '')}</div>
    <div class="coverfoot">${esc(c.description || '')}</div>
  </section>

  <!-- INTRO -->
  <section class="page">
    ${h.welcome ? `<div class="welcome"><h2>${esc(h.welcome.title)}</h2><p>${esc(h.welcome.text)}</p></div>` : ''}
    <h2 class="sec">${esc(h.how?.title || '')}</h2>
    <div class="steps">${steps}</div>
    ${h.promise ? `<div class="promise"><h3>${esc(h.promise.title)}</h3><p>${esc(h.promise.text)}</p></div>` : ''}
  </section>

  <!-- 7 DIAS -->
  <section class="page">
    <h2 class="sec">${esc(c.days?.title || '')}</h2>
    ${c.days?.lead ? `<p class="lead">${esc(c.days.lead)}</p>` : ''}
    ${days}
  </section>

  <!-- EMENTA -->
  <section class="page">
    <h2 class="sec">${esc(c.menu?.title || '')}</h2>
    ${c.menu?.lead ? `<p class="lead">${esc(c.menu.lead)}</p>` : ''}
    <div class="meals">${meals}</div>
  </section>

  <!-- TROCAS + HÁBITOS -->
  <section class="page">
    <h2 class="sec">${esc(c.swaps?.title || '')}</h2>
    ${c.swaps?.lead ? `<p class="lead">${esc(c.swaps.lead)}</p>` : ''}
    <div class="swaps">${swaps}</div>
    <h2 class="sec" style="margin-top:22px">${esc(c.progress?.checklist?.title || '')}</h2>
    <div class="checks">${checks}</div>
    <div class="note">${esc(c.note || '')}</div>
    <div class="brandfoot">${esc(c.brand || '')}</div>
  </section>
  </body></html>`;
}

function tipWord(lang) { return lang === 'it' ? 'Consiglio' : lang === 'fr' ? 'Astuce' : 'Dica'; }

const CSS = `
*{box-sizing:border-box}
@page{size:A4;margin:0}
html,body{margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:13px/1.55 -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#1c2a23}
h1,h2,h3{margin:0}
.cover,.page{padding:26mm 20mm}
.cover{position:relative;height:283mm;background:radial-gradient(120% 70% at 50% 0,#1f7a5a 0,#12241c 70%);color:#eafaf2;
  display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.cover .logo{width:92px;height:92px;border-radius:24px;margin-bottom:20px;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.cover .kicker{letter-spacing:.2em;text-transform:uppercase;font-size:12px;color:#bfe8d5;font-weight:700}
.cover h1{font-size:34px;line-height:1.15;margin:12px 0 10px;font-weight:800;max-width:15em}
.cover .sub{font-size:15px;color:#d4ecdf;max-width:24em;margin:0 0 18px}
.cover .seal{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22);border-radius:99px;
  padding:7px 16px;font-size:12.5px;font-weight:700}
.cover .coverfoot{position:absolute;bottom:14mm;left:0;right:0;color:#9ec7b4;font-size:11px;padding:0 24mm}
.page{page-break-before:always}
.sec{font-size:19px;font-weight:800;color:#13251d;padding-bottom:9px;border-bottom:2px solid #e7f2ec;margin-bottom:14px}
.sec::before{content:"";display:inline-block;width:9px;height:9px;border-radius:3px;background:#1f7a5a;margin-right:9px;vertical-align:middle}
.lead{color:#5c6b63;margin:-6px 0 14px}
.welcome{background:#f1f7f3;border:1px solid #e0ede6;border-radius:14px;padding:16px 18px;margin-bottom:22px}
.welcome h2{font-size:17px;margin-bottom:6px;color:#13251d}
.welcome p{margin:0;color:#44544b}
.steps{display:grid;gap:10px}
.step{display:flex;gap:12px;align-items:flex-start;border:1px solid #e7e2d7;border-radius:12px;padding:12px 14px}
.step .sn{width:26px;height:26px;border-radius:8px;background:#e7f2ec;color:#0e3d2c;font-weight:800;display:flex;align-items:center;justify-content:center;flex:none}
.step b{display:block;font-size:14px}
.step span{color:#5c6b63;font-size:12.5px}
.promise{margin-top:18px;background:linear-gradient(120deg,#eef6f1,#e3f0e9);border:1px solid #d6e8de;border-radius:14px;padding:16px 18px}
.promise h3{font-size:15px;color:#0e3d2c;margin-bottom:5px}
.promise p{margin:0;color:#3c4d44}
.day{border:1px solid #e7e2d7;border-radius:14px;padding:14px 16px;margin-bottom:13px;page-break-inside:avoid}
.dhead{display:flex;gap:13px;align-items:center;margin-bottom:10px}
.dnum{width:46px;height:46px;border-radius:13px;background:linear-gradient(145deg,#1f7a5a,#14241d);color:#eafaf2;
  display:flex;flex-direction:column;align-items:center;justify-content:center;flex:none;line-height:1}
.dnum small{font-size:8px;letter-spacing:.1em;opacity:.85;font-weight:700}
.dnum b{font-size:20px}
.day h3{font-size:16px}
.focus{margin:1px 0 0;color:#5c6b63;font-size:12.5px}
.dgrid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px}
.block{border-top:2px solid #eef3f0;padding-top:8px}
.block .bh{font-weight:800;font-size:11px;letter-spacing:.03em;text-transform:uppercase;color:#1f7a5a;margin-bottom:5px}
.block ul{margin:0;padding-left:15px;color:#2b3a32}
.block li{margin:2px 0;font-size:12px}
.tip{margin-top:11px;background:#f1f7f3;border-radius:10px;padding:9px 12px;font-size:12px;color:#2f4a3e}
.tip b{color:#0e3d2c}
.meals{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.meal{border:1px solid #e7e2d7;border-radius:13px;padding:13px 15px;page-break-inside:avoid}
.meal .mh b{font-size:14.5px}
.meal .mh span{display:block;color:#5c6b63;font-size:11.5px;margin-bottom:4px}
.meal ul{margin:6px 0 0;padding-left:16px;color:#2b3a32}
.meal li{margin:3px 0;font-size:12.5px}
.swaps{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.swap{display:flex;align-items:center;gap:8px;border:1px solid #e7e2d7;border-radius:11px;padding:9px 12px;font-size:12.5px}
.swap .from{flex:1;color:#8a968e;text-decoration:line-through}
.swap .arr{color:#1f7a5a;font-weight:800}
.swap .to{flex:1;font-weight:700}
.checks{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.chk{display:flex;align-items:center;gap:10px;border:1px solid #e7e2d7;border-radius:11px;padding:10px 13px;font-size:12.5px}
.chk .bx{width:18px;height:18px;border:2px solid #1f7a5a;border-radius:5px;flex:none}
.note{margin-top:20px;color:#6a776f;font-size:10.5px;line-height:1.5;border-top:1px solid #e7e2d7;padding-top:12px}
.brandfoot{text-align:center;color:#8a968e;font-size:11px;font-weight:700;margin-top:14px}
`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const loc of LOCS) {
    const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', `${loc}.json`), 'utf8'));
    const page = await b.newPage();
    await page.setContent(buildHTML(c), { waitUntil: 'networkidle' });
    const file = path.join(OUT, FILES[loc] + '.pdf');
    await page.pdf({
      path: file, format: 'A4', printBackground: true,
      displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: `<div style="width:100%;font-size:8px;color:#9aa6a0;padding:0 16mm;display:flex;justify-content:space-between">
        <span>${esc(c.brand)}</span><span>${PAGEWORD[loc]} <span class="pageNumber"></span>/<span class="totalPages"></span></span></div>`,
      margin: { top: '0', bottom: '14mm', left: '0', right: '0' },
    });
    await page.close();
    const kb = Math.round(fs.statSync(file).size / 1024);
    console.log(`✓ ${FILES[loc]}.pdf (${kb} KB)`);
  }
  await b.close();
})();
