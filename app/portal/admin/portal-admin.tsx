'use client';
import {useEffect,useRef,useState} from 'react';
import type {Session} from '@supabase/supabase-js';
import {portalSupabase,usernameIdentity} from '@/lib/portalSupabase';
const input='w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';
const enquiryStatus=(status:string)=>(({submitted:'new',reviewing:'contacted',responded:'contacted',closed:'lost'} as Record<string,string>)[status]||status);
export default function PortalAdmin(){
 const db=portalSupabase(); const [session,setSession]=useState<Session|null>(null);
 const [role,setRole]=useState(''); const [users,setUsers]=useState<any[]>([]); const [accountSearch,setAccountSearch]=useState(''); const [activeAccount,setActiveAccount]=useState<any|null>(null); const [accountData,setAccountData]=useState<any|null>(null); const [accountLoading,setAccountLoading]=useState(false); const [listings,setListings]=useState<any[]>([]); const [selectedListing,setSelectedListing]=useState<any|null>(null); const [selectedListingIds,setSelectedListingIds]=useState<string[]>([]); const [bulkBusy,setBulkBusy]=useState(false); const [purchases,setPurchases]=useState<any[]>([]); const [docs,setDocs]=useState<any[]>([]); const [enquiries,setEnquiries]=useState<any[]>([]); const [audit,setAudit]=useState<any[]>([]); const [message,setMessage]=useState(''); const [refreshing,setRefreshing]=useState(false); const [enquiryQuery,setEnquiryQuery]=useState(''); const [enquiryFilter,setEnquiryFilter]=useState('all'); const [purchaseDraft,setPurchaseDraft]=useState({customer_id:'',vehicle_title:'',purchase_reference:'',stock_id:''}); const refreshRef=useRef<(s:Session,announce?:boolean)=>Promise<void>>(async()=>{});
 async function refresh(s:Session,announce=false){
  if(!db)throw new Error('Portal backend is not configured.');
  try {
   const {data:p,error:profileError}=await db.from('profiles').select('role').eq('id',s.user.id).single();
   if(profileError)throw new Error('Could not verify administrator access: '+profileError.message);
   setRole(p?.role||'');
   if(p?.role!=='admin')throw new Error('This session no longer has administrator permissions.');
   const [u,l,o,d,e,a]=await Promise.all([
    db.from('profiles').select('*').order('created_at',{ascending:false}),
    db.from('dealer_submissions').select('*,dealer:profiles!dealer_submissions_dealer_id_fkey(username,full_name,dealer_business_name)').order('created_at',{ascending:false}),
    db.from('purchases').select('*').order('created_at',{ascending:false}),
    db.from('portal_documents').select('*').order('created_at',{ascending:false}),
    db.from('customer_enquiries').select('*').order('created_at',{ascending:false}),
    db.from('portal_audit_log').select('*').order('created_at',{ascending:false}).limit(30)
   ]);
   const failures:string[]=[];
   if(!u.error)setUsers(u.data||[]);else failures.push('accounts: '+u.error.message);
   if(!l.error)setListings(l.data||[]);else failures.push('dealer listings: '+l.error.message);
   if(!o.error)setPurchases(o.data||[]);else failures.push('purchases: '+o.error.message);
   if(!d.error)setDocs(d.data||[]);else failures.push('documents: '+d.error.message);
   if(!e.error)setEnquiries(e.data||[]);else failures.push('enquiries: '+e.error.message);
   if(!a.error)setAudit(a.data||[]);else failures.push('audit history: '+a.error.message);
   if(failures.length)setMessage('Some admin data could not be refreshed. '+failures.join(' | '));
   else if(announce)setMessage('All Portal Administration data refreshed successfully.');
  } catch(error) {
   const detail=error instanceof Error?error.message:'An unexpected error occurred while refreshing data.';
   setMessage(detail);
   throw error;
  }
 }
 async function refreshNow(){
  if(!session||refreshing)return;
  setRefreshing(true);setMessage('Refreshing accounts, listings, purchases, enquiries and documents…');
  try{await refreshRef.current(session,true)}catch{/* The refresh function displays the actual error. */}
  finally{setRefreshing(false)}
 }
 refreshRef.current=refresh;
 useEffect(()=>{if(!session){setActiveAccount(null);setAccountData(null);}},[session]);

 useEffect(()=>{if(!db)return;let alive=true;const {data:{subscription}}=db.auth.onAuthStateChange((_e,s)=>{if(!alive)return;setSession(s);if(s)void refresh(s);else setRole('')});void (async()=>{try{const response=await fetch('/api/portal/admin/session',{method:'POST',cache:'no-store',headers:{'content-type':'application/json'}});const payload=await response.json();if(!response.ok||!payload.session)throw new Error(payload.error||'Could not connect the Owner Console session.');const {data,error}=await db.auth.setSession({access_token:payload.session.access_token,refresh_token:payload.session.refresh_token});if(error)throw error;if(data.session){setSession(data.session);await refresh(data.session)}}catch(error){if(alive)setMessage(error instanceof Error?error.message:'Could not establish the administrator session.')}})();return()=>{alive=false;subscription.unsubscribe()}},[]);
 useEffect(()=>{if(!session||role!=='admin')return;let running=false;const sync=()=>{if(running||document.visibilityState!=='visible')return;running=true;void refreshRef.current(session).finally(()=>{running=false;});};window.addEventListener('focus',sync);document.addEventListener('visibilitychange',sync);return()=>{window.removeEventListener('focus',sync);document.removeEventListener('visibilitychange',sync);};},[session,role]);
 async function recordAudit(action:string,entityType:string,entityId:string,details:Record<string,unknown>={}){
  if(!db||!session)return 'Admin session is unavailable.';
  const {error}=await db.from('portal_audit_log').insert({actor_id:session.user.id,action,entity_type:entityType,entity_id:entityId,details});
  return error?.message||'';
 }
 async function review(id:string,status:string,note:string,stockId:string){
   if(!db||!session)return;
   const normalizedStockId=stockId.trim().toUpperCase();
   if(status==='approved'&&!normalizedStockId){setMessage('Assign a unique Stock ID before approving this listing.');return;}
   if(normalizedStockId&&!/^[A-Z0-9-]{4,24}$/.test(normalizedStockId)){setMessage('Stock ID must use 4–24 letters, numbers or hyphens.');return;}
   if(normalizedStockId){
    const {data:duplicate,error:lookupError}=await db.from('dealer_submissions').select('id').eq('stock_id',normalizedStockId).neq('id',id).maybeSingle();
    if(lookupError){setMessage('Stock ID could not be verified: '+lookupError.message);return;}
    if(duplicate){setMessage('That Stock ID is already assigned to another dealer submission.');return;}
   }
   const current=listings.find(item=>item.id===id);
   const listingData={...(current?.listing_data||{}),...(normalizedStockId?{stock_id:normalizedStockId}:{})};
   const {error}=await db.from('dealer_submissions').update({
    status,admin_note:note,reviewed_by:session.user.id,reviewed_at:new Date().toISOString(),
    stock_id:normalizedStockId||current?.stock_id||null,listing_data:listingData
   }).eq('id',id);
   if(error){setMessage('Listing review failed: '+error.message);return;}
   const auditError=await recordAudit('dealer_listing_review','dealer_submission',id,{status,note,stock_id:normalizedStockId||current?.stock_id||null});
   setMessage(auditError?'Review saved, but audit history failed: '+auditError:'Listing review saved'+(normalizedStockId?'; Stock ID '+normalizedStockId+' assigned.':'.'));
   await refresh(session)
  }
 async function reviewInline(x:any,status:string,prefix=''){
  const note=(document.getElementById('listing-note-'+x.id) as HTMLTextAreaElement|null)?.value||'';
  const stock=(document.getElementById('listing-stock-'+x.id) as HTMLInputElement|null)?.value||x.stock_id||x.listing_data?.stock_id||'';
  await review(x.id,status,prefix?prefix+(note.trim()?' '+note.trim():''):note,stock);
  if(status==='approved')setSelectedListingIds(ids=>ids.filter(id=>id!==x.id));
 }
 async function bulkListingAction(action:'approved'|'rejected'|'changes_required'|'delete'){
  if(!db||!session||!selectedListingIds.length||bulkBusy)return;
  const chosen=listings.filter(x=>selectedListingIds.includes(x.id)); if(!chosen.length)return;
  if(action==='delete'&&!window.confirm('Permanently delete '+chosen.length+' selected dealer submission(s)? This cannot be undone.'))return;
  setBulkBusy(true);
  try{
   if(action==='delete'){
    const {error}=await db.from('dealer_submissions').delete().in('id',selectedListingIds);
    if(error){setMessage('Selected submissions could not be deleted: '+error.message);return;}
    const paths=chosen.flatMap(x=>{const d=x.listing_data||{};const raw=d.images||d.vehicle_images||d.photos||d.image_paths||[];return (Array.isArray(raw)?raw:[raw]).map((p:any)=>typeof p==='string'?p:p?.path||p?.storage_path).filter(Boolean)});
    let storageMessage=''; if(paths.length){const {error:se}=await db.storage.from('portal-private').remove(paths);if(se)storageMessage=' Some stored images could not be removed: '+se.message;}
    await recordAudit('dealer_submissions_bulk_deleted','dealer_submission',selectedListingIds.join(','),{count:chosen.length});
    setMessage(chosen.length+' submission(s) deleted.'+storageMessage);
   }else{
    const updates=chosen.map(x=>({x,note:(document.getElementById('listing-note-'+x.id) as HTMLTextAreaElement|null)?.value||'',stock:(document.getElementById('listing-stock-'+x.id) as HTMLInputElement|null)?.value||x.stock_id||x.listing_data?.stock_id||''}));
    if(action==='approved'){
     if(updates.some(v=>!v.stock.trim())){setMessage('Bulk approval stopped: assign a Stock ID to every selected listing first.');return;}
     const ids=updates.map(v=>v.stock.trim().toUpperCase());
     if(new Set(ids).size!==ids.length){setMessage('Bulk approval stopped: selected listings contain duplicate Stock IDs.');return;}
     const {data:dups,error:le}=await db.from('dealer_submissions').select('id,stock_id').in('stock_id',ids);
     if(le){setMessage('Stock IDs could not be verified: '+le.message);return;}
     if((dups||[]).some((d:any)=>!selectedListingIds.includes(d.id))){setMessage('Bulk approval stopped: one or more Stock IDs are already assigned.');return;}
    }
    for(const v of updates){
     const stock=v.stock.trim().toUpperCase(), note=action==='changes_required'?'Changes requested: '+v.note.trim():v.note;
     const ld={...(v.x.listing_data||{}),...(stock?{stock_id:stock}:{})};
     const {error}=await db.from('dealer_submissions').update({status:action,admin_note:note,reviewed_by:session.user.id,reviewed_at:new Date().toISOString(),stock_id:stock||v.x.stock_id||null,listing_data:ld}).eq('id',v.x.id);
     if(error){setMessage('Bulk action stopped after a partial update: '+error.message+' Refresh the queue before continuing.');await refresh(session);return;}
     const ae=await recordAudit('dealer_listing_review','dealer_submission',v.x.id,{status:action,note,stock_id:stock||v.x.stock_id||null,bulk:true});
     if(ae){setMessage('Listings updated, but audit history failed: '+ae);await refresh(session);return;}
    }
    setMessage(updates.length+' listing(s) '+(action==='approved'?'approved':action==='rejected'?'rejected':'returned for changes')+'.');
   }
   setSelectedListingIds([]); await refresh(session);
  }finally{setBulkBusy(false)}
 }
 async function shipping(p:any,status:string,notes:string){if(!db||!session)return;const {error}=await db.from('purchases').update({shipping_status:status,shipping_notes:notes,updated_at:new Date().toISOString()}).eq('id',p.id);if(error){setMessage('Shipping update failed: '+error.message);return;}const {error:eventError}=await db.from('shipping_events').insert({purchase_id:p.id,status,details:notes,created_by:session.user.id});if(eventError){setMessage('Shipping status was updated, but its timeline event failed: '+eventError.message);await refresh(session);return;}const auditError=await recordAudit('shipping_update','purchase',p.id,{status,notes});setMessage(auditError?'Shipping updated, but audit history failed: '+auditError:'Shipping progress and timeline updated.');await refresh(session)}
 async function updateEnquiry(id:string,status:string):Promise<boolean>{if(!db||!session)return false;const response=await fetch('/api/admin/leads',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({portalEnquiryId:id,status})});const result=await response.json();if(!response.ok||!result.ok){setMessage('Enquiry status sync failed: '+(result.error||'Unknown error'));return false;}const auditError=await recordAudit('customer_enquiry_status','customer_enquiry',id,{status});setMessage(auditError?'Both enquiry views updated, but audit history failed: '+auditError:'Enquiry status updated in Main Admin, Portal Administration and the customer profile.');setAccountData((current:any)=>current?{...current,enquiries:current.enquiries.map((item:any)=>item.id===id?{...item,status}:item)}:current);await refresh(session);return true}
 async function createPurchase(e:React.FormEvent){e.preventDefault();if(!db||!session)return;const draft=purchaseDraft;if(!draft.customer_id||!draft.vehicle_title.trim()||!draft.purchase_reference.trim()){setMessage('Select a customer and enter vehicle title and purchase reference.');return;}const {data,error}=await db.from('purchases').insert({customer_id:draft.customer_id,vehicle_title:draft.vehicle_title.trim(),purchase_reference:draft.purchase_reference.trim(),stock_id:draft.stock_id.trim()||null}).select('id').single();if(error){setMessage('Purchase could not be created: '+error.message);return;}const auditError=await recordAudit('purchase_created','purchase',data.id,{customer_id:draft.customer_id,purchase_reference:draft.purchase_reference.trim()});setMessage(auditError?'Purchase created, but audit history failed: '+auditError:'Purchase record created and linked to customer.');setPurchaseDraft({customer_id:'',vehicle_title:'',purchase_reference:'',stock_id:''});await refresh(session)}
 async function executeAccount(u:any){
  if(!db||!session)return;
  setAccountLoading(true);setMessage('Loading account details for @'+u.username+'…');
  const [sv,e,p,d,s]=await Promise.all([
   u.role==='customer'?db.from('customer_saved_vehicles').select('*').eq('customer_id',u.id).order('created_at',{ascending:false}):Promise.resolve({data:[],error:null}),
   u.role==='customer'?db.from('customer_enquiries').select('*').eq('customer_id',u.id).order('created_at',{ascending:false}):Promise.resolve({data:[],error:null}),
   u.role==='customer'?db.from('purchases').select('*,shipping_events(*)').eq('customer_id',u.id).order('created_at',{ascending:false}):Promise.resolve({data:[],error:null}),
   db.from('portal_documents').select('*').eq('owner_id',u.id).order('created_at',{ascending:false}),
   u.role==='dealer'?db.from('dealer_submissions').select('*').eq('dealer_id',u.id).order('created_at',{ascending:false}):Promise.resolve({data:[],error:null})
  ]);
  const errors=[sv.error,e.error,p.error,d.error,s.error].filter(Boolean).map((x:any)=>x.message);
  setActiveAccount(u);setAccountData({saved:sv.data||[],enquiries:e.data||[],purchases:p.data||[],documents:d.data||[],submissions:s.data||[]});
  setMessage(errors.length?'Account loaded with section errors: '+errors.join(' | '):'Account profile loaded for this admin session.');
  setAccountLoading(false);
 }
 function closeAccount(){setAccountLoading(false);setActiveAccount(null);setAccountData(null);setAccountSearch('');setMessage('Temporary account profile closed.');}
 async function openDocument(path:string){if(!db)return;const {data,error}=await db.storage.from('portal-private').createSignedUrl(path,300);if(error)setMessage(error.message);else if(data?.signedUrl)window.open(data.signedUrl,'_blank','noopener,noreferrer')}
 async function uploadCap(file:File,purchase:any){
  if(!db||!session)return;
  if(file.size>50*1024*1024){setMessage('CAP file must be 50 MB or smaller.');return;}
  if(!['application/pdf','image/jpeg','image/png','image/webp'].includes(file.type)){setMessage('Upload a PDF, JPG, PNG or WEBP CAP file.');return;}
  const path=`${purchase.customer_id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
  setMessage('Uploading CAP document…');
  const {error:uploadError}=await db.storage.from('portal-private').upload(path,file,{contentType:file.type,upsert:false});
  if(uploadError){setMessage('CAP upload failed: '+uploadError.message);return;}
  const {error}=await db.from('portal_documents').insert({owner_id:purchase.customer_id,purchase_id:purchase.id,document_type:'customer_cap',storage_path:path,original_filename:file.name,mime_type:file.type,size_bytes:file.size});
  if(error){await db.storage.from('portal-private').remove([path]);setMessage('CAP record could not be saved: '+error.message);return;}
  const {error:auditError}=await db.from('portal_audit_log').insert({actor_id:session.user.id,action:'customer_cap_uploaded',entity_type:'purchase',entity_id:purchase.id,details:{filename:file.name}});
  setMessage(auditError?'CAP uploaded; audit entry failed: '+auditError.message:'CAP document uploaded and linked to purchase.');
  await refresh(session);
 }
 async function setDealerVerification(id:string,status:string){if(!db||!session)return;const {error}=await db.from('profiles').update({dealer_verification_status:status}).eq('id',id);if(error){setMessage('Dealer verification update failed: '+error.message);return;}const auditError=await recordAudit('dealer_verification_status','profile',id,{status});setMessage(auditError?'Dealer status updated, but audit history failed: '+auditError:'Dealer verification status updated.');await refresh(session)}
 async function promote(id:string){if(!db||!session)return;const {error}=await db.from('profiles').update({role:'dealer'}).eq('id',id);if(error){setMessage('Account role was not changed: '+error.message);return;}const auditError=await recordAudit('account_promoted_to_dealer','profile',id,{});setMessage(auditError?'Role updated, but audit history failed: '+auditError:'Account role updated to dealer.');await refresh(session)}
 async function logout(){await db?.auth.signOut();await fetch('/api/admin/logout',{method:'POST'}).catch(()=>undefined);window.location.href='/admin/login/?out=1'}
 if(!db)return <main className="p-10">Portal backend is not configured.</main>;
 if(!session)return <main className="min-h-screen bg-[#F5FCFF] p-8"><div className="mx-auto mt-24 max-w-lg rounded-2xl border bg-white p-8 text-center"><h1 className="text-xl font-bold text-[#25254E]">Connecting Owner Console</h1><p className="mt-2 text-sm text-slate-600">Verifying your existing administrator session and securely opening Portal Administration…</p>{message&&<p role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{message}</p>}</div></main>;
 if(role!=='admin')return <main className="p-10"><h1 className="text-2xl font-bold">Access denied</h1><p>This account does not have administrator permissions.</p><button onClick={logout}>Log out</button></main>;
 return <main className="um-admin-shell"><style>{`
.um-admin-listing-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:18px}
.um-admin-listing-card{min-width:0;padding:19px;border:1px solid #e5e8f0;border-radius:12px;background:linear-gradient(180deg,#fff 0%,#fcfdff 100%);box-shadow:0 2px 8px rgba(37,37,78,.035);transition:border-color .18s ease,box-shadow .18s ease}
.um-admin-listing-card:hover{border-color:#cbd1e2;box-shadow:0 8px 22px rgba(37,37,78,.07)}
.um-admin-listing-topline,.um-admin-listing-title-row{display:flex;align-items:center;justify-content:space-between;gap:12px}
.um-admin-listing-kicker{font-size:9px;font-weight:850;letter-spacing:.13em;color:#858ba0}
.um-admin-listing-status{display:inline-flex;align-items:center;padding:5px 10px;border-radius:999px;font-size:10px;font-weight:800;text-transform:capitalize;background:#eef1f7;color:#515b70}
.um-admin-listing-status.is-pending{background:#fff4dc;color:#94620a}.um-admin-listing-status.is-approved{background:#e8f7ee;color:#187443}.um-admin-listing-status.is-rejected{background:#fdecec;color:#a83232}.um-admin-listing-status.is-review{background:#edf3ff;color:#315c9a}
.um-admin-listing-title-row{align-items:flex-start;margin:14px 0 16px}.um-admin-listing-title-row h3{margin:0 0 5px;color:#25254e;font-size:17px;font-weight:850;letter-spacing:-.025em}.um-admin-listing-title-row p{margin:0;color:#7a8394;font-size:11px}.um-admin-listing-title-row p strong{color:#414b62}
.um-admin-listing-stock{flex-shrink:0;padding:6px 9px;border:1px solid #e7e9ef;border-radius:7px;background:#f8f9fc;color:#25254e;font:750 10px ui-monospace,monospace}
.um-admin-listing-facts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;overflow:hidden;border:1px solid #e9ecf2;border-radius:9px;background:#e9ecf2}
.um-admin-listing-facts>div{min-width:0;padding:10px;background:#fff}.um-admin-listing-facts span,.um-admin-listing-description>span{display:block;margin-bottom:4px;color:#9299a8;font-size:9px;font-weight:750;letter-spacing:.045em;text-transform:uppercase}.um-admin-listing-facts strong{display:block;overflow-wrap:anywhere;color:#303951;font-size:11px;font-weight:800}
.um-admin-listing-description{margin-top:12px;padding:11px 12px;border-left:3px solid #fab619;border-radius:0 7px 7px 0;background:#fffaf0}.um-admin-listing-description p{margin:0;color:#626c7c;font-size:11px;line-height:1.55}
.um-admin-listing-raw{margin-top:12px;border-top:1px solid #edf0f4;padding-top:10px}.um-admin-listing-raw summary{width:max-content;cursor:pointer;color:#606b80;font-size:10px;font-weight:750}.um-admin-listing-raw pre{max-height:180px;overflow:auto;margin:9px 0 0;padding:12px;border-radius:8px;background:#f5f7fb;color:#465168;font:10px/1.6 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere}
.um-admin-listing-review-controls{margin-top:13px}.um-admin-listing-review-controls label{display:flex;justify-content:space-between;gap:8px;margin-bottom:6px;color:#424d63;font-size:10px;font-weight:800}.um-admin-listing-review-controls label span{color:#9299a8;font-size:9px;font-weight:500}.um-admin-listing-review-controls textarea{display:block;width:100%;min-height:58px;resize:vertical;padding:9px 11px;border:1px solid #dfe4ec;border-radius:8px;background:#fff;color:#252b38;font:11px/1.5 var(--font)}.um-admin-listing-review-controls textarea:focus{outline:2px solid rgba(250,182,25,.45);outline-offset:1px;border-color:#d9a522}
.um-admin-listing-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.um-admin-listing-actions button{min-height:35px;padding:8px 12px;border:1px solid transparent;border-radius:7px;font:750 10px var(--font);cursor:pointer;transition:transform .15s ease,background .15s ease}.um-admin-listing-actions button:hover{transform:translateY(-1px)}.um-admin-review-approve{background:#18794e;color:#fff}.um-admin-review-approve:hover{background:#12643f}.um-admin-review-changes{border-color:#e5c36e!important;background:#fff8e6;color:#80590b}.um-admin-review-changes:hover{background:#fff1cc}.um-admin-review-reject{border-color:#f0d0d0!important;background:#fff;color:#a33a3a}.um-admin-review-reject:hover{background:#fff0f0}
.um-admin-listing-empty{display:flex;align-items:center;gap:13px;margin-top:16px;padding:18px;border:1px dashed #cbd8cf;border-radius:10px;background:#f7fcf8}.um-admin-listing-empty>span{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#e2f4e8;color:#24784b;font-weight:900}.um-admin-listing-empty strong{color:#25254e;font-size:13px}.um-admin-listing-empty p{margin:2px 0 0;color:#7a8494;font-size:11px}
@media(max-width:900px){.um-admin-listing-grid{grid-template-columns:1fr}}
@media(max-width:520px){.um-admin-listing-card{padding:14px}.um-admin-listing-facts{grid-template-columns:repeat(2,minmax(0,1fr))}.um-admin-listing-title-row{flex-wrap:wrap}.um-admin-listing-actions button{flex:1 1 auto}}


.um-admin-listing-compact-card{padding:17px}.um-admin-listing-summary{display:grid;gap:6px;padding:11px 12px;border:1px solid #edf0f5;border-radius:8px;background:#fafbfe;color:#5e687b;font-size:11px}.um-admin-listing-view{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:38px;margin-top:12px;border:1px solid #dfe4ee;border-radius:8px;background:#fff;color:#25254e;font:750 11px var(--font);cursor:pointer;transition:background .15s,border-color .15s}.um-admin-listing-view:hover{border-color:#fab619;background:#fffaf0}
.um-admin-listing-modal-backdrop{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:22px;background:rgba(19,24,43,.58);backdrop-filter:blur(5px)}.um-admin-listing-modal{width:min(900px,100%);max-height:min(90vh,900px);overflow:auto;border:1px solid rgba(255,255,255,.65);border-radius:16px;background:#fff;box-shadow:0 28px 90px rgba(10,16,35,.28)}.um-admin-listing-modal-head{position:sticky;top:0;z-index:2;display:flex;align-items:flex-start;justify-content:space-between;gap:20px;padding:22px 24px 17px;border-bottom:1px solid #edf0f5;background:rgba(255,255,255,.97);backdrop-filter:blur(12px)}.um-admin-listing-modal-head h2{margin:5px 0;color:#25254e;font-size:22px;font-weight:850;letter-spacing:-.035em}.um-admin-listing-modal-head p{margin:0;color:#7b8494;font-size:12px}.um-admin-listing-modal-head p strong{color:#424d63}.um-admin-listing-modal-close{display:grid;place-items:center;flex:0 0 34px;width:34px;height:34px;border:1px solid #e6e9ef;border-radius:50%;background:#fff;color:#4b5568;font-size:23px;cursor:pointer}.um-admin-listing-modal-meta{display:flex;align-items:center;flex-wrap:wrap;gap:10px;padding:13px 24px;border-bottom:1px solid #edf0f5;color:#7d8798;font-size:11px}.um-admin-listing-modal-section{padding:18px 24px;border-bottom:1px solid #edf0f5}.um-admin-listing-modal-section h3{display:flex;align-items:center;gap:8px;margin:0 0 13px;color:#25254e;font-size:13px;font-weight:850}.um-admin-listing-modal-section h3 small{display:grid;place-items:center;min-width:21px;height:21px;padding:0 6px;border-radius:20px;background:#f1f3f8;color:#677186;font-size:10px}.um-admin-listing-detail-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;overflow:hidden;border:1px solid #e9edf3;border-radius:10px;background:#e9edf3}.um-admin-listing-detail-grid>div{min-width:0;padding:11px 12px;background:#fff}.um-admin-listing-detail-grid span{display:block;margin-bottom:5px;color:#929aaa;font-size:9px;font-weight:750;letter-spacing:.06em;text-transform:uppercase}.um-admin-listing-detail-grid strong{display:block;overflow-wrap:anywhere;color:#344057;font-size:11px;font-weight:750;line-height:1.5}.um-admin-listing-longtext{padding:14px;border:1px solid #edf0f5;border-radius:9px;background:#fafbfe;color:#536075;font-size:12px;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere}.um-admin-listing-photo-list{display:flex;flex-wrap:wrap;gap:8px}.um-admin-listing-photo-link{display:flex;align-items:center;gap:12px;padding:9px 12px;border:1px solid #e5e9f0;border-radius:8px;background:#fafbfe;color:#354159;font-size:11px;font-weight:750;cursor:pointer}.um-admin-listing-photo-link span{color:#66728a;font-size:10px}.um-admin-listing-review-box{background:#fcfdff}
@media(max-width:640px){.um-admin-listing-modal-backdrop{padding:8px;align-items:end}.um-admin-listing-modal{max-height:94vh;border-radius:15px}.um-admin-listing-modal-head,.um-admin-listing-modal-section{padding:16px}.um-admin-listing-modal-meta{padding:11px 16px}.um-admin-listing-modal-head h2{font-size:18px}.um-admin-listing-detail-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.um-admin-listing-actions button{flex:1 1 100%}}

.um-admin-enquiries .um-admin-enquiry-list{gap:8px;margin-top:10px}
.um-admin-enquiries .um-admin-enquiry-card{display:block;padding:12px 14px;border:1px solid #e8ebf1;border-radius:10px;box-shadow:none;transition:border-color .15s ease,background .15s ease}
.um-admin-enquiries .um-admin-enquiry-card:hover{transform:none;border-color:#d6dce8;background:#fcfdff;box-shadow:none}
.um-admin-enquiry-compact{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:18px;align-items:center}
.um-admin-enquiry-compact-head{display:flex;align-items:center;gap:10px;min-width:0}
.um-admin-enquiry-compact-head h3{margin:0;color:#25254e;font-size:13px;font-weight:850;letter-spacing:-.02em}
.um-admin-enquiry-compact-head .um-admin-enquiry-status{min-height:21px;padding:3px 8px;font-size:8px}
.um-admin-enquiry-compact-meta{display:flex;align-items:center;flex-wrap:wrap;gap:5px 10px;margin-top:5px;color:#8993a4;font-size:9px}
.um-admin-enquiry-compact-meta b{color:#46536a;font-weight:750}
.um-admin-enquiry-compact-meta time{margin-left:auto;font-variant-numeric:tabular-nums}
.um-admin-enquiry-compact-message{grid-column:1;max-width:100%;margin:7px 0 0;color:#667085;font-size:10px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}
.um-admin-enquiry-compact-controls{grid-column:2;grid-row:1 / span 3;display:flex;align-items:center;gap:7px}
.um-admin-enquiry-compact-controls select{width:125px;min-height:33px;padding:6px 8px!important;border:1px solid #e1e5ed!important;border-radius:7px!important;font-size:9px!important}
.um-admin-enquiry-compact-controls button{min-height:33px;padding:6px 11px;border:1px solid #25254e;border-radius:7px;background:#25254e;color:#fff;font:750 9px var(--font);white-space:nowrap;cursor:pointer}
.um-admin-enquiry-compact-controls button:hover{background:#34346a}
@media(max-width:640px){.um-admin-enquiry-compact{grid-template-columns:minmax(0,1fr);gap:8px}.um-admin-enquiry-compact-controls{grid-column:1;grid-row:auto}.um-admin-enquiry-compact-controls select{flex:1;width:auto}.um-admin-enquiry-compact-meta time{width:100%;margin-left:0}}

/* Compact single-column dealer review queue */
.um-admin-listing-grid{display:flex;flex-direction:column;gap:10px;margin-top:14px}
.um-admin-listing-card{padding:14px 16px;border:1px solid #e8ebf1;border-radius:10px;background:#fff;box-shadow:none}
.um-admin-listing-card:hover{border-color:#cbd2df;box-shadow:0 4px 14px rgba(37,37,78,.045)}
.um-admin-listing-topline{align-items:center}
.um-admin-listing-select,.um-admin-select-all{display:inline-flex;align-items:center;gap:9px;color:#858ba0;font-size:9px;font-weight:850;letter-spacing:.12em}
.um-admin-listing-select input,.um-admin-select-all input{width:15px;height:15px;accent-color:#25254e;cursor:pointer}
.um-admin-listing-title-row{align-items:center;margin:8px 0 9px}
.um-admin-listing-title-row h3{font-size:15px;margin-bottom:3px}
.um-admin-listing-summary{display:flex;flex-wrap:wrap;gap:5px 18px;color:#778195;font-size:10px}
.um-admin-listing-inline-stock{font-weight:800;color:#4b5670}
.um-admin-listing-view{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;padding:7px 10px;border:1px solid #e2e6ee;border-radius:7px;background:#fff;color:#25254e;font-size:10px;font-weight:800;cursor:pointer}
.um-admin-bulk-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:12px;padding:10px 12px;margin-top:14px;border:1px solid #e8ebf1;border-radius:9px;background:#fafbfc}
.um-admin-bulk-count{color:#7a8495;font-size:10px;font-weight:700}
.um-admin-bulk-actions{display:flex;flex-wrap:wrap;gap:7px;margin-left:auto}
.um-admin-bulk-actions button{min-height:31px;padding:6px 10px;border-radius:6px;font-size:10px;font-weight:800;cursor:pointer}
.um-admin-bulk-actions button:disabled{opacity:.4;cursor:not-allowed}
.um-admin-bulk-delete{border:1px solid #f0d5d5;background:#fff;color:#a33a3a}
.um-admin-inline-review{display:grid;grid-template-columns:minmax(160px,.28fr) minmax(0,1fr);gap:10px;margin-top:11px}
.um-admin-inline-review label{display:flex;flex-direction:column;gap:5px;color:#737d90;font-size:9px;font-weight:800}
.um-admin-inline-review input,.um-admin-inline-review textarea{width:100%;min-width:0;padding:7px 9px;border:1px solid #e1e5ec;border-radius:7px;background:#fff;color:#30394d;font:10px/1.45 var(--font)}
.um-admin-inline-review textarea{resize:vertical;min-height:34px}
.um-admin-inline-review input:focus,.um-admin-inline-review textarea:focus{outline:2px solid rgba(250,182,25,.35);border-color:#d5ad4c}
.um-admin-inline-actions{display:flex;flex-wrap:wrap;gap:7px;margin-top:9px}
.um-admin-inline-actions button{min-height:30px;padding:6px 11px;border-radius:6px;font-size:9px;font-weight:800;cursor:pointer}
.um-admin-request-docs{border:1px solid #d8e2f2;background:#f4f7fc;color:#38577f}
@media(max-width:640px){.um-admin-listing-card{padding:12px}.um-admin-listing-title-row{align-items:flex-start}.um-admin-inline-review{grid-template-columns:1fr}.um-admin-bulk-actions{width:100%;margin-left:0}.um-admin-bulk-actions button{flex:1}.um-admin-listing-view{padding:6px 8px}}
`}</style><div className="um-admin-wrap"><header className="admx-header um-admin-header"><div className="admx-brand"><img src="/logo.png" alt="Universal Motors" /><div><span>OWNER WORKSPACE</span><h1>Portal Administration</h1><p>Manage accounts, dealer submissions, purchases and customer enquiries</p></div></div><div className="admx-actions um-admin-actions"><a href="/admin/" className="admx-btn admx-btn--light" aria-label="Return to main admin dashboard">← Main Admin</a><a href="/admin/portal/" className="admx-btn admx-btn--light">Accounts directory</a><button type="button" onClick={refreshNow} disabled={refreshing} aria-live="polite" className="admx-btn admx-btn--light" style={{opacity:refreshing?0.65:1,cursor:refreshing?"wait":"pointer"}}>{refreshing?"Refreshing…":"↻ Refresh data"}</button><button onClick={logout} className="admx-btn admx-btn--dark">Log out</button></div></header>
 <section className="um-admin-overview"><div className="um-admin-overview-copy"><span className="um-admin-overview-kicker"><i/> OWNER WORKSPACE</span><h2>Marketplace operations, <em>under control.</em></h2><p>Monitor customer activity, manage dealer submissions and keep every transaction moving from one workspace.</p><div className="um-admin-overview-links"><a href="#dealer-review">Review inventory <span>↗</span></a><a href="#customer-enquiries">View enquiries <span>↗</span></a><a href="/admin/portal/">Manage accounts <span>↗</span></a></div></div><div className="um-admin-overview-art" aria-hidden="true"><div className="um-admin-orbit um-admin-orbit-one"/><div className="um-admin-orbit um-admin-orbit-two"/><div className="um-admin-overview-emblem"><img src="/logo.png" alt="Universal Motors Global Vehicle Marketplace" className="h-auto max-h-[64px] w-[118px] object-contain" /></div><div className="um-admin-art-chip um-admin-art-chip-top">GLOBAL REACH <b>↗</b></div><div className="um-admin-art-chip um-admin-art-chip-bottom"><i/> LIVE WORKSPACE</div></div></section>
 <nav className="um-admin-section-nav" aria-label="Admin workspace sections"><a href="#dealer-review">Inventory</a><a href="#purchase-create">New purchase</a><a href="#purchases-shipping">Shipping</a><a href="#customer-enquiries">Enquiries</a><a href="/admin/portal/">Accounts</a><a href="#document-vault">Documents</a></nav>
 <div className="um-admin-metrics">{[['Users',users.filter(u=>u.role!=='admin').length],['Dealer listings',listings.length],['Purchases',purchases.length],['Enquiries',enquiries.length],['Documents',docs.length]].map(([t,n])=><div key={String(t)} className="um-admin-metric"><div className="um-admin-metric-top"><span>{t}</span><b>LIVE</b></div><strong className="block text-2xl text-[#25254E]">{n}</strong><small>Current records</small></div>)}</div>
 <section id="dealer-review" className="um-admin-card um-admin-wide um-admin-listing-review">
  <div className="um-admin-card-head"><div><span className="um-admin-section-note">INVENTORY WORKFLOW</span><h2>Dealer listing review</h2><p>Approve, return or reject submissions directly from the review queue.</p></div><span className="um-admin-count">{listings.length} {listings.length===1?'submission':'submissions'}</span></div>
  {listings.length===0?<div className="um-admin-listing-empty"><span>✓</span><div><strong>All caught up</strong><p>There are no dealer listings awaiting review.</p></div></div>:<>
   <div className="um-admin-bulk-toolbar"><label className="um-admin-select-all"><input type="checkbox" aria-label="Select all dealer submissions" checked={listings.length>0&&selectedListingIds.length===listings.length} onChange={e=>setSelectedListingIds(e.target.checked?listings.map(x=>x.id):[])}/><span>Select all</span></label><span className="um-admin-bulk-count">{selectedListingIds.length} selected</span><div className="um-admin-bulk-actions"><button type="button" disabled={!selectedListingIds.length||bulkBusy} onClick={()=>void bulkListingAction('approved')} className="um-admin-review-approve">Approve selected</button><button type="button" disabled={!selectedListingIds.length||bulkBusy} onClick={()=>void bulkListingAction('rejected')} className="um-admin-review-reject">Reject selected</button><button type="button" disabled={!selectedListingIds.length||bulkBusy} onClick={()=>void bulkListingAction('delete')} className="um-admin-bulk-delete">Delete selected</button></div></div>
   <div className="um-admin-listing-grid">{listings.map(x=>{
    const data=x.listing_data||{}; const get=(...keys:string[])=>{for(const k of keys){const v=data[k];if(v!==undefined&&v!==null&&String(v).trim()!=='')return String(v)}return '—'};
    const status=String(x.status||'pending_review').replaceAll('_',' '); const pending=['pending','pending review','submitted','under review'].includes(status.toLowerCase());
    const title=x.title||[get('make','brand'),get('model'),get('year')].filter(v=>v!=='—').join(' ')||'Vehicle submission';
    return <article key={x.id} className="um-admin-listing-card um-admin-listing-compact-card">
     <div className="um-admin-listing-topline"><label className="um-admin-listing-select"><input type="checkbox" checked={selectedListingIds.includes(x.id)} aria-label={'Select '+title} onChange={e=>setSelectedListingIds(ids=>e.target.checked?[...ids,x.id]:ids.filter(id=>id!==x.id))}/><span>DEALER SUBMISSION</span></label><span className={'um-admin-listing-status '+(pending?'is-pending':status==='approved'?'is-approved':status==='rejected'?'is-rejected':'is-review')}>{status}</span></div>
     <div className="um-admin-listing-title-row"><div><h3>{title}</h3><p>Submitted by <strong>{x.dealer?.dealer_business_name||x.dealer?.username||'Dealer account'}</strong></p></div><button type="button" className="um-admin-listing-view" onClick={()=>setSelectedListing(x)}>View details <span aria-hidden="true">↗</span></button></div>
     <div className="um-admin-listing-summary"><span>{get('make','brand')} · {get('model')} · {get('year')}</span><span>{get('country','stock_country')} · {get('port','loading_port')}</span><span className="um-admin-listing-inline-stock">{x.stock_id||data.stock_id||'Stock ID pending'}</span></div>
     <div className="um-admin-inline-review"><label>Stock ID<input id={'listing-stock-'+x.id} defaultValue={x.stock_id||data.stock_id||''} placeholder="Assign before approval"/></label><label className="um-admin-inline-note">Admin note<textarea id={'listing-note-'+x.id} defaultValue={x.admin_note||''} rows={2} placeholder="Add feedback or specify required documents / changes…"/></label></div>
     <div className="um-admin-inline-actions"><button type="button" onClick={()=>void reviewInline(x,'approved')} className="um-admin-review-approve">Approve</button><button type="button" onClick={()=>void reviewInline(x,'rejected')} className="um-admin-review-reject">Reject</button><button type="button" onClick={()=>void reviewInline(x,'changes_required','Changes requested:')} className="um-admin-review-changes">Request changes</button><button type="button" onClick={()=>void reviewInline(x,'changes_required','Documents requested:')} className="um-admin-request-docs">Request documents</button></div>
    </article>
   })}</div>
  </>}
 </section>
 {selectedListing&&(()=>{
  const x=selectedListing; const data=x.listing_data||{}; const title=x.title||[data.make||data.brand,data.model,data.year].filter(Boolean).join(' ')||'Vehicle submission';
  const hidden=new Set(['images','vehicle_images','photos','image_paths']); const entries=Object.entries(data).filter(([k,v])=>!hidden.has(k.toLowerCase())&&v!==null&&v!==undefined&&String(v).trim()!=='');
  const photos=data.images||data.vehicle_images||data.photos||data.image_paths||[]; const photoList=Array.isArray(photos)?photos:[photos];
  const status=String(x.status||'pending_review').replaceAll('_',' '); const pending=['pending','pending review','submitted','under review'].includes(status.toLowerCase());
  return <div className="um-admin-listing-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectedListing(null);}}><section className="um-admin-listing-modal" role="dialog" aria-modal="true" aria-labelledby="um-listing-modal-title">
   <header className="um-admin-listing-modal-head"><div><span className="um-admin-section-note">DEALER SUBMISSION · FULL DETAILS</span><h2 id="um-listing-modal-title">{title}</h2><p>Submitted by <strong>{x.dealer?.dealer_business_name||x.dealer?.username||'Dealer account'}</strong></p></div><button type="button" className="um-admin-listing-modal-close" aria-label="Close listing details" onClick={()=>setSelectedListing(null)}>×</button></header>
   <div className="um-admin-listing-modal-meta"><span className={'um-admin-listing-status '+(pending?'is-pending':status==='approved'?'is-approved':status==='rejected'?'is-rejected':'is-review')}>{status}</span><span className="um-admin-listing-stock">{x.stock_id||data.stock_id||'Stock ID pending'}</span><span>Submitted {x.created_at?new Date(x.created_at).toLocaleString():'—'}</span></div>
   {photoList.length>0&&<section className="um-admin-listing-modal-section"><h3>Vehicle images <small>{photoList.length}</small></h3><div className="um-admin-listing-photo-list">{photoList.map((photo:any,i:number)=>{const path=typeof photo==='string'?photo:photo?.path||photo?.storage_path;return path?<button type="button" key={i} onClick={()=>void openDocument(path)} className="um-admin-listing-photo-link">Image {i+1}<span>Open securely ↗</span></button>:null})}</div></section>}
   <section className="um-admin-listing-modal-section"><h3>Vehicle details</h3><div className="um-admin-listing-detail-grid">{entries.map(([key,value])=><div key={key}><span>{key.replaceAll('_',' ')}</span><strong>{typeof value==='object'?JSON.stringify(value):String(value)}</strong></div>)}</div></section>
   {(data.description||data.specifications)&&<section className="um-admin-listing-modal-section"><h3>Description & specifications</h3><div className="um-admin-listing-longtext">{[data.description,data.specifications].filter(Boolean).join('\n\n')}</div></section>}
  </section></div>;
 })()}
 <section id="purchase-create" className="um-admin-card um-admin-wide"><div className="um-admin-card-head"><div><span className="um-admin-section-note">NEW TRANSACTION</span><h2>Create customer purchase</h2><p>Register a purchase and link it to a customer account.</p></div></div><form onSubmit={createPurchase} className="um-admin-purchase-form"><label className="um-admin-purchase-field"><span>Customer account <b>Required</b></span><select required className={input+" um-admin-input"} value={purchaseDraft.customer_id} onChange={e=>setPurchaseDraft({...purchaseDraft,customer_id:e.target.value})}><option value="">Select customer</option>{users.filter(u=>u.role==='customer').map(u=><option key={u.id} value={u.id}>{u.full_name||u.username} (@{u.username})</option>)}</select></label><label className="um-admin-purchase-field"><span>Vehicle title <b>Required</b></span><input required className={input+" um-admin-input"} placeholder="e.g. Toyota Land Cruiser 2022" value={purchaseDraft.vehicle_title} onChange={e=>setPurchaseDraft({...purchaseDraft,vehicle_title:e.target.value})}/></label><label className="um-admin-purchase-field"><span>Purchase reference <b>Required</b></span><input required className={input+" um-admin-input"} placeholder="Enter purchase reference" value={purchaseDraft.purchase_reference} onChange={e=>setPurchaseDraft({...purchaseDraft,purchase_reference:e.target.value})}/></label><label className="um-admin-purchase-field"><span>Stock ID <small>Optional</small></span><input className={input+" um-admin-input"} placeholder="Enter stock ID" value={purchaseDraft.stock_id} onChange={e=>setPurchaseDraft({...purchaseDraft,stock_id:e.target.value})}/></label><button type="submit" className="um-admin-button um-admin-button-yellow">Create purchase record <span aria-hidden="true">→</span></button></form></section>
 <section id="purchases-shipping" className="um-admin-card um-admin-wide"><div className="um-admin-card-head"><div><span className="um-admin-section-note">ORDER MANAGEMENT</span><h2>Customer purchases & shipping</h2><p>Track customer orders and update their shipping progress.</p></div><span className="um-admin-count">{purchases.length}</span></div>{purchases.length===0?<p className="text-sm text-slate-500">No purchases entered.</p>:purchases.map(p=><div key={p.id} className="um-admin-record um-admin-purchase-row"><div><strong>{p.vehicle_title}</strong><p className="text-xs text-slate-500">{p.purchase_reference} · Customer {p.customer_id}</p></div><select id={'ship-'+p.id} className={input+" um-admin-input"} defaultValue={p.shipping_status}>{['not_started','booking_confirmed','in_transit','at_port','customs','ready_for_collection','delivered'].map(s=><option key={s} value={s}>{s.replaceAll('_',' ')}</option>)}</select><div className="flex gap-2"><input id={'shipnote-'+p.id} className={input+" um-admin-input"} placeholder="Shipping update" defaultValue={p.shipping_notes}/><button onClick={()=>shipping(p,(document.getElementById('ship-'+p.id) as HTMLSelectElement).value,(document.getElementById('shipnote-'+p.id) as HTMLInputElement).value)} className="rounded-lg bg-[#FAB619] px-3 text-xs font-bold">Save</button></div><div className="md:col-span-3 flex flex-wrap items-center gap-3"><label className="text-xs font-semibold text-slate-600">Attach CAP document <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={e=>{const file=e.target.files?.[0];if(file)void uploadCap(file,p);e.currentTarget.value='';}} className="ml-2 max-w-full text-xs"/></label>{docs.filter(d=>d.purchase_id===p.id&&d.document_type==='customer_cap').map(d=><button key={d.id} onClick={()=>openDocument(d.storage_path)} className="text-xs font-bold text-[#25254E] underline">Open CAP: {d.original_filename}</button>)}</div></div>)}</section>
 <section id="customer-enquiries" className="um-admin-card um-admin-wide um-admin-enquiries"><div className="um-admin-card-head"><div><span className="um-admin-section-note">CUSTOMER SERVICE</span><h2>Customer enquiries</h2><p>Review incoming requests, manage their progress and keep customers informed.</p></div><span className="um-admin-count">{enquiries.length} total</span></div><div className="um-admin-enquiry-toolbar"><label className="um-admin-enquiry-search"><span>⌕</span><input value={enquiryQuery} onChange={e=>setEnquiryQuery(e.target.value)} placeholder="Search vehicle, customer, stock ID or message…"/></label><select aria-label="Filter enquiries by status" className="um-admin-input um-admin-filter-select" value={enquiryFilter} onChange={e=>setEnquiryFilter(e.target.value)}><option value="all">All statuses</option><option value="new">New</option><option value="contacted">Contacted</option><option value="quoted">Quoted</option><option value="negotiation">Negotiation</option><option value="converted">Converted</option><option value="lost">Lost</option></select><span className="um-admin-results-count">{enquiries.filter(e=>(enquiryFilter==="all"||enquiryStatus(e.status)===enquiryFilter)&&[e.vehicle_title,e.stock_id,e.message,users.find(u=>u.id===e.customer_id)?.username].some(v=>String(v||"").toLowerCase().includes(enquiryQuery.toLowerCase()))).length} shown</span></div>{enquiries.length===0?<p className="um-admin-empty-state">No customer enquiries yet. New customer requests will appear here.</p>:<div className="um-admin-enquiry-list">{enquiries.filter(e=>(enquiryFilter==="all"||enquiryStatus(String(e.status||'new'))===enquiryFilter)&&[e.vehicle_title,e.stock_id,e.message,users.find(u=>u.id===e.customer_id)?.username].some(v=>String(v||"").toLowerCase().includes(enquiryQuery.toLowerCase()))).map(e=>{const customer=users.find(u=>u.id===e.customer_id);return <article key={e.id} className="um-admin-enquiry-card"><div className="um-admin-enquiry-compact">
 <div className="um-admin-enquiry-compact-head"><h3>{e.vehicle_title||'Vehicle enquiry'}</h3><span className={'um-admin-enquiry-status is-'+enquiryStatus(String(e.status||'new')).toLowerCase()}>{enquiryStatus(String(e.status||'new')).replaceAll('_',' ')}</span></div>
 <div className="um-admin-enquiry-compact-meta"><b>{customer?.full_name||'Name not provided'}</b><span>@{customer?.username||'unknown'}</span><span>Stock: {e.stock_id||'—'}</span><time dateTime={e.created_at}>{new Date(e.created_at).toLocaleString()}</time></div>
 <p className="um-admin-enquiry-compact-message">{e.message||'No message provided.'}</p>
 <div className="um-admin-enquiry-compact-controls"><label className="sr-only" htmlFor={'enq-'+e.id}>Update enquiry status</label><select className={input+" um-admin-input"} defaultValue={enquiryStatus(e.status)} id={'enq-'+e.id}>{['new','contacted','quoted','negotiation','converted','lost'].map(status=><option key={status} value={status}>{status.charAt(0).toUpperCase()+status.slice(1)}</option>)}</select><button type="button" onClick={()=>updateEnquiry(e.id,(document.getElementById('enq-'+e.id) as HTMLSelectElement).value)}>Save status</button></div>
 </div></article>})}</div>}{enquiries.length>0&&enquiries.filter(e=>(enquiryFilter==="all"||enquiryStatus(String(e.status||'new'))===enquiryFilter)&&[e.vehicle_title,e.stock_id,e.message,users.find(u=>u.id===e.customer_id)?.username].some(v=>String(v||"").toLowerCase().includes(enquiryQuery.toLowerCase()))).length===0&&<p className="um-admin-empty-state">No enquiries match these filters. Try another search or status.</p>}</section>
 <section id="account-directory" className="um-admin-card um-admin-wide um-admin-directory"><div className="um-admin-card-head"><div><span className="um-admin-section-note">CUSTOMER & DEALER ACCESS</span><h2>Accounts directory & profile executor</h2><p>Search a username and load its private profile temporarily in this admin session. No public profile page or permanent profile URL is created.</p></div><span className="um-admin-count">{users.filter(u=>u.role==='customer'||u.role==='dealer').length} accounts</span></div>
 <div className="um-admin-directory-tools"><label className="um-admin-directory-search"><span aria-hidden="true">⌕</span><input aria-label="Search customer and dealer accounts" value={accountSearch} onChange={e=>setAccountSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){const match=users.find(u=>(u.role==='customer'||u.role==='dealer')&&u.username?.toLowerCase()===accountSearch.trim().replace(/^@/,'').toLowerCase());if(match)void executeAccount(match);else setMessage('No customer or dealer found for that username.');}}} placeholder="Search by username, name, email, phone or country…"/></label><button type="button" disabled={accountLoading||!accountSearch.trim()} onClick={()=>{const q=accountSearch.trim().replace(/^@/,'').toLowerCase();const match=users.find(u=>(u.role==='customer'||u.role==='dealer')&&[u.username,u.full_name,u.email,u.phone,u.country].some(v=>String(v||'').toLowerCase().includes(q)));if(match)void executeAccount(match);else setMessage('No customer or dealer found for that search.');}} className="um-admin-directory-execute">{accountLoading?<><span className="um-admin-spinner"/>Loading profile…</>:<>Execute profile <span aria-hidden="true">→</span></>}</button></div>
 <div className="um-admin-directory-summary"><span>ACCOUNT RECORDS</span><b>{users.filter(u=>(u.role==='customer'||u.role==='dealer')&&[u.username,u.full_name,u.dealer_business_name,u.email,u.phone,u.country].some(v=>String(v||'').toLowerCase().includes(accountSearch.toLowerCase().replace(/^@/,'')))).length} matching accounts</b><small>Private account data · Admin access only</small></div>
 <div className="um-admin-table-wrap um-admin-directory-table-wrap"><table className="um-admin-table um-admin-directory-table"><thead><tr><th>Username</th><th>Name / Business</th><th>Contact details</th><th>Country</th><th>Account type</th><th><span className="sr-only">Action</span></th></tr></thead><tbody>{users.filter(u=>(u.role==='customer'||u.role==='dealer')&&[u.username,u.full_name,u.dealer_business_name,u.email,u.phone,u.country].some(v=>String(v||'').toLowerCase().includes(accountSearch.toLowerCase().replace(/^@/,'')))).map(u=><tr key={u.id}><td><span className="um-admin-account-username">@{u.username}</span><small className="um-admin-account-sub">Account username</small></td><td><strong className="um-admin-account-name">{u.full_name||u.dealer_business_name||'Name not provided'}</strong>{u.role==='dealer'&&u.dealer_business_name&&<small className="um-admin-account-sub">{u.dealer_business_name}</small>}</td><td><span className="um-admin-account-email">{u.email||'Email not provided'}</span><small className="um-admin-account-sub">{u.phone||'No phone number'}</small></td><td><span className="um-admin-account-country">{u.country||'Not provided'}</span></td><td><span className={'um-admin-role-pill '+(u.role==='dealer'?'is-dealer':'is-customer')}>{u.role==='dealer'?'Dealer':'Customer'}</span>{u.role==='dealer'&&<small className="um-admin-account-status">{String(u.dealer_verification_status||'not_submitted').replaceAll('_',' ')}</small>}</td><td><button type="button" onClick={()=>void executeAccount(u)} className="um-admin-directory-row-action">Open profile <span aria-hidden="true">↗</span></button></td></tr>)}</tbody></table>{users.filter(u=>(u.role==='customer'||u.role==='dealer')&&[u.username,u.full_name,u.dealer_business_name,u.email,u.phone,u.country].some(v=>String(v||'').toLowerCase().includes(accountSearch.toLowerCase().replace(/^@/,'')))).length===0&&<p className="um-admin-empty-state">No accounts match this search. Try another username, name or contact detail.</p>}</div>
 {activeAccount && accountData ? (
  <section className="um-admin-profile-panel" aria-label="Temporary account profile">
   <div className="um-admin-profile-heading">
    <div className="um-admin-profile-identity">
     <span className="um-admin-profile-avatar">{String(activeAccount.full_name || activeAccount.dealer_business_name || activeAccount.username || 'U').trim().charAt(0).toUpperCase()}</span>
     <div>
      <span className="um-admin-profile-eyebrow"><i /> TEMPORARY ADMIN PROFILE · ACTIVE SESSION ONLY</span>
      <h3>{activeAccount.full_name || activeAccount.dealer_business_name || activeAccount.username}</h3>
      <p>@{activeAccount.username} <span>·</span> <b>{activeAccount.role}</b></p>
     </div>
    </div>
    <button type="button" onClick={closeAccount} className="um-admin-profile-close" aria-label="Close temporary account profile"><span aria-hidden="true">×</span> Close profile</button>
   </div>
   <div className="um-admin-profile-section-title"><div><span>01 / ACCOUNT INFORMATION</span><h4>Profile details</h4></div><small>Private account data</small></div>
   <div className="um-admin-profile-details">
    {[
     ['Email', activeAccount.email], ['Phone', activeAccount.phone], ['WhatsApp', activeAccount.whatsapp],
     ['Country', activeAccount.country], ['City', activeAccount.city], ['Address', activeAccount.address],
     ['Preferred contact', activeAccount.preferred_contact], ['Joined', activeAccount.created_at ? new Date(activeAccount.created_at).toLocaleString() : 'Not provided'],
     ...(activeAccount.role === 'dealer' ? [
      ['Business', activeAccount.dealer_business_name], ['Owner', activeAccount.dealer_owner_name],
      ['Website', activeAccount.dealer_website], ['Registration', activeAccount.dealer_registration_number],
      ['Verification', activeAccount.dealer_verification_status]
     ] : [])
    ].map(([label, value]) => (
     <div className="um-admin-profile-detail" key={String(label)}>
      <small>{label}</small><b>{value || 'Not provided'}</b>
     </div>
    ))}
   </div>
   {activeAccount.role === 'customer' && (
    <>
     <div className="um-admin-profile-section-title"><div><span>02 / CUSTOMER ACTIVITY</span><h4>Account activity</h4></div></div>
     <div className="um-admin-profile-stats">
      {[
       ['Saved vehicles', accountData.saved.length],
       ['Enquiries', accountData.enquiries.length],
       ['Completed enquiries', accountData.enquiries.filter((item: any) => item.status === 'closed').length],
       ['Purchases', accountData.purchases.length]
      ].map(([label, value]) => <div className="um-admin-profile-stat" key={String(label)}><b>{value}</b><span>{label}</span></div>)}
     </div>
     <div className="um-admin-profile-content-grid">
      <article className="um-admin-profile-content-card">
       <h4>Saved vehicles <span>{accountData.saved.length}</span></h4>
       {accountData.saved.length ? accountData.saved.map((item: any) => (
        <div key={item.id} className="um-admin-profile-list-item">
         <b>{item.vehicle_title}</b><p>{item.stock_id || 'No stock ID'} · {new Date(item.created_at).toLocaleString()}</p>
         {item.vehicle_url && <a href={item.vehicle_url} target="_blank" rel="noreferrer">Open listing ↗</a>}
        </div>
       )) : <p className="um-admin-profile-empty">No saved vehicles.</p>}
      </article>
      <article className="um-admin-profile-content-card">
       <h4>Enquiries <span>{accountData.enquiries.length}</span></h4>
       {accountData.enquiries.length ? accountData.enquiries.map((item: any) => (
        <div key={item.id} className="um-admin-profile-list-item">
         <div className="um-admin-profile-item-heading"><b>{item.vehicle_title}</b><span>{enquiryStatus(item.status)}</span></div>
         <div className="um-admin-profile-enquiry-status"><label htmlFor={"profile-enq-"+item.id}>Sales pipeline status</label><select id={"profile-enq-"+item.id} className={input} defaultValue={enquiryStatus(item.status)}>{["new","contacted","quoted","negotiation","converted","lost"].map((status:string)=><option key={status} value={status}>{status.charAt(0).toUpperCase()+status.slice(1)}</option>)}</select><button type="button" onClick={()=>void updateEnquiry(item.id,(document.getElementById("profile-enq-"+item.id) as HTMLSelectElement).value)}>Save status</button></div>
         <p>{item.message}</p><small>{item.stock_id || 'General enquiry'} · {new Date(item.created_at).toLocaleString()}</small>
        </div>
       )) : <p className="um-admin-profile-empty">No enquiries.</p>}
      </article>
      <article className="um-admin-profile-content-card um-admin-profile-card-wide">
       <h4>Purchases & shipping <span>{accountData.purchases.length}</span></h4>
       {accountData.purchases.length ? accountData.purchases.map((item: any) => (
        <div key={item.id} className="um-admin-profile-list-item">
         <b>{item.vehicle_title}</b><p>{item.purchase_reference} · {item.purchase_status} · {item.shipping_status}</p>
         <small>{item.stock_id || '—'} · {item.shipping_notes || 'No shipping notes'}</small>
         {(item.shipping_events || []).map((event: any) => <small key={event.id} className="um-admin-profile-event">{event.status} · {event.details} · {new Date(event.occurred_at).toLocaleString()}</small>)}
        </div>
       )) : <p className="um-admin-profile-empty">No purchases.</p>}
      </article>
     </div>
    </>
   )}
   {activeAccount.role === 'dealer' && (
    <article className="um-admin-profile-content-card um-admin-profile-dealer-card">
     <div className="um-admin-profile-section-title"><div><span>02 / DEALER ACTIVITY</span><h4>Dealer submissions</h4></div><small>{accountData.submissions.length} records</small></div>
     {accountData.submissions.length ? accountData.submissions.map((item: any) => (
      <div key={item.id} className="um-admin-profile-list-item">
       <div className="um-admin-profile-item-heading"><b>{item.title}</b><span>{item.status}</span></div>
       <p>{item.vehicle_type} · {item.stock_id || 'No stock ID'} · {new Date(item.created_at).toLocaleString()}</p>
       <pre>{JSON.stringify(item.listing_data, null, 2)}</pre>
      </div>
     )) : <p className="um-admin-profile-empty">No stock submissions.</p>}
    </article>
   )}
   <article className="um-admin-profile-content-card um-admin-profile-documents">
    <h4>Private documents <span>{accountData.documents.length}</span></h4>
    {accountData.documents.length ? accountData.documents.map((item: any) => (
     <div key={item.id} className="um-admin-profile-document">
      <div><b>{item.original_filename}</b><small>{item.document_type} · {new Date(item.created_at).toLocaleString()}</small></div>
      <button type="button" onClick={() => void openDocument(item.storage_path)}>Open securely ↗</button>
     </div>
    )) : <p className="um-admin-profile-empty">No uploaded documents.</p>}
   </article>
  </section>
 ) : null}
 </section>
 <section id="audit-log" className="um-admin-card um-admin-wide um-admin-audit-section"><div className="um-admin-card-head"><div><span className="um-admin-section-note">SECURITY & AUDIT</span><h2>Recent admin activity</h2><p>A simple timeline of actions performed in the marketplace.</p></div><span className="um-admin-count">{audit.length} recent</span></div>{audit.length===0?<div className="um-admin-audit-empty"><span aria-hidden="true">✓</span><div><b>No recorded admin actions yet</b><p>Administrator activity will appear here as changes are made.</p></div></div>:<div className="um-admin-audit-ticker">{audit.map(a=>{const action=String(a.action||'admin action').replaceAll('_',' ');const entity=String(a.entity_type||'record').replaceAll('_',' ');const status=typeof a.details?.status==='string'?a.details.status.replaceAll('_',' '):'';const description=status?`Admin changed ${entity} status to ${status}.`:`Admin: ${action}${entity&&entity!=='record'?` · ${entity}`:''}.`;return <article key={a.id} className="um-admin-audit-tick"><span className="um-admin-audit-tick-dot" aria-hidden="true"></span><p>{description}</p><time dateTime={a.created_at}>{new Date(a.created_at).toLocaleString()}</time></article>})}</div>}</section>
 <section id="document-vault" className="um-admin-card um-admin-wide um-admin-vault"><div className="um-admin-card-head"><div><span className="um-admin-section-note">SECURE FILE VAULT</span><h2>Private customer / dealer documents</h2><p>Private files are opened through temporary five-minute signed links.</p></div><span className="um-admin-count">{docs.length}</span></div>{docs.length===0?<div className="um-admin-vault-empty"><span aria-hidden="true">⌁</span><p>No private documents have been uploaded.</p></div>:<div className="um-admin-vault-list">{docs.map(d=><article key={d.id} className="um-admin-vault-item"><div className="um-admin-vault-file-icon" aria-hidden="true">↳</div><div className="um-admin-vault-file-info"><strong title={d.original_filename}>{d.original_filename}</strong><div className="um-admin-vault-meta"><span>{String(d.document_type||"document").replaceAll("_"," ")}</span><span className="um-admin-vault-owner">Owner {d.owner_id}</span><time dateTime={d.created_at}>{new Date(d.created_at).toLocaleString()}</time></div></div><button type="button" onClick={()=>openDocument(d.storage_path)} className="um-admin-vault-open">Open securely <span>↗</span><small>5 min link</small></button></article>)}</div>}</section>
 {message&&<p role="status" className="um-admin-feedback"><span aria-hidden="true">●</span>{message}</p>}</div></main>;
}
