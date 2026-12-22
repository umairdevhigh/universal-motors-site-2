'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { portalSupabase, usernameIdentity } from '@/lib/portalSupabase';

type Profile = {
  id: string; role: 'customer'|'dealer'|'admin'; username: string; full_name: string; email: string;
  phone: string; whatsapp: string; country: string; city: string; address: string; preferred_contact: string;
  dealer_business_name: string; dealer_owner_name: string; dealer_website: string; dealer_registration_number: string;
  dealer_verification_status: string;
};
const blank: Partial<Profile> = {
  full_name:'', email:'', phone:'', whatsapp:'', country:'', city:'', address:'', preferred_contact:'email',
  dealer_business_name:'', dealer_owner_name:'', dealer_website:'', dealer_registration_number:''
};
const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#FAB619] focus:ring-2 focus:ring-[#FAB619]/30';
const labelClass = 'mb-1 block text-sm font-semibold text-slate-700';
const cardClass = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';

export default function PortalClient() {
  const supabase = portalSupabase();
  const [session,setSession] = useState<Session|null>(null);
  const [profile,setProfile] = useState<Profile|null>(null);
  const [mode,setMode] = useState<'login'|'signup'>('login');
  const [role,setRole] = useState<'customer'|'dealer'>('customer');
  const [username,setUsername] = useState('');
  const [password,setPassword] = useState('');
  const [signupName,setSignupName] = useState('');
  const [contactEmail,setContactEmail] = useState('');
  const [resetMode,setResetMode] = useState(false);
  const [recoveryPassword,setRecoveryPassword] = useState('');
  const [form,setForm] = useState<Partial<Profile>>(blank);
  const [submissions,setSubmissions] = useState<any[]>([]);
  const [purchases,setPurchases] = useState<any[]>([]);
  const [enquiries,setEnquiries] = useState<any[]>([]);
  const [documents,setDocuments] = useState<any[]>([]);
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const [listing,setListing] = useState({title:'',vehicle_type:'cars',stock_id:'',description:'',make:'',model:'',year:'',mileage:'',price:'',country:'',port:'',specifications:''});

  const loadAccount = useCallback(async (current: Session) => {
    if (!supabase) return;
    const {data,error} = await supabase.from('profiles').select('*').eq('id',current.user.id).single();
    if (error) { setMessage('Your account profile could not be loaded. Check that the portal database migration has been applied.'); return; }
    setProfile(data as Profile);
    setForm(data as Profile);
    const [s,p,e,d] = await Promise.all([
      supabase.from('dealer_submissions').select('*').order('created_at',{ascending:false}),
      supabase.from('purchases').select('*,shipping_events(*)').order('created_at',{ascending:false}),
      supabase.from('customer_enquiries').select('*').order('created_at',{ascending:false}),
      supabase.from('portal_documents').select('*').order('created_at',{ascending:false})
    ]);
    setSubmissions(s.data || []); setPurchases(p.data || []); setEnquiries(e.data || []); setDocuments(d.data || []);
  },[supabase]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({data}) => { if (active && data.session) { setSession(data.session); void loadAccount(data.session); } });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((event,next) => {
      if (event === 'PASSWORD_RECOVERY') setResetMode(true);
      if (!active) return;
      setSession(next);
      if (next) void loadAccount(next); else { setProfile(null); setSubmissions([]); setPurchases([]); setEnquiries([]); setDocuments([]); }
    });
    return () => { active=false; subscription.unsubscribe(); };
  },[supabase,loadAccount]);

  const completion = useMemo(() => {
    if (!profile) return 0;
    const required = profile.role === 'dealer'
      ? ['full_name','phone','whatsapp','country','city','address','dealer_business_name','dealer_owner_name']
      : ['full_name','phone','whatsapp','country','city','address'];
    return Math.round(required.filter((key) => String((form as any)[key] || '').trim()).length / required.length * 100);
  },[profile,form]);

  async function authenticate(e:React.FormEvent) {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const clean = username.trim().toLowerCase();
      if (mode === 'signup' && !/^[a-z0-9_]{3,24}$/.test(clean)) {
        setMessage('Username must be 3–24 characters and use only letters, numbers or underscores.');
        return;
      }
      if (mode === 'login' && !clean.includes('@') && !/^[a-z0-9_]{3,24}$/.test(clean)) {
        setMessage('Enter your verified email address or legacy username.');
        return;
      }
      if (password.length < 8) {
        setMessage('Use a password with at least 8 characters.');
        return;
      }

      if (mode === 'signup') {
        const email = contactEmail.trim().toLowerCase();
        if (!email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
          setMessage('Enter a valid email address. We will use it for verification and password recovery.');
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/login/`,
            data: { username: clean, role, full_name: signupName.trim(), contact_email: email }
          }
        });
        if (error) {
          const detail = error.message || 'Unknown Supabase signup error.';
          if (/duplicate key|profiles_username_key|already exists/i.test(detail)) {
            setMessage('That username is already taken. Please choose another username.');
          } else if (/email rate limit|sending confirmation email|smtp|email provider/i.test(detail)) {
            setMessage('Supabase could not send the verification email. Email delivery needs to be configured in Supabase Auth SMTP settings. No account confirmation has been completed.');
          } else {
            setMessage(`Registration failed: ${detail}`);
          }
          return;
        }
        if (data.session) {
          setSession(data.session);
          setMessage('Account created. Your session is active; your profile is loading.');
        } else if (data.user) {
          setMessage('Your account was created. Check your email and click the verification link before signing in. If no email arrives, the Supabase email sender needs configuration.');
        } else {
          setMessage('Supabase did not return an account. Please try again.');
        }
      } else {
        const identifier = username.trim();
        const { data, error } = identifier.includes('@')
          ? await supabase.auth.signInWithPassword({ email: identifier.toLowerCase(), password })
          : await supabase.auth.signInWithPassword({ email: usernameIdentity(clean), password });
        if (error) {
          setMessage(error.message || 'Login failed. Check your credentials and email verification status.');
          return;
        }
        if (data.session) {
          setSession(data.session);
          setMessage('Welcome back. Loading your portal profile…');
        } else {
          setMessage('Login did not create an active session. Verify your email and try again.');
        }
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unexpected network or authentication error.';
      setMessage(`Could not complete the request: ${detail}`);
    } finally {
      setBusy(false);
    }
  }

  async function requestPasswordReset() {
    if (!supabase || !username.includes('@')) { setMessage('Enter your registered email address first.'); return; }
    setBusy(true); const {error} = await supabase.auth.resetPasswordForEmail(username.trim().toLowerCase(), {redirectTo:`${window.location.origin}/login/`});
    setMessage(error ? error.message : 'If an account exists for this email, a password-reset link has been sent. Check your inbox.'); setBusy(false);
  }

  async function saveNewPassword(e:React.FormEvent) {
    e.preventDefault(); if (!supabase || recoveryPassword.length < 8) { setMessage('Choose a password with at least 8 characters.'); return; }
    setBusy(true); const {error} = await supabase.auth.updateUser({password:recoveryPassword});
    setMessage(error ? error.message : 'Password updated. You can continue to your portal.'); if (!error) setResetMode(false); setBusy(false);
  }

  async function upgradeLegacyEmail() {
    if (!supabase || !profile || !profile.email || !profile.email.includes('@')) { setMessage('Add a valid contact email to your profile first.'); return; }
    setBusy(true); const {error} = await supabase.auth.updateUser({email:profile.email.trim().toLowerCase()});
    setMessage(error ? error.message : 'A verification link has been sent to your email. Your account will use that verified address after confirmation.'); setBusy(false);
  }

  async function saveProfile(e:React.FormEvent) {
    e.preventDefault(); if (!supabase || !profile) return; setBusy(true); setMessage('');
    const fields = {
      full_name:form.full_name || '', email:form.email || '', phone:form.phone || '', whatsapp:form.whatsapp || '',
      country:form.country || '', city:form.city || '', address:form.address || '',
      preferred_contact:form.preferred_contact || 'email',
      dealer_business_name:form.dealer_business_name || '', dealer_owner_name:form.dealer_owner_name || '',
      dealer_website:form.dealer_website || '', dealer_registration_number:form.dealer_registration_number || ''
    };
    const {data,error} = await supabase.from('profiles').update(fields).eq('id',profile.id).select('*').single();
    if (error) setMessage(error.message); else {setProfile(data as Profile);setForm(data as Profile);setMessage('Profile saved.');}
    setBusy(false);
  }

  async function submitListing(e:React.FormEvent) {
    e.preventDefault(); if (!supabase || !profile) return; setBusy(true); setMessage('');
    const {error} = await supabase.from('dealer_submissions').insert({
      dealer_id:profile.id,title:listing.title,vehicle_type:listing.vehicle_type,status:'draft',
      stock_id:listing.stock_id || null,
      listing_data:{...listing, submitted_fields_complete:!!(listing.title && listing.make && listing.model && listing.year && listing.country)}
    });
    if (error) setMessage(error.message);
    else {setMessage('Listing saved as a draft. Review it and submit it for admin approval from your submissions list.');await loadAccount(session!);}
    setBusy(false);
  }

  async function uploadDocument(file:File, documentType:string) {
    if (!supabase || !profile) return;
    if (file.size > 50 * 1024 * 1024) { setMessage('File must be 50 MB or smaller.'); return; }
    if (!['application/pdf','image/jpeg','image/png','image/webp'].includes(file.type)) { setMessage('Upload a PDF, JPG, PNG or WEBP file.'); return; }
    setBusy(true); setMessage('Uploading private document…');
    const path = `${profile.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
    const {error:uploadError} = await supabase.storage.from('portal-private').upload(path,file,{contentType:file.type,upsert:false});
    if (uploadError) setMessage(uploadError.message);
    else { const {error} = await supabase.from('portal_documents').insert({owner_id:profile.id,document_type:documentType,storage_path:path,original_filename:file.name,mime_type:file.type,size_bytes:file.size}); setMessage(error?.message || 'Private document uploaded.'); if(session) await loadAccount(session); }
    setBusy(false);
  }

  async function sendForReview(id:string) {
    if (!supabase) return; setBusy(true);
    const {error} = await supabase.from('dealer_submissions').update({status:'pending_review'}).eq('id',id);
    setMessage(error ? error.message : 'Listing submitted for admin review.');
    if (session) await loadAccount(session); setBusy(false);
  }

  async function logout() { if (supabase) await supabase.auth.signOut(); setSession(null); setProfile(null); }

  if (!supabase) return <main className="min-h-[70vh] bg-[#F5FCFF] px-4 py-16"><div className="mx-auto max-w-2xl rounded-2xl border border-amber-300 bg-white p-8"><h1 className="text-2xl font-bold text-[#25254E]">Portal setup is not connected yet</h1><p className="mt-3 text-slate-600">The portal code is ready, but the free database project must be connected before accounts can be created. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel, then apply the SQL migration in the repository.</p></div></main>;

  if (resetMode) return <main className="min-h-[75vh] bg-[#F5FCFF] px-4 py-16"><form onSubmit={saveNewPassword} className="mx-auto max-w-md space-y-4 rounded-2xl border bg-white p-7 shadow-sm"><p className="text-sm font-bold uppercase tracking-widest text-[#17A650]">Universal Motors</p><h1 className="text-2xl font-extrabold text-[#25254E]">Set a new password</h1><label className={labelClass}>New password</label><input required minLength={8} type="password" autoComplete="new-password" className={inputClass} value={recoveryPassword} onChange={e=>setRecoveryPassword(e.target.value)}/><button disabled={busy} className="w-full rounded-lg bg-[#FAB619] p-3 font-bold text-[#25254E]">{busy?'Saving…':'Update password'}</button>{message&&<p role="status" className="text-sm text-slate-600">{message}</p>}</form></main>;

  if (!session || !profile) return (
    <main className="min-h-[calc(100vh-80px)] bg-[#F5FCFF] px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto grid max-w-6xl overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_24px_80px_rgba(37,37,78,.12)] lg:min-h-[650px] lg:grid-cols-[1.02fr_.98fr]">
        <section className="relative flex flex-col justify-between overflow-hidden bg-[#25254E] p-7 text-white sm:p-10 lg:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[42px] border-white/[.05]"/>
          <div className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full border-[52px] border-[#FAB619]/10"/>
          <div className="relative z-10">
            <a href="/" className="inline-flex items-center gap-3 text-white no-underline">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#FAB619] text-xl font-black text-[#25254E]">UM</span>
              <span><strong className="block text-lg font-extrabold tracking-wide">UNIVERSAL MOTORS</strong><span className="text-[10px] font-semibold tracking-[.24em] text-white/60">GLOBAL VEHICLE MARKETPLACE</span></span>
            </a>
            <div className="mt-16 max-w-lg sm:mt-20">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[.07] px-3 py-1.5 text-xs font-bold tracking-wide text-[#FAB619]"><span className="h-1.5 w-1.5 rounded-full bg-[#FAB619]"/> YOUR ACCOUNT. YOUR VEHICLES.</span>
              <h1 className="mt-6 text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl">Your journey with<br/><span className="text-[#FAB619]">Universal Motors</span><br/>starts here.</h1>
              <p className="mt-5 max-w-md text-base leading-7 text-white/70">A single place to manage enquiries, saved vehicles, purchases and shipping updates — whether you’re buying or dealing.</p>
            </div>
          </div>
          <div className="relative z-10 mt-14 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/[.06] p-4"><span className="text-xl text-[#FAB619]">♡</span><strong className="mt-2 block text-sm">Saved vehicles</strong><span className="mt-1 block text-xs leading-5 text-white/60">Keep interesting stock close at hand.</span></div>
            <div className="rounded-2xl border border-white/10 bg-white/[.06] p-4"><span className="text-xl text-[#FAB619]">↗</span><strong className="mt-2 block text-sm">Track your journey</strong><span className="mt-1 block text-xs leading-5 text-white/60">Follow enquiries and shipping progress.</span></div>
          </div>
          <p className="relative z-10 mt-8 text-xs text-white/40">© {new Date().getFullYear()} Universal Motors. All rights reserved.</p>
        </section>
        <section className="flex items-center justify-center p-5 sm:p-10 lg:p-12">
          <div className="w-full max-w-md">
            <div className="mb-8 flex items-center justify-between gap-3">
              <div><p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#17A650]">Account portal</p><h2 className="mt-2 text-3xl font-black tracking-tight text-[#25254E]">{mode==='signup'?'Create your account':'Welcome back'}</h2><p className="mt-2 text-sm leading-6 text-slate-500">{mode==='signup'?'Join Universal Motors as a customer or dealer.':'Sign in to continue to your personal workspace.'}</p></div>
              <a href="/" aria-label="Back to website" title="Back to website" className="shrink-0 rounded-full border border-slate-200 px-3 py-2 text-xs font-bold text-[#25254E] hover:bg-slate-50">← Site</a>
            </div>
            <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1.5">
              <button type="button" onClick={()=>{setMode('login');setMessage('');}} className={`rounded-lg px-3 py-3 text-sm font-bold transition ${mode==='login'?'bg-white text-[#25254E] shadow-sm':'text-slate-500 hover:text-[#25254E]'}`}>Log in</button>
              <button type="button" onClick={()=>{setMode('signup');setMessage('');}} className={`rounded-lg px-3 py-3 text-sm font-bold transition ${mode==='signup'?'bg-white text-[#25254E] shadow-sm':'text-slate-500 hover:text-[#25254E]'}`}>Create account</button>
            </div>
            <form onSubmit={authenticate} className="space-y-4">
              {mode==='signup' && <>
                <div><label className={labelClass}>I’m joining as</label><div className="grid grid-cols-2 gap-2"><button type="button" onClick={()=>setRole('customer')} className={`rounded-xl border px-3 py-3 text-sm font-bold ${role==='customer'?'border-[#FAB619] bg-[#FFF8E6] text-[#25254E] ring-1 ring-[#FAB619]':'border-slate-200 text-slate-500'}`}>Customer</button><button type="button" onClick={()=>setRole('dealer')} className={`rounded-xl border px-3 py-3 text-sm font-bold ${role==='dealer'?'border-[#FAB619] bg-[#FFF8E6] text-[#25254E] ring-1 ring-[#FAB619]':'border-slate-200 text-slate-500'}`}>Dealer</button></div></div>
                <div><label className={labelClass}>Full name</label><input required value={signupName} onChange={e=>setSignupName(e.target.value)} className={inputClass} placeholder="Your full name"/></div>
                <div><label className={labelClass}>Email address</label><input required type="email" value={contactEmail} onChange={e=>setContactEmail(e.target.value)} className={inputClass} placeholder="you@example.com"/><p className="mt-1.5 text-xs leading-5 text-slate-500">We’ll send a verification link and use this address for password recovery.</p></div>
              </>}
              <div><label className={labelClass}>{mode==='signup'?'Choose a unique username':'Email address or username'}</label><input required autoComplete="username" minLength={mode==='signup'?3:undefined} maxLength={mode==='signup'?24:254} pattern={mode==='signup'?'[A-Za-z0-9_]+':undefined} type="text" value={username} onChange={e=>setUsername(e.target.value)} className={inputClass} placeholder={mode==='signup'?'e.g. dealer_ahmed':'you@example.com'}/></div>
              <div><div className="mb-1 flex items-center justify-between"><label className={labelClass}>Password</label>{mode==='login'&&<span className="text-[11px] font-medium text-slate-400">Secure sign in</span>}</div><input required type="password" minLength={8} autoComplete={mode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} className={inputClass} placeholder="At least 8 characters"/>{mode==='signup'&&<p className="mt-1.5 text-xs text-slate-500">Use at least 8 characters.</p>}</div>
              <button disabled={busy} className="w-full rounded-xl bg-[#FAB619] px-5 py-3.5 text-sm font-extrabold text-[#25254E] shadow-sm transition hover:bg-[#f5ad08] disabled:cursor-wait disabled:opacity-60">{busy?'Please wait…':mode==='signup'?'Create my account':'Log in to my account'} <span aria-hidden="true">→</span></button>
            </form>
            {mode==='login' && <button type="button" onClick={requestPasswordReset} disabled={busy} className="mt-4 text-sm font-bold text-[#25254E] underline decoration-[#FAB619] decoration-2 underline-offset-4 disabled:opacity-50">Forgot password? Send recovery link</button>}
            {message && <p role="status" className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-6 text-slate-700">{message}</p>}
            <div className="mt-7 border-t border-slate-100 pt-5"><p className="text-xs leading-5 text-slate-500">{mode==='signup'?'Your email must be verified before you can sign in.':'New to Universal Motors?'} {mode==='login'?'Select “Create account” above to get started.':'A verification link will be sent to your email address.'} Existing legacy accounts can still use their username while they upgrade.</p><p className="mt-4 text-center text-xs text-slate-400">Need assistance? <a href="/contact-us/" className="font-bold text-[#25254E] underline underline-offset-2">Contact our team</a></p></div>
          </div>
        </section>
      </div>
    </main>
  );

  const set = (key:keyof Profile,value:string) => setForm(old=>({...old,[key]:value}));
  return <main className="min-h-screen bg-[#F5FCFF] px-4 py-8"><div className="mx-auto max-w-6xl"><header className="mb-7 flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm font-bold uppercase tracking-widest text-[#17A650]">Universal Motors</p><h1 className="text-3xl font-extrabold text-[#25254E]">My {profile.role==='dealer'?'Dealer':'Customer'} Dashboard</h1><p className="mt-1 text-sm text-slate-600">Signed in as @{profile.username}</p></div>{profile.role==='admin' && <a href="/portal/admin/" className="rounded-lg bg-[#FAB619] px-4 py-2 text-sm font-bold text-[#25254E]">Admin panel</a>}<button onClick={logout} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-[#25254E]">Log out</button></header>
    {completion<100 ? <section className="mb-6 rounded-2xl border border-[#FAB619] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-bold text-[#25254E]">Complete your profile</h2><p className="text-sm text-slate-600">Add your contact and account details to complete your portal profile.</p></div><strong className="text-xl text-[#25254E]">{completion}%</strong></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#17A650]" style={{width:`${completion}%`}}/></div></section> : <section className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-semibold text-green-800">Your profile is complete. You’re all set.</section>}
    <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]"><section className={cardClass}><h2 className="mb-4 text-xl font-bold text-[#25254E]">Profile information</h2>{session.user.email?.endsWith('@accounts.invalid') && <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4"><p className="text-sm text-amber-900">This is an older username-only account. Add your real email address below, save your profile, then verify it to enable email recovery.</p><button type="button" onClick={upgradeLegacyEmail} className="mt-3 rounded-lg bg-[#25254E] px-4 py-2 text-sm font-bold text-white">Verify email & upgrade account</button></div>}<form onSubmit={saveProfile} className="grid gap-4 sm:grid-cols-2">{[['full_name','Full name'],['phone','Phone'],['whatsapp','WhatsApp'],['email','Contact email'],['country','Country'],['city','City'],['address','Complete address']].map(([key,title])=><div key={key} className={key==='address'?'sm:col-span-2':''}><label className={labelClass}>{title}</label><input className={inputClass} value={String((form as any)[key]||'')} onChange={e=>set(key as keyof Profile,e.target.value)}/></div>)}<div><label className={labelClass}>Preferred contact</label><select className={inputClass} value={form.preferred_contact||'email'} onChange={e=>set('preferred_contact',e.target.value)}><option value="email">Email</option><option value="phone">Phone</option><option value="whatsapp">WhatsApp</option></select></div>{profile.role==='dealer' && <><div><label className={labelClass}>Business / dealership name</label><input className={inputClass} value={form.dealer_business_name||''} onChange={e=>set('dealer_business_name',e.target.value)}/></div><div><label className={labelClass}>Owner / authorised representative</label><input className={inputClass} value={form.dealer_owner_name||''} onChange={e=>set('dealer_owner_name',e.target.value)}/></div><div><label className={labelClass}>Business website</label><input className={inputClass} value={form.dealer_website||''} onChange={e=>set('dealer_website',e.target.value)}/></div><div><label className={labelClass}>Registration number</label><input className={inputClass} value={form.dealer_registration_number||''} onChange={e=>set('dealer_registration_number',e.target.value)}/></div></>}<button disabled={busy} className="rounded-lg bg-[#25254E] px-5 py-3 font-bold text-white sm:col-span-2">Save profile</button></form></section>
    <section className="space-y-5"><div className={cardClass}><h2 className="mb-3 text-xl font-bold text-[#25254E]">Account activity</h2><div className="grid grid-cols-2 gap-3 text-center"><div className="rounded-xl bg-slate-50 p-4"><strong className="block text-2xl text-[#25254E]">{enquiries.length}</strong><span className="text-xs text-slate-600">Enquiries</span></div><div className="rounded-xl bg-slate-50 p-4"><strong className="block text-2xl text-[#25254E]">{purchases.length}</strong><span className="text-xs text-slate-600">Purchases</span></div>{profile.role==='dealer'&&<div className="col-span-2 rounded-xl bg-slate-50 p-4"><strong className="block text-2xl text-[#25254E]">{submissions.length}</strong><span className="text-xs text-slate-600">Dealer submissions</span></div>}</div></div><div className={cardClass}><h2 className="mb-3 text-lg font-bold text-[#25254E]">Purchases & shipping</h2>{purchases.length===0?<p className="text-sm text-slate-500">No purchase records have been linked to your account yet.</p>:purchases.map(p=><div key={p.id} className="border-t py-3"><strong>{p.vehicle_title}</strong><p className="text-sm text-slate-600">Ref: {p.purchase_reference} · {p.shipping_status.replaceAll('_',' ')}</p>{(p.shipping_events||[]).map((ev:any)=><p key={ev.id} className="text-xs text-slate-500">{ev.status} · {ev.location} · {ev.details}</p>)}</div>)}</div><div className={cardClass}><h2 className="mb-3 text-lg font-bold text-[#25254E]">My enquiries</h2>{enquiries.length===0?<p className="text-sm text-slate-500">Your vehicle enquiries will appear here.</p>:enquiries.map(e=><div key={e.id} className="border-t py-3"><strong>{e.vehicle_title}</strong><p className="text-sm text-slate-600">{e.status} · {new Date(e.created_at).toLocaleDateString()}</p></div>)}</div></section></div>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-3 text-lg font-bold text-[#25254E]">Private documents</h2><p className="mb-3 text-sm text-slate-600">Upload verification or supporting documents. Files are stored in a private bucket and are not publicly accessible.</p><div className="flex flex-wrap items-center gap-3"><select id="portal-doc-type" className={inputClass}><option value="other">Other supporting document</option><option value="dealer_registration">Dealer registration</option><option value="ownership_proof">Proof of ownership</option><option value="authority_to_sell">Authority to sell</option><option value="inspection_report">Inspection report</option><option value="purchase_document">Purchase document</option></select><input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void uploadDocument(f,(document.getElementById('portal-doc-type') as HTMLSelectElement).value);e.currentTarget.value='';}} className="text-sm"/></div>{documents.length>0&&<ul className="mt-4 space-y-2">{documents.map(d=><li key={d.id} className="border-t pt-2 text-sm"><strong>{d.original_filename}</strong><span className="ml-2 text-xs text-slate-500">{d.document_type.replaceAll('_',' ')}</span></li>)}</ul>}</section>
    {profile.role==='dealer' && <section className="mt-6 grid gap-6 lg:grid-cols-2"><div className={cardClass}><h2 className="mb-4 text-xl font-bold text-[#25254E]">Submit vehicle / machinery stock</h2><form onSubmit={submitListing} className="grid gap-3 sm:grid-cols-2"><div className="sm:col-span-2"><label className={labelClass}>Listing title</label><input required className={inputClass} value={listing.title} onChange={e=>setListing({...listing,title:e.target.value})}/></div><div><label className={labelClass}>Vehicle type</label><select className={inputClass} value={listing.vehicle_type} onChange={e=>setListing({...listing,vehicle_type:e.target.value})}><option value="cars">Cars</option><option value="buses">Buses</option><option value="trucks">Trucks</option><option value="machinery">Machinery</option></select></div>{[['stock_id','Stock ID'],['make','Make'],['model','Model'],['year','Year'],['mileage','Mileage'],['price','Price'],['country','Stock country'],['port','Loading port']].map(([key,title])=><div key={key}><label className={labelClass}>{title}</label><input className={inputClass} value={(listing as any)[key]} onChange={e=>setListing({...listing,[key]:e.target.value})}/></div>)}<div className="sm:col-span-2"><label className={labelClass}>Description & specifications</label><textarea rows={4} className={inputClass} value={listing.specifications} onChange={e=>setListing({...listing,specifications:e.target.value})}/></div><button className="rounded-lg bg-[#FAB619] px-5 py-3 font-bold text-[#25254E] sm:col-span-2">Save listing draft</button></form><p className="mt-3 text-xs text-slate-500">Drafts are private. Admin approval is required before a listing can be published. Upload fields for ownership proof, authority to sell, inspection report and photos will be enabled when private storage is connected.</p></div><div className={cardClass}><h2 className="mb-4 text-xl font-bold text-[#25254E]">My stock submissions</h2>{submissions.length===0?<p className="text-sm text-slate-500">No stock submissions yet.</p>:submissions.map(s=><div key={s.id} className="border-t py-3"><div className="flex items-start justify-between gap-2"><strong>{s.title}</strong><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-bold">{s.status.replaceAll('_',' ')}</span></div>{s.admin_note&&<p className="mt-1 text-sm text-amber-700">Admin: {s.admin_note}</p>}{['draft','changes_required'].includes(s.status)&&<button disabled={busy} onClick={()=>sendForReview(s.id)} className="mt-2 rounded-lg bg-[#25254E] px-3 py-2 text-xs font-bold text-white">Submit for review</button>}</div>)}</div></section>}
    {message&&<p role="status" className="mt-5 rounded-lg bg-white p-3 text-sm text-slate-700">{message}</p>}</div></main>;
}
