import { NextResponse } from 'next/server';
import { targetBySlug } from '@/data/countries';
import { byStockId } from '@/data/vehicles';
import { COMPANY } from '@/lib/config';
import { sendTransactionalEmail } from '@/lib/email';
import { saveEnquiry } from '@/lib/adminStore';

export const runtime = 'nodejs';

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char] || char);
}

export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ ok: false, error: 'bad_json' }, { status: 400 }); }
  const s = (k: string, max = 500) => (typeof b[k] === 'string' ? (b[k] as string).trim().slice(0, max) : '');
  if (s('company_website')) return NextResponse.json({ ok: true }); // honeypot

  const lead = {
    name: s('name', 120), email: s('email', 160), phone: s('phone', 40), country: s('country', 60), port: s('port', 80),
    vehicle: s('vehicle', 20), message: s('message', 3000), lang: s('lang', 5), source: s('source', 300),
    receivedAt: new Date().toISOString()
  };
  const errors: string[] = [];
  if (lead.name.length < 2) errors.push('name');
  if (!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(lead.email)) errors.push('email');
  if (!lead.country || !targetBySlug(lead.country) && lead.country !== 'other') errors.push('country');
  if (errors.length) return NextResponse.json({ ok: false, errors }, { status: 422 });

  const knownVehicle = lead.vehicle ? byStockId.get(lead.vehicle.toLowerCase())?.stockId || null : null;
  const payload = { ...lead, knownVehicle };

  try {
    await saveEnquiry(payload);
  } catch (error) {
    console.error('[enquiry] lead persistence failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ ok: false, error: 'storage_unavailable' }, { status: 503 });
  }

  // Keep the saved lead even if the external email provider is temporarily unavailable.
  const fields = [
    ['Name', lead.name], ['Email', lead.email], ['Phone', lead.phone || 'Not provided'],
    ['Country', lead.country], ['Destination port', lead.port || 'Not provided'],
    ['Vehicle / stock ID', knownVehicle || lead.vehicle || 'Not specified'],
    ['Message', lead.message || 'No message'], ['Page / source', lead.source || 'Not provided'],
    ['Received', lead.receivedAt]
  ] as const;
  const plainDetails = fields.map(([label, value]) => `${label}: ${value}`).join('\\n');
  const htmlDetails = fields.map(([label, value]) =>
    `<tr><th align="left" style="padding:8px 12px;color:#25254E;background:#f5f7fb">${escapeHtml(label)}</th><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb">${escapeHtml(value)}</td></tr>`
  ).join('');

  if (process.env.SMTP2GO_API_KEY && process.env.SMTP2GO_FROM_EMAIL) {
    const [teamSent, customerSent] = await Promise.all([
      sendTransactionalEmail({
        to: process.env.LEADS_NOTIFICATION_EMAIL || COMPANY.email.sales,
        subject: `New website enquiry — ${lead.name} (${lead.country})`,
        text: `A new enquiry was submitted on Universal Motors.\\n\\n${plainDetails}`,
        html: `<div style="font-family:Arial,sans-serif;color:#25254E"><h2>New Universal Motors enquiry</h2><table style="border-collapse:collapse;width:100%">${htmlDetails}</table></div>`
      }),
      sendTransactionalEmail({
        to: lead.email,
        subject: 'We received your enquiry | Universal Motors',
        text: `Hello ${lead.name},\\n\\nThank you for contacting Universal Motors. We have received your enquiry and our team will review it and get back to you.\\n\\nRegards,\\nUniversal Motors Team`,
        html: `<div style="font-family:Arial,sans-serif;color:#25254E;line-height:1.6"><h2>Thank you for contacting Universal Motors</h2><p>Hello ${escapeHtml(lead.name)},</p><p>We have received your enquiry. Our team will review the details and get back to you.</p><p>Regards,<br/>Universal Motors Team</p></div>`
      })
    ]);
    if (!teamSent) console.error('[enquiry] team notification email was not accepted by SMTP2GO');
    if (!customerSent) console.error('[enquiry] customer acknowledgement email was not accepted by SMTP2GO');
  } else {
    console.warn('[enquiry] email notifications are not configured; add SMTP2GO_API_KEY and SMTP2GO_FROM_EMAIL');
  }

  // Optional CRM webhook remains independent from email delivery.
  const hook = process.env.ENQUIRY_WEBHOOK_URL;
  if (hook) {
    const response = await fetch(hook, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(() => null);
    if (!response?.ok) console.error('[enquiry] optional webhook delivery failed');
  }

  return NextResponse.json({ ok: true });
}
