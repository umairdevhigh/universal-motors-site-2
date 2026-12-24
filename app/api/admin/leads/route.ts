import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ADMIN_COOKIE, verifyToken } from '@/lib/adminAuth';
import { LEAD_STATUSES, readEnquiries, updateEnquiryStatus, type LeadStatus } from '@/lib/adminStore';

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
  try {
    const { createClient } = await import('@supabase/supabase-js');
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) throw new Error('Supabase server credentials are not configured; status sync was not completed.');
    const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const portalRows = await supabase.from('customer_enquiries').select('id,customer_id,stock_id,message,created_at');
    if (portalRows.error) throw new Error('Could not load matching Portal enquiry: ' + portalRows.error.message);
    const leads = await readEnquiries();
    let targetLead = typeof body.pathname === 'string' ? leads.find((item) => item.pathname === body.pathname) : undefined;
    let targetPortal = typeof body.portalEnquiryId === 'string' ? (portalRows.data || []).find((item) => item.id === body.portalEnquiryId) : undefined;
    if (typeof body.pathname === 'string' && !targetLead) throw new Error('Lead not found.');
    if (typeof body.portalEnquiryId === 'string' && !targetPortal) throw new Error('Portal enquiry not found.');
    const source = targetLead || (targetPortal && {
      customerId: targetPortal.customer_id, vehicle: '', stockId: targetPortal.stock_id || '',
      message: targetPortal.message || '', receivedAt: targetPortal.created_at
    });
    if (!source) throw new Error('A valid enquiry reference is required.');
    const candidates = (portalRows.data || []).filter((item) =>
      (!source.customerId || item.customer_id === source.customerId) &&
      String(item.stock_id || '') === String(targetLead?.vehicle ? targetLead.vehicle === 'General enquiry' ? '' : targetLead.vehicle : targetPortal?.stock_id || '') &&
      String(item.message || '').trim() === String(source.message || '').trim()
    );
    const matchedPortal = targetPortal || candidates.sort((x, y) =>
      Math.abs(Date.parse(x.created_at) - Date.parse(source.receivedAt)) -
      Math.abs(Date.parse(y.created_at) - Date.parse(source.receivedAt))
    )[0];
    if (!matchedPortal) throw new Error('The matching Portal enquiry could not be identified safely. No status was changed.');
    const matchedLead = targetLead || leads.filter((item) =>
      (!matchedPortal.customer_id || item.customerId === matchedPortal.customer_id) &&
      String(item.message || '').trim() === String(matchedPortal.message || '').trim() &&
      String(item.vehicle || '') === (matchedPortal.stock_id || 'General enquiry')
    ).sort((x, y) =>
      Math.abs(Date.parse(x.receivedAt) - Date.parse(matchedPortal.created_at)) -
      Math.abs(Date.parse(y.receivedAt) - Date.parse(matchedPortal.created_at))
    )[0];
    if (!matchedLead) throw new Error('The matching Main Admin lead could not be identified safely. No status was changed.');
    const updatedLead = await updateEnquiryStatus(matchedLead.pathname, status);
    const portalUpdate = await supabase.from('customer_enquiries').update({ status, updated_at: new Date().toISOString() }).eq('id', matchedPortal.id);
    if (portalUpdate.error) throw new Error('Main Admin status was saved, but Portal status sync failed: ' + portalUpdate.error.message);
    return NextResponse.json({ ok: true, lead: updatedLead, portalEnquiryId: matchedPortal.id, status }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'update_failed';
    return NextResponse.json({ ok: false, error: message }, { status: message.includes('not found') ? 404 : 400 });
  }
}
