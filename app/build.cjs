// Monta o site da ÁREA DE MEMBROS em public/:
//  public/index.html .......... central (escolher produto + país)
//  public/<produto>/<pais>/ ... app instalável (PWA) de cada entregável
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const PUB = path.join(ROOT, 'public');

// produto -> { pais(curto) -> ficheiro de conteúdo }
const PRODUCTS = [
  { slug: 'principal', label: { 'pt': 'Principal · 7 dias', 'it': 'Principale · 7 giorni', 'fr': 'Principal · 7 jours' },
    files: { pt: 'pt-PT.json', it: 'it.json', fr: 'fr.json' } },
  { slug: 'bump', label: { 'pt': 'Choque · 3 dias', 'it': 'Scossa · 3 giorni', 'fr': 'Choc · 3 jours' },
    files: { pt: 'bump-pt-PT.json', it: 'bump-it.json', fr: 'bump-fr.json' } },
  { slug: 'avancado', label: { 'pt': 'Avançado · 30 dias', 'it': 'Avanzato · 30 giorni', 'fr': 'Avancé · 30 jours' },
    files: { pt: 'upsell-pt-PT.json', it: 'upsell-it.json', fr: 'upsell-fr.json' } },
];
const PIXEL = process.env.META_PIXEL_ID || '1129937942985856';
function pixelSnippet(produto, pais) {
  if (!PIXEL) return '';
  return `<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${PIXEL}');fbq('track','PageView');fbq('trackCustom','AcessouMembros',{produto:'${produto}',pais:'${pais}'});</script><noscript><img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=${PIXEL}&ev=PageView&noscript=1"/></noscript>`;
}
const FLAG = { pt: '🇵🇹', it: '🇮🇹', fr: '🇫🇷' };
const PAISLABEL = { pt: 'Portugal', it: 'Italia', fr: 'France' };
const copy = ['style.css', 'app.js', 'roleta.css', 'roleta.js', 'sw.js', 'icon.svg', 'icon-192.png', 'icon-512.png', 'monica.webp'];

function buildApp(contentFile, outDir, meta) {
  const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', contentFile), 'utf8'));
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  html = html
    .replaceAll('__LANG__', c.lang || 'pt-PT')
    .replaceAll('__TITLE__', c.title || c.brand || '')
    .replaceAll('__DESC__', (c.description || '').replace(/"/g, '&quot;'))
    .replaceAll('__SHORT__', c.short || c.brand || '')
    .replace('__PIXEL__', pixelSnippet(meta.produto, meta.pais))
    .replace('__CONTENT__', JSON.stringify(c));
  fs.writeFileSync(path.join(outDir, 'index.html'), html);
  const manifest = {
    name: c.title || c.brand, short_name: c.short || c.brand, description: c.description || '',
    lang: c.lang, start_url: '.', scope: '.', display: 'standalone', orientation: 'portrait',
    background_color: '#0d1411', theme_color: '#0d1411',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  fs.writeFileSync(path.join(outDir, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));
  for (const f of copy) fs.copyFileSync(path.join(SRC, f), path.join(outDir, f));
  return c;
}

// ---- apps ----
fs.rmSync(PUB, { recursive: true, force: true });
fs.mkdirSync(PUB, { recursive: true });
const cards = [];
for (const p of PRODUCTS) {
  const langs = [];
  for (const pais of ['pt', 'it', 'fr']) {
    const c = buildApp(p.files[pais], path.join(PUB, p.slug, pais), { produto: p.slug, pais });
    langs.push({ pais, title: c.title, cover: c.cover?.title || '' });
  }
  cards.push({ slug: p.slug, label: p.label, langs });
  console.log(`✓ ${p.slug}: ${langs.map((l) => l.pais).join(', ')}`);
}

// ---- central (hub) ----
const cardHtml = cards.map((card) => `
  <div class="prod">
    <div class="ptitle">${card.langs[0].cover || card.slug}</div>
    <div class="plinks">
      ${['pt', 'it', 'fr'].map((pais) => `<a class="plink" href="${card.slug}/${pais}/">${FLAG[pais]} ${PAISLABEL[pais]}<span>${esc(card.label[pais])}</span></a>`).join('')}
    </div>
  </div>`).join('');

function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }

const hub = `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Protocolo Barriga · Área de Membros</title>
<meta name="theme-color" content="#0d1411">
${pixelSnippet('central', 'todos')}
<style>
*{box-sizing:border-box}html,body{margin:0}
body{background:radial-gradient(90% 50% at 50% 0,#1c3328,#0d1411 65%);color:#f3eee2;
 font:16px/1.6 -apple-system,"Segoe UI",Roboto,sans-serif;min-height:100vh;padding:0 16px 48px}
.wrap{max-width:620px;margin:0 auto}
header{text-align:center;padding:56px 0 24px}
header img{width:76px;height:76px;border-radius:20px;box-shadow:0 0 0 2px rgba(217,180,91,.5),0 12px 34px rgba(0,0,0,.5)}
header .k{letter-spacing:.3em;text-transform:uppercase;font-size:11px;color:#d9b45b;font-weight:700;margin-top:16px}
header h1{font-family:Georgia,serif;font-size:30px;margin:8px 0 6px;color:#f7f2e7}
header p{color:#c7cdc2;font-size:14px;margin:0}
.prod{background:#141d18;border:1px solid #2a3a31;border-radius:18px;padding:18px;margin:14px 0}
.ptitle{font-family:Georgia,serif;font-size:19px;color:#f3eee2;margin-bottom:14px;position:relative;padding-bottom:11px;border-bottom:1px solid #2a3a31}
.ptitle::after{content:"";position:absolute;left:0;bottom:-1px;width:44px;height:2px;background:#d9b45b}
.plinks{display:grid;gap:9px}
.plink{display:flex;align-items:center;gap:10px;text-decoration:none;color:#f3eee2;font-weight:700;
 background:#17221b;border:1px solid #2a3a31;border-radius:12px;padding:13px 15px;transition:border-color .15s}
.plink:hover{border-color:#d9b45b}
.plink span{margin-left:auto;color:#aebbb0;font-weight:500;font-size:13px}
footer{text-align:center;color:#8aa093;font-size:12px;margin-top:26px}
</style></head><body><div class="wrap">
<header><img src="principal/pt/icon-192.png" alt="">
<div class="k">Área de Membros</div><h1>Protocolo Barriga</h1>
<p>Escolha o seu guia e o país. Toque para abrir — e instale no telemóvel.</p></header>
${cardHtml}
<footer>© Protocolo Barriga · Todos os direitos reservados</footer>
</div></body></html>`;
fs.writeFileSync(path.join(PUB, 'index.html'), hub);
console.log('✓ central (public/index.html)');
console.log('build concluído → public/');
