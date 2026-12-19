import { Flag } from './Flag';
import { MakeLogo } from './MakeLogo';
import type { Lang } from '@/lib/config';
import { getMessages, numberFmt } from '@/lib/i18n';
import { getExtra } from '@/lib/extra';
import { brandName, filterValueLabel } from '@/lib/labels';
import { listingPath, listVehicles, type Scope } from '@/lib/route';
import type { TargetCountry } from '@/data/countries';
import type { StockCountryCode } from '@/data/taxonomy';
import type { Vehicle } from '@/data/vehicles';
import { stockOptions } from './ui';

// Brand-specific vector assets for makes that were previously rendering as text-only fallbacks.
const BRAND_LOGO_SRC: Record<string, string> = {
  byd: 'https://cdn.jsdelivr.net/gh/vehiclespecs/brand-logos@main/byd-logo.svg',
  ford: 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Ford%20logo.svg',
  haval: 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Haval%202023%20logo.svg',
  changan: 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Changan%20icon.svg',
  hummer: 'https://cdn.jsdelivr.net/gh/vehiclespecs/brand-logos@main/hummer-logo.svg',
  jeep: 'https://cdn.jsdelivr.net/gh/vehiclespecs/brand-logos@main/jeep-logo.svg',
  chery: 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Chery%20symbol.svg',
};

const top = (items: Vehicle[], get: (x: Vehicle) => string | undefined, n: number) => {
  const m = new Map<string, number>();
  for (const x of items) { const v = get(x); if (v) m.set(v, (m.get(v) || 0) + 1); }
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
};

/** Left sidebar: top makes + top filters (+ stock locations on the homepage). Every link is a real listing
 *  page with stock (never a generated URL); when a target country is given, only importable stock counts. */
export function SideRail({ lang, stock = 'japan', target, showStock = false }: { lang: Lang; stock?: StockCountryCode; target?: TargetCountry; showStock?: boolean }) {
  const t = getMessages(lang);
  const rail = getExtra(lang).rail;
  // Use the first vehicle type that has stock here (e.g. machinery-only China stock), so the rail is never empty.
  let base: Scope = { stock, condition: 'used', type: 'cars', filters: {} };
  let pool = listVehicles(base, target);
  for (const ty of ['trucks', 'machinery'] as const) {
    if (pool.length) break;
    base = { stock, condition: 'used', type: ty, filters: {} };
    pool = listVehicles(base, target);
  }
  const to = (s: Scope) => listingPath(lang, s, target);
  // On the homepage, show every make with non-sold car inventory across all stock origins.
  const makeBase: Scope = showStock ? { stock: 'all', condition: 'used', type: 'cars', filters: {} } : base;
  const makePool = showStock ? listVehicles(makeBase, target) : pool;
  const groups: { title: string; rows: { label: string; n: number; href: string }[] }[] = [
    { title: t.filters.body, rows: top(pool, (x) => x.body, 6).map(([v, n]) => ({ label: (t.bodies as Record<string, string>)[v] || v, n, href: to({ ...base, body: v as Scope['body'] }) })) },
    ...(['fuel', 'transmission', 'drivetrain', 'colour'] as const).map((k) => ({
      title: t.filters[k],
      rows: top(pool, (x) => x[k] as string | undefined, 5).map(([v, n]) => ({ label: filterValueLabel(lang, k, v), n, href: to({ ...base, filters: { [k]: v } }) }))
    }))
  ].filter((g) => g.rows.length);
  return (
    <aside className="rail" aria-label={`${rail.makes} / ${rail.filters}`}>
      {pool.length > 0 && <section className="rail__box">
        <h2>{rail.makes}</h2>
        <ul className="mktiles">
          {top(makePool, (x) => x.brand, Number.MAX_SAFE_INTEGER).map(([b, n]) => <li key={b}><a href={to({ ...makeBase, brand: b })}><MakeLogo src={BRAND_LOGO_SRC[b] || `/brands/${b}.svg`} alt={`${brandName(b)} logo`} /><b>{brandName(b)}</b><span className="mk__n">{numberFmt(lang, n)}</span></a></li>)}
        </ul>
      </section>}
      {groups.length > 0 && <section className="rail__box">
        <h2>{rail.filters}</h2>
        {groups.map((g) => (
          <div key={g.title} className="rail__group">
            <h3>{g.title}</h3>
            <ul className="linklist">{g.rows.map((r) => <li key={r.href}><a href={r.href}>{r.label}<span>{numberFmt(lang, r.n)}</span></a></li>)}</ul>
          </div>
        ))}
      </section>}
      {showStock && (
        <section className="rail__box">
          <h2>{t.home.byLocation}</h2>
          <ul className="linklist">{stockOptions(lang).map((o) => <li key={o.code}><a href={o.href}><Flag iso={o.iso} />{o.label}<span>{o.count}</span></a></li>)}</ul>
        </section>
      )}
    </aside>
  );
}
