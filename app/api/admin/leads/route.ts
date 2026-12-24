import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ADMIN_COOKIE, verifyToken } from '@/lib/adminAuth';
import { LEAD_STATUSES, readEnquiries, saveEnquiry, updateEnquiryStatus, type LeadStatus } from '@/lib/adminStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function isAdmin() {
  const jar = await cookies();
  return !!(await verifyToken(jar.get(ADMIN_COOKIE)?.value));
}

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const leads = await readEnquiries();
    return NextResponse.json({ ok: true, leads }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    console.error('[admin] could not load leads:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ ok: false, error: 'storage_unavailable' }, { status: 503 });
  }
}

export async function PATCH(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  let body: { pathname?: unknown; portalEnquiryId?: unknown; status?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, error: 'bad_json' }, { status: 400 }); }
  if (typeof body.status !== 'string' || !LEAD_STATUSES.includes(body.status as LeadStatus)) {
    return NextResponse.json({ ok: false, error: 'invalid_update' }, { status: 422 });
  }

  const status = body.status as LeadStatus;
  const portalId = typeof body.portalEnquiryId === 'string'
    ? body.portalEnquiryId
    : typeof body.pathname === 'string'
      ? body.pathname.match(/^admin\/leads\/portal-([a-f0-9-]{36})\.json$/i)?.[1]
      : undefined;
  if (portalId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(portalId)) {
    return NextResponse.json({ ok: false, error: 'Invalid Portal enquiry ID.' }, { status: 400 });
  }
  const pathname = typeof body.pathname === 'string'
    ? body.pathname
    : portalId ? 'admin/leads/portal-' + portalId + '.json' : undefined;

  if (!pathname) return NextResponse.json({ ok: false, error: 'A valid enquiry reference is required.' }, { status: 400 });

  try {
    // Read the exact Blob record first. Portal-originated records use the
    // Supabase enquiry UUID in their deterministic pathname; no fuzzy matching
    // or table-wide SELECT is necessary.
    const leads = await readEnquiries();
    let lead = leads.find((item) => item.pathname === pathname);

    if (portalId) {
      const { createClient } = await import('@supabase/supabase-js');
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!url || !serviceKey) throw new Error('Supabase server credentials are not configured; status sync was not completed.');
      const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      // Some historical Portal enquiries were never mirrored into private Blob.
      // Rebuild the deterministic mirror from the authoritative Supabase row
      // instead of failing with "Lead not found".
      if (!lead) {
        const { data: enquiry, error: enquiryReadError } = await supabase
          .from('customer_enquiries')
          .select('id,customer_id,stock_id,vehicle_title,message,created_at')
          .eq('id', portalId)
          .maybeSingle();
        if (enquiryReadError) throw new Error('Could not load Portal enquiry: ' + enquiryReadError.message);
        if (!enquiry) throw new Error('Portal enquiry not found.');
        const { data: profile, error: profileReadError } = await supabase
          .from('profiles')
          .select('id,username,full_name,email,phone,country')
          .eq('id', enquiry.customer_id)
          .maybeSingle();
        if (profileReadError) throw new Error('Could not load enquiry customer: ' + profileReadError.message);
        const mirrored = await saveEnquiry({
          name: profile?.full_name || profile?.username || profile?.email || 'Customer',
          email: profile?.email || '',
          phone: profile?.phone || '',
          country: profile?.country || 'other',
          port: '',
          vehicle: enquiry.stock_id || '',
          knownVehicle: enquiry.stock_id || null,
          message: enquiry.message || '',
          lang: 'en',
          source: 'Customer portal',
          customerId: enquiry.customer_id,
          customerUsername: profile?.username || '',
          receivedAt: enquiry.created_at
        }, portalId);
        lead = { ...mirrored, pathname };
      }

      const portalUpdate = await supabase
        .from('customer_enquiries')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', portalId)
        .select('id')
        .maybeSingle();
      if (portalUpdate.error) throw new Error('Portal status update failed: ' + portalUpdate.error.message);
      if (!portalUpdate.data?.id) throw new Error('Portal enquiry not found; no status was changed.');
      try {
        const updatedLead = await updateEnquiryStatus(pathname, status);
        return NextResponse.json({ ok: true, lead: updatedLead, portalEnquiryId: portalId, status }, { headers: { 'cache-control': 'no-store' } });
      } catch (blobError) {
        // Best-effort compensation keeps both stores aligned if Blob writing fails.
        await supabase.from('customer_enquiries').update({ status: lead.status, updated_at: new Date().toISOString() }).eq('id', portalId);
        throw new Error('Portal update was rolled back because Main Admin storage failed: ' + (blobError instanceof Error ? blobError.message : 'storage error'));
      }
    }

    const updatedLead = await updateEnquiryStatus(pathname, status);
    return NextResponse.json({ ok: true, lead: updatedLead, status }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'update_failed';
    return NextResponse.json({ ok: false, error: message }, { status: message.includes('not found') ? 404 : 400 });
  }
}
