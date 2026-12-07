import crypto from 'node:crypto';
import { isLoggedIn } from '../../../lib/auth.js';
import { syncMeta, metaConfigured, anyMetaConfigured } from '../../../lib/meta.js';
import { syncUtmify, utmifyConfigured, anyUtmifyConfigured } from '../../../lib/utmify.js';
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
  if (!anyMetaConfigured() && !anyUtmifyConfigured())
    return Response.json({ ok: false, erro: 'Nenhuma fonte de métricas configurada (Meta ou UTMify).' });

  const meta = [];
  const utmify = [];
  for (const o of OFFERS) {
    // Meta (Gerenciador) — opcional
    if (metaConfigured(o.id)) {
      try { meta.push({ offer: o.id, ok: true, ...(await syncMeta({ offer: o.id })) }); }
      catch (e) { meta.push({ offer: o.id, ok: false, erro: String(e?.message || e) }); }
    }
    // UTMify (métricas: gasto/CPA/ROAS) — fonte principal
    if (utmifyConfigured(o.id)) {
      try { utmify.push({ offer: o.id, ok: true, ...(await syncUtmify({ offer: o.id })) }); }
      catch (e) { utmify.push({ offer: o.id, ok: false, erro: String(e?.message || e) }); }
    }
  }
  const ok = meta.some((r) => r.ok) || utmify.some((r) => r.ok);
  return Response.json({ ok, meta, utmify });
}
