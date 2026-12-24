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
    const storedLeads = await readEnquiries();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) throw new Error('Supabase server credentials are not configured.');
    const { createClient } = await import('@supabase/supabase-js');
    const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: portalRows, error: portalError } = await supabase
      .from('customer_enquiries')
      .select('id,customer_id,stock_id,vehicle_title,message,status,created_at,updated_at')
      .order('created_at', { ascending: false });
    if (portalError) throw new Error('Could not load Portal enquiries: ' + portalError.message);

    const customerIds = [...new Set((portalRows || []).map((row) => row.customer_id).filter(Boolean))];
    const { data: profiles, error: profilesError } = customerIds.length
      ? await supabase.from('profiles').select('id,username,full_name,email,phone,country').in('id', customerIds)
      : { data: [], error: null };
    if (profilesError) throw new Error('Could not load enquiry customer profiles: ' + profilesError.message);

    const profileById = new Map((profiles || []).map((profile) => [profile.id, profile]));
    const storedByPath = new Map(storedLeads.map((lead) => [lead.pathname, lead]));
    const normalize = (value: string): LeadStatus => {
      const legacy: Record<string, LeadStatus> = { submitted: 'new', reviewing: 'contacted', responded: 'contacted', closed: 'lost' };
      const candidate = legacy[value] || value;
      return LEAD_STATUSES.includes(candidate as LeadStatus) ? candidate as LeadStatus : 'new';
    };

    const portalLeads = await Promise.all((portalRows || []).map(async (row) => {
      const pathname = 'admin/leads/portal-' + row.id + '.json';
      const previous = storedByPath.get(pathname);
      const profile = profileById.get(row.customer_id);
      const message = row.message || previous?.message || '';
      const destination = message.match(/(?:^|\\n)Destination:\\s*([^\\n]+)/i)?.[1]?.trim();
      const port = message.match(/(?:^|\\n)Port:\\s*([^\\n]+)/i)?.[1]?.trim();
      const status = normalize(String(row.status || 'new'));
      const lead = await saveEnquiry({
        name: profile?.full_name || profile?.username || previous?.name || 'Customer',
        email: profile?.email || previous?.email || '',
        phone: profile?.phone || previous?.phone || '',
        country: destination || previous?.country || profile?.country || 'other',
        port: port || previous?.port || '',
        vehicle: row.stock_id || previous?.vehicle || '',
        knownVehicle: row.stock_id || previous?.knownVehicle || null,
        message,
        lang: previous?.lang || 'en',
        source: previous?.source || 'Customer portal',
        customerId: row.customer_id,
        customerUsername: profile?.username || previous?.customerUsername || '',
        receivedAt: row.created_at || previous?.receivedAt || new Date().toISOString()
      }, row.id, status);
      return { ...lead, pathname };
    }));
    const portalPaths = new Set(portalLeads.map((lead) => lead.pathname));
    const legacyLeads = storedLeads.filter((lead) => !portalPaths.has(lead.pathname));
    const leads = [...portalLeads, ...legacyLeads].sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt));
    return NextResponse.json({ ok: true, leads }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'unknown error';
    console.error('[admin] could not load authoritative enquiries:', detail);
    return NextResponse.json({ ok: false, error: detail }, { status: 503, headers: { 'cache-control': 'no-store' } });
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
