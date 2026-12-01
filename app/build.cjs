// Gera um app estático instalável (PWA) por idioma a partir de content/<loc>.json
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const LOCS = ['pt-PT', 'it', 'fr'];

const copy = ['style.css', 'app.js', 'sw.js', 'icon.svg', 'icon-192.png', 'icon-512.png'];

for (const loc of LOCS) {
  const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', `${loc}.json`), 'utf8'));
  const out = path.join(ROOT, `dist-${loc}`);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });

  // index.html
  let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  html = html
    .replaceAll('__LANG__', c.lang || loc)
    .replaceAll('__TITLE__', c.title || c.brand || '')
    .replaceAll('__DESC__', (c.description || '').replace(/"/g, '&quot;'))
    .replaceAll('__SHORT__', c.short || c.brand || '')
    .replace('__CONTENT__', JSON.stringify(c));
  fs.writeFileSync(path.join(out, 'index.html'), html);

  // manifest
  const manifest = {
    name: c.title || c.brand,
    short_name: c.short || c.brand,
    description: c.description || '',
    lang: c.lang || loc,
    start_url: '.',
    scope: '.',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#14241d',
    theme_color: '#14241d',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  fs.writeFileSync(path.join(out, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));

  for (const f of copy) fs.copyFileSync(path.join(SRC, f), path.join(out, f));
  console.log(`✓ dist-${loc} (${(c.days?.items || []).length} dias, ${(c.menu?.meals || []).length} refeições, ${(c.swaps?.items || []).length} trocas)`);
}
console.log('build concluído');
