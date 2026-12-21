import type { Lang } from './config';
import { countryName, fmt, getMessages, numberFmt } from './i18n';
import { BRANDS, OPTION_FILTER_ORDER, stockByCode, type StockCountryCode } from '@/data/taxonomy';
import { ALL_MODELS, productSlug, type Vehicle } from '@/data/vehicles';
import { homePath, listingPath, productPath, staticPath, targetPath, type Filters, type Range, type Resolved, type Scope } from './route';

const BRAND_DISPLAY_NAMES: Record<string, string> = {
  bmw: 'BMW', byd: 'BYD', ford: 'Ford', haval: 'Haval', changan: 'Changan',
  chery: 'Chery', hummer: 'Hummer', jeep: 'Jeep', kia: 'Kia', mercedes: 'Mercedes-Benz',
  'mercedes-benz': 'Mercedes-Benz', 'land-rover': 'Land Rover', howo: 'HOWO',
  cat: 'CAT'
};
const titleCaseBrand = (value: string) => value.split('-').map((part) => part ? part[0].toUpperCase() + part.slice(1).toLowerCase() : part).join(' ');
export const brandName = (b: string) => BRAND_DISPLAY_NAMES[b.toLowerCase()] || BRANDS[b]?.name || titleCaseBrand(b);
export const modelName = (m: string) => ALL_MODELS.get(m)?.name || m;
export const stockOrigin = (lang: Lang, code: StockCountryCode | 'all') => code === 'all' ? (lang === 'en' ? 'All Stock Countries' : 'Global inventory') : countryName(lang, stockByCode(code)!.iso);
export const stockLabel = (lang: Lang, code: StockCountryCode | 'all') => code === 'all' ? stockOrigin(lang, code) : fmt(getMessages(lang).common.stockOf, { country: stockOrigin(lang, code) });
export const vehicleName = (x: Vehicle) => `${brandName(x.brand)} ${x.modelName}`;

export function filterValueLabel(lang: Lang, key: string, v: string | Range): string {
  const t = getMessages(lang).filters;
  if (Array.isArray(v)) {
    const tpl = key === 'year' ? t.yearRange : key === 'engine' ? t.engineRange : t.mileageRange;
    return fmt(tpl, { from: key === 'year' ? v[0] : numberFmt(lang, v[0]), to: key === 'year' ? v[1] : numberFmt(lang, v[1]) });
  }
  if (key === 'model') return modelName(v);
  return (t.values as Record<string, string>)[v] || v;
}

/** "Toyota Aqua hatchbacks", "SUVs", "cars" … used in H1s and titles */
export function subjectOf(lang: Lang, s: Scope): string {
  const t = getMessages(lang);
  const parts: string[] = [];
  if (s.brand) parts.push(brandName(s.brand));
  if (s.filters.model) parts.push(modelName(s.filters.model));
  if (s.body) parts.push((t.bodiesPlural as Record<string, string>)[s.body]);
  else if (s.type) parts.push(t.typesLower[s.type]);
  else parts.push(t.listing.subjectAll);
  const extra = OPTION_FILTER_ORDER.filter((k) => k !== 'model' && s.filters[k]).map((k) => filterValueLabel(lang, k, s.filters[k] as any));
  return parts.join(' ') + (extra.length ? ` · ${extra.join(' · ')}` : '');
}

export type Crumb = { name: string; href?: string };

export function breadcrumbs(lang: Lang, r: Resolved): Crumb[] {
  const t = getMessages(lang);
  const home: Crumb = { name: t.meta.siteName === 'Universal Motors' ? homeLabel(lang) : homeLabel(lang), href: homePath(lang) };
  if (r.kind === 'home') return [];
  if (r.kind === 'static') {
    const c: Crumb[] = [home];
    const title = (t.pages as any)[r.page].title as string;
    if (r.sub) {
      c.push({ name: title, href: staticPath(lang, r.page) });
      c.push({ name: (t.pages as any)[r.sub].title });
    } else c.push({ name: title });
    return c;
  }
  if (r.kind === 'target') return [home, { name: countryName(lang, r.target.iso) }];

  let scope: Scope;
  let tail: Crumb | null = null;
  let target = r.kind === 'listing' ? r.target : undefined;
  if (r.kind === 'product') {
    const x = r.vehicle;
    scope = { stock: x.stockCountry, owner: x.stockOwner, condition: x.condition, type: x.type, brand: x.brand, body: x.body, filters: { model: x.model } };
    tail = { name: `${vehicleName(x)} ${x.year}` };
  } else if (r.kind === 'listing') scope = r.scope;
  else return [];

  const c: Crumb[] = [home];
  if (target) c.push({ name: countryName(lang, target.iso), href: targetPath(lang, target) });
  const steps: Scope[] = [];
  const base: Scope = { stock: scope.stock, filters: {} };
  steps.push({ ...base });
  if (scope.owner) steps.push({ ...base, owner: scope.owner });
  if (scope.condition) steps.push({ ...base, condition: scope.condition });
  if (scope.type) steps.push({ ...base, condition: scope.condition, type: scope.type });
  let acc: Scope = { ...base, condition: scope.condition, type: scope.type };
  if (scope.brand) { acc = { ...acc, brand: scope.brand }; steps.push(acc); }
  if (scope.body) { acc = { ...acc, body: scope.body }; steps.push(acc); }
  for (const k of OPTION_FILTER_ORDER) {
    const v = scope.filters[k];
    if (!v) continue;
    acc = { ...acc, filters: { ...acc.filters, [k]: v } as Filters };
    steps.push(acc);
  }
  steps.forEach((s, i) => {
    const name = crumbName(lang, s, steps[i - 1]);
    const isLast = i === steps.length - 1 && !tail;
    c.push(isLast ? { name } : { name, href: listingPath(lang, s, target) });
  });
  if (tail) c.push(tail);
  return c;
}

function crumbName(lang: Lang, s: Scope, prev?: Scope): string {
  const t = getMessages(lang);
  if (!prev) return s.stock === 'all' ? 'All Stock' : stockLabel(lang, s.stock);
  if (s.owner && !prev.owner) return s.owner === 'uml' ? 'Universal Motors Stock' : 'Dealer Stock';
  if (s.condition && !prev.condition) return t.conditions[s.condition];
  if (s.type && !prev.type) return t.types[s.type];
  if (s.brand && !prev.brand) return brandName(s.brand);
  if (s.body && !prev.body) return (t.bodies as Record<string, string>)[s.body];
  for (const k of OPTION_FILTER_ORDER) if (s.filters[k] && !prev.filters[k]) return filterValueLabel(lang, k, s.filters[k] as any);
  return '';
}

export function homeLabel(lang: Lang) {
  return ({ en: 'Home', fr: 'Accueil', es: 'Inicio', pt: 'Início', sw: 'Nyumbani', de: 'Startseite', nl: 'Home', pl: 'Strona główna' } as Record<Lang, string>)[lang];
}

export { productSlug, productPath };
