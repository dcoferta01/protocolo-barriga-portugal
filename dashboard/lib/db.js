// Banco: Postgres em produção (DATABASE_URL) ou PGlite local em desenvolvimento.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS events (
  id BIGSERIAL PRIMARY KEY,
  ts TIMESTAMPTZ NOT NULL DEFAULT now(),
  visitor_id TEXT NOT NULL,
  loc TEXT,
  type TEXT NOT NULL,
  step_idx INT,
  step_key TEXT,
  level INT,
  country TEXT, city TEXT, region TEXT,
  lat DOUBLE PRECISION, lon DOUBLE PRECISION,
  device TEXT
);
CREATE INDEX IF NOT EXISTS events_ts ON events (ts);
CREATE INDEX IF NOT EXISTS events_v ON events (visitor_id);
CREATE INDEX IF NOT EXISTS events_loc ON events (loc);

CREATE TABLE IF NOT EXISTS leads (
  visitor_id TEXT PRIMARY KEY,
  ts TIMESTAMPTZ DEFAULT now(),
  loc TEXT, name TEXT, email TEXT, whatsapp TEXT,
  country TEXT, city TEXT, lat DOUBLE PRECISION, lon DOUBLE PRECISION
);

CREATE TABLE IF NOT EXISTS sales (
  transaction_id TEXT PRIMARY KEY,
  ts TIMESTAMPTZ DEFAULT now(),
  loc TEXT, value NUMERIC, currency TEXT, status TEXT,
  visitor_id TEXT, country TEXT, city TEXT,
  lat DOUBLE PRECISION, lon DOUBLE PRECISION, raw JSONB
);

CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
`;

const g = globalThis;

function pgUrl() {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL
    || process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL_UNPOOLED || '';
}

async function createClient() {
  const url = pgUrl();
  if (url) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({
      connectionString: url,
      ssl: url.includes('localhost') ? false : { rejectUnauthorized: false },
      max: 3,
    });
    return {
      query: async (t, p = []) => (await pool.query(t, p)).rows,
      exec: async (t) => { await pool.query(t); },
    };
  }
  if (process.env.VERCEL) throw new Error("Banco não ligado. Na Vercel: projeto do dashboard, aba Storage, Create Database (Neon), Connect, e depois Redeploy.");
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = process.env.PGLITE_DIR || './.data/pglite';
  if (dir !== 'memory') { const fs = await import('node:fs'); fs.mkdirSync(dir, { recursive: true }); }
  const db = new PGlite(dir === 'memory' ? undefined : dir);
  return { query: async (t, p = []) => (await db.query(t, p)).rows, exec: async (t) => { await db.exec(t); } };
}

export async function getDb() {
  if (!g.__dbp) {
    g.__dbp = (async () => { const c = await createClient(); await c.exec(SCHEMA); return c; })().catch((e) => { g.__dbp = undefined; throw e; });
  }
  return g.__dbp;
}

export async function q(text, params) {
  const db = await getDb();
  return db.query(text, params);
}
