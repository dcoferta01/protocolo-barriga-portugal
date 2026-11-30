'use client';
import { useState } from 'react';

export default function CopyField({ value }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="copyfield">
      <code>{value}</code>
      <button type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(value); setOk(true); setTimeout(() => setOk(false), 1600); }
        catch { const r = document.createRange(); r.selectNodeContents(document.activeElement.previousSibling); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
      }}>{ok ? 'Copiado ✓' : 'Copiar'}</button>
    </div>
  );
}
