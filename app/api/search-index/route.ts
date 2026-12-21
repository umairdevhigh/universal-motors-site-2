import { NextResponse } from 'next/server';
import { isLang, type Lang } from '@/lib/config';
import { countryName, getMessages } from '@/lib/i18n';
import { brandName, filterValueLabel, modelName, stockLabel, vehicleName } from '@/lib/labels';
import { allSearchListings, pagesFor } from '@/lib/pages';
import { pathInLang } from '@/lib/route';
import { headingFor } from '@/components/views/Listing';
import { staticContent } from '@/components/views/Static';
import { stockByCode } from '@/data/taxonomy';
import type { Vehicle } from '@/data/vehicles';

/** Data-connected search (report p.15): suggestions are links to pages that already exist.
 *  Nothing typed here ever becomes a URL. */
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Searchable attributes of a vehicle in the visitor's language AND English (colour, fuel,
 *  transmission, drive, steering, condition, type, body), so "white", "diesel", "automatic",
 *  "4wd", "new" or "right hand" find every matching vehicle, not just the pages named after them. */
function attrs(x: Vehicle, lang: Lang) {
  const out: string[] = [];
  for (const l of lang === 'en' ? (['en'] as Lang[]) : ([lang, 'en'] as Lang[])) {
    const m = getMessages(l);
    for (const k of ['colour', 'fuel', 'transmission', 'drivetrain', 'steering'] as const) {
      const v = x[k];
      if (v) out.push(filterValueLabel(l, k, v as never), String(v).replace(/-/g, ' '));
    }
    out.push(m.conditions[x.condition], (m.types as Record<string, string>)[x.type], brandName(x.brand));
  }
  out.push(x.condition, x.type, x.body.replace(/-/g, ' '));
  return out.filter(Boolean).join(' ');
}

function build(lang: Lang) {
  const t = getMessages(lang);
  // Country-scoped ladders are reachable from each country page; only their top levels are
  // suggested so model searches surface the stock pages and vehicles first.
  const base = pagesFor(lang);
  const have = new Set(base.map((p) => p.path));
  const extra = allSearchListings().map((r) => ({ r, path: pathInLang(r, lang)! })).filter((p) => p.path && !have.has(p.path));
  return [...base, ...extra].filter(({ r }) => !(r.kind === 'listing' && r.target && (r.scope.brand || r.scope.body || r.scope.filters.model))).map(({ r, path }) => {
    switch (r.kind) {
      case 'home': return { k: 'page', t: 'Universal Motors', u: path, w: norm('universal motors home') };
      case 'static': {
        if (r.page === 'blog') {
          const posts: Record<string, { title: string; description: string }> = {
            '': { title: 'Vehicle Import and Export Blog', description: 'Buying guides, shipping, customs, landed costs and international vehicle import rules.' },
            authors: { title: 'Blog Contributors', description: 'Public profiles of Universal Motors-associated guide contributors.' },
            'import-used-car-from-japan-complete-guide': { title: 'How to Import a Used Car from Japan', description: 'Import rules, vehicle checks, export documents, shipping and customs clearance.' },
            'japanese-car-auction-sheet-how-to-read': { title: 'How to Read a Japanese Car Auction Sheet', description: 'Auction grades, condition maps, remarks, mileage and red flags.' },
            'roro-vs-container-car-shipping': { title: 'RoRo vs Container Car Shipping', description: 'Compare shipping methods, routes, insurance and vehicle handling.' },
            'calculate-total-landed-cost-imported-car': { title: 'Calculate the Total Landed Cost of an Imported Car', description: 'FOB, freight, insurance, customs valuation, duties and local charges.' },
            'kenya-used-car-import-rules-and-costs': { title: 'Kenya Used Car Import Rules', description: 'Age limits, right-hand drive, KEBS inspection, KRA documents and customs.' },

            'hybrid-vs-petrol-used-car': { title: 'Hybrid vs Petrol Used Cars', description: 'Fuel economy, battery health, service access and ownership cost.' },
            'used-electric-car-battery-health-check': { title: 'Used Electric Car Battery Health', description: 'Battery state of health, charging behaviour and EV inspection.' },
            'how-to-choose-right-suv-pickup-sedan': { title: 'SUV, Pickup or Sedan?', description: 'Choose a vehicle based on use, space, payload and operating cost.' },
            'used-truck-prepurchase-inspection-checklist': { title: 'Used Truck Inspection Checklist', description: 'Engine, chassis, brakes, tyres, payload and lifecycle cost.' },
            'buying-used-excavator-heavy-machinery': { title: 'Buying a Used Excavator', description: 'Hydraulics, undercarriage, engine and heavy machinery inspection.' },
            'used-car-mileage-vs-age-what-matters': { title: 'Used Car Mileage vs Age', description: 'Odometer checks, service records and age-related deterioration.' },
            'diesel-engine-inspection-used-vehicle': { title: 'Used Diesel Engine Inspection', description: 'Smoke, injectors, turbocharger, DPF and emissions systems.' },
            'international-vehicle-fleet-procurement': { title: 'International Fleet Procurement', description: 'Fleet sourcing, supplier checks, lifecycle cost and shipping.' },
            'right-hand-drive-vs-left-hand-drive-markets': { title: 'Right-Hand Drive vs Left-Hand Drive', description: 'Steering side, destination import eligibility and compliance.' },
            'after-import-used-car-maintenance-first-30-days': { title: 'First 30 Days After Importing a Used Car', description: 'Post-arrival safety, servicing and maintenance checklist.' },
            'authors/yousuf-sajid': { title: 'Yousuf Sajid — CEO', description: 'Universal Motors leadership contributor profile.' },
            'authors/muhammad-umair': { title: 'Muhammad Umair — International Multilingual SEO Specialist', description: 'International search and multilingual SEO contributor profile.' },
            'authors/arsalan-javed': { title: 'Arsalan Javed — Universal Motors Contributor', description: 'Universal Motors contributor profile and articles.' },
            'authors/muhammad-waqas': { title: 'Muhammad Waqas', description: 'Used-vehicle export contributor profile.' },
            'authors/masoud-khan': { title: 'Masoud Khan', description: 'Digital marketing contributor profile.' },
            'authors/fizza-kindi': { title: 'Fizza Kindi', description: 'Universal Motors contributor profile.' },
            'authors/filza-al-kindi': { title: 'Filza Al Kindi', description: 'Universal Motors contributor profile.' },
            'authors/muniba-khan': { title: 'Muniba Khan', description: 'Visual content contributor profile.' },

          };
          const post = posts[r.sub || ''] || posts[''];
          return { k: 'page', t: post.title, u: path, w: norm(post.title + ' ' + post.description) };
        }
        const c = staticContent(lang, r);
        return { k: 'page', t: c.title, u: path, w: norm(c.title + ' ' + c.description) };
      }
      case 'target': { const n = countryName(lang, r.target.iso); return { k: 'page', t: n, s: r.target.ports.join(', '), u: path, w: norm(`${n} ${countryName('en', r.target.iso)} ${r.target.ports.join(' ')} ${r.target.slug}`) }; }
      case 'listing': {
        const h = headingFor(lang, r);
        const f = r.scope.filters;
        const isFilter = Object.keys(f).some((k) => k !== 'model');
        const extra = [r.scope.brand && brandName(r.scope.brand), f.model && modelName(f.model), r.target && countryName(lang, r.target.iso), stockLabel(lang, r.scope.stock), ...Object.entries(f).map(([k, v]) => filterValueLabel(lang, k, v as any))].filter(Boolean).join(' ');
        return { k: isFilter ? 'filter' : 'archive', t: h, u: path, c: r.scope.stock, w: norm(`${h} ${extra} ${path.replace(/[/-]/g, ' ')}`) };
      }
      case 'product': {
        const x = r.vehicle;
        const n = `${vehicleName(x)} ${x.year}`;
        return { k: 'listing', t: n, s: `${x.stockId} · ${stockLabel(lang, x.stockCountry)}${x.status === 'sold' ? ' · ' + t.common.sold : ''}`, u: path, c: x.stockCountry, w: norm(`${n} ${x.stockId} ${x.model} ${(t.bodies as Record<string, string>)[x.body]} ${stockByCode(x.stockCountry)!.slug} ${attrs(x, lang)}`) };
      }
      default: return null;
    }
  }).filter(Boolean);
}

export const dynamic = 'force-dynamic'; // depends on ?lang=; CDN caches per query string via s-maxage
export function GET(req: Request) {
  const l = new URL(req.url).searchParams.get('lang') || 'en';
  const lang = isLang(l) ? l : 'en';
  return NextResponse.json(build(lang), { headers: { 'cache-control': 'public, max-age=300, s-maxage=3600', 'x-robots-tag': 'noindex' } });
}
