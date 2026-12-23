import { NextResponse } from 'next/server';
import { ADMIN_COOKIE, SESSION_HOURS, checkCredentials, makeToken } from '@/lib/adminAuth';

const fails = new Map<string, { n: number; t: number }>();

export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  const rec = fails.get(ip);
  if (rec && Date.now() - rec.t < 600_000 && rec.n >= 5) {
    return NextResponse.redirect(new URL('/admin/login/?e=locked', req.url), 303);
  }
  const form = await req.formData();
  const user = String(form.get('user') || '');
  const pass = String(form.get('password') || '');
  if (!checkCredentials(user, pass)) {
    fails.set(ip, { n: (rec && Date.now() - rec.t < 600_000 ? rec.n : 0) + 1, t: Date.now() });
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.redirect(new URL('/admin/login/?e=1', req.url), 303);
  }
  fails.delete(ip);
  const requested = String(form.get('next') || new URL(req.url).searchParams.get('next') || '');
  const safeNext = requested.startsWith('/portal/admin/') || requested === '/portal/admin' ? requested : '/admin/';
  const res = NextResponse.redirect(new URL(safeNext, req.url), 303);
  res.cookies.set(ADMIN_COOKIE, await makeToken(), {
    httpOnly: true, secure: new URL(req.url).protocol === 'https:', sameSite: 'strict', path: '/', maxAge: SESSION_HOURS * 3600
  });
  res.headers.set('cache-control', 'no-store');
  return res;
}
