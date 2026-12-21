import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ADMIN_COOKIE, verifyToken } from '@/lib/adminAuth';
import { readDirectChats } from '@/lib/adminStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const jar = await cookies();
  if (!(await verifyToken(jar.get(ADMIN_COOKIE)?.value))) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const conversations = await readDirectChats();
    return NextResponse.json({ ok: true, conversations }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    console.error('[admin] could not load DirectChat conversations:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ ok: false, error: 'storage_unavailable' }, { status: 503 });
  }
}
