import crypto from 'node:crypto';
import { isLoggedIn } from '../../../lib/auth.js';
import { readActions, setActionState, setActionNote, pendingQueue } from '../../../lib/actions.js';

function keyMatch(got, k) {
  return !!k && got.length === k.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(k));
}
// Aceita a chave geral (CLAUDE_API_KEY) ou a chave de automação (AUTOMATION_KEY),
// esta última limitada a esta rota (ler a fila e marcar 'feita').
function apiKeyOk(req) {
  const got = (req.headers.get('x-api-key') || (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''));
  if (!got) return false;
  return keyMatch(got, process.env.CLAUDE_API_KEY) || keyMatch(got, process.env.AUTOMATION_KEY);
}

// GET: estado de todas as recomendações. ?fila=1 devolve só a fila confirmada (para o Claude aplicar).
export async function GET(req) {
  const byKey = apiKeyOk(req);
  if (!(await isLoggedIn()) && !byKey) return Response.json({ erro: 'não autorizado' }, { status: 401 });
  const actions = await readActions();
  if (new URL(req.url).searchParams.get('fila')) {
    return Response.json({ fila: pendingQueue(actions), updatedAt: actions.updatedAt });
  }
  return Response.json(actions);
}

// POST: { id, status, rec? } grava a decisão; { id, note } grava uma nota. { id, status:'feita' } via chave.
export async function POST(req) {
  const byKey = apiKeyOk(req);
  const logged = await isLoggedIn();
  if (!logged && !byKey) return Response.json({ erro: 'não autorizado' }, { status: 401 });
  let b; try { b = await req.json(); } catch { return Response.json({ erro: 'json' }, { status: 400 }); }
  if (!b?.id) return Response.json({ erro: 'falta id' }, { status: 400 });
  try {
    if (typeof b.note === 'string' && !b.status) {
      const r = await setActionNote(b.id, b.note);
      return Response.json({ ok: true, item: r });
    }
    // marcar 'feita' só por chave (uma sessão do Claude a concluir o trabalho)
    if (b.status === 'feita' && !byKey) return Response.json({ erro: 'só por chave' }, { status: 403 });
    const r = await setActionState(b.id, b.status, b.rec);
    return Response.json({ ok: true, item: r });
  } catch (e) {
    return Response.json({ erro: String(e?.message || e) }, { status: 400 });
  }
}
