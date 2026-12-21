import type { Lang } from '@/lib/config';
import { countryName } from '@/lib/i18n';
import { TARGET_COUNTRIES } from '@/data/countries';
import { STOCK_COUNTRIES } from '@/data/taxonomy';
import { VEHICLES } from '@/data/vehicles';
import { brandName } from '@/lib/labels';
import { Breadcrumbs } from '@/components/ui';
import { listingPath, staticPath, targetPath, type Scope } from '@/lib/route';

type Item = { label: string; href: string };

function LinkGroup({ title, items }: { title: string; items: Item[] }) {
  if (!items.length) return null;
  return (
    <section className="htmlmap__group">
      <h2>{title}</h2>
      <ul>{items.map((item) => <li key={item.href}><a href={item.href}>{item.label}</a></li>)}</ul>
    </section>
  );
}

export function SitemapView({ lang }: { lang: Lang }) {
  const live = VEHICLES.filter((v) => v.status !== 'sold');
  const scope = (stock: Scope['stock'], condition?: Scope['condition'], type?: Scope['type'], brand?: string): Scope =>
    ({ stock, condition, type, brand, filters: {} });
  const makeItems = [...new Set(live.filter((v) => v.type === 'cars' && v.condition === 'used').map((v) => v.brand))]
    .sort((a, b) => brandName(a).localeCompare(brandName(b)))
    .map((brand) => ({ label: brandName(brand), href: listingPath(lang, scope('all', 'used', 'cars', brand)) }));
  const inventory: Item[] = [
    { label: 'All available stock', href: listingPath(lang, { stock: 'all', filters: {} }) },
    ...(['cars', 'trucks', 'machinery'] as const).flatMap((type) =>
      (['used', 'new'] as const).flatMap((condition) => {
        const s = scope('all', condition, type);
        return live.some((v) => v.type === type && v.condition === condition)
          ? [{ label: `${condition === 'used' ? 'Used' : 'New'} ${type[0].toUpperCase() + type.slice(1)}`, href: listingPath(lang, s) }]
          : [];
      })
    )
  ];
  const stockOrigins: Item[] = STOCK_COUNTRIES.flatMap((country) => {
    const count = live.filter((v) => v.stockCountry === country.code).length;
    return count ? [{ label: `${countryName(lang, country.iso)} stock`, href: listingPath(lang, { stock: country.code, filters: {} }) }] : [];
  });
  const destinations = TARGET_COUNTRIES.map((country) => ({ label: countryName(lang, country.iso), href: targetPath(lang, country) }));
  const company: Item[] = [
    { label: 'About Universal Motors', href: staticPath(lang, 'about-universal-motors') },
    { label: 'Company profile', href: staticPath(lang, 'about-universal-motors', 'company-profile') },
    { label: 'Information centre', href: staticPath(lang, 'info') },
    { label: 'Business details and contact information (NAP)', href: staticPath(lang, 'nap') },
    { label: 'Global offices', href: staticPath(lang, 'global-offices') },
    { label: 'Contact us', href: staticPath(lang, 'contact-us') }
  ];
  const help: Item[] = [
    { label: 'How to buy', href: staticPath(lang, 'how-to-buy') },
    { label: 'How to pay', href: staticPath(lang, 'how-to-pay') },
    { label: 'FAQs', href: staticPath(lang, 'faqs') },
    { label: 'Customer testimonials', href: staticPath(lang, 'testimonials') },
    { label: 'Vehicle import and export blog', href: staticPath('en', 'blog') },
    { label: 'Blog contributor profiles', href: staticPath('en', 'blog', 'authors') }
  ];
  const policies: Item[] = [
    { label: 'Privacy policy', href: staticPath('en', 'privacy-policy') },
    { label: 'Cookie policy', href: staticPath('en', 'cookie-policy') },
    { label: 'Terms of service', href: staticPath('en', 'terms-of-service') },
    { label: 'Shipping and delivery information', href: staticPath('en', 'shipping-policy') },
    { label: 'Cancellation and refund policy', href: staticPath('en', 'cancellation-refund-policy') },
    { label: 'Website disclaimer', href: staticPath('en', 'disclaimer') }
  ];
  return (
    <>
      <Breadcrumbs lang={lang} crumbs={[{ name: 'Home', href: '/' }, { name: 'HTML sitemap' }]} />
      <article className="wrap htmlmap">
        <div className="htmlmap__intro">
          <span className="eyebrow">EXPLORE UNIVERSAL MOTORS</span>
          <h1>Website sitemap</h1>
          <p>Find inventory, stock origins, destination guides, company information and customer policies from one place.</p>
          <a className="btn btn--primary" href="/all-stock/">Browse all available stock</a>
        </div>
        <div className="htmlmap__grid">
          <LinkGroup title="Inventory" items={inventory} />
          <LinkGroup title="Browse by make" items={makeItems} />
          <LinkGroup title="Stock origins" items={stockOrigins} />
          <LinkGroup title="Popular destinations" items={destinations} />
          <LinkGroup title="Company" items={company} />
          <LinkGroup title="Help and buying guides" items={help} />
          <LinkGroup title="Policies and legal" items={policies} />
        </div>
        <p className="htmlmap__note">Inventory and destination links are generated from the active website catalogue. Availability and import eligibility can change; confirm details with our team before purchase.</p>
      </article>
    </>
  );
}
