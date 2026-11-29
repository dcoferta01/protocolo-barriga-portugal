// Resolve referências "$6:...:steps:N:..." e troca caminhos de imagem para assets/.
const fs = require('fs');
const cfg = JSON.parse(fs.readFileSync('source-config.json', 'utf8'));
function resolveRef(ref) {
  const parts = ref.split(':');
  const i = parts.indexOf('content');
  let cur = cfg;
  for (const p of parts.slice(i + 1)) cur = cur[/^\d+$/.test(p) ? Number(p) : p];
  return cur;
}
function walk(v) {
  if (typeof v === 'string') {
    if (v.startsWith('$6:')) return walk(resolveRef(v));
    if (/^\/(quiz|paywall)\//.test(v)) return 'assets/' + v.split('/').pop();
    return v;
  }
  if (Array.isArray(v)) return v.map(walk);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
  return v;
}
const out = walk(cfg);
fs.writeFileSync('base-pt-BR.json', JSON.stringify(out, null, 1));
console.log('refs restantes:', JSON.stringify(out).includes('$6:'));
