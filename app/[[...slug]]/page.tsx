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
import { SitemapView } from '@/components/views/Sitemap';\nimport { BlogView } from '@/components/views/Blog';

type Props = { params: Promise<{ slug?: string[] }> };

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
  const lang = r.lang;
  const m = getMessages(lang).meta;
  const path = pathInLang(r, lang)!;
  switch (r.kind) {
    case 'home':
      return buildMetadata({ r, lang, path, title: m.homeTitle, description: m.homeDescription, index: true });
    case 'static': {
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
      return buildMetadata({ r, lang, path, title: fmt(m.listingTitle, { h1 }), description: fmt(m.listingDescription, { count: numberFmt(lang, count), subject: subjectOf(lang, r.scope), origin: stockOrigin(lang, r.scope.stock) }), index });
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
  const lang: Lang = r.lang;
  const h = await headers();
  const s = h.get('x-um-stock') || 'all';
  const stock = (s === 'all' || stockByCode(s) ? s : 'all') as 'all' | StockCountryCode;
  const d = h.get('x-um-dest') || 'global';
  const destT = targetBySlug(d);
  return (
    <Shell lang={lang} r={r} stock={stock} dest={destT ? d : 'global'}>
      {r.kind === 'home' && <HomeView lang={lang} stock={stock} dest={destT} />}
      {r.kind === 'static' && (r.page === 'sitemap' ? <SitemapView lang={lang} /> : r.page === 'testimonials' ? <TestimonialsView lang={lang} r={r} /> : r.page === 'blog' ? <BlogView lang={lang} sub={r.sub} /> : <StaticView lang={lang} r={r} />)}
      {r.kind === 'target' && <TargetView lang={lang} r={r} />}
      {r.kind === 'listing' && <ListingView lang={lang} r={r} dest={destT} />}
      {r.kind === 'product' && <ProductView lang={lang} r={r} />}
    </Shell>
  );
}
