'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { Session } from '@supabase/supabase-js';
import { portalSupabase, usernameIdentity } from '@/lib/portalSupabase';
import { VEHICLES } from '@/data/vehicles';
import { BRANDS, DRIVETRAIN, FUEL, STEERING, COLOURS } from '@/data/taxonomy';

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

const STOCK_COUNTRY_OPTIONS = [
  ['china','China'],['germany','Germany'],['japan','Japan'],['singapore','Singapore'],
  ['south-korea','South Korea'],['thailand','Thailand'],['uae','United Arab Emirates'],
  ['uk','United Kingdom'],['usa','United States']
] as const;
const LOADING_PORTS: Record<string,string[]> = {
  china:['Shanghai','Ningbo','Shenzhen','Guangzhou','Qingdao','Tianjin','Xiamen'],
  germany:['Bremerhaven','Hamburg'],
  japan:['Yokohama','Nagoya','Osaka','Kobe','Kawasaki','Moji','Hakata'],
  singapore:['Port of Singapore'],
  'south-korea':['Busan','Incheon','Pyeongtaek-Dangjin','Ulsan'],
  thailand:['Laem Chabang','Bangkok'],
  uae:['Jebel Ali','Khalifa Port'],
  uk:['Southampton','Felixstowe','London Gateway','Liverpool','Bristol'],
  usa:['Los Angeles','Long Beach','New York / New Jersey','Houston','Savannah','Baltimore','Tacoma']
};
const cleanPlainText = (value:string) => value
  .replace(/<[^>]*>/g,'')
  .replace(/[<>]/g,'')
  .replace(/[\u{1F000}-\u{1FAFF}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{20E3}]/gu,'')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'')
  .replace(/\r\n?/g,'\n')
  .slice(0,12000);
const displayMake = (make:string) => BRANDS[make]?.name || make.split('-').map(x=>x.charAt(0).toUpperCase()+x.slice(1)).join(' ');


export default function PortalClient() {
  const supabase = portalSupabase();
  const pathname = usePathname();
  const router = useRouter();
  const normalizedPath = pathname?.replace(/\/+$/, '') || '/';
  const [authReady,setAuthReady] = useState(false);
  const [session,setSession] = useState<Session|null>(null);
  const [profile,setProfile] = useState<Profile|null>(null);
  const [profileError,setProfileError] = useState('');
  const [profileLoading,setProfileLoading] = useState(false);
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
  const [savedVehicles,setSavedVehicles] = useState<any[]>([]);
  const [savedVehicleDraft,setSavedVehicleDraft] = useState({stock_id:'',vehicle_title:'',vehicle_url:''});
  const [enquiryDraft,setEnquiryDraft] = useState({stock_id:'',vehicle_title:'',message:''});
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const [activeSection,setActiveSection] = useState('overview');
  const [listing,setListing] = useState({title:'',vehicle_type:'cars',stock_id:'',description:'',make:'',model:'',year:'',mileage:'',price:'',country:'',port:'',specifications:'',images:[] as {path:string;name:string;previewUrl?:string}[],model_code:'',engine_size:'',engine_number:'',body_type:'',body_length:'',dimension:'',drivetrain:'',chassis_number:'',steering_type:'',fuel:'',doors:'',seats:'',colour:''});
  const descriptionRef = useRef<HTMLTextAreaElement|null>(null);
  const makeOptions = useMemo(() => Array.from(new Set(VEHICLES.filter(v=>v.type===listing.vehicle_type && Boolean(BRANDS[v.brand])).map(v=>v.brand))).sort((a,b)=>displayMake(a).localeCompare(displayMake(b))),[listing.vehicle_type]);
  const modelOptions = useMemo(() => Array.from(new Map(VEHICLES.filter(v=>v.brand===listing.make && v.type===listing.vehicle_type).map(v=>[v.model,v.modelName])).entries()).map(([value,label])=>({value,label})).sort((a,b)=>a.label.localeCompare(b.label)),[listing.make,listing.vehicle_type]);
  const bodyTypeOptions = useMemo(() => Array.from(new Set(VEHICLES.filter(v=>v.brand===listing.make && v.model===listing.model && v.type===listing.vehicle_type).map(v=>v.body))).sort(),[listing.make,listing.model,listing.vehicle_type]);
  const yearOptions = useMemo(() => Array.from({length:new Date().getFullYear()-1989},(_,i)=>String(new Date().getFullYear()-i)),[]);
  const accountLoadSequence = useRef(0);

  useEffect(() => {
    const onSavedSyncError = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      setMessage('Vehicle was not saved to your account: ' + (detail || 'Unknown database error.'));
    };
    window.addEventListener('um:saved-sync-error', onSavedSyncError);
    return () => window.removeEventListener('um:saved-sync-error', onSavedSyncError);
  }, []);

  const loadAccount = useCallback(async (current: Session) => {
    if (!supabase) return;
    const requestId = ++accountLoadSequence.current;
    setProfileLoading(true);
    setProfileError('');

    const {data,error} = await supabase.from('profiles').select('*').eq('id',current.user.id).maybeSingle();
    if (requestId !== accountLoadSequence.current) return;
    if (error) {
      const detail = `Profile query failed (${error.code || 'unknown'}): ${error.message}${error.hint ? ` Hint: ${error.hint}` : ''}`;
      setProfileError(detail);
      setMessage(detail);
      setProfileLoading(false);
      return;
    }
    if (!data) {
      const detail = 'No profiles row exists for this authenticated user. Existing account data has not been changed. Please retry or contact support.';
      setProfileError(detail);
      setMessage(detail);
      setProfileLoading(false);
      return;
    }

    // Only hydrate the form from a confirmed database row. Never replace saved
    // account collections with empty arrays when an individual query fails.
    setProfile(data as Profile);
    setForm(data as Profile);

    // Import legacy browser favourites once per account. Re-running this on
    // every dashboard refresh would re-create a vehicle immediately after the
    // customer removes it from their account.
    let savedMigrationError = '';
    const migrationKey = `um_saved_migrated_${current.user.id}`;
    try {
      if (localStorage.getItem(migrationKey) !== '1') {
        const rawSaved = localStorage.getItem('um_saved') || '[]';
        const localItems = JSON.parse(rawSaved);
        const rows = Array.isArray(localItems)
          ? localItems
              .filter((item: any) => item && item.id && item.name)
              .map((item: any) => ({
                customer_id: current.user.id,
                stock_id: String(item.id),
                vehicle_title: String(item.name),
                vehicle_url: String(item.url || '')
              }))
          : [];
        if (rows.length) {
          const { error: migrationError } = await supabase
            .from('customer_saved_vehicles')
            .upsert(rows, { onConflict: 'customer_id,stock_id' });
          if (migrationError) savedMigrationError = migrationError.message;
          else localStorage.setItem(migrationKey, '1');
        } else {
          localStorage.setItem(migrationKey, '1');
        }
      }
    } catch (migrationError) {
      savedMigrationError = migrationError instanceof Error ? migrationError.message : 'Could not read browser-saved vehicles.';
    }
    const [s,p,e,d,v] = await Promise.all([
      supabase.from('dealer_submissions').select('*').eq('dealer_id',current.user.id).order('created_at',{ascending:false}),
      supabase.from('purchases').select('*,shipping_events(*)').eq('customer_id',current.user.id).order('created_at',{ascending:false}),
      supabase.from('customer_enquiries').select('*').eq('customer_id',current.user.id).order('created_at',{ascending:false}),
      supabase.from('portal_documents').select('*').eq('owner_id',current.user.id).order('created_at',{ascending:false}),
      supabase.from('customer_saved_vehicles').select('*').eq('customer_id',current.user.id).order('created_at',{ascending:false})
    ]);
    let enquirySyncError='';
    if (!e.error && profile?.role === 'customer' && e.data?.length) {
      const syncResults=await Promise.all(e.data.map(async (item:any) => {
        try {
          const response=await fetch('/api/portal/enquiry-sync',{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+current.access_token},body:JSON.stringify({enquiryId:item.id})});
          const result=await response.json();
          return response.ok && result.ok ? '' : (result.error || 'Owner Console sync failed.');
        } catch { return 'Owner Console sync request failed.'; }
      }));
      enquirySyncError=syncResults.find(Boolean)||'';
    }
    if (requestId !== accountLoadSequence.current) return;

    const failures: string[] = savedMigrationError ? [`saved vehicle sync: ${savedMigrationError}`] : [];
    if (enquirySyncError) failures.push(`Owner Console enquiry sync: ${enquirySyncError}`);
    if (!s.error) setSubmissions(s.data || []); else failures.push(`submissions: ${s.error.message}`);
    if (!p.error) setPurchases(p.data || []); else failures.push(`purchases: ${p.error.message}`);
    if (!e.error) setEnquiries(e.data || []); else failures.push(`enquiries: ${e.error.message}`);
    if (!d.error) setDocuments(d.data || []); else failures.push(`documents: ${d.error.message}`);
    if (!v.error) setSavedVehicles(v.data || []); else failures.push(`saved vehicles: ${v.error.message}`);
    if (failures.length) setMessage('Some account records could not be refreshed; previously loaded records have been kept. '+failures.join(' | '));
    setProfileLoading(false);
  },[supabase]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const {data:{subscription}} = supabase.auth.onAuthStateChange((event,next) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') setResetMode(true);
      setAuthReady(true);
      setSession(next);
      if (next && ['INITIAL_SESSION','SIGNED_IN','USER_UPDATED'].includes(event)) {
        void loadAccount(next);
      } else if (!next) {
        accountLoadSequence.current += 1;
        setProfile(null); setProfileError(''); setProfileLoading(false);
        setSubmissions([]); setPurchases([]); setEnquiries([]); setDocuments([]); setSavedVehicles([]);
      }
    });
    return () => { active=false; subscription.unsubscribe(); };
  },[supabase,loadAccount]);

  useEffect(() => {
    if (!authReady || !supabase || resetMode) return;
    if (session && normalizedPath === '/login') router.replace('/my-account/');
    else if (!session && normalizedPath === '/my-account') router.replace('/login/');
  },[authReady,supabase,session,normalizedPath,router,resetMode]);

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
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          setMessage('Enter a valid email address. We will use it for account contact and password recovery.');
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: 'https://universal-motors-site-2.vercel.app/login/',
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
          router.replace('/my-account/');
          setMessage('Account created. Your session is active; your profile is loading.');
        } else if (data.user) {
          setMessage('Account created, but Supabase did not return an active session. Check that Email > Confirm email is turned off in Supabase Auth settings, then try signing in.');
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
          router.replace('/my-account/');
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
    setBusy(true); const {error} = await supabase.auth.resetPasswordForEmail(username.trim().toLowerCase(), {redirectTo:'https://universal-motors-site-2.vercel.app/login/'});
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

  async function addSavedVehicle(e:React.FormEvent) {
    e.preventDefault(); if (!supabase || !profile || profile.role !== 'customer') return;
    const stockId=savedVehicleDraft.stock_id.trim(); const title=savedVehicleDraft.vehicle_title.trim();
    if(!stockId || !title){setMessage('Enter the stock ID and vehicle title.');return;}
    setBusy(true);setMessage('');
    const {error}=await supabase.from('customer_saved_vehicles').insert({customer_id:profile.id,stock_id:stockId,vehicle_title:title,vehicle_url:savedVehicleDraft.vehicle_url.trim()});
    if(error)setMessage(error.code==='23505'?'This vehicle is already in your saved list.':error.message);
    else {setSavedVehicleDraft({stock_id:'',vehicle_title:'',vehicle_url:''});setMessage('Vehicle added to your saved list.');if(session)await loadAccount(session);}
    setBusy(false);
  }

  async function removeSavedVehicle(id:string) {
    if (!supabase || !profile || busy) return;
    const target = savedVehicles.find((vehicle) => vehicle.id === id);
    if (!target) { setMessage('This saved vehicle is no longer in the current list. Refresh your account and try again.'); return; }
    setBusy(true);
    setMessage('');
    const { data, error } = await supabase
      .from('customer_saved_vehicles')
      .delete()
      .eq('id', id)
      .eq('customer_id', profile.id)
      .select('id');
    if (error) {
      setMessage('Vehicle could not be removed: ' + error.message);
      setBusy(false);
      return;
    }
    if (!data?.length) {
      setMessage('No saved vehicle was deleted. Refresh the page and check your account permissions.');
      setBusy(false);
      return;
    }
    // Keep the legacy browser favourites in sync so the one-time import or
    // Saved Vehicles panel cannot bring this deleted vehicle back.
    try {
      const raw = localStorage.getItem('um_saved') || '[]';
      const items = JSON.parse(raw);
      if (Array.isArray(items)) {
        const remaining = items.filter((item: any) => String(item?.id) !== String(target.stock_id));
        localStorage.setItem('um_saved', JSON.stringify(remaining));
        window.dispatchEvent(new StorageEvent('storage', { key: 'um_saved', newValue: JSON.stringify(remaining) }));
      }
    } catch { /* The database deletion remains authoritative. */ }
    setSavedVehicles((current) => current.filter((vehicle) => vehicle.id !== id));
    setMessage('Vehicle removed from your saved list.');
    setBusy(false);
  }

  async function createEnquiry(e:React.FormEvent) {
    e.preventDefault();if(!supabase||!profile||profile.role!=='customer')return;
    if(!enquiryDraft.vehicle_title.trim()){setMessage('Enter the vehicle title for your enquiry.');return;}
    setBusy(true);setMessage('');
    const {data:created,error}=await supabase.from('customer_enquiries').insert({customer_id:profile.id,stock_id:enquiryDraft.stock_id.trim()||null,vehicle_title:enquiryDraft.vehicle_title.trim(),message:enquiryDraft.message.trim()}).select('id').single();
    if(error)setMessage('Your enquiry was not submitted: '+error.message);
    else {
      let adminSyncError='';
      if(session?.access_token) {
        try {
          const response=await fetch('/api/portal/enquiry-sync',{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+session.access_token},body:JSON.stringify({enquiryId:created.id})});
          const result=await response.json();
          if(!response.ok||!result.ok)adminSyncError=result.error||'Owner Console sync failed.';
        } catch(syncError) { adminSyncError=syncError instanceof Error?syncError.message:'Owner Console sync failed.'; }
      } else adminSyncError='Your login session is unavailable for Owner Console sync.';
      setEnquiryDraft({stock_id:'',vehicle_title:'',message:''});
      setMessage(adminSyncError?'Enquiry saved in your account, but Owner Console sync failed: '+adminSyncError:'Enquiry submitted and synced to the Owner Console.');
      if(session)await loadAccount(session);
    }
    setBusy(false);
  }

  async function saveProfile(e:React.FormEvent) {
    e.preventDefault(); if (!supabase || !profile) return; setBusy(true); setMessage('');
    // Preserve every existing non-empty database value if the client form has
    // not hydrated a field. This prevents stale/partial UI state from blanking
    // profile columns during a save. Customer saves never touch dealer columns.
    const keep = (key:keyof Profile, fallback='') => {
      const value = form[key];
      if (value === undefined || value === null || String(value).trim() === '') {
        const existing = profile[key];
        return existing === undefined || existing === null ? fallback : existing;
      }
      return value;
    };
    const fields: Record<string, any> = {
      full_name:keep('full_name'), email:keep('email'), phone:keep('phone'), whatsapp:keep('whatsapp'),
      country:keep('country'), city:keep('city'), address:keep('address'),
      preferred_contact:keep('preferred_contact','email')
    };
    if (profile.role === 'dealer') {
      Object.assign(fields, {
        dealer_business_name:keep('dealer_business_name'), dealer_owner_name:keep('dealer_owner_name'),
        dealer_website:keep('dealer_website'), dealer_registration_number:keep('dealer_registration_number')
      });
    }
    const {data,error} = await supabase.from('profiles').update(fields).eq('id',profile.id).select('*').single();
    if (error) setMessage('Profile was not changed: '+error.message);
    else if (!data) setMessage('Profile update returned no saved record. Your existing profile was left unchanged.');
    else {setProfile(data as Profile);setForm(data as Profile);setMessage('Profile saved securely.');}
    setBusy(false);
  }

  function applyDescriptionFormat(kind:'bold'|'heading'|'bullet'|'number'|'divider') {
    const element=descriptionRef.current;
    const current=listing.specifications;
    const start=element?.selectionStart ?? current.length;
    const end=element?.selectionEnd ?? current.length;
    const selected=current.slice(start,end) || (kind==='heading'?'SECTION TITLE':'Specification detail');
    let replacement='';
    if(kind==='bold') replacement='**'+selected+'**';
    if(kind==='heading') replacement=selected.toUpperCase();
    if(kind==='bullet') replacement=selected.split('\n').map(line=>line.trim()?'• '+line.trim():'').join('\n');
    if(kind==='number') replacement=selected.split('\n').map((line,index)=>line.trim()?(index+1)+'. '+line.trim():'').join('\n');
    if(kind==='divider') replacement='\n------------------------------\n';
    const next=cleanPlainText(current.slice(0,start)+replacement+current.slice(end));
    setListing(previous=>({...previous,description:next,specifications:next}));
    requestAnimationFrame(()=>{if(element){element.focus();const position=Math.min(start+replacement.length,next.length);element.setSelectionRange(position,position);}});
  }

  async function uploadListingImages(files:File[]) {
    if (!supabase || !profile || !files.length) return;
    const remaining=40-listing.images.length;
    if (remaining<=0) { setMessage('You can add up to 40 vehicle images per listing.'); return; }
    const selected=files.slice(0,remaining);
    if (files.length>remaining) setMessage('Only the first '+remaining+' images were selected because the maximum is 40.');
    setBusy(true);
    let uploaded=0;
    for (const file of selected) {
      if (!['image/jpeg','image/png','image/webp'].includes(file.type)) { setMessage(file.name+': use JPG, PNG or WEBP images only.'); continue; }
      if (file.size>8*1024*1024) { setMessage(file.name+': each image must be 8 MB or smaller.'); continue; }
      const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'_').slice(-100);
      const path=profile.id+'/dealer-stock/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'-'+safeName;
      const {error}=await supabase.storage.from('portal-private').upload(path,file,{contentType:file.type,upsert:false});
      if (error) { setMessage('Could not upload '+file.name+': '+error.message); continue; }
      const {data:signed}=await supabase.storage.from('portal-private').createSignedUrl(path,3600);
      setListing(previous=>({...previous,images:[...previous.images,{path,name:file.name,previewUrl:signed?.signedUrl}]}));
      uploaded++;
    }
    if (uploaded) setMessage(uploaded+' vehicle image'+(uploaded===1?'':'s')+' uploaded securely.');
    setBusy(false);
  }

  async function removeListingImage(path:string) {
    if (!supabase || busy) return;
    setBusy(true);
    const {error}=await supabase.storage.from('portal-private').remove([path]);
    if (error) setMessage('Image could not be removed: '+error.message);
    else { setListing(previous=>({...previous,images:previous.images.filter(image=>image.path!==path)})); setMessage('Vehicle image removed.'); }
    setBusy(false);
  }

  async function submitListing(e:React.FormEvent) {
    e.preventDefault(); if (!supabase || !profile || busy) return;
    setBusy(true); setMessage('');
    const description=cleanPlainText(listing.specifications).trim();
    const payload={...listing,stock_id:null,description,specifications:description,
      mileage:listing.mileage.replace(/[^\d,]/g,''),price:listing.price.replace(/[^\d,]/g,''),
      images:listing.images.map(({path,name})=>({path,name})),
      submitted_fields_complete:!!(listing.title.trim()&&listing.make&&listing.model&&listing.year&&listing.mileage&&listing.price&&listing.country&&listing.port)};
    const {error} = await supabase.from('dealer_submissions').insert({
      dealer_id:profile.id,title:listing.title.trim(),vehicle_type:listing.vehicle_type,status:'draft',
      stock_id:null,listing_data:payload
    });
    if (error) setMessage('Draft could not be saved: '+error.message);
    else {
      setMessage('Listing draft saved. Its Stock ID will be assigned by Universal Motors administration.');
      setListing({title:'',vehicle_type:'cars',stock_id:'',description:'',make:'',model:'',year:'',mileage:'',price:'',country:'',port:'',specifications:'',images:[],model_code:'',engine_size:'',engine_number:'',body_type:'',body_length:'',dimension:'',drivetrain:'',chassis_number:'',steering_type:'',fuel:'',doors:'',seats:'',colour:''});
      if(session) await loadAccount(session);
    }
    setBusy(false);
  }

  async function openPrivateDocument(path:string) {
    if (!supabase) return;
    const {data,error} = await supabase.storage.from('portal-private').createSignedUrl(path,300);
    if (error) setMessage('Could not open document: ' + error.message);
    else if (data?.signedUrl) window.open(data.signedUrl,'_blank','noopener,noreferrer');
    else setMessage('A secure document link could not be created.');
  }

  async function uploadDocument(file:File, documentType:string, submissionId?:string) {
    if (!supabase || !profile) return;
    if (file.size > 50 * 1024 * 1024) { setMessage('File must be 50 MB or smaller.'); return; }
    if (!['application/pdf','image/jpeg','image/png','image/webp'].includes(file.type)) { setMessage('Upload a PDF, JPG, PNG or WEBP file.'); return; }
    setBusy(true); setMessage('Uploading private document…');
    const path = `${profile.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
    const {error:uploadError} = await supabase.storage.from('portal-private').upload(path,file,{contentType:file.type,upsert:false});
    if (uploadError) setMessage(uploadError.message);
    else { const {error} = await supabase.from('portal_documents').insert({owner_id:profile.id,submission_id:submissionId||null,document_type:documentType,storage_path:path,original_filename:file.name,mime_type:file.type,size_bytes:file.size}); setMessage(error?.message || 'Private document uploaded.'); if(session) await loadAccount(session); }
    setBusy(false);
  }

  async function sendForReview(id:string) {
    if (!supabase) return; setBusy(true);
    const {error} = await supabase.from('dealer_submissions').update({status:'pending_review'}).eq('id',id);
    setMessage(error ? error.message : 'Listing submitted for admin review.');
    if (session) await loadAccount(session); setBusy(false);
  }

  async function logout() { if (!supabase) return; await supabase.auth.signOut(); router.replace('/login/'); }

  if (!supabase) return <main className="min-h-[70vh] bg-[#F5FCFF] px-4 py-16"><div className="mx-auto max-w-2xl rounded-2xl border border-amber-300 bg-white p-8"><h1 className="text-2xl font-bold text-[#25254E]">Portal setup is not connected yet</h1><p className="mt-3 text-slate-600">The portal code is ready, but the free database project must be connected before accounts can be created. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel, then apply the SQL migration in the repository.</p></div></main>;

  if (resetMode) return <main className="min-h-[75vh] bg-[#F5FCFF] px-4 py-16"><form onSubmit={saveNewPassword} className="mx-auto max-w-md space-y-4 rounded-2xl border bg-white p-7 shadow-sm"><p className="text-sm font-bold uppercase tracking-widest text-[#17A650]">Universal Motors</p><h1 className="text-2xl font-extrabold text-[#25254E]">Set a new password</h1><label className={labelClass}>New password</label><input required minLength={8} type="password" autoComplete="new-password" className={inputClass} value={recoveryPassword} onChange={e=>setRecoveryPassword(e.target.value)}/><button disabled={busy} className="w-full rounded-lg bg-[#FAB619] p-3 font-bold text-[#25254E]">{busy?'Saving…':'Update password'}</button>{message&&<p role="status" className="text-sm text-slate-600">{message}</p>}</form></main>;

  if (!authReady || (session && normalizedPath === '/login') || (!session && normalizedPath === '/my-account')) return <main className="portal-loading" aria-live="polite"><div className="portal-loading-card"><span className="portal-loading-mark">M</span><p>{session ? 'Opening your secure account…' : 'Securing your session…'}</p></div></main>;

  if (session && !profile && profileLoading) return <main className="portal-loading" aria-live="polite"><div className="portal-loading-card"><span className="portal-loading-mark">M</span><p>Loading your account workspace…</p></div></main>;

  if (session && !profile) return (
    <main className="min-h-[70vh] bg-[#F5FCFF] px-4 py-16">
      <section className="mx-auto max-w-xl rounded-2xl border border-amber-300 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-[#25254E]">We couldn’t load your account profile</h1>
        <p className="mt-3 text-sm leading-6 text-slate-700">{profileError || message || 'Your login is active, but the profile is not available yet.'}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={() => void loadAccount(session)} className="rounded-lg bg-[#FAB619] px-5 py-3 font-bold text-[#25254E]">Retry profile loading</button>
          <button type="button" onClick={logout} className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-[#25254E]">Log out</button>
        </div>
      </section>
    </main>
  );

  if (!session) return (
    <main className="um-login-page">
      <div className="um-login-layout">
        <aside className="um-login-aside">
          <a href="/" className="um-login-brand"><img src="/logo.png" alt="Universal Motors logo" className="um-login-logo"/><span><strong>UNIVERSAL MOTORS</strong><small>GLOBAL VEHICLE MARKETPLACE</small></span></a>
          <div className="um-login-intro">
            <span className="um-login-kicker">YOUR ACCOUNT. YOUR VEHICLES.</span>
            <h1>Your journey with <em>Universal Motors</em> starts here.</h1>
            <p>Manage enquiries, saved vehicles, purchases and shipping updates from one secure account.</p>
          </div>
          <div className="um-login-benefits">
            <div><span className="um-login-benefit-icon">♡</span><span><strong>Saved vehicles</strong><small>Keep the vehicles you love close at hand.</small></span></div>
            <div><span className="um-login-benefit-icon">↗</span><span><strong>Track your journey</strong><small>Follow enquiries and shipping progress.</small></span></div>
          </div>
          <small className="um-login-copyright">© {new Date().getFullYear()} Universal Motors. All rights reserved.</small>
        </aside>
        <section className="um-login-main">
          <div className="um-login-form-wrap">
            <div className="um-login-heading">
              <div><span className="um-login-eyebrow">ACCOUNT PORTAL</span><h2>{mode==='signup'?'Create your account':'Welcome back'}</h2><p>{mode==='signup'?'Join Universal Motors as a customer or dealer.':'Sign in to continue to your personal workspace.'}</p></div>
              <a href="/" className="um-login-back">← Back to site</a>
            </div>
            <div className="um-login-tabs">
              <button type="button" onClick={()=>{setMode('login');setMessage('');}} className={mode==='login'?'is-active':''}>Log in</button>
              <button type="button" onClick={()=>{setMode('signup');setMessage('');}} className={mode==='signup'?'is-active':''}>Create account</button>
            </div>
            <form onSubmit={authenticate} className="um-login-form">
              {mode==='signup' && <>
                <div className="um-login-field"><label>I’m joining as</label><div className="um-login-role"><button type="button" onClick={()=>setRole('customer')} className={role==='customer'?'is-selected':''}>Customer</button><button type="button" onClick={()=>setRole('dealer')} className={role==='dealer'?'is-selected':''}>Dealer</button></div></div>
                <div className="um-login-field"><label>Full name</label><input required value={signupName} onChange={e=>setSignupName(e.target.value)} placeholder="Your full name"/></div>
                <div className="um-login-field"><label>Email address</label><input required type="email" value={contactEmail} onChange={e=>setContactEmail(e.target.value)} placeholder="you@example.com"/><small>We’ll use this address for account contact and password recovery.</small></div>
              </>}
              <div className="um-login-field"><label>{mode==='signup'?'Choose a unique username':'Email address or username'}</label><input required autoComplete="username" minLength={mode==='signup'?3:undefined} maxLength={mode==='signup'?24:254} pattern={mode==='signup'?'[A-Za-z0-9_]+':undefined} type="text" value={username} onChange={e=>setUsername(e.target.value)} placeholder={mode==='signup'?'e.g. dealer_ahmed':'you@example.com'}/></div>
              <div className="um-login-field"><div className="um-login-label-row"><label>Password</label>{mode==='login'&&<small>Secure sign in</small>}</div><input required type="password" minLength={8} autoComplete={mode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/>{mode==='signup'&&<small>Use at least 8 characters.</small>}</div>
              <button disabled={busy} className="um-login-submit">{busy?'Please wait…':mode==='signup'?'Create my account':'Log in to my account'} <span>→</span></button>
            </form>
            {mode==='login' && <button type="button" onClick={requestPasswordReset} disabled={busy} className="um-login-forgot">Forgot password? Send recovery link</button>}
            {message && <p role="status" className="um-login-message">{message}</p>}
            <div className="um-login-footer"><p>{mode==='signup'?'Your account will be ready to use after signup. Keep your email address up to date for account recovery.':'New to Universal Motors? Select “Create account” above to get started. Existing legacy accounts can still use their username while they upgrade.'}</p><p>Need assistance? <a href="/contact-us/">Contact our team</a></p></div>
          </div>
        </section>
      </div>
    </main>
  );

  if (!profile) return null;

  const set = (key:keyof Profile,value:string) => setForm(old=>({...old,[key]:value}));
  return <main className="portal-dashboard min-h-screen bg-[#F3F6FB] px-4 py-6 md:px-6 md:py-9" data-active={activeSection}><div className="mx-auto max-w-[1440px]">
    <header className="portal-topbar">
      <a href="/" className="portal-brand"><img src="/logo.png" alt="" /><span><strong>UNIVERSAL MOTORS</strong><small>DEALER & CUSTOMER PORTAL</small></span></a>
      <div className="portal-topbar-user"><span className="portal-online"><i/> Account active</span><span className="portal-topbar-name">{profile.full_name||profile.username}</span><button onClick={logout} className="portal-logout">Log out <span>↗</span></button></div>
    </header>
    <section className="portal-welcome">
      <div className="portal-welcome-copy"><span className="portal-eyebrow">YOUR UNIVERSAL MOTORS ACCOUNT</span><h1>{profile.role==='dealer' ? 'Welcome to your dealer workspace' : 'Welcome to your account'}</h1><p>Good to have you back, {profile.full_name||profile.username}. Manage your {profile.role==='dealer'?'dealership, stock submissions and business documents':'saved vehicles, enquiries and purchases'} from one place.</p><span className="portal-username">@{profile.username} <b>·</b> {profile.role==='dealer'?'Verified workspace access':'Customer account'}</span></div>
      <div className="portal-welcome-art"><span className="portal-art-ring"/><span className="portal-art-mark">M</span><small>MOVE WITH CONFIDENCE</small></div>
    </section>
    <section className="portal-stat-grid" aria-label="Account summary">
      <article className="portal-stat-card"><span className="portal-stat-icon">✉</span><div><small>TOTAL ENQUIRIES</small><strong>{enquiries.length}</strong><span>Vehicle conversations</span></div></article>
      <article className="portal-stat-card"><span className="portal-stat-icon">▤</span><div><small>ACTIVE PURCHASES</small><strong>{purchases.length}</strong><span>Orders & shipping</span></div></article>
      {profile.role==='dealer' && <article className="portal-stat-card"><span className="portal-stat-icon">▣</span><div><small>STOCK SUBMISSIONS</small><strong>{submissions.length}</strong><span>Dealer listings</span></div></article>}
    </section>
    <div className="portal-layout">
      <nav className="portal-sidebar" aria-label="Account navigation">
        <p className="portal-sidebar-label">YOUR WORKSPACE</p>
        {[
          {id:"overview",label:"Overview",icon:"▦"},
          {id:"profile",label:"My profile",icon:"◉"},
          {id:"enquiries",label:"Enquiries",icon:"✉"},
          {id:"purchases",label:"Purchases & shipping",icon:"▤"},
          ...(profile.role==="customer" ? [{id:"saved",label:"Saved vehicles",icon:"♡"}] : []),
          {id:"documents",label:"Private documents",icon:"▣"},
          ...(profile.role==="dealer" ? [{id:"stock",label:"Stock & listings",icon:"＋"}] : [])
        ].map(item=><button key={item.id} type="button" onClick={()=>setActiveSection(item.id)} className={"portal-nav-item"+(activeSection===item.id?" is-active":"")} aria-current={activeSection===item.id?"page":undefined}><span className="portal-nav-icon">{item.icon}</span><span>{item.label}</span></button>)}
        <div className="portal-sidebar-help"><span className="portal-help-dot"/><strong>Need assistance?</strong><a href="/contact-us/">Contact our team →</a></div>
      </nav>
      <div className="portal-content">
<div className="portal-page-heading"><div><span>ACCOUNT CENTRE <b>/</b> {activeSection.toUpperCase()}</span><h2>{({overview:'Workspace overview',profile:'Your profile',enquiries:'Your enquiries',purchases:'Purchases & shipping',saved:'Saved vehicles',documents:'Private documents',stock:'Stock & listings'} as Record<string,string>)[activeSection]||'Your workspace'}</h2><p>{activeSection==='overview'?'A clear view of your account, activity and next steps.':activeSection==='stock'?'Create, manage and submit your vehicle inventory for review.':activeSection==='profile'?'Keep your personal and dealership information up to date.':'Manage your Universal Motors account information and requests.'}</p></div>{activeSection==='overview'&&<span className="portal-heading-date">PERSONAL WORKSPACE</span>}</div>
{(activeSection==='overview'||activeSection==='profile') && (<>{completion<100 ? <section className="mb-6 rounded-2xl border border-[#F0D58B] bg-[#FFF9E9] p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-extrabold uppercase tracking-widest text-[#9A6B00]">One important step</p><h2 className="mt-1 text-lg font-extrabold text-[#25254E]">{profile.role==='dealer' ? 'Complete your dealer profile' : 'Complete your customer profile'}</h2><p className="mt-1 text-sm text-slate-600">{profile.role==='dealer' ? 'Add your contact and business details so our team can identify and verify your dealership.' : 'Add your contact details so we can support your account and enquiries.'}</p></div><strong className="rounded-xl bg-white px-4 py-2 text-xl font-extrabold text-[#25254E] shadow-sm">{completion}%</strong></div><div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#F1E7CC]"><div className="h-full rounded-full bg-[#17A650] transition-all" style={{width:`${completion}%`}}/></div></section> : <section className="mb-6 flex items-center gap-3 rounded-2xl border border-green-200 bg-green-50 p-4 text-sm font-semibold text-green-800"><span className="grid h-9 w-9 place-items-center rounded-full bg-green-100 text-lg">✓</span>{profile.role==="dealer"?"Your dealer profile is complete. You’re all set.":"Your customer profile is complete. You’re all set."}</section>}
</>)}
{activeSection==='overview' && <section className="portal-view-grid">
<article className="portal-panel"><div className="portal-panel-heading"><div><span className="portal-section-kicker">AT A GLANCE</span><h2>Account activity</h2><p>Your latest account totals.</p></div></div><div className="portal-metric-grid"><div className="portal-metric"><span>Enquiries</span><strong>{enquiries.length}</strong></div><div className="portal-metric"><span>Purchases</span><strong>{purchases.length}</strong></div>{profile.role==='dealer'&&<div className="portal-metric"><span>Dealer submissions</span><strong>{submissions.length}</strong></div>}</div></article>
<article className="portal-panel"><div className="portal-panel-heading"><div><span className="portal-section-kicker">YOUR NEXT STEP</span><h2>Complete your account</h2><p>Keep your contact and dealership information accurate so our team can assist you.</p></div></div><button type="button" className="portal-inline-action" onClick={()=>setActiveSection('profile')}>Update profile <span>→</span></button></article>
</section>}
{activeSection==='profile' && <div className="portal-view-single"><section className="overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-5 md:px-7"><p className="text-xs font-extrabold uppercase tracking-[.18em] text-[#17A650]">{profile.role==="dealer"?"YOUR DEALERSHIP IDENTITY":"YOUR ACCOUNT DETAILS"}</p><h2 className="mt-1 text-xl font-extrabold text-[#25254E] md:text-2xl">Profile information</h2><p className="mt-1 text-sm text-slate-500">Keep your personal and business details accurate and up to date.</p></div>
        <div className="p-6 md:p-7">
          {session.user.email?.endsWith('@accounts.invalid') && <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="text-sm text-amber-900">This is an older username-only account. Add your real email address below, save your profile, then verify it to enable email recovery.</p><button type="button" onClick={upgradeLegacyEmail} className="mt-3 rounded-lg bg-[#25254E] px-4 py-2 text-sm font-bold text-white">Verify email & upgrade account</button></div>}
          <form onSubmit={saveProfile} className="space-y-6">
            <div><div className="mb-3 flex items-center gap-2"><span className="h-6 w-1 rounded-full bg-[#FAB619]"/><h3 className="text-sm font-extrabold uppercase tracking-wider text-[#25254E]">Personal & contact details</h3></div><div className="grid gap-4 sm:grid-cols-2">
              { [['full_name','Full name'],['phone','Phone'],['whatsapp','WhatsApp'],['email','Contact email'],['country','Country'],['city','City']].map(([key,title])=><div key={key}><label className={labelClass}>{title}</label><input className={inputClass+' min-h-12 rounded-xl border-slate-200 bg-slate-50/60 px-4 focus:bg-white'} value={String((form as any)[key]||'')} onChange={e=>set(key as keyof Profile,e.target.value)} placeholder={title}/></div>)}
              <div className="sm:col-span-2"><label className={labelClass}>Complete address</label><textarea rows={3} className={inputClass+' rounded-xl border-slate-200 bg-slate-50/60 px-4 focus:bg-white'} value={String(form.address||'')} onChange={e=>set('address',e.target.value)} placeholder="Street, area, city and postal code"/></div>
              <div><label className={labelClass}>Preferred contact method</label><select className={inputClass+' min-h-12 rounded-xl border-slate-200 bg-slate-50/60 px-4'} value={form.preferred_contact||'email'} onChange={e=>set('preferred_contact',e.target.value)}><option value="email">Email</option><option value="phone">Phone</option><option value="whatsapp">WhatsApp</option></select></div>
            </div></div>
            {profile.role==='dealer' && <div><div className="mb-3 flex items-center gap-2"><span className="h-6 w-1 rounded-full bg-[#17A650]"/><h3 className="text-sm font-extrabold uppercase tracking-wider text-[#25254E]">Business & dealership details</h3></div><div className="grid gap-4 sm:grid-cols-2">
              <div><label className={labelClass}>Business / dealership name</label><input className={inputClass+' min-h-12 rounded-xl border-slate-200 bg-slate-50/60 px-4'} value={form.dealer_business_name||''} onChange={e=>set('dealer_business_name',e.target.value)} placeholder="Registered dealership name"/></div>
              <div><label className={labelClass}>Owner / authorised representative</label><input className={inputClass+' min-h-12 rounded-xl border-slate-200 bg-slate-50/60 px-4'} value={form.dealer_owner_name||''} onChange={e=>set('dealer_owner_name',e.target.value)} placeholder="Full name"/></div>
              <div><label className={labelClass}>Business website</label><input type="url" className={inputClass+' min-h-12 rounded-xl border-slate-200 bg-slate-50/60 px-4'} value={form.dealer_website||''} onChange={e=>set('dealer_website',e.target.value)} placeholder="https://example.com"/></div>
              <div><label className={labelClass}>Registration number</label><input className={inputClass+' min-h-12 rounded-xl border-slate-200 bg-slate-50/60 px-4'} value={form.dealer_registration_number||''} onChange={e=>set('dealer_registration_number',e.target.value)} placeholder="Company / dealer registration ID"/></div>
            </div></div>}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5"><p className="max-w-md text-xs leading-5 text-slate-500">Your details are used for account support and dealer verification. Do not enter payment card or password information here.</p><button disabled={busy} className="rounded-xl bg-[#FAB619] px-6 py-3 font-extrabold text-[#25254E] shadow-sm transition hover:bg-[#e9a900] disabled:opacity-60">{busy?'Saving…':'Save profile changes'} <span className="ml-1">→</span></button></div>
          </form>
        </div>
      </section></div>}
{activeSection==='enquiries' && <section className="portal-panel portal-view-single"><div className="portal-panel-heading"><div><span className="portal-section-kicker">ACCOUNT ACTIVITY</span><h2>Your enquiries</h2><p>Track the vehicle enquiries submitted through your account.</p></div></div>{enquiries.length===0?<div className="portal-empty-state"><strong>No enquiries yet</strong><p>Your vehicle enquiries will appear here when you contact our team.</p></div>:<div className="portal-record-list">{enquiries.map(e=><article key={e.id}><div><strong>{e.vehicle_title}</strong><p>{e.message||'Vehicle enquiry'} · {new Date(e.created_at).toLocaleDateString()}</p></div><span className="portal-status">{e.status||'Received'}</span></article>)}</div>}</section>}
{activeSection==='purchases' && <section className="portal-panel portal-view-single"><div className="portal-panel-heading"><div><span className="portal-section-kicker">ORDER MANAGEMENT</span><h2>Purchases & shipping</h2><p>Follow purchase records and shipment progress.</p></div></div>{purchases.length===0?<div className="portal-empty-state"><strong>No purchase records yet</strong><p>Purchase and shipping details linked to your account will appear here.</p></div>:<div className="portal-record-list">{purchases.map(p=><article key={p.id}><div><strong>{p.vehicle_title}</strong><p>Reference: {p.purchase_reference} · {(p.shipping_status||'Pending').replaceAll('_',' ')}</p>{(p.shipping_events||[]).map((ev:any)=><small key={ev.id}>{ev.status} · {ev.location} · {ev.details}</small>)}{documents.filter((d:any)=>d.purchase_id===p.id&&d.document_type==='customer_cap').map((d:any)=><button key={d.id} type="button" onClick={()=>openPrivateDocument(d.storage_path)} className="mt-2 mr-2 text-xs font-bold text-[#25254E] underline">Open CAP: {d.original_filename}</button>)}</div><span className="portal-status">{(p.shipping_status||'Pending').replaceAll('_',' ')}</span></article>)}</div>}</section>}
{activeSection==='saved' && <div className="portal-view-single"><section className="mt-6 grid gap-6 lg:grid-cols-2">
      <div className={cardClass}><h2 className="mb-3 text-lg font-bold text-[#25254E]">Saved vehicles</h2><form onSubmit={addSavedVehicle} className="grid gap-2 sm:grid-cols-2"><input required className={inputClass} placeholder="Stock ID" value={savedVehicleDraft.stock_id} onChange={e=>setSavedVehicleDraft({...savedVehicleDraft,stock_id:e.target.value})}/><input required className={inputClass} placeholder="Vehicle title" value={savedVehicleDraft.vehicle_title} onChange={e=>setSavedVehicleDraft({...savedVehicleDraft,vehicle_title:e.target.value})}/><input className={inputClass+" sm:col-span-2"} type="url" placeholder="Vehicle URL (optional)" value={savedVehicleDraft.vehicle_url} onChange={e=>setSavedVehicleDraft({...savedVehicleDraft,vehicle_url:e.target.value})}/><button disabled={busy} className="rounded-lg bg-[#25254E] px-4 py-2 text-sm font-bold text-white sm:col-span-2">Save vehicle</button></form><div className="mt-4 space-y-2">{savedVehicles.length===0?<p className="text-sm text-slate-500">You have not saved any vehicles yet.</p>:savedVehicles.map(v=><div key={v.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"><div><strong className="text-sm">{v.vehicle_title}</strong><p className="text-xs text-slate-500">Stock ID: {v.stock_id}</p>{v.vehicle_url&&<a className="text-xs font-semibold text-[#25254E] underline" href={v.vehicle_url}>View vehicle</a>}</div><button disabled={busy} onClick={()=>removeSavedVehicle(v.id)} className="rounded-lg border px-3 py-2 text-xs font-bold">Remove</button></div>)}</div></div>
      <div className={cardClass}><h2 className="mb-3 text-lg font-bold text-[#25254E]">Send a vehicle enquiry</h2><form onSubmit={createEnquiry} className="grid gap-3"><input required className={inputClass} placeholder="Vehicle title" value={enquiryDraft.vehicle_title} onChange={e=>setEnquiryDraft({...enquiryDraft,vehicle_title:e.target.value})}/><input className={inputClass} placeholder="Stock ID (optional)" value={enquiryDraft.stock_id} onChange={e=>setEnquiryDraft({...enquiryDraft,stock_id:e.target.value})}/><textarea className={inputClass} rows={4} placeholder="Your question or requirements" value={enquiryDraft.message} onChange={e=>setEnquiryDraft({...enquiryDraft,message:e.target.value})}/><button disabled={busy} className="rounded-lg bg-[#FAB619] px-4 py-3 text-sm font-extrabold text-[#25254E]">Submit enquiry</button></form></div>
    </section></div>}
{activeSection==='documents' && <div className="portal-view-single"><section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-3 text-lg font-bold text-[#25254E]">Private documents</h2><p className="mb-3 text-sm text-slate-600">Upload verification or supporting documents. Files are stored in a private bucket and are not publicly accessible.</p><div className="flex flex-wrap items-center gap-3"><select id="portal-doc-type" className={inputClass}><option value="other">Other supporting document</option><option value="dealer_registration">Dealer registration</option><option value="ownership_proof">Proof of ownership</option><option value="authority_to_sell">Authority to sell</option><option value="inspection_report">Inspection report</option><option value="purchase_document">Purchase document</option></select><input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void uploadDocument(f,(document.getElementById('portal-doc-type') as HTMLSelectElement).value);e.currentTarget.value='';}} className="text-sm"/></div>{documents.length>0&&<ul className="mt-4 space-y-2">{documents.map(d=><li key={d.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-sm"><div><strong>{d.original_filename}</strong><span className="ml-2 text-xs text-slate-500">{d.document_type.replaceAll('_',' ')}</span></div><button type="button" onClick={()=>openPrivateDocument(d.storage_path)} className="text-xs font-bold text-[#25254E] underline">Open securely</button></li>)}</ul>}</section></div>}
{activeSection==='stock' && <div className="portal-view-single portal-stock-workspace">
  <section className="portal-stock-view">
    <div className="portal-stock-form-card">
      <div className="portal-stock-form-heading">
        <div><span className="portal-stock-kicker">DEALER INVENTORY</span><h2>Submit vehicle / machinery stock</h2><p>Complete the details below. Your draft stays private until you submit it for review.</p></div>
        <span className="portal-stock-heading-icon" aria-hidden="true">＋</span>
      </div>
      <form onSubmit={submitListing} className="portal-stock-form">
        <div className="portal-stock-field portal-stock-field-wide"><label htmlFor="dealer-listing-title">Listing title <span>Required</span></label><input id="dealer-listing-title" required maxLength={140} className={inputClass} placeholder="e.g. Toyota Hilux Revo 2022" value={listing.title} onChange={e=>setListing({...listing,title:e.target.value})}/><small>Use a clear title that identifies the vehicle or machinery.</small></div>
        <div className="portal-stock-field"><label htmlFor="dealer-vehicle-type">Vehicle type</label><select id="dealer-vehicle-type" className={inputClass} value={listing.vehicle_type} onChange={e=>setListing({...listing,vehicle_type:e.target.value,make:'',model:'',body_type:''})}><option value="cars">Cars</option><option value="buses">Buses</option><option value="trucks">Trucks</option><option value="machinery">Machinery</option></select></div>
        <div className="portal-stock-field"><label htmlFor="dealer-stock-id">Stock ID</label><input id="dealer-stock-id" className={inputClass+' portal-stock-id-readonly'} value="Assigned by Admin" readOnly aria-readonly="true"/><small>Universal Motors assigns the official Stock ID after review.</small></div>
        <div className="portal-stock-field"><label htmlFor="dealer-make">Make</label><select id="dealer-make" className={inputClass} value={listing.make} onChange={e=>setListing({...listing,make:e.target.value,model:'',body_type:''})}><option value="">Select make</option>{makeOptions.map(make=><option key={make} value={make}>{displayMake(make)}</option>)}</select></div>
        <div className="portal-stock-field"><label htmlFor="dealer-model">Model</label><select id="dealer-model" className={inputClass} value={listing.model} disabled={!listing.make} onChange={e=>setListing({...listing,model:e.target.value,body_type:''})}><option value="">{listing.make?'Select model':'Select a make first'}</option>{modelOptions.map(model=><option key={model.value} value={model.value}>{model.label}</option>)}</select></div>
        <div className="portal-stock-field"><label htmlFor="dealer-model-code">Model code</label><input id="dealer-model-code" maxLength={60} className={inputClass} placeholder="e.g. TRH200" value={listing.model_code} onChange={e=>setListing({...listing,model_code:e.target.value.toUpperCase()})}/></div>
        <div className="portal-stock-field"><label htmlFor="dealer-body-type">Body type</label><select id="dealer-body-type" className={inputClass} value={listing.body_type} disabled={!listing.model} onChange={e=>setListing({...listing,body_type:e.target.value})}><option value="">{listing.model?'Select body type':'Select a model first'}</option>{bodyTypeOptions.map(body=><option key={body} value={body}>{body.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())}</option>)}</select></div>
        <div className="portal-stock-field"><label htmlFor="dealer-year">Year</label><select id="dealer-year" className={inputClass} value={listing.year} onChange={e=>setListing({...listing,year:e.target.value})}><option value="">Select year</option>{yearOptions.map(year=><option key={year} value={year}>{year}</option>)}</select></div>
        <div className="portal-stock-field"><label htmlFor="dealer-mileage">Mileage <span>KM</span></label><div className="portal-stock-input-unit"><input id="dealer-mileage" inputMode="numeric" autoComplete="off" className={inputClass} placeholder="e.g. 45,000" value={listing.mileage} onChange={e=>setListing({...listing,mileage:e.target.value.replace(/[^\d,]/g,'')})}/><span>km</span></div></div>
        <div className="portal-stock-field"><label htmlFor="dealer-price">Price <span>USD</span></label><div className="portal-stock-input-unit"><span>$</span><input id="dealer-price" inputMode="numeric" autoComplete="off" className={inputClass} placeholder="e.g. 18,500" value={listing.price} onChange={e=>setListing({...listing,price:e.target.value.replace(/[^\d,]/g,'')})}/><span>USD</span></div></div>
        <div className="portal-stock-field"><label htmlFor="dealer-country">Stock country</label><select id="dealer-country" className={inputClass} value={listing.country} onChange={e=>setListing({...listing,country:e.target.value,port:''})}><option value="">Select stock country</option>{STOCK_COUNTRY_OPTIONS.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div>
        <div className="portal-stock-field"><label htmlFor="dealer-port">Loading port</label><select id="dealer-port" className={inputClass} value={listing.port} disabled={!listing.country} onChange={e=>setListing({...listing,port:e.target.value})}><option value="">{listing.country?'Select loading port':'Select a stock country first'}</option>{(LOADING_PORTS[listing.country]||[]).map(port=><option key={port} value={port}>{port}</option>)}</select></div>
        <div className="portal-stock-field portal-stock-field-wide mt-2 border-t border-slate-100 pt-5"><div><span className="portal-stock-kicker">KEY INFORMATION</span><h3 className="mt-1 text-base font-extrabold text-[#25254E]">Vehicle specifications</h3><p className="mt-1 text-xs text-slate-500">Add verified technical details to help buyers compare your listing.</p></div></div>
        <div className="portal-stock-field"><label htmlFor="dealer-engine-size">Engine size</label><input id="dealer-engine-size" inputMode="numeric" className={inputClass} placeholder="e.g. 2,400 cc" value={listing.engine_size} onChange={e=>setListing({...listing,engine_size:e.target.value.replace(/[^\d,.]/g,'')})}/></div>
        <div className="portal-stock-field"><label htmlFor="dealer-engine-number">Engine number</label><input id="dealer-engine-number" maxLength={80} className={inputClass} placeholder="Engine serial number" value={listing.engine_number} onChange={e=>setListing({...listing,engine_number:e.target.value.toUpperCase()})}/></div>
        <div className="portal-stock-field"><label htmlFor="dealer-body-length">Body length (m)</label><input id="dealer-body-length" inputMode="decimal" className={inputClass} placeholder="e.g. 5.25" value={listing.body_length} onChange={e=>setListing({...listing,body_length:e.target.value.replace(/[^\d.]/g,'').replace(/(\..*)\./g,'$1')})}/></div>
        <div className="portal-stock-field"><label htmlFor="dealer-dimension">Dimension</label><input id="dealer-dimension" maxLength={100} className={inputClass} placeholder="e.g. 5,300 × 1,880 × 1,850 mm" value={listing.dimension} onChange={e=>setListing({...listing,dimension:e.target.value.replace(/[<>]/g,'')})}/></div>
        <div className="portal-stock-field"><label htmlFor="dealer-drivetrain">Drivetrain</label><select id="dealer-drivetrain" className={inputClass} value={listing.drivetrain} onChange={e=>setListing({...listing,drivetrain:e.target.value})}><option value="">Select drivetrain</option>{DRIVETRAIN.map(value=><option key={value} value={value}>{value.toUpperCase()}</option>)}</select></div>
        <div className="portal-stock-field"><label htmlFor="dealer-chassis-number">Chassis number</label><input id="dealer-chassis-number" maxLength={100} className={inputClass} placeholder="Chassis / frame number" value={listing.chassis_number} onChange={e=>setListing({...listing,chassis_number:e.target.value.toUpperCase()})}/></div>
        <div className="portal-stock-field"><label htmlFor="dealer-steering-type">Steering type</label><select id="dealer-steering-type" className={inputClass} value={listing.steering_type} onChange={e=>setListing({...listing,steering_type:e.target.value})}><option value="">Select steering type</option>{STEERING.map(value=><option key={value} value={value}>{value==='right-hand'?'Right-hand drive':'Left-hand drive'}</option>)}</select></div>
        <div className="portal-stock-field"><label htmlFor="dealer-fuel">Fuel</label><select id="dealer-fuel" className={inputClass} value={listing.fuel} onChange={e=>setListing({...listing,fuel:e.target.value})}><option value="">Select fuel</option>{FUEL.map(value=><option key={value} value={value}>{value.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())}</option>)}</select></div>
        <div className="portal-stock-field"><label htmlFor="dealer-doors">Number of doors</label><select id="dealer-doors" className={inputClass} value={listing.doors} onChange={e=>setListing({...listing,doors:e.target.value})}><option value="">Select doors</option>{[2,3,4,5,6].map(value=><option key={value} value={value}>{value}</option>)}</select></div>
        <div className="portal-stock-field"><label htmlFor="dealer-seats">Number of seats</label><select id="dealer-seats" className={inputClass} value={listing.seats} onChange={e=>setListing({...listing,seats:e.target.value})}><option value="">Select seats</option>{Array.from({length:80},(_,i)=>i+1).map(value=><option key={value} value={value}>{value}</option>)}</select></div>
        <div className="portal-stock-field"><label htmlFor="dealer-colour">Colour</label><select id="dealer-colour" className={inputClass} value={listing.colour} onChange={e=>setListing({...listing,colour:e.target.value})}><option value="">Select colour</option>{COLOURS.map(value=><option key={value} value={value}>{value.charAt(0).toUpperCase()+value.slice(1)}</option>)}</select></div>
        <div className="portal-stock-field portal-stock-field-wide portal-stock-upload-panel">
          <div className="portal-stock-upload-top"><div><span className="portal-stock-kicker">LISTING GALLERY</span><label htmlFor="dealer-images">Vehicle images</label><p>Show buyers the vehicle from multiple angles. Images remain private until your listing is reviewed.</p></div><span className="portal-stock-image-count">{listing.images.length}<i>/ 40</i></span></div>
          <label htmlFor="dealer-images" className={'portal-stock-dropzone '+(busy||listing.images.length>=40?'is-disabled':'')}><span className="portal-stock-upload-icon" aria-hidden="true">↑</span><span><strong>{listing.images.length>=40?'Image limit reached':'Choose images to upload'}</strong><small>JPG, PNG or WEBP · Up to 8 MB each · Maximum 40 images</small></span><span className="portal-stock-browse">Browse files</span></label>
          <input id="dealer-images" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy||listing.images.length>=40} onChange={e=>{const files=Array.from(e.currentTarget.files||[]);e.currentTarget.value='';void uploadListingImages(files);}} className="sr-only"/>
          {listing.images.length>0&&<div className="portal-stock-image-grid">{listing.images.map((image,index)=><div key={image.path} className="portal-stock-image-tile"><div className="portal-stock-image-preview">{image.previewUrl&&<img src={image.previewUrl} alt={image.name} className="h-full w-full object-cover"/>}<span>{String(index+1).padStart(2,'0')}</span></div><div className="portal-stock-image-meta"><span title={image.name}>{image.name}</span><button type="button" disabled={busy} onClick={()=>void removeListingImage(image.path)} aria-label={'Remove '+image.name}>×</button></div></div>)}</div>}
        </div>
        <div className="portal-stock-field portal-stock-field-wide portal-stock-editor-panel">
          <div className="portal-stock-editor-heading"><div><span className="portal-stock-kicker">LISTING CONTENT</span><label htmlFor="dealer-description">Description & specifications</label><p>Write a clear, accurate overview. Use the tools below to organise important details.</p></div><span className="portal-stock-plain-badge">Plain text editor</span></div>
          <div className="portal-stock-toolbar" role="group" aria-label="Description formatting tools">
            <button type="button" onClick={()=>applyDescriptionFormat('bold')} aria-label="Bold selected text"><strong>B</strong><span>Bold</span></button><span className="portal-stock-toolbar-separator"/>
            <button type="button" onClick={()=>applyDescriptionFormat('heading')}>H <span>Heading</span></button><button type="button" onClick={()=>applyDescriptionFormat('bullet')}>• <span>Bullets</span></button><button type="button" onClick={()=>applyDescriptionFormat('number')}>1. <span>Numbered</span></button><button type="button" onClick={()=>applyDescriptionFormat('divider')}>— <span>Divider</span></button>
          </div>
          <textarea ref={descriptionRef} id="dealer-description" rows={8} maxLength={12000} className={inputClass+' portal-stock-description'} placeholder="Describe the vehicle condition, key features, engine details, trim, transmission and anything else buyers should know…" value={listing.specifications} onChange={e=>{const clean=cleanPlainText(e.target.value);setListing({...listing,description:clean,specifications:clean});}}/>
          <div className="portal-stock-description-foot"><small>Bold is saved as **text**. Formatting uses plain-text markers only; HTML and emoji characters are removed.</small><span className={listing.specifications.length>11400?'is-near-limit':''}>{listing.specifications.length.toLocaleString()} / 12,000</span></div>
        </div>
        <div className="portal-stock-form-footer"><p><strong>Save privately first.</strong> You can review the details and submit the draft to Universal Motors administration when ready.</p><button type="submit" disabled={busy} className="portal-stock-save-button">{busy?'Saving draft…':'Save listing draft'} <span aria-hidden="true">→</span></button></div>
      </form>
    </div>
    <div className="portal-stock-submissions-card">
      <div className="portal-stock-submissions-heading"><div><span className="portal-stock-kicker">YOUR INVENTORY</span><h2>My stock submissions</h2><p>Track your saved drafts and review progress.</p></div><span className="portal-stock-submission-count">{submissions.length}</span></div>
      {submissions.length===0?<div className="portal-stock-empty"><span aria-hidden="true">▣</span><strong>No stock submissions yet</strong><p>Your saved vehicle and machinery listings will appear here.</p></div>:<div className="portal-stock-submission-list">{submissions.map(s=>{
        const data=s.listing_data||{};
        const status=String(s.status||'draft').replaceAll('_',' ');
        const stockId=s.stock_id||data.stock_id||'Assigned after review';
        return <article key={s.id} className="portal-stock-submission">
          <div className="portal-stock-submission-top"><div><span className="portal-stock-submission-type">{String(s.vehicle_type||'vehicle').replaceAll('_',' ')}</span><h3>{s.title||'Untitled listing'}</h3></div><span className={'portal-stock-status '+(s.status==='approved'?'is-approved':s.status==='rejected'?'is-rejected':s.status==='pending_review'?'is-pending':'is-draft')}>{status}</span></div>
          <div className="portal-stock-submission-meta"><span><b>Stock ID</b>{stockId}</span><span><b>Vehicle</b>{[data.make&&displayMake(String(data.make)),data.model,data.year].filter(Boolean).join(' ')||'Details pending'}</span><span><b>Location</b>{[data.country,data.port].filter(Boolean).join(' · ')||'Not selected'}</span></div>
          {s.admin_note&&<div className="portal-stock-admin-note"><b>Admin feedback</b><p>{s.admin_note}</p></div>}
          <div className="portal-stock-document-tools"><label htmlFor={'doc-type-'+s.id}>Attach supporting document</label><div><select id={'doc-type-'+s.id} className={inputClass}><option value="ownership_proof">Ownership proof</option><option value="authority_to_sell">Authority to sell</option><option value="inspection_report">Inspection report</option><option value="vehicle_photo">Vehicle photo</option><option value="dealer_registration">Dealer registration</option></select><input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void uploadDocument(file,(document.getElementById('doc-type-'+s.id) as HTMLSelectElement).value,s.id);e.currentTarget.value='';}}/></div></div>
          {['draft','changes_required'].includes(s.status)&&<button disabled={busy} type="button" onClick={()=>sendForReview(s.id)} className="portal-stock-review-button">Submit for review <span aria-hidden="true">→</span></button>}
        </article>;
      })}</div>}
    </div>
  </section>
 </div>}
{message&&<p role="status" className="portal-feedback">{message}</p>}
</div>
      
    </div>
  </div></main>;
}
