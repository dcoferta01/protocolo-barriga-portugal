import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const COOKIE = 'dash_pb';
const secret = () => process.env.DASHBOARD_PASSWORD || '';

export function passwordConfigured() { return secret().length > 0; }
export function sessionToken() { return crypto.createHmac('sha256', `${secret()}::pb`).update('ok').digest('hex'); }

export function checkPassword(pw) {
  const a = Buffer.from(String(pw || '')), b = Buffer.from(secret());
  return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}
export async function isLoggedIn() {
  if (!passwordConfigured()) return !process.env.VERCEL;
  const v = (await cookies()).get(COOKIE)?.value || '';
  const exp = sessionToken();
  return v.length === exp.length && crypto.timingSafeEqual(Buffer.from(v), Buffer.from(exp));
}
export async function requireLogin() { if (!(await isLoggedIn())) redirect('/login'); }
export async function setSession() {
  (await cookies()).set(COOKIE, sessionToken(), { httpOnly: true, secure: Boolean(process.env.VERCEL), sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 });
}
export async function clearSession() { (await cookies()).delete(COOKIE); }

// Geo a partir dos cabeçalhos da Vercel (preenchidos na borda).
export function geoFrom(req) {
  const h = req.headers;
  const num = (x) => { const n = Number(x); return Number.isFinite(n) ? n : null; };
  return {
    country: h.get('x-vercel-ip-country') || null,
    city: safeDecode(h.get('x-vercel-ip-city')),
    region: h.get('x-vercel-ip-country-region') || null,
    lat: num(h.get('x-vercel-ip-latitude')),
    lon: num(h.get('x-vercel-ip-longitude')),
  };
}
function safeDecode(s) { if (!s) return null; try { return decodeURIComponent(s); } catch { return s; } }
