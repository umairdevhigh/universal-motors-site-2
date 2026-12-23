import type { Metadata } from 'next';
import { adminConfigured } from '@/lib/adminAuth';

export const metadata: Metadata = { title: 'Sign in · Universal Motors Admin', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function Login({ searchParams }: { searchParams: Promise<{ e?: string; out?: string; next?: string }> }) {
  const q = await searchParams;
  const on = adminConfigured();
  return (
    <main className="adm adm--login">
      <form className="adm__card" method="post" action="/api/admin/login">\n        {q.next && <input type="hidden" name="next" value={q.next} /> }
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Universal Motors" className="adm__logo" />
        <p className="adm__eyebrow">OWNER ACCESS</p>
        <h1>Universal Motors Admin</h1>
        <p className="adm__note">Manage enquiries, inventory and website operations.</p>
        {!on && <p className="adm__err">Dashboard locked: configure ADMIN_PASSWORD in the Vercel project environment, then redeploy.</p>}
        {q.e === '1' && <p className="adm__err" role="alert">Wrong username or password.</p>}
        {q.e === 'locked' && <p className="adm__err" role="alert">Too many attempts. Try again in 10 minutes.</p>}
        {q.out && <p className="adm__ok">You have been signed out.</p>}
        <label>Username<input name="user" autoComplete="username" required defaultValue="admin" /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <button className="btn btn--primary" type="submit" disabled={!on}>Sign in</button>
      </form>
    </main>
  );
}
