import crypto from 'node:crypto';
import { isLoggedIn } from '../../../lib/auth.js';
import { readAll } from '../../../lib/store.js';
import { aggregate } from '../../../lib/aggregate.js';
import { readMeta, metaMetrics, metaConfigured } from '../../../lib/meta.js';

function apiKeyOk(req) {
  const k = process.env.CLAUDE_API_KEY;
  if (!k) return false;
  const got = (req.headers.get('x-api-key') || (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''));
  return got.length === k.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(k));
}

// cache curto por instância, para não listar o armazenamento a cada visita
const g = globalThis;

export async function GET(req) {
  if (!(await isLoggedIn()) && !apiKeyOk(req)) return Response.json({ erro: 'não autorizado' }, { status: 401 });
  try {
    if (!g.__sum || Date.now() - g.__sumAt > 15000) {
      const site = aggregate(await readAll());
      site.meta = metaMetrics(await readMeta(), site);
      site.metaOn = metaConfigured();
      g.__sum = site;
      g.__sumAt = Date.now();
    }
    return Response.json(g.__sum);
  } catch (e) {
    return Response.json({ erro: 'falha ao ler dados', detalhe: String(e?.message || e) }, { status: 500 });
  }
}
