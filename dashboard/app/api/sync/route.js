import crypto from 'node:crypto';
import { isLoggedIn } from '../../../lib/auth.js';
import { syncMeta, metaConfigured } from '../../../lib/meta.js';

function authed(req) {
  const cron = process.env.CRON_SECRET, auth = req.headers.get('authorization') || '';
  if (cron && auth === `Bearer ${cron}`) return true;
  const k = process.env.CLAUDE_API_KEY, got = req.headers.get('x-api-key') || auth.replace(/^Bearer\s+/i, '');
  if (k && got.length === k.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(k))) return true;
  return false;
}

export async function GET(req) {
  if (!authed(req) && !(await isLoggedIn())) return Response.json({ erro: 'não autorizado' }, { status: 401 });
  if (!metaConfigured()) return Response.json({ ok: false, erro: 'Meta não configurada (falta token/conta).' });
  try { return Response.json({ ok: true, ...(await syncMeta()) }); }
  catch (e) { return Response.json({ ok: false, erro: String(e?.message || e) }); }
}
