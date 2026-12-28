import { NextRequest, NextResponse } from 'next/server';
import { VEHICLES } from '@/data/vehicles';
import { COMPANY } from '@/lib/config';
import { saveDirectChatTurn } from '@/lib/adminStore';
import { allowRequest, hasOversizedBody, requestIp } from '@/lib/apiProtection';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function clean(s: string) { return s.toLowerCase().replace(/[^a-z0-9\s-]/g,' ').replace(/\s+/g,' ').trim(); }

export async function POST(req: NextRequest) {
  if (hasOversizedBody(req, 4_000)) return NextResponse.json({ reply: 'Request is too large.' }, { status: 413 });
  if (!allowRequest(`directchat:${requestIp(req)}`, 20, 60_000)) return NextResponse.json({ reply: 'Please wait a moment before sending another message.' }, { status: 429, headers: { 'retry-after': '60' } });
  try {
    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > 4_000) return NextResponse.json({ reply: 'Request is too large.' }, { status: 413 });
    const body = JSON.parse(rawBody) as Record<string, unknown>;
    const message = typeof body.message === 'string' ? body.message.slice(0,1000) : '';
    const conversationId = typeof body.conversationId === 'string' ? body.conversationId : '';
    if (conversationId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(conversationId)) return NextResponse.json({ reply: 'Invalid conversation reference.' }, { status: 400 });
    if (!message.trim()) return NextResponse.json({reply:'Please enter a message.'},{status:400});
    const q = clean(message);
    const wantsHuman = /human|agent|person|sales team|speak to|call me|contact me|representative/.test(q);
    const wantsShipping = /ship|shipping|freight|delivery|import|roro|container|customs|duty/.test(q);
    const wantsInventory = /car|vehicle|suv|truck|machinery|excavator|toyota|honda|nissan|isuzu|mitsubishi|hybrid|sedan|van|pickup|pick up|budget|price|stock|available|show me|find me/.test(q);
    const categories = q.includes('truck') ? ['trucks'] : q.includes('machinery') || q.includes('excavator') ? ['machinery'] : ['cars'];
    const makes = ['toyota','honda','nissan','isuzu','mitsubishi','hino','bmw','subaru','kia','caterpillar','komatsu','doosan','howo','land rover'];
    const make = makes.find(x=>q.includes(x));
    const bodyType = ['suv','sedan','hatchback','mini-van','pickup','pick-up'].find(x=>q.includes(x));
    const yearMatch = q.match(/\b(19[8-9]\d|20[0-3]\d)\b/);
    const priceMatch = q.match(/(?:under|below|max|budget|less than)\s*\$?\s*([\d,]+)/);
    const maxPrice = priceMatch ? Number(priceMatch[1].replace(/,/g,'')) : null;
    const inventory = VEHICLES.filter(v=>v.status==='available' && (!wantsInventory || categories.includes(v.type)) && (!make || v.brand.replace(/-/g,' ').includes(make)) && (!bodyType || v.body===bodyType || (bodyType==='pickup' && v.body==='pick-up')) && (!yearMatch || v.year>=Number(yearMatch[1])) && (maxPrice===null || (v.priceUsd!==null && v.priceUsd<=maxPrice)));
    const ranked = inventory.slice().sort((a,b)=>(b.addedAt||'').localeCompare(a.addedAt||'')).slice(0,4);
    const cards = ranked.map(v=>({stockId:v.stockId,title:v.brand.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase())+' '+v.modelName,year:v.year,priceUsd:v.priceUsd,mileageKm:v.mileageKm,href:'/all-stock/'}));
    let reply = '';
    if (wantsHuman) reply = 'Absolutely. Our sales team can help with quotations, shipping and availability. Email '+COMPANY.email.sales+' or WhatsApp us at https://wa.me/'+COMPANY.whatsapp+'. Please share your name, destination country and preferred vehicle so the team can assist faster. This chat does not currently create a live agent ticket.';
    else if (wantsShipping) reply = 'Universal Motors exports vehicles and machinery internationally. The company lists RoRo and container shipping options. Shipping cost, route, transit time, import duties and eligibility depend on your destination and the specific vehicle. Please tell me your destination country and the stock item you are considering. Our team can confirm a formal landed-cost estimate at '+COMPANY.email.sales+'.';
    else if (wantsInventory && cards.length) reply = 'I found '+cards.length+' matching available listing(s) in the current website inventory snapshot. These are indicative FOB USD prices where shown; stock and final pricing must be reconfirmed by our team.';
    else if (wantsInventory) reply = 'I could not find an exact match in the current inventory snapshot. Try another make, vehicle type or budget, or browse all stock. Inventory shown here may change and must be confirmed by sales.';
    else if (/hello|hi|hey|good morning|good afternoon/.test(q)) reply = 'Hello! Welcome to Universal Motors. Are you looking for a car, truck or machinery? Also, which country will you import it to?';
    else if (/country|where.*ship|destination/.test(q)) reply = 'We support international enquiries. Which destination country should I use to narrow down suitable stock and explain the import considerations?';
    else if (/price|cost|quote/.test(q)) reply = 'Vehicle prices shown on the website are generally FOB USD and may change. Import freight, insurance, duties, taxes and local charges are separate unless confirmed in a written quotation. Tell me the vehicle and destination country to narrow this down.';
    else reply = 'I can help you search the available inventory, compare vehicles, explain the export process and collect the details our sales team needs. Tell me your destination country, vehicle type and approximate budget in USD.';
    let chatSaved = false;
    if (conversationId) {
      try { await saveDirectChatTurn(conversationId, message, reply); chatSaved = true; }
      catch (error) { console.error('[directchat] conversation persistence failed:', error instanceof Error ? error.message : 'unknown error'); }
    }
    return NextResponse.json({reply,vehicles:cards,chatSaved});
  } catch { return NextResponse.json({reply:'Sorry, I could not process that message. Please try again.'},{status:400}); }
}
