'use client';
// All client-side interactivity: currency + stock-country selectors, price display,
// data-connected search, copy button, GA4 event helpers.

import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { COOKIE } from '@/lib/config';
import { Flag } from './Flag';
import { portalSupabase } from '@/lib/portalSupabase';

// ---------------------------------------------------------------- analytics (report p.24)
declare global {
  interface Window { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void }
}
export function track(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === 'undefined') return;
  const base = { page_language: document.documentElement.lang, ...params };
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, ...base });
  window.gtag?.('event', event, base);
}

export function TrackView({ event, params }: { event: string; params: Record<string, unknown> }) {
  useEffect(() => { track(event, params); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export function TrackLink({ event, params, href, className, children, target, rel, ariaLabel }: { event: string; params?: Record<string, unknown>; href: string; className?: string; children: React.ReactNode; target?: string; rel?: string; ariaLabel?: string }) {
  return <a href={href} className={className} target={target} rel={rel} aria-label={ariaLabel} onClick={() => track(event, params)}>{children}</a>;
}

// ---------------------------------------------------------------- cookies
function readCookie(name: string) {
  if (typeof document === 'undefined') return undefined;
  return document.cookie.split('; ').find((c) => c.startsWith(name + '='))?.split('=')[1];
}
function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}

// ---------------------------------------------------------------- currency
type Rates = Record<string, { rate: number; symbol: string; digits: number }>;
const CurCtx = createContext<{ cur: string; setCur: (c: string) => void; rates: Rates; lang: string }>({ cur: 'USD', setCur: () => {}, rates: {}, lang: 'en' });

export function Providers({ children, rates, lang }: { children: React.ReactNode; rates: Rates; lang: string }) {
  const [cur, setCurState] = useState('USD');
  useEffect(() => {
    const c = readCookie('um_cur');
    if (c && rates[c]) setCurState(c);
  }, [rates]);
  const setCur = (c: string) => { setCurState(c); writeCookie('um_cur', c); };
  return <CurCtx.Provider value={{ cur, setCur, rates, lang }}>{children}</CurCtx.Provider>;
}

export function Price({ usd, onRequest, indicativeLabel }: { usd: number | null; onRequest: string; indicativeLabel: string }) {
  const { cur, rates, lang } = useContext(CurCtx);
  if (usd == null) return <span className="price price--req">{onRequest}</span>;
  const r = rates[cur] || rates.USD;
  const locale = lang === 'sw' ? 'sw-KE' : lang;
  const val = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.round(usd * r.rate));
  return (
    <span className="price" title={cur !== 'USD' ? indicativeLabel : undefined}>
      <span className="price__sym">{cur === 'USD' ? 'US$' : r.symbol}</span> {val}
      {cur !== 'USD' && <span className="price__ind">≈</span>}
    </span>
  );
}

export function CurrencySelect({ label, codes }: { label: string; codes: string[] }) {
  const { cur, setCur } = useContext(CurCtx);
  return (
    <label className="sel">
      <span className="sel__label">{label}</span>
      <select value={cur} onChange={(e) => setCur(e.target.value)} aria-label={label}>
        {codes.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
    </label>
  );
}

// Minimal globe tile for global selections in the header.
function GlobeTile() {
  return (
    <svg className="flag flag--globe" viewBox="0 0 24 18" width="24" height="18" aria-hidden="true" focusable="false">
      <rect x=".5" y=".5" width="23" height="17" rx="2.5" fill="#dceeff" stroke="#8bb9df"/>
      <circle cx="12" cy="9" r="6.7" fill="#168bd2" stroke="#075b99" strokeWidth=".7"/>
      <path d="M8.1 3.4 10 4.1l.5 1.5-1.2 1.1.4 1.4-1.5 1.1-.4 2.2-1.3-.8-.8-2.2.6-2.6ZM13.1 2.5l2.1.8 1.6 1.9-.7 1.3-1.8-.2-.8 1.4-1.5-.5-.5-2.2ZM13.4 9.2l2.4-.8 1.5 1.1-.7 2-1.5.5-.7 2-1.7 1.1-.9-1.6.8-1.8Z" fill="#78c96b"/>
      <path d="M5.7 9h12.6M12 2.3c1.7 1.8 2.5 4 2.5 6.7s-.8 4.9-2.5 6.7c-1.7-1.8-2.5-4-2.5-6.7s.8-4.9 2.5-6.7Z" fill="none" stroke="#d9f1ff" strokeWidth=".65" opacity=".9"/>
    </svg>
  );
}

// ---------------------------------------------------------------- stock-country selector
// Crawlable: options are real <a href> links to stock-country pages; clicking also stores the choice.
export function StockSelector({ label, help, options, initial }: { label: string; help: string; options: { code: string; iso?: string; label: string; href: string; count: number }[]; initial: string }) {
  const [sel, setSel] = useState(initial);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = readCookie(COOKIE.stock);
    if (c) setSel(c);
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);
  const current = options.find((o) => o.code === sel) || options[0];
  return (
    <div className="dd" ref={ref}>
      <button type="button" className="dd__btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="sel__label">{label}</span>
        <span className="flagname">{current.iso ? <Flag iso={current.iso} /> : <GlobeTile />}<span className="ellip" title={current.label}>{current.label}</span></span>
      </button>
      {open && (
        <div className="dd__menu" role="menu">
          <p className="dd__help">{help}</p>
          {options.map((o) => (
            <a key={o.code} href={o.href} role="menuitem" className={o.code === sel ? 'is-active' : ''}
              onClick={(e) => {
                writeCookie(COOKIE.stock, o.code);
                setSel(o.code);
                track('select_stock_country', { stock_country: o.code });
                if (e.metaKey || e.ctrlKey) return;
                e.preventDefault();
                setOpen(false);
                router.refresh();
              }}>
              <span className="flagname">{o.iso ? <Flag iso={o.iso} /> : <GlobeTile />}{o.label}</span><span className="dd__count">{o.count}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- search (report p.14)
// Suggestions only from the site's own data; every card is a normal link to an existing URL.
// Typing never creates a URL: there is no form submission and no ?s= / ?searchTerm=.
export type SearchItem = { k: 'page' | 'archive' | 'filter' | 'listing'; t: string; u: string; s?: string; w: string; c?: string };

export function SearchBox({ lang, labels, stock }: { lang: string; labels: { placeholder: string; label: string; hint: string; none: string; page: string; archive: string; filter: string; listing: string }; stock: string }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<SearchItem[] | null>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  async function load() {
    if (items) return;
    const res = await fetch(`/api/search-index/?lang=${lang}`);
    setItems(await res.json());
  }
  useEffect(() => {
    const close = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  const results = useMemo(() => {
    if (!items || q.trim().length < 2) return [];
    const terms = q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s+/).filter(Boolean);
    const sel = (typeof document !== 'undefined' && readCookie(COOKIE.stock)) || stock;
    const order = { page: 0, archive: 1, filter: 2, listing: 3 };
    const scored = items
      .map((it) => {
        const hay = it.w;
        if (!terms.every((t) => hay.includes(t))) return null;
        let score = order[it.k] * 10 + it.u.split('/').length;
        if (it.c && it.c !== sel) score += 25; // follow the stock-country selector
        if (terms.some((t) => it.t.toLowerCase().startsWith(t))) score -= 5;
        return { it, score };
      })
      .filter(Boolean)
      .sort((a, b) => a!.score - b!.score)
      .map((x) => x!.it);
    // Pages / filter pages and individual vehicles are ranked separately so a long list of filter pages
    // can never push the vehicles out of the panel: up to 10 pages, up to 20 vehicles (spare slots are shared).
    const pages = scored.filter((x) => x.k !== 'listing');
    const cars = scored.filter((x) => x.k === 'listing');
    const nPages = Math.min(pages.length, Math.max(10, 30 - cars.length));
    const nCars = Math.min(cars.length, 30 - nPages);
    return [...pages.slice(0, nPages), ...cars.slice(0, nCars)];
  }, [q, items, stock]);

  const kindLabel = { page: labels.page, archive: labels.archive, filter: labels.filter, listing: labels.listing };
  return (
    <div className="search" ref={boxRef} role="search">
      <svg className="search__icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
      <input
        type="search" value={q} placeholder={labels.placeholder} aria-label={labels.label} autoComplete="off"
        role="combobox" aria-expanded={open && results.length > 0} aria-controls="search-results"
        onFocus={() => { load(); setOpen(true); }}
        onChange={(e) => { setQ(e.target.value); setActive(0); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === 'Enter') { e.preventDefault(); if (results[active]) window.location.href = results[active].u; }
          if (e.key === 'Escape') setOpen(false);
        }}
      />
      {open && q.trim().length > 0 && (
        <div className="search__panel" id="search-results" role="listbox">
          {q.trim().length < 2 && <p className="search__msg">{labels.hint}</p>}
          {q.trim().length >= 2 && items && results.length === 0 && <p className="search__msg">{labels.none}</p>}
          {results.map((r, i) => (
            <a key={r.u} href={r.u} role="option" aria-selected={i === active} className={`scard scard--${r.k}${i === active ? ' is-active' : ''}`} onMouseEnter={() => setActive(i)}>
              <span className={`badge badge--${r.k}`}>{kindLabel[r.k]}</span>
              <span className="scard__body"><strong>{r.t}</strong><code>{r.u}</code></span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function CopyButton({ text, label, done }: { text: string; label: string; done: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className="btn btn--ghost btn--sm" onClick={() => { navigator.clipboard?.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }}>
      {ok ? done : label}
    </button>
  );
}

export function MobileNavToggle({ label }: { label: string }) {
  return (
    <button type="button" className="hdr__burger" aria-label={label} onClick={() => document.body.classList.toggle('nav-open')}>
      <span /><span /><span />
    </button>
  );
}

// ---------------------------------------------------------------- enquiry form
export function EnquiryForm({ labels, countries, defaultCountry, vehicle, lang, source }: {
  labels: Record<string, string>; countries: { slug: string; name: string; ports: string[] }[]; defaultCountry?: string; vehicle?: string; lang: string; source: string;
}) {
  const [state, setState] = useState<'idle' | 'sending' | 'ok' | 'err'>('idle');
  const [country, setCountry] = useState(defaultCountry || '');
  const started = useRef(false);
  const ports = countries.find((c) => c.slug === country)?.ports || [];
  return (
    <form
      className="form"
      onFocus={() => { if (!started.current) { started.current = true; track('form_start', { destination_country: country, vehicle_stock_id: vehicle }); } }}
      onSubmit={async (e) => {
        e.preventDefault();
        setState('sending');
        const data = Object.fromEntries(new FormData(e.currentTarget).entries());
        try {
          const res = await fetch('/api/enquiry/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...data, lang, source }) });
          if (!res.ok) throw new Error();
          const portal = portalSupabase();
          if (portal) {
            const { data: { user } } = await portal.auth.getUser();
            if (user) {
              const stockId = String(data.vehicle || vehicle || '').trim();
              await portal.from('customer_enquiries').insert({
                customer_id: user.id,
                stock_id: stockId || null,
                vehicle_title: stockId ? `Vehicle enquiry — ${stockId}` : 'General vehicle enquiry',
                message: [String(data.message || ''), `Destination: ${String(data.country || '')}`, `Port: ${String(data.port || '')}`, `Contact: ${String(data.name || '')} · ${String(data.email || '')} · ${String(data.phone || '')}`].filter(Boolean).join('\\n')
              });
            }
          }
          setState('ok');
          track('generate_lead', { destination_country: country, vehicle_stock_id: vehicle, landing_page: source });
        } catch {
          setState('err');
        }
      }}
    >
      {state === 'ok' ? <p className="form__ok" role="status">{labels.success}</p> : (
        <>
          <div className="form__grid">
            <label>{labels.name}<input name="name" required autoComplete="name" /></label>
            <label>{labels.email}<input name="email" type="email" required autoComplete="email" /></label>
            <label>{labels.phone}<input name="phone" type="tel" autoComplete="tel" /></label>
            <label>{labels.country}
              <select name="country" required value={country} onChange={(e) => { setCountry(e.target.value); track('select_destination_country', { destination_country: e.target.value }); }}>
                <option value="">{labels.selectCountry}</option>
                {countries.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            </label>
            <label>{labels.port}
              <select name="port" disabled={!ports.length}>{ports.map((p) => <option key={p}>{p}</option>)}</select>
            </label>
            <label>{labels.vehicle}<input name="vehicle" defaultValue={vehicle} /></label>
          </div>
          <label className="form__full">{labels.message}<textarea name="message" rows={4} /></label>
          <input type="text" name="company_website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
          <div className="form__foot">
            <button className="btn btn--primary" disabled={state === 'sending'}>{state === 'sending' ? labels.sending : labels.submit}</button>
            <small>{labels.privacy}</small>
          </div>
          {state === 'err' && <p className="form__err" role="alert">{labels.error}</p>}
        </>
      )}
    </form>
  );
}

// ---------------------------------------------------------------- destination selector + live clocks + inner stock bar
export function DestSelector({ label, help, globalLabel, options, initial }: { label: string; help: string; globalLabel: string; options: { slug: string; iso: string; label: string }[]; initial: string }) {
  const [sel, setSel] = useState(initial);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = readCookie(COOKIE.dest);
    if (c) setSel(c);
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);
  const choose = (slug: string) => {
    writeCookie(COOKIE.dest, slug);
    setSel(slug);
    setOpen(false);
    track('select_destination', { destination: slug });
    router.refresh();
  };
  const cur = options.find((o) => o.slug === sel);
  return (
    <div className="dd" ref={ref}>
      <button type="button" className="dd__btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="sel__label">{label}</span>
        <span className="flagname">{cur ? <><Flag iso={cur.iso} /><span className="ellip" title={cur.label}>{cur.label}</span></> : <><GlobeTile /><span className="ellip" title={globalLabel}>{globalLabel}</span></>}</span>
      </button>
      {open && (
        <div className="dd__menu dd__menu--scroll" role="menu">
          <p className="dd__help">{help}</p>
          <button type="button" role="menuitem" className={`dd__item${!cur ? ' is-active' : ''}`} onClick={() => choose('global')}>{globalLabel}</button>
          {options.map((o) => (
            <button type="button" role="menuitem" key={o.slug} className={`dd__item${o.slug === sel ? ' is-active' : ''}`} onClick={() => choose(o.slug)}>
              <span className="flagname"><Flag iso={o.iso} />{o.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function WorldClocks({ items }: { items: { tz: string; iso: string; label: string }[] }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="clocks" aria-label="Local time">
      {items.map((c) => (
        <span key={c.tz} className="clock">
          <Flag iso={c.iso} />{c.label}{' '}
          <b suppressHydrationWarning>{now ? new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: c.tz }).format(now) : '--:--'}</b>
        </span>
      ))}
    </div>
  );
}

/** Inner stock buttons (soft preference, same cookie as the header selector). */
export function StockPrefBar({ label, options, initial }: { label: string; options: { code: string; iso?: string; label: string; count: number }[]; initial: string }) {
  const [sel, setSel] = useState(initial);
  const router = useRouter();
  useEffect(() => { const c = readCookie(COOKIE.stock); if (c) setSel(c); }, []);
  return (
    <nav className="stockbar" aria-label={label}>
      {options.map((o) => (
        <button type="button" key={o.code} className={`stockbtn${o.code === sel ? ' is-active' : ''}`} aria-pressed={o.code === sel}
          onClick={() => { writeCookie(COOKIE.stock, o.code); setSel(o.code); track('select_stock_country', { stock_country: o.code }); router.refresh(); }}>
          <span className="stockbtn__name">{o.iso && <Flag iso={o.iso} />}{o.label}</span>
          <span className="stockbtn__n">{o.count}</span>
        </button>
      ))}
    </nav>
  );
}

export function DestClear({ label }: { label: string }) {
  const router = useRouter();
  return <button type="button" className="linkbtn" onClick={() => { writeCookie(COOKIE.dest, 'global'); router.refresh(); }}>{label}</button>;
}
