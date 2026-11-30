// Dados de exemplo para ver o dashboard e o globo funcionando antes dos dados reais.
// Uso: npm run seed
import { q } from '../lib/db.js';

let s = 7;
const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];

const CITIES = {
  'pt-PT': { cc: 'PT', list: [['Lisboa', 38.72, -9.14], ['Porto', 41.15, -8.61], ['Braga', 41.55, -8.42], ['Faro', 37.02, -7.93], ['Coimbra', 40.21, -8.43]] },
  it: { cc: 'IT', list: [['Roma', 41.9, 12.5], ['Milano', 45.46, 9.19], ['Napoli', 40.85, 14.27], ['Torino', 45.07, 7.69], ['Palermo', 38.12, 13.36]] },
  fr: { cc: 'FR', list: [['Paris', 48.86, 2.35], ['Lyon', 45.76, 4.84], ['Marseille', 43.3, 5.37], ['Toulouse', 43.6, 1.44], ['Nice', 43.7, 7.27]] },
};
const N = { 'pt-PT': 140, it: 90, fr: 70 };

for (const t of ['events', 'leads', 'sales']) await q(`DELETE FROM ${t}`);

let saleN = 0;
for (const loc of Object.keys(CITIES)) {
  const { cc, list } = CITIES[loc];
  for (let i = 0; i < N[loc]; i++) {
    const [city, clat, clon] = pick(list);
    const lat = clat + (rnd() - 0.5) * 0.5, lon = clon + (rnd() - 0.5) * 0.5;
    const vid = `demo-${loc}-${i}`;
    const minsAgo = Math.floor(rnd() * 60 * 24 * 5);
    const ts = `now() - interval '${minsAgo} minutes'`;
    const ev = (type, idx, key, level) => q(
      `INSERT INTO events (ts, visitor_id, loc, type, step_idx, step_key, level, country, city, lat, lon, device)
       VALUES (${ts}, $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [vid, loc, type, idx ?? null, key ?? null, level ?? null, cc, city, lat, lon, rnd() < 0.85 ? 'mobile' : 'desktop']);

    await ev('pageview');
    // profundidade do funil (0 = só viu a capa)
    const depth = rnd() < 0.25 ? 0 : Math.min(39, Math.floor(Math.pow(rnd(), 0.6) * 42));
    if (depth >= 1) {
      await ev('start');
      for (let k = 1; k <= Math.min(depth, 39); k++) await ev('step', k, 'q' + k);
    }
    const leftEmail = depth >= 36 && rnd() < 0.7;
    if (leftEmail) {
      await ev('lead');
      await q(`INSERT INTO leads (ts, visitor_id, loc, name, email, whatsapp, country, city, lat, lon)
               VALUES (${ts}, $1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (visitor_id) DO NOTHING`,
        [vid, loc, pick(['Ana', 'Maria', 'Sofia', 'Giulia', 'Chloé', 'Inês', 'Luca', 'Camille']) + ' ' + pick(['S.', 'R.', 'M.', 'P.']),
          `cliente${i}@exemplo.${cc.toLowerCase()}`, '', cc, city, lat, lon]);
    }
    if (depth >= 39) { await ev('step', 90, 'resultado'); await ev('result', null, null, 1 + Math.floor(rnd() * 4)); await ev('step', 95, 'oferta'); }
    const clickedCheckout = depth >= 39 && rnd() < 0.5;
    if (clickedCheckout) await ev('checkout', null, null, 1 + Math.floor(rnd() * 4));
    if (clickedCheckout && rnd() < 0.4) {
      await q(`INSERT INTO sales (ts, transaction_id, loc, value, currency, status, visitor_id, country, city, lat, lon)
               VALUES (${ts}, $1,$2,$3,'EUR','APPROVED',$4,$5,$6,$7,$8)`,
        [`DEMO-${loc}-${saleN++}`, loc, 7.99, vid, cc, city, lat, lon]);
    }
  }
}
await q(`INSERT INTO settings (key, value) VALUES ('demo','true') ON CONFLICT (key) DO UPDATE SET value='true'`);
const n = await q(`SELECT (SELECT count(*) FROM events) e, (SELECT count(*) FROM leads) l, (SELECT count(*) FROM sales) s`);
console.log('Seed pronto:', n[0]);
process.exit(0);
