import crypto from 'node:crypto';
import { isLoggedIn } from '../../../lib/auth.js';
import { syncMeta, metaConfigured, anyMetaConfigured } from '../../../lib/meta.js';
import { OFFERS } from '../../../lib/offers.js';

function keyEq(got, k) {
  return !!k && !!got && got.length === k.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(k));
}
function authed(req) {
  const cron = process.env.CRON_SECRET, auth = req.headers.get('authorization') || '';
  if (cron && auth === `Bearer ${cron}`) return true;
  const got = req.headers.get('x-api-key') || auth.replace(/^Bearer\s+/i, '');
  // aceita a chave geral ou a chave de automação (ambas são segredos no Vercel)
  if (keyEq(got, process.env.CLAUDE_API_KEY) || keyEq(got, process.env.AUTOMATION_KEY)) return true;
  return false;
}

export async function GET(req) {
  if (!authed(req) && !(await isLoggedIn())) return Response.json({ erro: 'não autorizado' }, { status: 401 });
  if (!anyMetaConfigured()) return Response.json({ ok: false, erro: 'Meta não configurada (falta token/conta).' });
  const out = [];
  for (const o of OFFERS) {
    if (!metaConfigured(o.id)) { out.push({ offer: o.id, ok: false, erro: 'sem token/conta' }); continue; }
    try { out.push({ offer: o.id, ok: true, ...(await syncMeta({ offer: o.id })) }); }
    catch (e) { out.push({ offer: o.id, ok: false, erro: String(e?.message || e) }); }
  }
  return Response.json({ ok: out.some((r) => r.ok), offers: out });
}
