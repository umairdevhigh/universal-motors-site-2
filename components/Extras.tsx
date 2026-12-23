'use client';
// Client islands added in the December 2026 redesign: destination panel (eligibility + landed cost),
// saved vehicles and compare, floating WhatsApp, mobile sticky bar, homepage finder.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { estimate, type Rates } from '@/data/duties';
import type { Vehicle } from '@/data/vehicles';
import type { Extra } from '@/messages/extra';
import { track } from './client';
import { portalSupabase } from '@/lib/portalSupabase';

const f = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => (v[k] !== undefined ? String(v[k]) : `{${k}}`));
const usd = (n: number) => 'US$ ' + new Intl.NumberFormat('en', { maximumFractionDigits: 0 }).format(n);

// ------------------------------------------------------------ saved vehicles (localStorage)
export interface SavedItem { id: string; url: string; name: string; price: number | null; origin: string; year: number; spec: string[] }
const KEY = 'um_saved';
const listeners = new Set<() => void>();
let snapshot = '[]';
function read(): string { try { return localStorage.getItem(KEY) || '[]'; } catch { return '[]'; } }
function write(items: SavedItem[]) { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* storage blocked */ } snapshot = JSON.stringify(items); listeners.forEach((l) => l()); }
function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { snapshot = read(); cb(); } };
  window.addEventListener('storage', onStorage);
  snapshot = read(); cb();
  return () => { listeners.delete(cb); window.removeEventListener('storage', onStorage); };
}
async function syncPortalSaved(item: SavedItem, remove = false): Promise<{ authenticated: boolean; error?: string }> {
  const db = portalSupabase();
  if (!db) return { authenticated: false };
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError) return { authenticated: false, error: authError.message };
  if (!user) return { authenticated: false };
  const result = remove
    ? await db.from('customer_saved_vehicles').delete().eq('customer_id', user.id).eq('stock_id', item.id)
    : await db.from('customer_saved_vehicles').upsert({
        customer_id: user.id, stock_id: item.id, vehicle_title: item.name,
        vehicle_url: item.url || ''
      }, { onConflict: 'customer_id,stock_id' });
  if (result.error) return { authenticated: true, error: result.error.message };
  return { authenticated: true };
}
function useSaved(): SavedItem[] {
  const raw = useSyncExternalStore(subscribe, () => snapshot, () => '[]');
  return useMemo(() => { try { return JSON.parse(raw) as SavedItem[]; } catch { return []; } }, [raw]);
}

export function SaveButton({ item, t, className = '' }: { item: SavedItem; t: Extra['card']; className?: string }) {
  const saved = useSaved();
  const on = saved.some((s) => s.id === item.id);
  const [saving, setSaving] = useState(false);
  async function toggle(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (saving) return;
    setSaving(true);
    try {
      const result = await syncPortalSaved(item, on);
      if (result.error) {
        window.dispatchEvent(new CustomEvent('um:saved-sync-error', { detail: result.error }));
        return;
      }
      write(on ? saved.filter((s) => s.id !== item.id) : [...saved, item]);
      if (!on) track('save_vehicle', { vehicle_stock_id: item.id });
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Could not save this vehicle.';
      window.dispatchEvent(new CustomEvent('um:saved-sync-error', { detail }));
    } finally {
      setSaving(false);
    }
  }
  return (
    <button type="button" className={`save ${on ? 'is-on' : ''} ${className}`} aria-pressed={on} aria-busy={saving} disabled={saving} aria-label={`${on ? t.saved : t.save}: ${item.name}`}
      onClick={toggle}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 21s-7-4.6-9.3-9A5.3 5.3 0 0 1 12 6a5.3 5.3 0 0 1 9.3 6c-2.3 4.4-9.3 9-9.3 9z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
      <span className="sr">{saving ? 'Saving…' : on ? t.saved : t.save}</span>
    </button>
  );
}

export function SavedPanel({ t, tc, labels }: { t: Extra['saved']; tc: Extra['cmp']; labels: string }) {
  const saved = useSaved();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<string[]>([]);
  const [cmp, setCmp] = useState(false);
  const chosen = saved.filter((s) => pick.includes(s.id));
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); setCmp(false); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  return (
    <div className="saved">
      <button type="button" className="saved__btn saved__btn--icon" aria-label={`${labels}: ${saved.length}`} title={`${labels}: ${saved.length}`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M20.8 8.8c0 5.1-8.8 11-8.8 11s-8.8-5.9-8.8-11A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 8.8 2.6Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <b className="saved__n">{saved.length}</b>
      </button>
      {open && (
        <div className="saved__pop" role="dialog" aria-label={t.title}>
          <div className="saved__head"><strong>{t.title}</strong><button type="button" className="linkbtn" onClick={() => setOpen(false)}>{t.close}</button></div>
          {saved.length === 0 ? <p className="muted">{t.empty}</p> : (
            <>
              <ul className="saved__list">
                {saved.map((s) => (
                  <li key={s.id}>
                    <label className="saved__pick"><input type="checkbox" checked={pick.includes(s.id)} onChange={(e) => setPick(e.target.checked ? [...pick, s.id].slice(-3) : pick.filter((p) => p !== s.id))} /></label>
                    <a href={s.url}>{s.name} {s.year}</a>
                    <span className="muted">{s.price != null ? usd(s.price) : ''}</span>
                    <button type="button" className="linkbtn" aria-label={`${t.remove}: ${s.name}`} onClick={() => { write(saved.filter((x) => x.id !== s.id)); void syncPortalSaved(s,true); }}>×</button>
                  </li>
                ))}
              </ul>
              <div className="saved__foot">
                <button type="button" className="btn btn--primary btn--sm" disabled={chosen.length < 2} onClick={() => { setCmp(true); track('compare_vehicles', { count: chosen.length }); }}>{t.compare}</button>
                <button type="button" className="linkbtn" onClick={() => { write([]); setPick([]); const db=portalSupabase(); void db?.auth.getUser().then(({data})=>data.user?db.from('customer_saved_vehicles').delete().eq('customer_id',data.user.id):undefined); }}>{t.clear}</button>
              </div>
            </>
          )}
        </div>
      )}
      {cmp && chosen.length >= 2 && (
        <div className="modal" role="dialog" aria-modal="true" aria-label={tc.title}>
          <div className="modal__box">
            <div className="saved__head"><strong>{tc.title}</strong><button type="button" className="linkbtn" onClick={() => setCmp(false)}>{tc.close}</button></div>
            <div className="tablewrap"><table className="cmp">
              <thead><tr><th />{chosen.map((s) => <th key={s.id}><a href={s.url}>{s.name} {s.year}</a></th>)}</tr></thead>
              <tbody>
                <tr><th>FOB</th>{chosen.map((s) => <td key={s.id}>{s.price != null ? usd(s.price) : '—'}</td>)}</tr>
                <tr><th>Origin</th>{chosen.map((s) => <td key={s.id}>{s.origin}</td>)}</tr>
                {[0, 1, 2, 3, 4].map((i) => <tr key={i}><th>{['Mileage / hours', 'Engine', 'Transmission', 'Fuel', 'Steering'][i]}</th>{chosen.map((s) => <td key={s.id}>{s.spec[i] || '—'}</td>)}</tr>)}
              </tbody>
            </table></div>
          </div>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------ destination panel on the listing page
export interface DestOption {
  slug: string; name: string; transit: [number, number]; port: string; freight: number;
  limit: number | null; lhdOnly: boolean; canada15: boolean;
  rates: Rates | null; verified: boolean; note: string;
}
export function DestinationPanel({ t, vehicle, dests, waBase, sale }: { t: Extra['prod']; vehicle: Pick<Vehicle, 'stockId' | 'priceUsd' | 'type' | 'year' | 'steering'>; dests: DestOption[]; waBase: string; sale: boolean }) {
  const [slug, setSlug] = useState('');
  const [mine, setMine] = useState<{ d: string; e: string; v: string }>({ d: '', e: '', v: '' });
  useEffect(() => { try { const s = localStorage.getItem('um_dest'); if (s && dests.some((d) => d.slug === s)) setSlug(s); } catch { /* ignore */ } }, [dests]);
  const d = dests.find((x) => x.slug === slug);
  const choose = (s: string) => { setSlug(s); try { localStorage.setItem('um_dest', s); } catch { /* ignore */ } if (s) track('select_destination_country', { destination_country: s, vehicle_stock_id: vehicle.stockId }); };

  const elig = useMemo(() => {
    if (!d) return null;
    const age = 2026 - vehicle.year;
    if (d.lhdOnly && vehicle.steering !== 'left-hand') return { ok: false, msg: f(t.eligSteer, { country: d.name }) };
    if (d.limit != null) return age <= d.limit ? { ok: true, msg: f(t.eligYes, { y: d.limit, country: d.name, m: vehicle.year }) } : { ok: false, msg: f(t.eligNo, { y: d.limit, country: d.name, m: vehicle.year }) };
    return { ok: null as boolean | null, msg: f(t.eligNoRule, { country: d.name }) };
  }, [d, vehicle, t]);
  useEffect(() => { if (d) track('eligibility_check', { destination_country: d.slug, vehicle_stock_id: vehicle.stockId }); }, [d?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  const rates: Rates | null = useMemo(() => {
    if (!d) return null;
    const n = (s: string) => (s.trim() === '' || isNaN(Number(s)) ? null : Number(s));
    const base = d.rates || { dutyPct: null, excisePct: null, vatPct: null };
    return { ...base, dutyPct: n(mine.d) ?? base.dutyPct, excisePct: n(mine.e) ?? base.excisePct, vatPct: n(mine.v) ?? base.vatPct };
  }, [d, mine]);
  const res = useMemo(() => (d && rates && vehicle.priceUsd != null ? estimate({ ...(vehicle as Vehicle) }, regionOf(d), rates, d.freight) : null), [d, rates, vehicle]);
  useEffect(() => { if (res && d) track('calculate_landed_cost', { destination_country: d.slug, vehicle_stock_id: vehicle.stockId }); }, [d?.slug]); // eslint-disable-line react-hooks/exhaustive-deps
  const wa = d ? `${waBase} ${encodeURIComponent(`— ${t.dest}: ${d.name}`)}` : waBase;

  return (
    <section className="panel dest-panel" id="cost" aria-labelledby="costh">
      <h2 id="costh">{t.costTitle}</h2>
      <p className="muted">{t.costLead}</p>
      <label className="fld"><span>{t.dest}</span>
        <select value={slug} onChange={(e) => choose(e.target.value)}>
          <option value="">{t.pick}</option>
          {dests.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}
        </select>
      </label>
      {!d && <p className="muted">{t.eligPick}</p>}
      {d && elig && (
        <div className={`elig ${elig.ok === true ? 'elig--ok' : elig.ok === false ? 'elig--no' : 'elig--unk'}`} role="status">
          <strong>{f(t.eligTitle, { country: d.name })}</strong>
          <span>{elig.msg}</span>
          <small>{t.eligSource}</small>
        </div>
      )}
      {d && !sale && <p className="muted">—</p>}
      {d && res && (
        <>
          <table className="cost"><tbody>
            {res.lines.map((l) => (
              <tr key={l.key} className={l.key === 'cif' ? 'cost__sub' : ''}><th scope="row">{(t as unknown as Record<string, string>)[l.key]}</th><td>{usd(l.usd)}</td></tr>
            ))}
            <tr className="cost__total"><th scope="row">{t.total}</th><td>{usd(res.total)}{!res.known && '+'}</td></tr>
          </tbody></table>
          {!res.known && (
            <div className="rates">
              <p className="muted small">{t.rulesNote}</p>
              <div className="rates__row">
                <label className="fld"><span>{t.dutyPct}</span><input inputMode="decimal" value={mine.d} placeholder={rates?.dutyPct != null ? String(rates.dutyPct) : '0'} onChange={(e) => setMine({ ...mine, d: e.target.value })} /></label>
                <label className="fld"><span>{t.excisePct}</span><input inputMode="decimal" value={mine.e} placeholder={rates?.excisePct != null ? String(rates.excisePct) : '0'} onChange={(e) => setMine({ ...mine, e: e.target.value })} /></label>
                <label className="fld"><span>{t.vatPct}</span><input inputMode="decimal" value={mine.v} placeholder={rates?.vatPct != null ? String(rates.vatPct) : '0'} onChange={(e) => setMine({ ...mine, v: e.target.value })} /></label>
              </div>
            </div>
          )}
          {d.rates && <p className="muted small">{d.note} {!d.verified && t.rulesSource}</p>}
          <p className="muted small">{t.assumptions}</p>
          <p className="muted small">{f(t.transit, { country: d.name, min: d.transit[0], max: d.transit[1] })} {t.port}</p>
          <a className="btn btn--wa" target="_blank" rel="noopener" href={wa} onClick={() => track('click_whatsapp', { destination_country: d.slug, vehicle_stock_id: vehicle.stockId })}>{t.getTotal}</a>
        </>
      )}
    </section>
  );
}
function regionOf(d: DestOption) { return d.slug as never; } // freight is passed explicitly via d.freight

// ------------------------------------------------------------ floating helpers
export function WhatsAppFloat({ href, label }: { href: string; label: string }) {
  return (
    <a className="wafloat" href={href} target="_blank" rel="noopener" onClick={() => track('click_whatsapp', { placement: 'float' })} aria-label={label}>
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 .9-2.2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .6l-.4.6c-.2.2-.3.4-.1.7.6 1 1.4 1.8 2.4 2.3.3.2.5.1.7-.1l.7-.9c.2-.3.4-.2.6-.1l1.8.9c.3.1.4.2.5.3.1.2.1.7-.1 1.3z"/></svg>
    </a>
  );
}

export function StickyBar({ wa, label, cost, stockId }: { wa: string; label: string; cost: string; stockId: string }) {
  return (
    <div className="sticky" role="region" aria-label="Quick actions">
      <a className="btn btn--wa" href={wa} target="_blank" rel="noopener" onClick={() => track('click_whatsapp', { vehicle_stock_id: stockId, placement: 'sticky' })}>WhatsApp</a>
      <a className="btn btn--primary" href="#cost" onClick={() => track('start_reservation', { vehicle_stock_id: stockId })}>{cost}</a>
      <span className="sr">{label}</span>
    </div>
  );
}

// ------------------------------------------------------------ homepage finder (navigates to crawlable pages only)
export interface FinderOption { type: 'cars' | 'buses' | 'trucks' | 'machinery'; stock: string; href: string }
export function Finder({ t, dests, links, makes, models }: { t: Extra['finder']; dests: { slug: string; name: string; href: string }[]; links: { cars: string; buses: string; trucks: string; machinery: string }; makes: Record<string, { label: string; href: string }[]>; models: Record<string, { label: string; href: string }[]> }) {
  const [type, setType] = useState<'cars' | 'buses' | 'trucks' | 'machinery'>('cars');
  const [dest, setDest] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const modelList = (make && models[make]) || [];
  const target = model && !dest ? model : make ? makes[type]?.find((m) => m.href === make)?.href : dest ? dests.find((d) => d.slug === dest)?.href : links[type];
  return (
    <form className="finder" aria-labelledby="finderh" onSubmit={(e) => { e.preventDefault(); track('select_destination_country', { destination_country: dest || 'none', source: 'finder' }); if (target) window.location.href = target; }}>
      <h2 id="finderh">{t.title}</h2>
      <div className="finder__tabs" role="tablist" aria-label={t.iWant}>
        {(['cars', 'buses', 'trucks', 'machinery'] as const).map((k) => <button key={k} type="button" role="tab" aria-selected={type === k} className={type === k ? 'is-on' : ''} onClick={() => { setType(k); setMake(''); setModel(''); }}>{t[k]}</button>)}
      </div>
      <div className="finder__row">
        <label className="fld"><span>{t.importingTo}</span>
          <select value={dest} onChange={(e) => setDest(e.target.value)}><option value="">{t.allDest}</option>{dests.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</select>
        </label>
        <label className="fld"><span>{t.make}</span>
          <select value={make} onChange={(e) => { setMake(e.target.value); setModel(''); }}><option value="">{t.any}</option>{(makes[type] || []).map((m) => <option key={m.href} value={m.href}>{m.label}</option>)}</select>
        </label>
        <label className="fld"><span>{t.model}</span>
          <select value={model} onChange={(e) => setModel(e.target.value)} disabled={!modelList.length}><option value="">{t.any}</option>{modelList.map((m) => <option key={m.href} value={m.href}>{m.label}</option>)}</select>
        </label>
        <button className="btn btn--primary" type="submit">{t.show}</button>
        <button className="linkbtn" type="button" onClick={() => { setDest(''); setMake(''); setModel(''); }}>{t.reset}</button>
      </div>
      <p className="muted small">{t.note}</p>
    </form>
  );
}
