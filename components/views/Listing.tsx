import type { TargetCountry } from '@/data/countries';
import { Flag } from '../Flag';
import { stockByCode } from '@/data/taxonomy';
import type { Lang } from '@/lib/config';
import { countryName, fmt, getMessages, listFmt, numberFmt } from '@/lib/i18n';
import { brandName, breadcrumbs, filterValueLabel, stockOrigin, subjectOf } from '@/lib/labels';
import { listingPath, listVehicles, type Filters, type Range, type Resolved, type Scope } from '@/lib/route';
import { BODY_TYPES, CONDITIONS, OPTION_FILTER_ORDER, TYPES, type FilterKey } from '@/data/taxonomy';
import { VEHICLES, type Vehicle } from '@/data/vehicles';
import { Breadcrumbs, ItemListLd, VehicleGrid } from '../ui';
import { stockSwitch } from './shared';
import { stockLabel } from '@/lib/labels';
import { PREF_TEXT } from '@/lib/prefsText';

type L = Extract<Resolved, { kind: 'listing' }>;

const YEAR_BANDS: Range[] = [[2023, 2026], [2020, 2022], [2017, 2019], [2010, 2016], [1990, 2009]];
const ENGINE_BANDS: Range[] = [[0, 1000], [1000, 1500], [1500, 2000], [2000, 3000], [3000, 6000], [6000, 13000]];
const MILEAGE_BANDS: Range[] = [[0, 30000], [30000, 60000], [60000, 100000], [100000, 200000], [200000, 1000000]];

export function headingFor(lang: Lang, r: L) {
  const t = getMessages(lang);
  const subject = subjectOf(lang, r.scope);
  const origin = stockOrigin(lang, r.scope.stock);
  const isNew = r.scope.condition === 'new';
  return r.target
    ? fmt(isNew ? t.listing.h1NewTarget : t.listing.h1Target, { subject, origin, target: countryName(lang, r.target.iso) })
    : fmt(isNew ? t.listing.h1New : t.listing.h1, { subject, origin });
}

function valueOf(x: Vehicle, k: FilterKey | 'brand' | 'body'): string | number | undefined {
  switch (k) {
    case 'brand': return x.brand;
    case 'body': return x.body;
    case 'colour': return x.colour;
    case 'year': return x.year;
    case 'engine': return x.engineCc;
    case 'mileage': return x.mileageKm;
    default: return (x as any)[k];
  }
}

const PAGE_SIZE = 100;

export function ListingView({ lang, r, dest, page = 1 }: { lang: Lang; r: L; dest?: TargetCountry; page?: number }) {
  const t = getMessages(lang);
  const { scope, target } = r;
  // A destination chosen in the header only narrows what is shown; the URL and canonical page never change.
  const eff = target || dest;
  const items = listVehicles(scope, eff);
  const totalNoTarget = eff ? listVehicles(scope).length : 0;
  const h1 = headingFor(lang, r);
  const sortedItems = [...items].sort((a, b) => b.addedAt.localeCompare(a.addedAt) || b.year - a.year);
  const pageCount = Math.max(1, Math.ceil(sortedItems.length / PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, page), pageCount);
  const pageItems = sortedItems.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const pageHref = (n: number) => `${link(scope)}${n > 1 ? `?page=${n}` : ''}`;
  const link = (s: Scope) => listingPath(lang, s, target);

  // ----- facets (each value is a real folder URL, only offered when it has stock)
  const facets: { key: string; title: string; opts: { label: string; href: string; count: number }[] }[] = [];
  if (!scope.condition) facets.push({ key: 'condition', title: '', opts: CONDITIONS.filter((c) => items.some((x) => x.condition === c)).map((c) => ({ label: t.conditions[c], href: link({ ...scope, condition: c }), count: items.filter((x) => x.condition === c).length })) });
  else if (!scope.type) {
    facets.push({ key: 'type', title: '', opts: TYPES.map((ty) => ({ label: t.types[ty], href: link({ ...scope, type: ty }), count: items.filter((x) => x.type === ty).length })).filter((o) => o.count) });
  } else {
    const dims: (FilterKey | 'brand' | 'body')[] = ['brand', 'body', ...OPTION_FILTER_ORDER];
    for (const k of dims) {
      if (k === 'brand' && scope.brand) continue;
      if (k === 'body' && scope.body) continue;
      if (k !== 'brand' && k !== 'body' && scope.filters[k]) continue;
      if (k === 'model' && !scope.brand) continue;
      let opts: { label: string; href: string; count: number }[] = [];
      if (k === 'year' || k === 'engine' || k === 'mileage') {
        const bands = k === 'year' ? YEAR_BANDS : k === 'engine' ? ENGINE_BANDS : MILEAGE_BANDS;
        opts = bands.map((b) => ({
          label: filterValueLabel(lang, k, b),
          href: link({ ...scope, filters: { ...scope.filters, [k]: b } as Filters }),
          count: items.filter((x) => { const v = valueOf(x, k) as number | undefined; return v !== undefined && v >= b[0] && v <= b[1]; }).length
        }));
      } else {
        const counts = new Map<string, number>();
        items.forEach((x) => { const v = valueOf(x, k) as string | undefined; if (v) counts.set(v, (counts.get(v) || 0) + 1); });
        opts = [...counts.entries()].map(([v, count]) => {
          let s: Scope;
          if (k === 'brand') s = { ...scope, brand: v };
          else if (k === 'body') s = { ...scope, body: v as Scope['body'] };
          else if (k === 'model') {
            const body = items.find((x) => x.model === v)!.body;
            s = { ...scope, body: scope.body || body, filters: { ...scope.filters, model: v } };
          } else s = { ...scope, filters: { ...scope.filters, [k]: v } };
          const label = k === 'brand' ? brandName(v) : k === 'body' ? (t.bodies as Record<string, string>)[v] : filterValueLabel(lang, k, v);
          return { label, href: link(s), count };
        }).sort((a, b) => (k === 'body' ? BODY_TYPES.indexOf(a.label as any) - BODY_TYPES.indexOf(b.label as any) : 0) || b.count - a.count);
      }
      opts = opts.filter((o) => o.count > 0);
      if (opts.length) facets.push({ key: k, title: (t.filters as any)[k], opts });
    }
  }

  // ----- active filters with remove links
  const chips: { label: string; href: string }[] = [];
  if (scope.type) {
    if (scope.brand) chips.push({ label: brandName(scope.brand), href: link({ ...scope, brand: undefined, filters: { ...scope.filters, model: undefined } }) });
    if (scope.body) chips.push({ label: (t.bodies as Record<string, string>)[scope.body], href: link({ ...scope, body: undefined, filters: { ...scope.filters, model: undefined } }) });
    for (const k of OPTION_FILTER_ORDER) {
      const v = scope.filters[k];
      if (!v) continue;
      chips.push({ label: filterValueLabel(lang, k, v as any), href: link({ ...scope, filters: { ...scope.filters, [k]: undefined } }) });
    }
  }

  return (
    <>
      <Breadcrumbs lang={lang} crumbs={breadcrumbs(lang, r)} />
      <section className="wrap listing">
        <header className="listing__head">
          <h1>{h1}</h1>
          <p className="lead">
            {target
              ? fmt(t.listing.introTarget, { target: countryName(lang, target.iso), ports: listFmt(lang, target.ports) })
              : fmt(t.listing.intro, { origin: stockOrigin(lang, scope.stock) })}
          </p>
          {eff && <p className="note">{fmt(t.listing.allowedNote, { count: items.length, total: totalNoTarget, target: countryName(lang, eff.iso) })}</p>}
        </header>
        <nav className="stockbar" aria-label="Stock owner">
          {([{ owner: undefined, label: 'All owners' }, { owner: 'uml' as const, label: 'Universal Motors' }, { owner: 'dealers' as const, label: 'Dealers' }]).map((o) => {
            const count = listVehicles({ ...scope, owner: o.owner, condition: undefined, type: undefined, brand: undefined, body: undefined, filters: {} }, target).length;
            return count ? <a key={o.owner || 'all'} className={`stockbtn${scope.owner === o.owner ? ' is-active' : ''}`} href={listingPath(lang, { ...scope, owner: o.owner, condition: undefined, type: undefined, brand: undefined, body: undefined, filters: {} }, target)}>{o.label}<span className="stockbtn__n">{numberFmt(lang, count)}</span></a> : null;
          })}
        </nav>
        {(() => {
          const sw = stockSwitch(lang, target, { condition: scope.condition, type: scope.type, owner: scope.owner });
          return sw.length > 0 ? (
            <nav className="stockbar" aria-label={t.selectors.stockCountry}>
              {sw.map((o) => (
                <a key={o.code} href={o.href} className={`stockbtn${o.code === scope.stock ? ' is-active' : ''}`} aria-current={o.code === scope.stock ? 'page' : undefined}>
                  <span className="stockbtn__name">{o.code === "all" ? <strong>🌐 {PREF_TEXT[lang].allStock}</strong> : <><Flag iso={stockByCode(o.code)!.iso} />{stockLabel(lang, o.code)}</>}</span>
                  <span className="stockbtn__n">{numberFmt(lang, o.count)}</span>
                </a>
              ))}
            </nav>
          ) : null;
        })()}
        <div className="listing__body">
          <aside className="facets" aria-label={t.filters.title}>
            {chips.length > 0 && (
              <div className="chips">
                {chips.map((c) => <a key={c.href + c.label} href={c.href} className="chip" aria-label={fmt(t.filters.remove, { filter: c.label })}>{c.label} <span aria-hidden="true">×</span></a>)}
              </div>
            )}
            {facets.map((f) => (
              <details key={f.key} className="facet" open>
                {f.title && <summary>{f.title}</summary>}
                <ul>
                  {f.opts.map((o) => <li key={o.href}><a href={o.href}>{o.label}<span>{numberFmt(lang, o.count)}</span></a></li>)}
                </ul>
              </details>
            ))}
          </aside>
          <div>
            <p className="listing__count">{fmt(t.common.results, { count: numberFmt(lang, items.length) })} · {t.listing.sort}</p>
            {items.length ? <>
              <VehicleGrid lang={lang} items={pageItems} />
              {pageCount > 1 && <nav className="pagination" aria-label="Listing pages">
                <span className="pagination__summary">Page {currentPage} of {pageCount}</span>
                <div className="pagination__links">
                  {currentPage > 1 && <a className="pagination__link" href={pageHref(currentPage - 1)} rel="prev">Previous</a>}
                  {Array.from({ length: pageCount }, (_, i) => i + 1).filter((n) => n === 1 || n === pageCount || Math.abs(n - currentPage) <= 2).map((n, i, visible) => <span key={n} className="pagination__item">
                    {i > 0 && n - visible[i - 1] > 1 && <span className="pagination__ellipsis">…</span>}
                    <a className={`pagination__link${n === currentPage ? ' is-current' : ''}`} href={pageHref(n)} aria-current={n === currentPage ? 'page' : undefined}>{n}</a>
                  </span>)}
                  {currentPage < pageCount && <a className="pagination__link" href={pageHref(currentPage + 1)} rel="next">Next</a>}
                </div>
              </nav>}
            </> : (
              <div className="empty">
                <p><strong>{t.common.noResults}</strong></p>
                <p>{fmt(t.common.noResultsHint, { auction: numberFmt(lang, 150000) })}</p>
              </div>
            )}
          </div>
        </div>
      </section>
      <ItemListLd lang={lang} items={items} />
    </>
  );
}
