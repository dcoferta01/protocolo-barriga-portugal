// extrai: node strings.cjs extract  -> strings/pt-BR.json (caminho -> texto)
// aplica: node strings.cjs apply LOC -> content/LOC.json
const fs = require('fs');
const base = JSON.parse(fs.readFileSync('base-pt-BR.json', 'utf8'));
const SKIP = new Set(['kind', 'key', 'value', 'layout', 'imageUrl', 'expertImageUrl', 'logoUrl', 'videoUrl', 'posterUrl', 'bundleImageUrl', 'beforeAfterUrl', 'leftImageUrl', 'rightImageUrl', 'color', 'profileKey', 'niche', 'unit', 'fields', 'showIf', 'eyebrow_emoji']);
function walk(v, path, out) {
  if (typeof v === 'string') { if (!v.startsWith('assets/') && /[A-Za-zÀ-ú]/.test(v)) out[path] = v; return; }
  if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${path}.${i}`, out)); return; }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (!SKIP.has(k)) walk(x, path ? `${path}.${k}` : k, out); }
}
const mode = process.argv[2];
if (mode === 'extract') {
  const out = {}; walk(base, '', out);
  fs.mkdirSync('strings', { recursive: true });
  fs.writeFileSync('strings/pt-BR.json', JSON.stringify(out, null, 1));
  console.log(Object.keys(out).length, 'textos,', JSON.stringify(out).length, 'bytes');
} else if (mode === 'apply') {
  const loc = process.argv[3];
  const tr = JSON.parse(fs.readFileSync(`strings/${loc}.json`, 'utf8'));
  const src = {}; walk(base, '', src);
  const missing = Object.keys(src).filter((k) => !(k in tr));
  const extra = Object.keys(tr).filter((k) => !(k in src));
  const out = JSON.parse(JSON.stringify(base));
  for (const [p, s] of Object.entries(tr)) {
    if (!(p in src)) continue;
    const parts = p.split('.'); let cur = out;
    for (const k of parts.slice(0, -1)) cur = cur[/^\d+$/.test(k) ? Number(k) : k];
    cur[parts.at(-1)] = s;
  }
  fs.mkdirSync('content', { recursive: true });
  fs.writeFileSync(`content/${loc}.json`, JSON.stringify(out));
  console.log(loc, 'faltando:', missing.length, missing.slice(0, 10), 'sobrando:', extra.length, extra.slice(0, 5));
  if (missing.length) process.exitCode = 1;
}
