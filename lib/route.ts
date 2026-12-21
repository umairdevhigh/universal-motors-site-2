// The URL engine. One pure resolver used by the middleware (301/410/404 decisions) and by the
// page renderer, so the two can never disagree. Implements report pp.7–15.
//
// [Root][Language][Target Country][Stock Country][Condition][Type][Brand][Body Type]
//   then option filters in fixed order: steering, transmission, drivetrain, fuel, colour, model,
//   then range filters: year, engine, mileage
// Product: [Root][Language][Stock Country][Owner][Condition][Type][Brand][Body Type][Product Name][StockID]

import { LANGS, type Lang, isLang } from './config';
import {
  BODY_TYPES, BRANDS, COLOURS, CONDITIONS, DRIVETRAIN, ENGINE_STOPS, FUEL, MILEAGE_STOPS, OPTION_FILTER_ORDER,
  STATIC_PAGES, STATIC_SUBPAGES, STEERING, TRANSMISSION, TYPES, YEAR_MAX, YEAR_MIN, stockBySlug, stockByCode,
  type BodyType, type Condition, type FilterKey, type StockCountryCode, type VType, type StaticPage
} from '@/data/taxonomy';
import { ALL_MODELS, VEHICLES, byStockId, productSlug, type Vehicle, type StockOwner } from '@/data/vehicles';
import { TARGET_COUNTRIES, countryLangs, targetBySlug, type TargetCountry } from '@/data/countries';

export type Range = [number, number];
export interface Filters {
  steering?: string;
  transmission?: string;
  drivetrain?: string;
  fuel?: string;
  colour?: string;
  model?: string;
  year?: Range;
  engine?: Range;
  mileage?: Range;
}
export interface Scope {
  stock: StockCountryCode | 'all';
  owner?: StockOwner;
  condition?: Condition;
  type?: VType;
  brand?: string;
  body?: BodyType;
  filters: Filters;
}

export type Resolved =
  | { kind: 'home'; lang: Lang }
  | { kind: 'static'; lang: Lang; page: StaticPage; sub?: string }
  | { kind: 'target'; lang: Lang; target: TargetCountry }
  | { kind: 'listing'; lang: Lang; target?: TargetCountry; scope: Scope }
  | { kind: 'product'; lang: Lang; vehicle: Vehicle }
  | { kind: 'redirect'; to: string }
  | { kind: 'notfound' };

const STOCK_ID_RE = /^[a-z]{4}\d{5}$/;
const RANGE_RE = /^(year|engine|mileage)-(\d+)-(\d+)$/;

// Static pages published only in English until their translations are approved (rollout rule p.26).
export const STATIC_LANGS: Partial<Record<StaticPage, Lang[]>> = {
  'privacy-policy': ['en'],
  'terms-of-service': ['en'],
  info: ['en'],
  nap: ['en'],
  sitemap: ['en'],
  'cookie-policy': ['en'],
  'shipping-policy': ['en'],
  'cancellation-refund-policy': ['en'],
  disclaimer: ['en'],
  blog: ['en'],
  destinations: ['en'],
  'quick-import-guide': ['en']
};

// ---------------------------------------------------------------- builders
export function langPrefix(lang: Lang) {
  return lang === 'en' ? '' : `/${lang}`;
}
export function homePath(lang: Lang) {
  return lang === 'en' ? '/' : `/${lang}/`;
}
export function staticPath(lang: Lang, page: StaticPage, sub?: string) {
  return `${langPrefix(lang)}/${page}/${sub ? sub + '/' : ''}`;
}
export function targetPath(lang: Lang, target: TargetCountry | string) {
  return `${langPrefix(lang)}/${typeof target === 'string' ? target : target.slug}/`;
}
const rangeSeg = (k: string, r: Range) => `${k}-${r[0]}-${r[1]}`;

export function scopeSegments(scope: Scope): string[] {
  const s: string[] = [scope.stock === 'all' ? 'all-stock' : stockByCode(scope.stock)!.slug];
  if (scope.owner) s.push(scope.owner);
  if (!scope.condition) return s;
  s.push(scope.condition);
  if (!scope.type) return s;
  s.push(scope.type);
  if (scope.brand) s.push(scope.brand);
  if (scope.body) s.push(scope.body);
  const f = scope.filters;
  for (const k of OPTION_FILTER_ORDER) {
    const val = f[k];
    if (!val) continue;
    s.push(Array.isArray(val) ? rangeSeg(k, val as Range) : (val as string));
  }
  return s;
}
export function listingPath(lang: Lang, scope: Scope, target?: TargetCountry | string) {
  const t = target ? `/${typeof target === 'string' ? target : target.slug}` : '';
  return `${langPrefix(lang)}${t}/${scopeSegments(scope).join('/')}/`;
}
export function productPath(lang: Lang, x: Vehicle) {
  const owner: StockOwner = x.stockOwner || 'uml';
  return `${langPrefix(lang)}/${stockByCode(x.stockCountry)!.slug}/${owner}/${x.condition}/${x.type}/${x.brand}/${x.body}/${productSlug(x)}/${x.stockId.toLowerCase()}/`;
}
export function vehicleScope(x: Vehicle, depth: 'stock' | 'condition' | 'type' | 'brand' | 'body' | 'model'): Scope {
  const order = ['stock', 'condition', 'type', 'brand', 'body', 'model'];
  const n = order.indexOf(depth);
  return {
    stock: x.stockCountry,
    condition: n >= 1 ? x.condition : undefined,
    type: n >= 2 ? x.type : undefined,
    brand: n >= 3 ? x.brand : undefined,
    body: n >= 4 ? x.body : undefined,
    filters: n >= 5 ? { model: x.model } : {}
  };
}

// ---------------------------------------------------------------- classification
type Token =
  | { cat: 'brand'; v: string }
  | { cat: 'body'; v: BodyType }
  | { cat: FilterKey; v: string | Range };

const ORDER: string[] = ['brand', 'body', ...OPTION_FILTER_ORDER];

function validRange(k: string, a: number, b: number): boolean {
  if (k === 'year') return a >= YEAR_MIN && b <= YEAR_MAX && a <= b;
  const stops: readonly number[] = k === 'engine' ? ENGINE_STOPS : MILEAGE_STOPS;
  return stops.includes(a) && stops.includes(b) && a < b;
}

const INVENTORY_BRANDS = new Set(VEHICLES.map((vehicle) => vehicle.brand));

function classify(tok: string): Token | null {
  // Recognise every make present in the inventory feed, not only the legacy taxonomy list.
  // This keeps make archive URLs in sync as new manufacturers are added to stock.
  if (BRANDS[tok] || INVENTORY_BRANDS.has(tok)) return { cat: 'brand', v: tok };
  if ((BODY_TYPES as readonly string[]).includes(tok)) return { cat: 'body', v: tok as BodyType };
  if ((STEERING as readonly string[]).includes(tok)) return { cat: 'steering', v: tok };
  if ((TRANSMISSION as readonly string[]).includes(tok)) return { cat: 'transmission', v: tok };
  if ((DRIVETRAIN as readonly string[]).includes(tok)) return { cat: 'drivetrain', v: tok };
  if ((FUEL as readonly string[]).includes(tok)) return { cat: 'fuel', v: tok };
  if ((COLOURS as readonly string[]).includes(tok)) return { cat: 'colour', v: tok };
  const m = RANGE_RE.exec(tok);
  if (m) {
    const a = +m[2], b = +m[3];
    if (!validRange(m[1], a, b)) return null;
    return { cat: m[1] as FilterKey, v: [a, b] };
  }
  if (ALL_MODELS.has(tok)) return { cat: 'model', v: tok };
  return null;
}

// ---------------------------------------------------------------- resolver
export function resolvePath(pathname: string): Resolved {
  const segs = pathname.split('/').filter(Boolean).map((s) => decodeURIComponent(s));
  let lang: Lang = 'en';

  if (segs[0] === 'en') {
    // Report: never create /en/ next to the English root.
    return { kind: 'redirect', to: '/' + segs.slice(1).join('/') + (segs.length > 1 ? '/' : '') };
  }
  if (isLang(segs[0])) lang = segs.shift() as Lang;
  if (segs.length === 0) return { kind: 'home', lang };

  const first = segs[0];

  // Static pages (same slug in every language)
  if ((STATIC_PAGES as readonly string[]).includes(first)) {
    const page = first as StaticPage;
    const sub = page === 'blog' && segs[1] === 'authors' && segs.length === 3 ? segs.slice(1).join('/') : segs[1];
    if (segs.length > (page === 'blog' && sub?.startsWith('authors/') ? 3 : 2)) return { kind: 'notfound' };
    if (sub && !(STATIC_SUBPAGES[page] || []).includes(sub)) return { kind: 'notfound' };
    const langs = STATIC_LANGS[page];
    if (langs && !langs.includes(lang)) return { kind: 'notfound' };
    return { kind: 'static', lang, page, sub };
  }

  // Target-country landing page, optionally followed by a stock ladder
  const target = targetBySlug(first);
  if (target) {
    const rest = segs.slice(1);
    if (rest.length === 0) return { kind: 'target', lang, target };
    return resolveLadder(lang, rest, target, pathname);
  }

  if (first === 'all-stock' || stockBySlug(first)) return resolveLadder(lang, segs, undefined, pathname);
  return { kind: 'notfound' };
}

function resolveLadder(lang: Lang, segs: string[], target: TargetCountry | undefined, pathname: string): Resolved {
  const allStock = segs[0] === 'all-stock';
  const stock = allStock ? undefined : stockBySlug(segs[0]);
  if (!allStock && !stock) return { kind: 'notfound' };
  const scope: Scope = { stock: allStock ? 'all' : stock!.code, filters: {} };
  let i = 1;
  if (segs[i] === 'uml' || segs[i] === 'dealers') { scope.owner = segs[i] as StockOwner; i++; }
  if (segs[i] !== undefined) {
    if (!(CONDITIONS as readonly string[]).includes(segs[i])) return { kind: 'notfound' };
    scope.condition = segs[i] as Condition;
    i++;
  }
  if (segs[i] !== undefined) {
    if (!(TYPES as readonly string[]).includes(segs[i])) return { kind: 'notfound' };
    scope.type = segs[i] as VType;
    i++;
  }
  const rest = segs.slice(i);
  if (rest.length && !scope.type) return { kind: 'notfound' };

  // ---- Product page: last segment is a stock ID
  const last = rest[rest.length - 1];
  if (last && STOCK_ID_RE.test(last)) {
    const x = byStockId.get(last);
    if (!x) return { kind: 'notfound' };
    const canonical = productPath(lang, x);
    // Rule 3 + "wrong brand or body type": anything else 301s to the one product URL, keeping the language.
    if (normalise(pathname) !== canonical) return { kind: 'redirect', to: canonical };
    return { kind: 'product', lang, vehicle: x };
  }

  // ---- Listing / filter / model page
  const toks: Token[] = [];
  for (let k = 0; k < rest.length; k++) {
    const t = classify(rest[k]);
    if (t) { toks.push(t); continue; }
    // Rule 2: product name without its stock ID → 301 to the model page
    const pn = /^([a-z0-9-]+)-(\d{4})$/.exec(rest[k]);
    if (pn && k === rest.length - 1) {
      const hit = VEHICLES.find((x) => `${x.brand}-${x.model}` === pn[1] && (scope.stock === 'all' || x.stockCountry === scope.stock) && (!scope.owner || x.stockOwner === scope.owner) && (!scope.type || x.type === scope.type));
      if (hit) {
        const ms: Scope = { ...vehicleScope(hit, 'model') };
        return { kind: 'redirect', to: listingPath(lang, ms, target) };
      }
    }
    return { kind: 'notfound' };
  }

  const seen = new Set<string>();
  let ordered = true;
  let lastIdx = -1;
  for (const t of toks) {
    if (seen.has(t.cat)) return { kind: 'notfound' };
    seen.add(t.cat);
    const idx = ORDER.indexOf(t.cat);
    if (idx < lastIdx) ordered = false;
    lastIdx = idx;
    if (t.cat === 'brand') scope.brand = t.v as string;
    else if (t.cat === 'body') scope.body = t.v as BodyType;
    else (scope.filters as any)[t.cat] = t.v;
  }

  // A model belongs to a brand: model pages always carry brand and body type (p.7).
  const model = scope.filters.model;
  if (model) {
    const info = ALL_MODELS.get(model)!;
    if (scope.brand && scope.brand !== info.brand) return { kind: 'notfound' };
    // Index report (30 Nov 2026) p.8 lists /toyota/aqua/ as a valid indexable URL next to
    // /toyota/hatchback/aqua/, so a model page without a body folder is served as-is. Only a missing
    // brand is repaired (301). Open point for the SEO team: the two forms are duplicates.
    if (!scope.brand) {
      scope.brand = info.brand;
      return { kind: 'redirect', to: listingPath(lang, scope, target) };
    }
  }

  const canonical = listingPath(lang, scope, target);
  if (!ordered || normalise(pathname) !== canonical) return { kind: 'redirect', to: canonical };
  // Empty combinations form no URL (Index report p.12): a valid path with no vehicle at all is a 404.
  if (listVehicles(scope, target, { includeSold: true }).length === 0) return { kind: 'notfound' };
  return { kind: 'listing', lang, target, scope };
}

export function normalise(p: string) {
  let s = p.toLowerCase();
  if (!s.endsWith('/')) s += '/';
  return s.replace(/\/{2,}/g, '/');
}

// ---------------------------------------------------------------- inventory queries
export const NOW_YEAR = 2026;

/** Allowed-stock rules for a target country (import protocols). */
export function allowedFor(x: Vehicle, t: TargetCountry): boolean {
  for (const r of t.rules) {
    if (r.k === 'lhdOnly' && x.steering !== 'left-hand') return false;
    if (r.k === 'age' && x.type === 'cars' && NOW_YEAR - x.year > r.years) return false;
    if (r.k === 'canada15' && x.type !== 'machinery' && NOW_YEAR - x.year < 15) return false;
  }
  return true;
}

export function inScope(x: Vehicle, s: Scope): boolean {
  if (s.stock !== 'all' && x.stockCountry !== s.stock) return false;
  if (s.owner && x.stockOwner !== s.owner) return false;
  if (s.condition && x.condition !== s.condition) return false;
  if (s.type && x.type !== s.type) return false;
  if (s.brand && x.brand !== s.brand) return false;
  if (s.body && x.body !== s.body) return false;
  const f = s.filters;
  if (f.steering && x.steering !== f.steering) return false;
  if (f.transmission && x.transmission !== f.transmission) return false;
  if (f.drivetrain && x.drivetrain !== f.drivetrain) return false;
  if (f.fuel && x.fuel !== f.fuel) return false;
  if (f.colour && x.colour !== f.colour) return false;
  if (f.model && x.model !== f.model) return false;
  if (f.year && (x.year < f.year[0] || x.year > f.year[1])) return false;
  if (f.engine && (x.engineCc === undefined || x.engineCc < f.engine[0] || x.engineCc > f.engine[1])) return false;
  if (f.mileage && (x.mileageKm === undefined || x.mileageKm < f.mileage[0] || x.mileageKm > f.mileage[1])) return false;
  return true;
}

export function listVehicles(s: Scope, target?: TargetCountry, opts: { includeSold?: boolean } = {}) {
  return VEHICLES.filter((x) => inScope(x, s) && (opts.includeSold || x.status !== 'sold') && (!target || allowedFor(x, target)));
}

// ---------------------------------------------------------------- languages & indexing
/** Languages a resolved page is published in (drives hreflang, sitemap and the language switcher). */
export function publishedLangs(r: Resolved): Lang[] {
  switch (r.kind) {
    case 'static': return STATIC_LANGS[r.page] || [...LANGS];
    // Country landing pages and their country-scoped listings exist in every language, so a visitor
    // never drops back to English. (Sitemap coverage of country listings: see sitemapLangs.)
    case 'target': return [...LANGS];
    case 'listing': return [...LANGS];
    default: return [...LANGS];
  }
}

/** Languages submitted in the XML sitemaps. Country-scoped stock listings are submitted only in the
 *  country's primary languages (+English) to keep the sitemap lean; they are still crawlable via links. */
export function sitemapLangs(r: Resolved): Lang[] {
  if (r.kind === 'listing' && r.target) return countryLangs(r.target);
  return publishedLangs(r);
}

/** Path of the same page in another language (null when that language is not published). */
export function pathInLang(r: Resolved, l: Lang): string | null {
  if (!publishedLangs(r).includes(l)) return null;
  switch (r.kind) {
    case 'home': return homePath(l);
    case 'static': return staticPath(l, r.page, r.sub);
    case 'target': return targetPath(l, r.target);
    case 'listing': return listingPath(l, r.scope, r.target);
    case 'product': return productPath(l, r.vehicle);
    default: return null;
  }
}

export function filterCount(f: Filters) {
  return OPTION_FILTER_ORDER.filter((k) => k !== 'model' && f[k]).length;
}
export function hasRange(f: Filters) {
  return !!(f.year || f.engine || f.mileage);
}

/** Index rule from the Index, Crawl & Facet report (30 Nov 2026), p.7:
 *  INDEX = Make AND (NOT Restricted OR Body Type OR Model). Pages up to the type layer are always
 *  indexable. Applies identically with a target-country prefix. Empty combinations never form a URL. */
export function listingIndexable(r: Extract<Resolved, { kind: 'listing' }>, count: number): boolean {
  if (count === 0) return false;
  const { brand, body, filters: f } = r.scope;
  if (!brand) return !body && filterCount(f) === 0 && !hasRange(f) && !f.model; // ladder layers only
  const restricted = filterCount(f) > 0 || hasRange(f);
  return !restricted || !!body || !!f.model;
}

/** Stage-2 (SEO quality) gate for the sitemap: indexable pages with a filter selected need at least
 *  SITEMAP_MIN_FILTER_STOCK live vehicles. The threshold is an SEO-team setting (report p.11). */
export const SITEMAP_MIN_FILTER_STOCK = 2;
export function listingSitemapApproved(r: Extract<Resolved, { kind: 'listing' }>, count: number): boolean {
  if (!listingIndexable(r, count)) return false;
  const f = r.scope.filters;
  const selected = filterCount(f) > 0 || hasRange(f);
  return !selected || count >= SITEMAP_MIN_FILTER_STOCK;
}

export { TARGET_COUNTRIES };
