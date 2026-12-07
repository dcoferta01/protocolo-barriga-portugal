// Armazenamento dos eventos. Ordem de preferência:
//   1) Redis (Upstash, via REST) — grátis e aguenta o volume (recomendado);
//   2) Vercel Blob — ficheiro-por-evento (estoura a cota grátis com tráfego);
//   3) ficheiros locais em .data/ (desenvolvimento).
// Nenhum dado pessoal é guardado: o nome/e-mail do visitante vão para o
// LEAD_WEBHOOK (CRM), nunca para cá.
import { put, list } from '@vercel/blob';

const TOKEN = process.env.BLOB_READ_WRITE_TOKEN || '';
const hasBlob = () => TOKEN.length > 0;

// ---------- Redis (Upstash) via REST ----------
// Aceita os nomes da Upstash direta e os da integração Vercel/KV.
const R_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || process.env.REDIS_REST_URL || '';
const R_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || process.env.REDIS_REST_TOKEN || '';
const hasRedis = () => R_URL.length > 0 && R_TOKEN.length > 0;

const EV_KEY = 'barriga:ev';
const SALE_KEY = 'barriga:sale';
const EV_CAP = 8000;     // guarda no máximo os últimos N eventos
const SALE_CAP = 3000;

async function rcmd(cmd) {
  const res = await fetch(R_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${R_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify(cmd), cache: 'no-store',
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error('redis: ' + (j.error || res.status));
  return j.result;
}
const jparse = (x) => { try { return JSON.parse(x); } catch { return null; } };
const locOrNull = (s) => (['pt-PT', 'it', 'fr'].includes(s) ? s : null);
const numOrNull = (n) => (n == null || !Number.isFinite(Number(n)) ? null : Number(n));
const rand = () => Math.random().toString(36).slice(2, 8);
const enc = (s) => (s == null || s === '' ? '-' : String(s).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) || '-');
const encLoc = (s) => (['pt-PT', 'it', 'fr'].includes(s) ? s : '-');
const intOr = (n) => (n == null || !Number.isFinite(Number(n)) ? '-' : String(Math.round(Number(n))));

// ---------- escrita ----------
export async function writeEvent(e) {
  if (hasRedis()) {
    const rec = {
      ts: Date.now(), loc: locOrNull(e.loc), type: e.type,
      step_idx: e.step_idx == null ? null : Number(e.step_idx),
      lat: numOrNull(e.lat), lon: numOrNull(e.lon),
      v: String(e.v || '?').slice(0, 24), country: e.country || null,
      cmp: e.cmp || null, ad: e.ad || null, offer: e.offer || 'barriga',
    };
    await rcmd(['RPUSH', EV_KEY, JSON.stringify(rec)]);
    if (Math.random() < 0.03) await rcmd(['LTRIM', EV_KEY, -EV_CAP, -1]); // poda de vez em quando
    return;
  }
  const latI = e.lat == null ? '-' : Math.round(e.lat * 1000);
  const lonI = e.lon == null ? '-' : Math.round(e.lon * 1000);
  const name = `ev/${Date.now()}-${rand()}__${encLoc(e.loc)}__${enc(e.type)}__${e.step_idx ?? '-'}__${latI}__${lonI}__${enc(e.v)}__${enc(e.country)}__${enc(e.cmp)}__${enc(e.ad)}__${enc(e.offer || 'barriga')}.json`;
  await write(name);
}
export async function writeSale(s) {
  if (hasRedis()) {
    const rec = {
      ts: Date.now(), loc: locOrNull(s.loc), value: Number(s.value || 0),
      lat: numOrNull(s.lat), lon: numOrNull(s.lon),
      country: s.country || null, tx: s.tx || null, offer: s.offer || 'barriga',
    };
    await rcmd(['RPUSH', SALE_KEY, JSON.stringify(rec)]);
    if (Math.random() < 0.1) await rcmd(['LTRIM', SALE_KEY, -SALE_CAP, -1]);
    return;
  }
  const latI = s.lat == null ? '-' : Math.round(s.lat * 1000);
  const lonI = s.lon == null ? '-' : Math.round(s.lon * 1000);
  const cents = Math.round(Number(s.value || 0) * 100);
  const name = `sale/${Date.now()}-${rand()}__${encLoc(s.loc)}__${cents}__${latI}__${lonI}__${enc(s.country)}__${enc(s.tx)}__${enc(s.offer || 'barriga')}.json`;
  await write(name);
}

async function write(name) {
  if (hasBlob()) {
    await put(name, '1', { access: 'public', addRandomSuffix: false, token: TOKEN, contentType: 'text/plain', cacheControlMaxAge: 31536000 });
  } else {
    const fs = await import('node:fs'); const path = await import('node:path');
    const dir = path.join(process.cwd(), '.data', path.dirname(name));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(process.cwd(), '.data', name), '1');
  }
}

// ---------- leitura ----------
function parseEv(pathname) {
  const base = pathname.replace(/^ev\//, '').replace(/\.json$/, '');
  const [head, loc, type, idx, latI, lonI, v, country, cmp, ad, offer] = base.split('__');
  if (!type) return null;
  const u = (x) => (x == null || x === '-' ? null : x);
  return {
    ts: Number((head || '').split('-')[0]) || 0,
    loc: loc === '-' ? null : loc, type,
    step_idx: idx === '-' || idx == null ? null : Number(idx),
    lat: latI === '-' || latI == null ? null : Number(latI) / 1000,
    lon: lonI === '-' || lonI == null ? null : Number(lonI) / 1000,
    v: v || '?', country: u(country), cmp: u(cmp), ad: u(ad),
    offer: offer && offer !== '-' ? offer : 'barriga',
  };
}
function parseSale(pathname) {
  const base = pathname.replace(/^sale\//, '').replace(/\.json$/, '');
  const [head, loc, cents, latI, lonI, country, tx, offer] = base.split('__');
  return {
    ts: Number((head || '').split('-')[0]) || 0,
    loc: loc === '-' ? null : loc, value: (Number(cents) || 0) / 100,
    lat: latI === '-' || latI == null ? null : Number(latI) / 1000,
    lon: lonI === '-' || lonI == null ? null : Number(lonI) / 1000,
    country: country === '-' ? null : country,
    offer: offer && offer !== '-' ? offer : 'barriga',
  };
}

async function listNames(prefix, max) {
  if (hasBlob()) {
    const out = []; let cursor;
    for (let page = 0; page < 12; page++) {
      const r = await list({ prefix, cursor, limit: 1000, token: TOKEN });
      for (const b of r.blobs) out.push(b.pathname);
      if (!r.hasMore || out.length >= max) break;
      cursor = r.cursor;
    }
    return out;
  }
  const fs = await import('node:fs'); const path = await import('node:path');
  const dir = path.join(process.cwd(), '.data', prefix);
  try { return fs.readdirSync(dir).map((f) => prefix + f); } catch { return []; }
}

export async function readAll({ maxEvents = 8000 } = {}) {
  if (hasRedis()) {
    const [evRaw, saleRaw] = await Promise.all([
      rcmd(['LRANGE', EV_KEY, -maxEvents, -1]),
      rcmd(['LRANGE', SALE_KEY, 0, -1]),
    ]);
    // o Redis devolve por ordem de inserção; invertemos para recentes primeiro
    const events = (evRaw || []).map(jparse).filter(Boolean).reverse();
    const sales = (saleRaw || []).map(jparse).filter(Boolean);
    return { events, sales };
  }
  const [evNames, saleNames] = await Promise.all([listNames('ev/', maxEvents), listNames('sale/', 2000)]);
  // mais recentes primeiro (o nome começa pelo tempo)
  evNames.sort().reverse();
  const events = evNames.slice(0, maxEvents).map(parseEv).filter(Boolean);
  const sales = saleNames.map(parseSale).filter(Boolean);
  return { events, sales };
}

// Documentos simples (JSON) no mesmo armazenamento — ex.: estado das confirmações, gasto à mão.
export async function writeDoc(name, obj) {
  const body = JSON.stringify(obj);
  if (hasRedis()) { await rcmd(['SET', 'barriga:doc:' + name, body]); return; }
  if (hasBlob()) { await put(name, body, { access: 'public', addRandomSuffix: false, token: TOKEN, contentType: 'application/json', cacheControlMaxAge: 0 }); return; }
  const fs = await import('node:fs'); const path = await import('node:path');
  const f = path.join(process.cwd(), '.data', name);
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, body);
}
export async function readDoc(prefix) {
  if (hasRedis()) {
    try { const v = await rcmd(['GET', 'barriga:doc:' + prefix]); return v ? jparse(v) : null; } catch { return null; }
  }
  if (hasBlob()) {
    try {
      const r = await list({ prefix, limit: 1, token: TOKEN });
      const bb = r.blobs[0]; if (!bb) return null;
      const res = await fetch(bb.url + '?t=' + Date.now()); if (!res.ok) return null;
      return await res.json();
    } catch { return null; }
  }
  const fs = await import('node:fs'); const path = await import('node:path');
  try { return JSON.parse(fs.readFileSync(path.join(process.cwd(), '.data', prefix), 'utf8')); } catch { return null; }
}
