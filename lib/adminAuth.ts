// Admin session handling for /admin (SEO dashboard). Works in the Edge middleware and in route
// handlers (Web Crypto only). Credentials come from environment variables — nothing is hard-coded:
//   ADMIN_USER      (default "admin")
//   ADMIN_PASSWORD  (required; without it the dashboard stays locked)
//   ADMIN_SECRET    (required dedicated HMAC signing key)
export const ADMIN_COOKIE = 'um_admin';
export const SESSION_HOURS = 8;

const enc = new TextEncoder();
const adminUser = () => process.env.ADMIN_USER || 'admin';
export const adminConfigured = () => !!process.env.ADMIN_PASSWORD && !!process.env.ADMIN_SECRET;
const key = () => `${process.env.ADMIN_SECRET || ''}|um-admin-v1`;

async function hmac(msg: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', enc.encode(key()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Constant-time string comparison (length difference still leaks, which is fine here). */
export function safeEqual(a: string, b: string): boolean {
  const x = enc.encode(a), y = enc.encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] || 0) ^ (y[i] || 0);
  return d === 0;
}

export function checkCredentials(user: string, pass: string): boolean {
  if (!adminConfigured()) return false;
  // evaluate both so timing does not reveal which field was wrong
  const u = safeEqual(user.trim(), adminUser());
  const p = safeEqual(pass, process.env.ADMIN_PASSWORD || '');
  return u && p;
}

export async function makeToken(): Promise<string> {
  const payload = `${adminUser()}.${Date.now() + SESSION_HOURS * 3600_000}`;
  return `${payload}.${await hmac(payload)}`;
}

export async function verifyToken(token: string | undefined): Promise<string | null> {
  if (!token || !adminConfigured()) return null;
  const i = token.lastIndexOf('.');
  if (i < 0) return null;
  const payload = token.slice(0, i);
  if (!safeEqual(token.slice(i + 1), await hmac(payload))) return null;
  const [user, exp] = [payload.slice(0, payload.lastIndexOf('.')), Number(payload.slice(payload.lastIndexOf('.') + 1))];
  return exp > Date.now() && safeEqual(user, adminUser()) ? user : null;
}
