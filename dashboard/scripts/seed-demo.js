// Dados de exemplo locais (ficheiros em .data/). Produção usa o Vercel Blob.
import { writeEvent, writeSale } from '../lib/store.js';

let s = 7;
const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];

const CITIES = {
  'pt-PT': { cc: 'PT', list: [[38.72, -9.14], [41.15, -8.61], [41.55, -8.42], [37.02, -7.93]] },
  it: { cc: 'IT', list: [[41.9, 12.5], [45.46, 9.19], [40.85, 14.27], [45.07, 7.69]] },
  fr: { cc: 'FR', list: [[48.86, 2.35], [45.76, 4.84], [43.3, 5.37], [43.6, 1.44]] },
};
const N = { 'pt-PT': 50, it: 32, fr: 24 };

let saleN = 0;
for (const loc of Object.keys(CITIES)) {
  const { cc, list } = CITIES[loc];
  for (let i = 0; i < N[loc]; i++) {
    const [clat, clon] = pick(list);
    const lat = clat + (rnd() - 0.5) * 0.5, lon = clon + (rnd() - 0.5) * 0.5;
    const v = `demo-${loc}-${i}`;
    const base = { v, loc, country: cc, lat, lon };
    await writeEvent({ ...base, type: 'pageview' });
    const depth = rnd() < 0.25 ? 0 : Math.min(39, Math.floor(Math.pow(rnd(), 0.6) * 42));
    if (depth >= 1) {
      await writeEvent({ ...base, type: 'start' });
      for (const idx of [1, 5, 10, 15, 20, 25, 30, 35, 39].filter((x) => x <= depth)) await writeEvent({ ...base, type: 'step', step_idx: idx });
    }
    if (depth >= 36 && rnd() < 0.7) await writeEvent({ ...base, type: 'lead' });
    if (depth >= 39) { await writeEvent({ ...base, type: 'result' }); await writeEvent({ ...base, type: 'step', step_idx: 95 }); }
    const checkout = depth >= 39 && rnd() < 0.5;
    if (checkout) await writeEvent({ ...base, type: 'checkout' });
    if (checkout && rnd() < 0.4) await writeSale({ tx: `DEMO${saleN++}`, loc, value: 7.99, country: cc, lat, lon });
  }
}
console.log('Seed pronto.');
process.exit(0);
