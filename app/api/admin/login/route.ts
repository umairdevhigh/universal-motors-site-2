import { NextResponse } from 'next/server';
import { ADMIN_COOKIE, SESSION_HOURS, checkCredentials, makeToken } from '@/lib/adminAuth';
import { allowRequest, requestIp } from '@/lib/apiProtection';

export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  const contentLength = Number(req.headers.get('content-length') || 0);
  if (contentLength > 8_000) return NextResponse.json({ error: 'Request too large.' }, { status: 413 });
  const form = await req.formData();
  const user = String(form.get('user') || '');
  const pass = String(form.get('password') || '');
  if (!checkCredentials(user, pass)) {
    const ip = requestIp(req);
    if (!(await allowRequest(`admin-login:${ip}`, 5, 10 * 60_000))) return NextResponse.redirect(new URL('/admin/login/?e=locked', req.url), 303);
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.redirect(new URL('/admin/login/?e=1', req.url), 303);
  }
  const requested = String(form.get('next') || new URL(req.url).searchParams.get('next') || '');
  const safeNext = requested.startsWith('/portal/admin/') || requested === '/portal/admin' ? requested : '/admin/';
  const res = NextResponse.redirect(new URL(safeNext, req.url), 303);
  res.cookies.set(ADMIN_COOKIE, await makeToken(), {
    httpOnly: true, secure: new URL(req.url).protocol === 'https:', sameSite: 'strict', path: '/', maxAge: SESSION_HOURS * 3600
  });
  res.headers.set('cache-control', 'no-store');
  return res;
}
