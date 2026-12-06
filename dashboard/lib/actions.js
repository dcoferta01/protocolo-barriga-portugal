// Estado das recomendações: o que foi confirmado, dispensado ou já feito.
// Guardado como um único documento JSON (actions/state) no mesmo armazenamento (Blob/local).
// O painel escreve aqui quando carregas em Confirmar/Dispensar; uma sessão do Claude lê daqui
// a fila de confirmadas (status='confirmada') para as executar e depois marca 'feita'.
import { writeDoc, readDoc } from './store.js';

const DOC = 'actions/state.json';
const VALID = new Set(['confirmada', 'dispensada', 'feita', 'pendente']);

export async function readActions() {
  const doc = await readDoc(DOC);
  return (doc && typeof doc === 'object' && doc.items) ? doc : { items: {}, updatedAt: null };
}

export async function setActionState(id, status, rec) {
  if (!id || !VALID.has(status)) throw new Error('acção inválida');
  const cur = await readActions();
  const prev = cur.items[id] || {};
  cur.items[id] = {
    id,
    status,
    rec: rec || prev.rec || null,
    offer: (rec && rec.offer) || prev.offer || null,
    decidedAt: status === 'confirmada' || status === 'dispensada' ? Date.now() : (prev.decidedAt || null),
    doneAt: status === 'feita' ? Date.now() : (status === 'confirmada' ? null : prev.doneAt || null),
    note: prev.note || null,
  };
  cur.updatedAt = Date.now();
  await writeDoc(DOC, cur);
  return cur.items[id];
}

export async function setActionNote(id, note) {
  const cur = await readActions();
  if (!cur.items[id]) return null;
  cur.items[id].note = String(note || '').slice(0, 500);
  cur.updatedAt = Date.now();
  await writeDoc(DOC, cur);
  return cur.items[id];
}

// Fila para uma sessão do Claude: confirmadas e ainda não feitas.
export function pendingQueue(actions) {
  return Object.values(actions.items || {}).filter((a) => a.status === 'confirmada');
}
