// Gera imagens de CHECKOUT (banner, faixa de confiança, selo garantia, benefícios)
// Visual premium escuro+dourado. PT de Portugal. Uso: node checkout.cjs
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'checkout');
const ICON = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'src', 'icon-512.png')).toString('base64');
const MONICA = 'data:image/webp;base64,' + fs.readFileSync(path.join(ROOT, 'src', 'monica.webp')).toString('base64');

const BASE = `*{box-sizing:border-box;margin:0;padding:0}
  :root{--gold:#d9b45b;--gold2:#f0d79a;--ink:#f3eee2;--mut:#c3cabf}
  html,body{height:100%;width:100%;background:#0d1411}
  body{font-family:-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:var(--ink)}
  .bg{background:radial-gradient(90% 120% at 50% 0,#1f3a2c 0,#0d1411 62%);position:absolute;inset:0;overflow:hidden;width:100%;height:100%}
  .frame{position:absolute;inset:16px;border:2px solid rgba(217,180,91,.45);border-radius:16px;pointer-events:none}
  .frame::after{content:"";position:absolute;inset:7px;border:1px solid rgba(217,180,91,.2);border-radius:11px}
  .gold{color:var(--gold)} .serif{font-family:Georgia,"Times New Roman",serif}
  .ic{stroke:var(--gold);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}`;

// --- ícones (linha, dourados) ---
const IC = {
  lock: '<path d="M6 11V8a6 6 0 0 1 12 0v3"/><rect x="4" y="11" width="16" height="10" rx="2.5"/><circle cx="12" cy="16" r="1.6"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  phone: '<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10.5 18.5h3"/>',
  shield: '<path d="M12 3 5 6v5c0 4.5 3 7.8 7 9 4-1.2 7-4.5 7-9V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
  check: '<path d="M4 12.5 10 18 20 6"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 17l-5.2 2.6 1-5.8L3.5 9.7l5.9-.9z"/>',
};
const icon = (name, size = 34) => `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}">${IC[name]}</svg>`;

// ---------- 1) BANNER DO TOPO (1280x360) ----------
function banner() {
  return `<!doctype html><meta charset="utf-8"><style>${BASE}
  .wrap{display:flex;align-items:center;gap:40px;height:100%;padding:0 64px;position:relative}
  .left{flex:1}
  .kick{letter-spacing:.3em;text-transform:uppercase;font-size:20px;font-weight:800}
  h1{font-size:60px;line-height:1.05;margin:12px 0 0;color:#f7f2e7;max-width:16ex}
  .rule{width:90px;height:3px;background:linear-gradient(90deg,var(--gold),transparent);margin:18px 0}
  .badges{display:flex;gap:12px;flex-wrap:wrap}
  .badge{border:1.5px solid rgba(217,180,91,.6);color:var(--gold2);border-radius:99px;padding:9px 18px;font-size:16px;font-weight:800;letter-spacing:.08em}
  .right{flex:none;width:300px;display:flex;flex-direction:column;align-items:center;gap:16px}
  .dr{width:130px;height:130px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 3px var(--gold),0 12px 30px rgba(0,0,0,.5)}
  .drname{text-align:center}.drname b{display:block;font-size:20px;color:#f6f1e6}.drname span{font-size:14px;color:var(--mut)}
  .trust{display:flex;gap:10px;align-items:center;color:var(--gold2);font-size:15px;font-weight:700;margin-top:4px}
  </style><div class="bg"><div class="frame"></div><div class="wrap">
    <div class="left">
      <div class="kick gold">Método exclusivo das 18h</div>
      <h1 class="serif">Seque a barriga em 7 dias</h1>
      <div class="rule"></div>
      <div class="badges"><span class="badge">7 DIAS</span><span class="badge">100% EM CASA</span><span class="badge">FORMATO APP</span></div>
    </div>
    <div class="right">
      <img class="dr" src="${MONICA}" alt="">
      <div class="drname"><b>Dra. Mônica Dalmacio</b><span>Mestre e Doutora (PhD) · Nutricionista</span></div>
      <div class="trust">${icon('lock', 20)} Pagamento 100% seguro</div>
    </div>
  </div></div>`;
}

// ---------- 2) FAIXA DE CONFIANÇA (1280x180) ----------
function faixa() {
  const item = (ic, t) => `<div class="it">${icon(ic, 40)}<span>${t}</span></div>`;
  return `<!doctype html><meta charset="utf-8"><style>${BASE}
  .row{display:flex;align-items:center;justify-content:space-around;height:100%;padding:0 50px;gap:18px}
  .it{display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;flex:1}
  .it span{font-size:18px;font-weight:700;color:var(--ink);letter-spacing:.02em}
  .sep{width:1px;height:64px;background:rgba(217,180,91,.3);flex:none}
  </style><div class="bg"><div class="frame"></div><div class="row">
    ${item('lock', 'Pagamento<br>seguro')}<div class="sep"></div>
    ${item('bolt', 'Acesso<br>imediato')}<div class="sep"></div>
    ${item('phone', 'Formato<br>aplicativo')}<div class="sep"></div>
    ${item('shield', 'Garantia<br>14 dias')}
  </div></div>`;
}

// ---------- 3) SELO DE GARANTIA (800x800) ----------
function selo() {
  return `<!doctype html><meta charset="utf-8"><style>${BASE}
  .wrap{display:flex;align-items:center;justify-content:center;height:100%}
  .seal{width:560px;height:560px;border-radius:50%;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;
    background:radial-gradient(circle at 50% 35%,#1c3328,#0d1411 70%);
    box-shadow:0 0 0 4px var(--gold),0 0 0 14px rgba(217,180,91,.18),inset 0 0 60px rgba(0,0,0,.5)}
  .seal::before{content:"";position:absolute;inset:26px;border:2px dashed rgba(217,180,91,.5);border-radius:50%}
  .big{font-size:120px;line-height:1;font-weight:800;color:var(--gold2);font-family:Georgia,serif}
  .d{font-size:34px;letter-spacing:.3em;color:var(--gold);font-weight:800;text-transform:uppercase;margin-top:-6px}
  .txt{margin-top:18px;font-size:26px;color:var(--ink);max-width:14ex;line-height:1.35;font-weight:700}
  .sub{margin-top:10px;font-size:17px;color:var(--mut);letter-spacing:.1em;text-transform:uppercase}
  </style><div class="bg"><div class="wrap"><div class="seal">
    <div style="margin-bottom:6px">${icon('shield', 70)}</div>
    <div class="big">14</div><div class="d">Dias</div>
    <div class="txt">Garantia de satisfação ou o seu dinheiro de volta</div>
    <div class="sub">Risco zero</div>
  </div></div></div>`;
}

// ---------- 4) O QUE VAI RECEBER (1080x1080) ----------
function recebe() {
  const li = (t) => `<div class="li">${icon('check', 30)}<span>${t}</span></div>`;
  return `<!doctype html><meta charset="utf-8"><style>${BASE}
  .wrap{height:100%;padding:70px 76px;display:flex;flex-direction:column}
  .kick{letter-spacing:.3em;text-transform:uppercase;font-size:20px;font-weight:800}
  h1{font-size:54px;margin:12px 0 6px;color:#f7f2e7}
  .rule{width:90px;height:3px;background:linear-gradient(90deg,var(--gold),transparent);margin:14px 0 26px}
  .list{display:flex;flex-direction:column;gap:18px;flex:1}
  .li{display:flex;align-items:center;gap:18px;border:1px solid rgba(217,180,91,.28);border-radius:16px;padding:20px 24px;background:rgba(19,28,22,.6)}
  .li span{font-size:25px;color:var(--ink);font-weight:600}
  .foot{display:flex;align-items:center;gap:16px;margin-top:26px;border-top:1px solid rgba(217,180,91,.3);padding-top:22px}
  .foot img{width:70px;height:70px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 3px var(--gold)}
  .foot b{display:block;font-size:22px}.foot span{font-size:15px;color:var(--mut)}
  </style><div class="bg"><div class="frame"></div><div class="wrap">
    <div class="kick gold">Protocolo Barriga das 18h</div>
    <h1 class="serif">O que vai receber</h1><div class="rule"></div>
    <div class="list">
      ${li('Plano completo de 7 dias, passo a passo')}
      ${li('Ementa de apoio com opções leves')}
      ${li('Trocas inteligentes para o dia a dia')}
      ${li('Marcador de água e checklist diário')}
      ${li('Tudo em formato de aplicativo (instala no telemóvel)')}
    </div>
    <div class="foot"><img src="${MONICA}" alt=""><div><b>Dra. Mônica Dalmacio</b><span>Mestre e Doutora (PhD) · Nutricionista</span></div></div>
  </div></div>`;
}

const JOBS = [
  ['1-Banner-Topo-PT', banner(), 1280, 360],
  ['2-Faixa-Confianca-PT', faixa(), 1280, 180],
  ['3-Selo-Garantia-PT', selo(), 800, 800],
  ['4-O-Que-Recebe-PT', recebe(), 1080, 1080],
];

// Hotmart exige imagens < 2000px. Escala por imagem para o maior lado ficar <= 1800px.
const MAX = 1800;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const [name, h, w, ht] of JOBS) {
    const dsf = Math.min(2, MAX / Math.max(w, ht)); // nunca acima de 2x nem estourando 1800px
    const p = await b.newPage({ viewport: { width: w, height: ht }, deviceScaleFactor: dsf });
    await p.setContent(h, { waitUntil: 'networkidle' });
    const dest = path.join(OUT, name + '.png');
    await p.screenshot({ path: dest, clip: { x: 0, y: 0, width: w, height: ht } });
    await p.close();
    const ow = Math.round(w * dsf), oh = Math.round(ht * dsf);
    console.log(`✓ ${name}.png (${ow}x${oh}px, ${Math.round(fs.statSync(dest).size / 1024)} KB)`);
  }
  await b.close();
})();
