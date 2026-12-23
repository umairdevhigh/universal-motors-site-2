import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { saveEnquiry } from '@/lib/adminStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const authorization = req.headers.get('authorization') || '';
  const accessToken = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!accessToken) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ ok: false, error: 'portal_backend_unavailable' }, { status: 503 });

  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: 'Bearer ' + accessToken } } });
  const { data: userData, error: authError } = await supabase.auth.getUser(accessToken);
  if (authError || !userData.user) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });

  let body: { enquiryId?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, error: 'bad_json' }, { status: 400 }); }
  if (!body.enquiryId || !/^[0-9a-f-]{36}$/i.test(body.enquiryId)) {
    return NextResponse.json({ ok: false, error: 'invalid_enquiry_reference' }, { status: 422 });
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id,role,username,full_name,email,phone,country')
    .eq('id', userData.user.id)
    .single();
  if (profileError || !profile || profile.role !== 'customer') {
    return NextResponse.json({ ok: false, error: 'customer_profile_not_found' }, { status: 403 });
  }

  const { data: enquiry, error: enquiryError } = await supabase
    .from('customer_enquiries')
    .select('id,customer_id,stock_id,vehicle_title,message,created_at')
    .eq('id', body.enquiryId)
    .eq('customer_id', userData.user.id)
    .single();
  if (enquiryError || !enquiry) return NextResponse.json({ ok: false, error: 'enquiry_not_found' }, { status: 404 });

  try {
    const lead = await saveEnquiry({
      name: profile.full_name || userData.user.user_metadata?.full_name || profile.email || userData.user.email || 'Customer',
      email: profile.email || userData.user.email || '',
      phone: profile.phone || '',
      country: profile.country || 'other',
      port: '',
      vehicle: enquiry.stock_id || '',
      knownVehicle: enquiry.stock_id || null,
      message: enquiry.message || '',
      lang: 'en',
      source: 'Customer portal',
      customerId: profile.id,
      customerUsername: profile.username,
      receivedAt: enquiry.created_at
    }, enquiry.id);
    return NextResponse.json({ ok: true, lead }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    console.error('[portal-enquiry-sync] failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ ok: false, error: 'admin_lead_sync_failed' }, { status: 503 });
  }
}
