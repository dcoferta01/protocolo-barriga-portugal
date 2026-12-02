// Gera as CAPAS (imagem de produto) 1080x1080 de cada entregável — PNG premium.
// Uso: node covers.cjs            -> gera as 9
//      node covers.cjs <file> <out> -> uma só
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'covers');
const ICON = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'src', 'icon-512.png')).toString('base64');
const MONICA = 'data:image/webp;base64,' + fs.readFileSync(path.join(ROOT, 'src', 'monica.webp')).toString('base64');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function html(c) {
  const cov = c.cover || {};
  const badges = (cov.badges || []).map((b) => `<span class="badge">${esc(b)}</span>`).join('');
  const a = c.author || {};
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:1080px;height:1080px}
  .cap{width:1080px;height:1080px;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;
    text-align:center;padding:96px 92px;color:#f3eee2;overflow:hidden;
    font-family:-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
    background:radial-gradient(85% 55% at 50% 10%,#1f3a2c 0,#0d1411 62%)}
  .frame{position:absolute;inset:34px;border:2px solid rgba(217,180,91,.5);border-radius:18px}
  .frame::after{content:"";position:absolute;inset:9px;border:1px solid rgba(217,180,91,.22);border-radius:12px}
  .glow{position:absolute;top:0;left:0;right:0;height:46%;background:radial-gradient(60% 100% at 50% 0,rgba(217,180,91,.18),transparent 70%)}
  .logo{width:132px;height:132px;border-radius:34px;margin-bottom:30px;position:relative;
    box-shadow:0 0 0 3px rgba(217,180,91,.55),0 20px 50px rgba(0,0,0,.55)}
  .kicker{position:relative;letter-spacing:.3em;text-transform:uppercase;font-size:23px;color:#d9b45b;font-weight:800}
  h1{font-family:Georgia,"Times New Roman",serif;font-size:74px;line-height:1.06;color:#f7f2e7;margin:22px 0 0;
    max-width:14ex;font-weight:700;position:relative}
  .rule{width:96px;height:3px;background:linear-gradient(90deg,transparent,#d9b45b,transparent);margin:26px 0 22px;position:relative}
  .sub{font-size:27px;line-height:1.5;color:#c8cfc4;max-width:24em;position:relative}
  .badges{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;margin-top:30px;position:relative}
  .badge{border:1.5px solid rgba(217,180,91,.6);color:#edd79f;border-radius:99px;padding:11px 22px;font-size:18px;font-weight:800;letter-spacing:.1em}
  .author{display:flex;align-items:center;gap:18px;margin-top:40px;border:1.5px solid rgba(217,180,91,.42);border-radius:20px;
    padding:16px 26px 16px 16px;background:rgba(19,28,22,.72);position:relative}
  .author img{width:84px;height:84px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 3px #d9b45b,0 8px 22px rgba(0,0,0,.5)}
  .author .ai{display:flex;flex-direction:column;text-align:left;line-height:1.3}
  .author .lab{font-size:15px;letter-spacing:.2em;text-transform:uppercase;color:#d9b45b;font-weight:800}
  .author b{font-size:25px;color:#f6f1e6;margin:2px 0}
  .author .role{font-size:17px;color:#c3cabf}
  .foot{position:absolute;bottom:58px;left:0;right:0;color:#8aa093;font-size:17px;letter-spacing:.26em;font-weight:700;text-transform:uppercase}
  </style></head><body>
  <div class="cap">
    <div class="frame"></div><div class="glow"></div>
    <img class="logo" src="${ICON}" alt="">
    <div class="kicker">${esc(cov.kicker || c.brand || '')}</div>
    <h1>${esc(cov.title || c.title || '')}</h1>
    <div class="rule"></div>
    <div class="sub">${esc(cov.sub || c.description || '')}</div>
    <div class="badges">${badges}</div>
    ${a.name ? `<div class="author"><img src="${MONICA}" alt=""><div class="ai"><span class="lab">${esc(a.label || '')}</span><b>${esc(a.name)}</b><span class="role">${esc(a.role || '')}</span></div></div>` : ''}
    <div class="foot">${esc(c.brand || '')}</div>
  </div></body></html>`;
}

async function shot(b, file, out) {
  const c = JSON.parse(fs.readFileSync(file, 'utf8'));
  const p = await b.newPage({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: 1 });
  await p.setContent(html(c), { waitUntil: 'networkidle' });
  const dest = path.join(OUT, out + '.png');
  await p.screenshot({ path: dest, clip: { x: 0, y: 0, width: 1080, height: 1080 } });
  await p.close();
  console.log(`✓ ${out}.png (${Math.round(fs.statSync(dest).size / 1024)} KB)`);
}

const SET = [
  ['pt-PT.json', 'Capa-1-Principal-PT'],
  ['it.json', 'Capa-1-Principal-IT'],
  ['fr.json', 'Capa-1-Principal-FR'],
  ['bump-pt-PT.json', 'Capa-2-Bump-PT'],
  ['bump-it.json', 'Capa-2-Bump-IT'],
  ['bump-fr.json', 'Capa-2-Bump-FR'],
  ['upsell-pt-PT.json', 'Capa-3-Upsell-PT'],
  ['upsell-it.json', 'Capa-3-Upsell-IT'],
  ['upsell-fr.json', 'Capa-3-Upsell-FR'],
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const args = process.argv.slice(2);
  const b = await chromium.launch();
  if (args.length >= 2) await shot(b, args[0], args[1]);
  else for (const [f, name] of SET) await shot(b, path.join(ROOT, 'content', f), name);
  await b.close();
})();
