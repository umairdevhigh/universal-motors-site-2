import { LANGS, SITE_URL, type Lang } from './config';
import { allPages, pagesFor, type Kind } from './pages';
import { hreflangMap } from './seo';
import { listingIndexable, listingSitemapApproved, listVehicles, pathInLang, resolvePath, scopeSegments, SITEMAP_MIN_FILTER_STOCK, type Resolved, type Scope } from './route';
import { COLOURS, DRIVETRAIN, FUEL, STEERING, TRANSMISSION } from '@/data/taxonomy';
import { VEHICLES, type Vehicle } from '@/data/vehicles';
import { listingDescription, metaDescription, metaTitle, wordCount } from './content';

const DEPTHS = ['stock', 'condition', 'type', 'brand', 'body', 'model'] as const;
const OPTIONS: [string, readonly string[]][] = [['steering', STEERING], ['transmission', TRANSMISSION], ['drivetrain', DRIVETRAIN], ['fuel', FUEL], ['colour', COLOURS]];

function scopeOf(x: Vehicle, d: (typeof DEPTHS)[number], stock: Scope['stock'] = x.stockCountry, owner?: Scope['owner']): Scope {
  const n = DEPTHS.indexOf(d);
  return { stock, owner, condition: n >= 1 ? x.condition : undefined, type: n >= 2 ? x.type : undefined, brand: n >= 3 ? x.brand : undefined, body: n >= 4 ? x.body : undefined, filters: n >= 5 ? { model: x.model } : {} };
}

export interface ListingRow { path: string; count: number }

/** Listing-page census (stock-country pages; target-country pages mirror these 1:1). */
function listingCensus() {
  const seen = new Set<string>();
  const indexed: ListingRow[] = [], gated: ListingRow[] = [], noindex: ListingRow[] = [];
  const add = (scope: Scope) => {
    const key = scopeSegments(scope).join('/');
    if (seen.has(key)) return;
    seen.add(key);
    const r: Extract<Resolved, { kind: 'listing' }> = { kind: 'listing', lang: 'en', scope };
    const count = listVehicles(scope).length;
    if (!count) return;
    const path = pathInLang(r, 'en')!;
    if (listingSitemapApproved(r, count)) indexed.push({ path, count });
    else if (listingIndexable(r, count)) gated.push({ path, count });
    else noindex.push({ path, count });
  };
  const live = VEHICLES.filter((x) => x.status !== 'sold');
  for (const x of live) {
    const owner = x.stockOwner || 'uml';
    const variants: { stock: Scope['stock']; owner?: Scope['owner'] }[] = [
      { stock: x.stockCountry }, { stock: x.stockCountry, owner },
      { stock: 'all' }, { stock: 'all', owner }
    ];
    for (const variant of variants) {
      for (const d of DEPTHS) add(scopeOf(x, d, variant.stock, variant.owner));
      // Option-filter URLs are counted for both country and global stock, with and without owner scope.
      for (const d of ['brand', 'body', 'model'] as const) for (const [k] of OPTIONS) {
        const val = (x as unknown as Record<string, string | undefined>)[k];
        if (val) { const b = scopeOf(x, d, variant.stock, variant.owner); add({ ...b, filters: { ...b.filters, [k]: val } }); }
      }
    }
  }
  return { indexed, gated, noindex };
}

export interface HreflangIssue { path: string; problem: string }
function hreflangAudit() {
  const issues: HreflangIssue[] = [];
  let checked = 0;
  for (const p of allPages()) {
    const map = hreflangMap(p.r);
    const sig = JSON.stringify(map);
    checked++;
    if (!map['x-default']) issues.push({ path: pathInLang(p.r, 'en') || '(no English URL)', problem: 'missing x-default' });
    for (const l of LANGS) {
      const path = pathInLang(p.r, l);
      if (!path) continue;
      const back = resolvePath(path);
      if (back.kind === 'redirect' || back.kind === 'notfound') { issues.push({ path, problem: `sitemap URL resolves to ${back.kind}` }); continue; }
      if (!path.endsWith('/')) issues.push({ path, problem: 'no trailing slash' });
      if (JSON.stringify(hreflangMap(back)) !== sig) issues.push({ path, problem: 'hreflang cluster not reciprocal' });
      if (map[l] !== `${SITE_URL}${path}`) issues.push({ path, problem: 'self-reference mismatch' });
    }
  }
  return { checked, issues };
}

export interface DataIssue { stockId: string; title: string; problems: string[] }
function listingQuality() {
  const rows: DataIssue[] = [];
  for (const x of VEHICLES) {
    const pr: string[] = [];
    if (x.priceUsd == null) pr.push('no price');
    if (x.mileageKm === undefined && x.hours === undefined) pr.push('no mileage/hours');
    if (!x.engineCc) pr.push('no engine size');
    if (!x.colour) pr.push('no colour');
    if (!x.transmission) pr.push('no transmission');
    const t = metaTitle(x), md = metaDescription(x), wc = wordCount(listingDescription(x));
    if (t.length > 75) pr.push(`meta title ${t.length} chars (max 75)`);
    if (md.length > 200) pr.push(`meta description ${md.length} chars (max 200)`);
    if (wc < 50 || wc > 80) pr.push(`description ${wc} words (50–80)`);
    if (pr.length) rows.push({ stockId: x.stockId, title: `${x.year} ${x.brand} ${x.modelName}`, problems: pr });
  }
  return rows;
}

let cache: ReturnType<typeof compute> | null = null;
function compute() {
  const live = VEHICLES.filter((x) => x.status !== 'sold');
  const by = <T extends string>(f: (x: Vehicle) => T) => {
    const m = new Map<T, number>(); for (const x of VEHICLES) m.set(f(x), (m.get(f(x)) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]);
  };
  const kinds: Kind[] = ['landing', 'stock', 'vehicles'];
  const sitemap = LANGS.map((l: Lang) => ({ lang: l, counts: kinds.map((k) => pagesFor(l, k).length) }));
  const census = listingCensus();
  const quality = listingQuality();
  return {
    totals: { vehicles: VEHICLES.length, live: live.length, demo: VEHICLES.filter((x) => x.demo).length, real: VEHICLES.filter((x) => !x.demo).length },
    byStock: by((x) => x.stockCountry), byOwner: by((x) => x.stockOwner || 'uml'), byCondition: by((x) => x.condition), byType: by((x) => x.type), byStatus: by((x) => x.status),
    kinds, sitemap, sitemapTotal: sitemap.reduce((a, r) => a + r.counts.reduce((s, n) => s + n, 0), 0),
    census, minStock: SITEMAP_MIN_FILTER_STOCK, quality, hreflang: hreflangAudit(),
    photos: { withPhotos: 0, total: VEHICLES.length }
  };
}
export const seoStats = () => (cache ||= compute());
