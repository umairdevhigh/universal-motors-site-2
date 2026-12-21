import { targetBySlug } from '@/data/countries';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound, permanentRedirect } from 'next/navigation';
import type { Lang } from '@/lib/config';
import { fmt, getMessages, inCountry, listFmt, numberFmt } from '@/lib/i18n';
import { stockOrigin, subjectOf, vehicleName } from '@/lib/labels';
import { metaDescription, metaTitle } from '@/lib/content';
import { listingIndexable, listVehicles, pathInLang, resolvePath, type Resolved } from '@/lib/route';
import { buildMetadata } from '@/lib/seo';
import { getFacetDirective } from '@/lib/facetPolicyStore';
import { stockByCode, type StockCountryCode } from '@/data/taxonomy';
import { Shell } from '@/components/ui';
import { HomeView } from '@/components/views/Home';
import { headingFor, ListingView } from '@/components/views/Listing';
import { ProductView } from '@/components/views/Product';
import { TestimonialsView } from '@/components/views/Testimonials';
import { staticContent, StaticView } from '@/components/views/Static';
import { TargetView } from '@/components/views/Target';
import { SitemapView } from '@/components/views/Sitemap';
import { BlogView } from '@/components/views/Blog';
import { DestinationsView } from '@/components/views/Destinations';

type Props = { params: Promise<{ slug?: string[] }>; searchParams: Promise<{ page?: string }> };

async function resolve(props: Props): Promise<Exclude<Resolved, { kind: 'redirect' } | { kind: 'notfound' }>> {
  const { slug = [] } = await props.params;
  const path = '/' + slug.map((s) => decodeURIComponent(s)).join('/') + (slug.length ? '/' : '');
  const r = resolvePath(path);
  if (r.kind === 'notfound') notFound();
  if (r.kind === 'redirect') permanentRedirect(r.to); // middleware normally handles this first
  return r;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const r = await resolve(props);
  const query = await props.searchParams;
  const pageNumber = Math.max(1, Number.parseInt(query.page || '1', 10) || 1);
  const lang = r.lang;
  const m = getMessages(lang).meta;
  const path = pathInLang(r, lang)!;
  switch (r.kind) {
    case 'home':
      return buildMetadata({ r, lang, path, title: m.homeTitle, description: m.homeDescription, index: true });
    case 'static': {
      if (r.page === 'blog') {
        const titles: Record<string, { title: string; description: string }> = {
          '': { title: 'Vehicle Import & Export Blog | Buying, Shipping and Customs Guides', description: 'Evidence-led guides to importing used cars, reading Japanese auction sheets, RoRo vs container shipping, landed costs and Kenya vehicle import rules.' },
          authors: { title: 'Our Contributors | Universal Motors Blog', description: 'Meet the publicly verifiable Universal Motors-associated contributors behind our vehicle import and export guides.' },
          'import-used-car-from-japan-complete-guide': { title: 'How to Import a Used Car from Japan: Complete Buyer Guide', description: 'Learn how to check import rules, verify a Japanese used car, understand export documents, compare shipping and prepare for customs clearance.' },
          'japanese-car-auction-sheet-how-to-read': { title: 'How to Read a Japanese Car Auction Sheet: Grades and Red Flags', description: 'Understand auction grades, condition maps, inspector remarks, mileage checks and the questions to ask before buying.' },
          'roro-vs-container-car-shipping': { title: 'RoRo vs Container Car Shipping: Cost, Protection and Choice', description: 'Compare RoRo and container vehicle shipping, carrier requirements, insurance, route availability and total costs.' },
          'calculate-total-landed-cost-imported-car': { title: 'How to Calculate the Total Landed Cost of an Imported Car', description: 'Understand FOB, freight, insurance, CIF, customs valuation, duties and destination fees with an interactive cost estimator.' },
          'kenya-used-car-import-rules-and-costs': { title: 'Kenya Used Car Import Rules: Age, RHD, Inspection and Customs', description: 'Check Kenya vehicle age and steering requirements, KEBS inspection, KRA documents, customs valuation and clearance.' },

          'hybrid-vs-petrol-used-car': { title: 'Hybrid vs Petrol Used Cars: Which Is the Smarter Buy?', description: 'Compare fuel economy, battery condition, service access and long-term ownership costs before choosing a used hybrid or petrol car.' },
          'used-electric-car-battery-health-check': { title: 'Used Electric Car Battery Health: 9 Checks Before You Buy', description: 'Learn how to assess used EV battery health, charging behaviour, range, thermal management and service history.' },
          'how-to-choose-right-suv-pickup-sedan': { title: 'SUV, Pickup or Sedan? Choose the Right Vehicle', description: 'Compare SUVs, pickups and sedans by passenger space, payload, ground clearance, running costs and practical use.' },
          'used-truck-prepurchase-inspection-checklist': { title: 'Used Truck Inspection Checklist: Engine, Chassis and Brakes', description: 'A commercial truck inspection guide covering engine, drivetrain, chassis, brakes, tyres, payload and lifecycle cost.' },
          'buying-used-excavator-heavy-machinery': { title: 'Buying a Used Excavator: 12 Checks Before You Commit', description: 'Inspect an excavator’s undercarriage, hydraulics, boom, engine, operating hours and attachments before buying.' },
          'used-car-mileage-vs-age-what-matters': { title: 'Used Car Mileage vs Age: Which Matters More?', description: 'Understand odometer history, age-related deterioration, maintenance records and how to compare used vehicles.' },
          'diesel-engine-inspection-used-vehicle': { title: 'Used Diesel Engine Inspection: Smoke, Injectors, Turbo and DPF', description: 'Learn what to inspect on a used diesel engine, including cold starts, fuel injection, turbocharger and emissions systems.' },
          'international-vehicle-fleet-procurement': { title: 'International Fleet Procurement: A Guide for Dealers and Businesses', description: 'Plan fleet sourcing with clear specifications, supplier checks, inspection standards, lifecycle cost and shipping.' },
          'right-hand-drive-vs-left-hand-drive-markets': { title: 'Right-Hand Drive vs Left-Hand Drive: Export Buyer Guide', description: 'Check steering configuration, import eligibility, headlamp rules, road safety and destination requirements.' },
          'after-import-used-car-maintenance-first-30-days': { title: 'First 30 Days After Importing a Used Car: Maintenance Checklist', description: 'A post-arrival checklist for safety, fluids, tyres, brakes, servicing, local support and ownership documents.' },
          'authors/yousuf-sajid': { title: 'Yousuf Sajid | CEO, Universal Motors Ltd', description: 'Leadership profile for Yousuf Sajid, CEO of Universal Motors Ltd.' },
          'authors/muhammad-umair': { title: 'Muhammad Umair | International Multilingual SEO Specialist', description: 'International multilingual SEO, technical SEO, AEO and GEO contributor profile.' },
          'authors/arsalan-javed': { title: 'Arsalan Javed | Universal Motors Ltd Contributor', description: 'Professional profile and editorial contributions from Arsalan Javed.' },
          'authors/muhammad-waqas': { title: 'Muhammad Waqas | Vehicle Export Contributor', description: 'Vehicle sourcing and used-vehicle export contributor profile.' },
          'authors/masoud-khan': { title: 'Masoud Khan | Digital Marketing Contributor', description: 'Digital marketing, content strategy and search visibility contributor profile.' },
          'authors/fizza-kindi': { title: 'Fizza Kindi | Universal Motors Contributor', description: 'Universal Motors contributor profile and published articles.' },
          'authors/filza-al-kindi': { title: 'Filza Al Kindi | Universal Motors Contributor', description: 'Universal Motors contributor profile and published articles.' },
          'authors/muniba-khan': { title: 'Muniba Khan | Visual Content Contributor', description: 'Graphic design, visual content and brand identity contributor profile.' },
        };
        const meta = titles[r.sub || ''] || titles[''];
        return buildMetadata({ r, lang, path, title: meta.title, description: meta.description, index: true });
      }
      const c = staticContent(lang, r);
      return buildMetadata({ r, lang, path, title: `${c.title} | Universal Motors`, description: c.description, index: true });
    }
    case 'target':
      return buildMetadata({ r, lang, path, title: fmt(m.targetTitle, { inCountry: inCountry(lang, r.target.iso) }), description: fmt(m.targetDescription, { inCountry: inCountry(lang, r.target.iso), ports: listFmt(lang, r.target.ports) }), index: true });
    case 'listing': {
      const count = listVehicles(r.scope, r.target).length;
      const h1 = headingFor(lang, r);
      const override = await getFacetDirective(path);
      const index = override === 'index' ? true : override === 'noindex' ? false : listingIndexable(r, count);
      return buildMetadata({ r, lang, path: pageNumber > 1 ? `${path}?page=${pageNumber}` : path, title: fmt(m.listingTitle, { h1 }), description: fmt(m.listingDescription, { count: numberFmt(lang, count), subject: subjectOf(lang, r.scope), origin: stockOrigin(lang, r.scope.stock) }), index });
    }
    case 'product': {
      const x = r.vehicle;
      const t = getMessages(lang);
      const v = t.filters.values as Record<string, string>;
      return buildMetadata({
        r, lang, path,
        title: lang === 'en' ? metaTitle(x) : fmt(m.productTitle, { name: vehicleName(x), year: x.year, stockId: x.stockId }),
        description: lang === 'en' ? metaDescription(x) : fmt(m.productDescription, {
          name: vehicleName(x), year: x.year, stockId: x.stockId,
          mileage: x.mileageKm !== undefined ? `${numberFmt(lang, x.mileageKm)} km` : `${numberFmt(lang, x.hours || 0)} h`,
          engine: x.engineCc ? `${numberFmt(lang, x.engineCc)} cc` : '—',
          transmission: x.transmission ? v[x.transmission] : '—', fuel: v[x.fuel], origin: stockOrigin(lang, x.stockCountry)
        }).replace(/, —/g, ''),
        index: true
      });
    }
  }
}

export default async function Page(props: Props) {
  const r = await resolve(props);
  const query = await props.searchParams;
  const pageNumber = Math.max(1, Number.parseInt(query.page || '1', 10) || 1);
  const lang: Lang = r.lang;
  const h = await headers();
  const s = h.get('x-um-stock') || 'all';
  const stock = (s === 'all' || stockByCode(s) ? s : 'all') as 'all' | StockCountryCode;
  const d = h.get('x-um-dest') || 'global';
  const destT = targetBySlug(d);
  return (
    <Shell lang={lang} r={r} stock={stock} dest={destT ? d : 'global'}>
      {r.kind === 'home' && <HomeView lang={lang} stock={stock} dest={destT} />}
      {r.kind === 'static' && (r.page === 'destinations' ? <DestinationsView lang={lang} r={r} /> : r.page === 'sitemap' ? <SitemapView lang={lang} /> : r.page === 'testimonials' ? <TestimonialsView lang={lang} r={r} /> : r.page === 'blog' ? <BlogView lang={lang} sub={r.sub} /> : <StaticView lang={lang} r={r} />)}
      {r.kind === 'target' && <TargetView lang={lang} r={r} />}
      {r.kind === 'listing' && <ListingView lang={lang} r={r} dest={destT} page={pageNumber} />}
      {r.kind === 'product' && <ProductView lang={lang} r={r} />}
    </Shell>
  );
}
