import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { ADMIN_COOKIE, adminConfigured, verifyToken } from '@/lib/adminAuth';
import { usernameIdentity } from '@/lib/portalSupabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  if (!origin || origin !== new URL(req.url).origin) {
    return NextResponse.json({ error: 'Request origin could not be verified.' }, { status: 403, headers: { 'cache-control': 'no-store' } });
  }
  const jar = await cookies();
  const owner = await verifyToken(jar.get(ADMIN_COOKIE)?.value);
  if (!owner) return NextResponse.json({ error: 'Your Owner Console session has expired. Sign in again.' }, { status: 401, headers: { 'cache-control': 'no-store' } });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const configuredPassword = process.env.PORTAL_ADMIN_PASSWORD;
  // Supabase Auth uses bcrypt, which accepts at most 72 UTF-8 bytes. Derive a
  // fixed-length password so long high-entropy Vercel secrets remain supported.
  const password = configuredPassword
    ? createHash('sha256').update(`universal-motors-portal-admin-v1:${configuredPassword}`, 'utf8').digest('base64url')
    : '';
  if (!url || !anon || !service || !password || !adminConfigured()) {
    return NextResponse.json({ error: 'The secure admin bridge is not fully configured. Check the Supabase URL, anon key, legacy service_role JWT, ADMIN_SECRET and PORTAL_ADMIN_PASSWORD in Vercel Production, then redeploy.' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
  // Auth Admin endpoints require the legacy service_role JWT as a Bearer token.
  // A new sb_secret_* API key is not a JWT and cannot authenticate listUsers/updateUserById.
  if (!service.startsWith('eyJ')) {
    return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY is not the legacy service_role JWT. In Supabase API Keys, copy the legacy service_role key (JWT beginning eyJ), replace this Vercel Production variable, and redeploy. Do not use the sb_secret_* key here.' }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }

  let stage = 'initializing Supabase clients';
  try {
    const configuredIdentity = process.env.ADMIN_USER || 'admin';
    const email = configuredIdentity.includes('@') ? configuredIdentity.trim().toLowerCase() : usernameIdentity(configuredIdentity);
    const username = (configuredIdentity.includes('@') ? configuredIdentity.split('@')[0] : configuredIdentity).trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '-').slice(0, 40) || 'admin';
    const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
    const publicClient = createClient(url, anon, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });

    stage = 'looking up the administrator Auth user';
    let page = 1;
    let authUser: { id: string; email?: string } | null = null;
    while (!authUser && page <= 20) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 500 });
      if (error) throw error;
      authUser = data.users.find((user) => user.email?.toLowerCase() === email) || null;
      if (data.users.length < 500) break;
      page += 1;
    }

    stage = authUser ? 'updating the administrator Auth user' : 'creating the administrator Auth user';
    if (authUser) {
      const { error } = await admin.auth.admin.updateUserById(authUser.id, { password, email_confirm: true, user_metadata: { username, full_name: 'Universal Motors Administrator' } });
      if (error) throw error;
    } else {
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { username, full_name: 'Universal Motors Administrator' } });
      if (error) throw error;
      authUser = data.user;
    }
    if (!authUser) throw new Error('Could not provision the Owner Console identity.');

    stage = 'saving the administrator profile';
    const { error: profileError } = await admin.from('profiles').upsert({
      id: authUser.id,
      role: 'admin',
      username,
      full_name: 'Universal Motors Administrator',
      email
    }, { onConflict: 'id' });
    if (profileError) throw profileError;

    stage = 'signing in to Supabase Auth';
    const { data: signedIn, error: signInError } = await publicClient.auth.signInWithPassword({ email, password });
    if (signInError) throw signInError;
    if (!signedIn.session) throw new Error('Supabase did not issue an administrator session.');

    return NextResponse.json({ session: { access_token: signedIn.session.access_token, refresh_token: signedIn.session.refresh_token } }, { headers: { 'cache-control': 'no-store', 'pragma': 'no-cache' } });
  } catch (error) {
    const detail = error instanceof Error
      ? error.message
      : error && typeof error === 'object' && 'message' in error
        ? String((error as { message: unknown }).message)
        : String(error || 'Unknown error');
    console.error('[portal-admin-bridge]', { stage, detail });
    return NextResponse.json({ error: `Portal Admin bridge failed while ${stage}: ${detail}` }, { status: 500, headers: { 'cache-control': 'no-store' } });
  }
}
