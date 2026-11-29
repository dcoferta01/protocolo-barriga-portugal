// node ids.cjs list  -> imprime textos únicos numerados (strings/unique.json)
// node ids.cjs apply LOC -> content/LOC.json usando strings/LOC.json ({id: tradução})
const fs = require('fs');
const base = JSON.parse(fs.readFileSync('base-pt-BR.json', 'utf8'));
const SKIP = new Set(['kind', 'key', 'value', 'layout', 'color', 'profileKey', 'niche', 'unit', 'fields', 'showIf']);
const uniq = [];
function collect(v, k) {
  if (typeof v === 'string') { if (!SKIP.has(k) && !v.startsWith('assets/') && /[A-Za-zÀ-ú]/.test(v) && !uniq.includes(v)) uniq.push(v); return; }
  if (Array.isArray(v)) return v.forEach((x) => collect(x, k));
  if (v && typeof v === 'object') for (const [kk, x] of Object.entries(v)) { if (!SKIP.has(kk)) collect(x, kk); }
}
collect(base, '');
if (process.argv[2] === 'list') {
  fs.writeFileSync('strings/unique.json', JSON.stringify(uniq, null, 1));
  uniq.forEach((s, i) => console.log(`${i}\t${s}`));
} else {
  const loc = process.argv[3];
  const tr = JSON.parse(fs.readFileSync(`strings/${loc}.json`, 'utf8'));
  const missing = uniq.map((_, i) => i).filter((i) => !(String(i) in tr));
  const map = new Map(uniq.map((s, i) => [s, tr[String(i)]]));
  function apply(v, k) {
    if (typeof v === 'string') return (!SKIP.has(k) && map.has(v) && map.get(v) != null) ? map.get(v) : v;
    if (Array.isArray(v)) return v.map((x) => apply(x, k));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([kk, x]) => [kk, SKIP.has(kk) ? x : apply(x, kk)]));
    return v;
  }
  fs.mkdirSync('content', { recursive: true });
  fs.writeFileSync(`content/${loc}.json`, JSON.stringify(apply(base, ''), null, 1));
  console.log(loc, 'total', uniq.length, 'faltando', missing.length, missing.slice(0, 20));
  if (missing.length) process.exitCode = 1;
}
