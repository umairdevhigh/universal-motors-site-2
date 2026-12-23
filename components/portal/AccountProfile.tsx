'use client';

import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { portalSupabase } from '@/lib/portalSupabase';

const input = 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm';
const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const label = (v: string) => v.replaceAll('_',' ').replace(/\b\w/g, x => x.toUpperCase());

export default function AccountProfile({ username, expectedRole }: { username: string; expectedRole: 'customer'|'dealer' }) {
  const db = portalSupabase();
  const [session,setSession] = useState<Session|null>(null);
  const [authReady,setAuthReady] = useState(false);
  const [admin,setAdmin] = useState(false);
  const [profile,setProfile] = useState<any>(null);
  const [saved,setSaved] = useState<any[]>([]);
  const [enquiries,setEnquiries] = useState<any[]>([]);
  const [purchases,setPurchases] = useState<any[]>([]);
  const [documents,setDocuments] = useState<any[]>([]);
  const [submissions,setSubmissions] = useState<any[]>([]);
  const [ownerLeads,setOwnerLeads] = useState<any[]>([]);
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(true);

  useEffect(() => {
    if (!db) { setError('Portal backend is not configured.'); setAuthReady(true); setLoading(false); return; }
    db.auth.getSession().then(({data}) => { setSession(data.session); setAuthReady(true); });
    const {data:{subscription}} = db.auth.onAuthStateChange((_event,next) => { setSession(next); setAuthReady(true); });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!db || !authReady) return;
    if (!session) { setLoading(false); return; }
    let cancelled = false;
    (async () => {
      setLoading(true); setError('');
      const {data:me,error:meError} = await db.from('profiles').select('role').eq('id',session.user.id).maybeSingle();
      if (meError || me?.role !== 'admin') {
        if (!cancelled) { setAdmin(false); setError(meError ? 'Could not verify admin access: '+meError.message : 'Access denied. This profile contains private customer/dealer information and is available to administrators only.'); setLoading(false); }
        return;
      }
      if (!cancelled) setAdmin(true);
      const {data:p,error:pError} = await db.from('profiles').select('*').ilike('username',username).maybeSingle();
      if (pError || !p) {
        if (!cancelled) { setError(pError ? 'Profile could not be loaded: '+pError.message : 'No account exists with this username.'); setLoading(false); }
        return;
      }
      if (p.role !== expectedRole) {
        if (!cancelled) { setError('This username belongs to a '+p.role+' account, not a '+expectedRole+' account.'); setLoading(false); }
        return;
      }
      const ownerLeadRequest = await fetch('/api/admin/leads',{cache:'no-store'}).catch(()=>null);\n      const ownerLeadPayload = ownerLeadRequest?.ok ? await ownerLeadRequest.json().catch(()=>null) : null;\n      const [sv,eq,pu,dc,ds] = await Promise.all([
        expectedRole === 'customer' ? db.from('customer_saved_vehicles').select('*').eq('customer_id',p.id).order('created_at',{ascending:false}) : Promise.resolve({data:[],error:null}),
        expectedRole === 'customer' ? db.from('customer_enquiries').select('*').eq('customer_id',p.id).order('created_at',{ascending:false}) : Promise.resolve({data:[],error:null}),
        expectedRole === 'customer' ? db.from('purchases').select('*').eq('customer_id',p.id).order('created_at',{ascending:false}) : Promise.resolve({data:[],error:null}),
        db.from('portal_documents').select('*').eq('owner_id',p.id).order('created_at',{ascending:false}),
        expectedRole === 'dealer' ? db.from('dealer_submissions').select('*').eq('dealer_id',p.id).order('created_at',{ascending:false}) : Promise.resolve({data:[],error:null})
      ]);
      const failures = [sv.error,eq.error,pu.error,dc.error,ds.error].filter(Boolean).map((x:any)=>x.message);
      if (!cancelled) {
        setProfile(p); setSaved(sv.data||[]); setEnquiries(eq.data||[]); setPurchases(pu.data||[]); setDocuments(dc.data||[]); setSubmissions(ds.data||[]); setOwnerLeads((ownerLeadPayload?.leads||[]).filter((lead:any)=>lead.customerId===p.id));
        if (failures.length) setError('Some account sections could not be loaded: '+failures.join(' | '));
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [db,authReady,session,username,expectedRole]);

  async function openDocument(path:string) {
    if (!db) return;
    const {data,error:storageError} = await db.storage.from('portal-private').createSignedUrl(path,300);
    if (storageError) setError('Document could not be opened: '+storageError.message);
    else if (data?.signedUrl) window.open(data.signedUrl,'_blank','noopener,noreferrer');
  }

  if (!authReady || loading) return <main className="min-h-screen bg-[#F5FCFF] p-6"><div className="mx-auto max-w-6xl rounded-2xl bg-white p-8">Loading secure account profile…</div></main>;
  if (!session) return <main className="min-h-screen bg-[#F5FCFF] p-6"><div className="mx-auto mt-20 max-w-xl rounded-2xl bg-white p-8"><h1 className="text-2xl font-bold text-[#25254E]">Administrator sign-in required</h1><p className="mt-2 text-slate-600">Sign in to Portal Administration to view private account information.</p><a className="mt-5 inline-block rounded-lg bg-[#FAB619] px-5 py-3 font-bold text-[#25254E]" href={"/portal/admin/?returnTo="+encodeURIComponent("/"+(expectedRole==="customer"?"user":"dealer")+"/"+username+"/")}>Open Portal Admin Login</a></div></main>;
  if (!admin || !profile) return <main className="min-h-screen bg-[#F5FCFF] p-6"><div className="mx-auto mt-20 max-w-xl rounded-2xl bg-white p-8"><h1 className="text-2xl font-bold text-[#25254E]">Private account profile</h1><p className="mt-3 text-sm text-red-700">{error}</p><a className="mt-5 inline-block underline" href="/portal/admin/">Return to Portal Admin</a></div></main>;

  const ownerLeadById = new Map(ownerLeads.map(lead => [lead.id,lead]));\n  const completedEnquiries = ownerLeads.length ? ownerLeads.filter(lead => lead.status === 'converted').length : enquiries.filter(e => e.status === 'closed').length;
  const stats = expectedRole === 'customer'
    ? [['Saved vehicles',saved.length],['Total enquiries',enquiries.length],['Completed enquiries',completedEnquiries],['Purchases',purchases.length]]
    : [['Stock submissions',submissions.length],['Approved',submissions.filter(s=>s.status==='approved').length],['Pending review',submissions.filter(s=>s.status==='pending_review').length],['Documents',documents.length]];

  return <main className="min-h-screen bg-[#F5FCFF] p-4 md:p-8 text-slate-800"><div className="mx-auto max-w-6xl">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-[#17A650]">Universal Motors · Admin view</p><h1 className="mt-1 text-3xl font-extrabold text-[#25254E]">{expectedRole==='customer'?'Customer profile':'Dealer profile'}</h1><p className="text-sm text-slate-500">Private account record · @{profile.username}</p></div><div className="flex gap-2"><a className={input} href="/portal/admin/">Portal Admin</a><a className={input} href="/admin/">Owner Console</a></div></header>
    {error && <p role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    <section className={card+' mb-5'}><div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-2xl font-bold text-[#25254E]">{profile.full_name || profile.dealer_business_name || profile.username}</h2><p className="text-sm text-slate-500">@{profile.username} · {label(profile.role)} · Joined {new Date(profile.created_at).toLocaleDateString()}</p></div>{expectedRole==='dealer'&&<span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-bold">{label(profile.dealer_verification_status||'not_submitted')}</span>}</div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[['Email',profile.email],['Phone',profile.phone],['WhatsApp',profile.whatsapp],['Country',profile.country],['City',profile.city],['Address',profile.address],['Preferred contact',profile.preferred_contact],...(expectedRole==='dealer'?[['Business name',profile.dealer_business_name],['Business owner',profile.dealer_owner_name],['Website',profile.dealer_website],['Registration number',profile.dealer_registration_number]]:[])].map(([k,v])=><div key={k} className="rounded-lg bg-slate-50 p-3"><span className="block text-xs font-semibold uppercase text-slate-500">{k}</span><span className="mt-1 block break-words text-sm font-medium">{v||'Not provided'}</span></div>)}</div>
    </section>
    <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map(([k,v])=><div key={k} className={card}><b className="block text-3xl text-[#25254E]">{v}</b><span className="text-sm text-slate-500">{k}</span></div>)}</div>
    {expectedRole==='customer'&&<>
      <section className={card+' mb-5'}><h2 className="mb-3 text-xl font-bold text-[#25254E]">Saved vehicles ({saved.length})</h2>{saved.length?saved.map(v=><div key={v.id} className="flex flex-wrap justify-between gap-2 border-t py-3"><div><b>{v.vehicle_title}</b><p className="text-xs text-slate-500">{v.stock_id} · Saved {new Date(v.created_at).toLocaleString()}</p></div>{v.vehicle_url&&<a className="text-sm font-semibold underline" href={v.vehicle_url} target="_blank" rel="noreferrer">View listing ↗</a>}</div>):<p className="text-sm text-slate-500">No saved vehicles.</p>}</section>
      <section className={card+' mb-5'}><h2 className="mb-3 text-xl font-bold text-[#25254E]">Customer enquiries ({enquiries.length})</h2><p className="mb-2 text-xs text-slate-500">Sales pipeline status is read from the Owner Console when that admin session is available.</p>{enquiries.length?enquiries.map(e=><div key={e.id} className="border-t py-3"><div className="flex flex-wrap justify-between gap-2"><b>{e.vehicle_title}</b><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{label(ownerLeadById.get(e.id)?.status || e.status)}</span></div><p className="mt-1 whitespace-pre-wrap text-sm">{e.message||'No message'}</p><p className="mt-1 text-xs text-slate-500">{e.stock_id||'General enquiry'} · {new Date(e.created_at).toLocaleString()} · Ref {e.id}</p></div>):<p className="text-sm text-slate-500">No enquiries submitted.</p>}</section>
      <section className={card+' mb-5'}><h2 className="mb-3 text-xl font-bold text-[#25254E]">Purchases & shipping ({purchases.length})</h2>{purchases.length?purchases.map(p=><div key={p.id} className="border-t py-3"><b>{p.vehicle_title}</b><p className="text-sm text-slate-600">{p.purchase_reference} · {label(p.purchase_status)} · Shipping: {label(p.shipping_status)}</p><p className="text-xs text-slate-500">{p.stock_id||'No stock ID'} · {new Date(p.created_at).toLocaleString()}</p></div>):<p className="text-sm text-slate-500">No purchase records.</p>}</section>
    </>}
    {expectedRole==='dealer'&&<section className={card+' mb-5'}><h2 className="mb-3 text-xl font-bold text-[#25254E]">Dealer stock submissions ({submissions.length})</h2>{submissions.length?submissions.map(s=><div key={s.id} className="border-t py-3"><div className="flex flex-wrap justify-between gap-2"><b>{s.title}</b><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{label(s.status)}</span></div><p className="text-xs text-slate-500">{s.vehicle_type} · {s.stock_id||'No stock ID'} · {new Date(s.created_at).toLocaleString()}</p><pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-slate-50 p-3 text-xs">{JSON.stringify(s.listing_data,null,2)}</pre></div>):<p className="text-sm text-slate-500">No stock submissions.</p>}</section>}
    <section className={card}><h2 className="mb-3 text-xl font-bold text-[#25254E]">Private documents ({documents.length})</h2>{documents.length?documents.map(doc=><div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-3"><div><b className="text-sm">{doc.original_filename}</b><p className="text-xs text-slate-500">{label(doc.document_type)} · {new Date(doc.created_at).toLocaleString()}</p></div><button onClick={()=>void openDocument(doc.storage_path)} className="rounded-lg border px-3 py-2 text-xs font-bold">Open securely (5 min)</button></div>):<p className="text-sm text-slate-500">No uploaded documents.</p>}</section>
  </div></main>;
}
