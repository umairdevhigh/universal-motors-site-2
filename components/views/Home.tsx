import { COMPANY, SITE_URL, type Lang } from '@/lib/config';
import { countryName, fmt, getMessages, numberFmt } from '@/lib/i18n';
import { brandName, stockLabel, stockOrigin } from '@/lib/labels';
import { listingPath, listVehicles, targetPath } from '@/lib/route';
import { jsonLd } from '@/lib/seo';
import { TARGET_COUNTRIES, type Region } from '@/data/countries';
import { BODY_TYPES, BRANDS, type StockCountryCode } from '@/data/taxonomy';
import { VEHICLES, type Vehicle } from '@/data/vehicles';
import { getExtra } from '@/lib/extra';
import { staticPath } from '@/lib/route';
import { Flag } from '../Flag';
import { PREF_TEXT } from '@/lib/prefsText';
import { StockPrefBar, DestClear } from '../client';
import { allowedFor } from '@/lib/route';
import { RightRail } from '../RightRail';
import { REGION_LABEL } from '@/lib/regions';
import { Finder } from '../Extras';
import { VideoCard } from '../Testimonials';
import { TESTI_I18N, VIDEO_TESTIMONIALS, WRITTEN_TESTIMONIALS } from '@/data/testimonials';
import { SideRail } from '../SideRail';
import { stockOptions, stockOptionsAll, VehicleGrid } from '../ui';



const HOME_VIDEOS = ['XVTATUCWfzw', 'n_eKxt1M3yM', 'xJ7NVnTf-nI'].map((id) => VIDEO_TESTIMONIALS.find((v) => v.id === id)!);

export function HomeView({ lang, stock, dest }: { lang: Lang; stock: 'all' | StockCountryCode; dest?: (typeof TARGET_COUNTRIES)[number] }) {
  const t = getMessages(lang);
  const h = t.home;
  const e = getExtra(lang);
  const pt = PREF_TEXT[lang];
  // Soft site-wide preferences: stock country (header / inner buttons) and destination (import-eligible stock only).
  const live = VEHICLES.filter((x) => x.status !== 'sold' && (stock === 'all' || x.stockCountry === stock) && (!dest || allowedFor(x, dest)));
  const newest = (f: (x: (typeof VEHICLES)[number]) => boolean, n = 8) => live.filter(f).sort((a, b) => b.addedAt.localeCompare(a.addedAt) || a.stockId.localeCompare(b.stockId)).slice(0, n);
  const jpCars = live.filter((x) => x.stockCountry === 'japan' && x.type === 'cars');
  const secJapan = newest((x) => x.stockCountry === 'japan' && x.type === 'cars', 8);
  const secTrucks = newest((x) => x.type === 'trucks', 8);
  const secUae = newest((x) => x.stockCountry === 'uae' && x.type === 'cars', 8);
  const secSgTh = newest((x) => (x.stockCountry === 'singapore' || x.stockCountry === 'thailand') && x.type === 'cars', 8);
  const secMach = newest((x) => x.type === 'machinery', 8);
  const makes = Object.keys(BRANDS).filter((b) => BRANDS[b].japanese).map((b) => ({ b, n: jpCars.filter((x) => x.brand === b).length })).filter((m) => m.n);
  const bodies = BODY_TYPES.map((b) => ({ b, n: jpCars.filter((x) => x.body === b).length })).filter((m) => m.n);
  const regions = [...new Set(TARGET_COUNTRIES.map((c) => c.region))];
  const cn = (c: (typeof TARGET_COUNTRIES)[number]) => countryName(lang, c.iso);
  const cl = (c: (typeof TARGET_COUNTRIES)[number]) => lang;
  const stockTiles = stockOptions(lang);
  const guideCountries = ['kenya', 'tanzania', 'uganda', 'zambia', 'zimbabwe', 'ghana', 'jamaica', 'bahamas', 'guyana', 'united-kingdom', 'ireland', 'chile', 'mozambique']
    .map((sl) => TARGET_COUNTRIES.find((c) => c.slug === sl)).filter(Boolean) as (typeof TARGET_COUNTRIES);
  const finderDests = TARGET_COUNTRIES.map((c) => ({ slug: c.slug, name: cn(c), href: targetPath(cl(c), c) })).sort((a, b) => a.name.localeCompare(b.name, lang));
  const makesFor = (type: 'cars' | 'trucks' | 'machinery') =>
    [...new Set(live.filter((x) => x.type === type).map((x) => x.brand))].sort().map((b) => ({ label: brandName(b), href: listingPath(lang, { stock: live.find((x) => x.type === type && x.brand === b)!.stockCountry, condition: 'used', type, brand: b, filters: {} }) }));
  const modelsFor = (type: 'cars' | 'trucks' | 'machinery') => {
    const out: Record<string, { label: string; href: string }[]> = {};
    for (const mk of makesFor(type)) {
      const brand = live.find((x) => x.type === type && brandName(x.brand) === mk.label)!.brand;
      const seen = new Map<string, Vehicle>();
      for (const x of live) if (x.type === type && x.brand === brand && !seen.has(x.model)) seen.set(x.model, x);
      out[mk.href] = [...seen.values()].sort((a, b) => a.modelName.localeCompare(b.modelName)).map((x) => ({ label: x.modelName, href: listingPath(lang, { stock: x.stockCountry, condition: 'used', type, brand, filters: { model: x.model } }) }));
    }
    return out;
  };
  const finderLinks = { cars: listingPath(lang, { stock: 'japan', condition: 'used', type: 'cars', filters: {} }), trucks: listingPath(lang, { stock: 'japan', condition: 'used', type: 'trucks', filters: {} }), machinery: listingPath(lang, { stock: 'china', condition: 'used', type: 'machinery', filters: {} }) };
  const faqItems = [1, 2, 3, 4, 5, 6].map((n) => ({ q: (e.faq as any)[`q${n}`] as string, a: (e.faq as any)[`a${n}`] as string }));

  const org = {
    '@context': 'https://schema.org',
    '@type': 'AutoDealer',
    name: COMPANY.name,
    url: SITE_URL + '/',
    email: COMPANY.email.info,
    telephone: COMPANY.phones[0].display,
    address: { '@type': 'PostalAddress', streetAddress: 'Premises 8253, Dubai Digital Park, Building A2, Dubai Silicon Oasis', addressLocality: 'Dubai', addressCountry: 'AE' },
    department: COMPANY.offices.slice(1).map((o) => ({ '@type': 'AutoDealer', name: `${COMPANY.name} – ${o.city}`, address: { '@type': 'PostalAddress', streetAddress: o.address, addressCountry: o.iso } })),
    openingHours: ['Mo-Fr 09:00-18:00', 'Sa 09:00-13:00']
  };
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqItems.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
  // No WebSite SearchAction: the data-connected search never creates URLs (Page Blueprint p.12).
  const railStock = (stock === 'all' ? 'japan' : stock) as StockCountryCode;
  const stockSecs = stock === 'all' ? [] : (['cars', 'trucks', 'machinery'] as const).map((ty) => ({
    ty, items: newest((x) => x.type === ty, 8), title: `${e.sections.recent} · ${stockLabel(lang, stock)} · ${(t.types as Record<string, string>)[ty]}`,
    href: listingPath(lang, { stock, condition: 'used', type: ty, filters: {} })
  })).filter((s) => s.items.length);
  const Section = ({ title, items, href, id }: { title: string; items: typeof secJapan; href: string; id?: string }) => !items.length ? null : (
    <section className="hsec" id={id}>
      <div className="block__head"><h2>{title}</h2><a href={href}>{e.sections.viewAll} →</a></div>
      <VehicleGrid lang={lang} items={items} />
    </section>
  );

  return (
    <>
      <section className="hero hero--ref hero--photo">
        <div className="wrap hero__in">
          <div className="hero__copy">
            <p className="eyebrow eyebrow--dash">{h.eyebrow}</p>
            <h1>{e.hero.h1a} <em>{e.hero.h1b}</em></h1>
            <p className="lead">{e.hero.sub}</p>
            <div className="cta-row">
              <a className="btn btn--primary" href="#find"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg> {e.hero.find}</a>
              <a className="btn btn--outline" href={staticPath(lang, 'how-to-buy')}>{e.hero.how}</a>
            </div>
          </div>
        </div>
      </section>
      <section className="hero-stats" aria-label="Marketplace statistics">
        <div className="wrap stats">
          <div><b>{numberFmt(lang, stockOptionsAll(lang)[0].count)}</b><span>{h.stat1}</span></div>
          <div><b>{COMPANY.shipping.roroPerMonth}</b><span>{h.stat2}</span></div>
          <div><b>{COMPANY.shipping.containerPerMonth}</b><span>{h.stat3}</span></div>
          <div><b>{TARGET_COUNTRIES.length}</b><span>{h.stat4}</span></div>
        </div>
      </section>
      <section className="originbar" aria-label={e.hero.tilesTitle}>
        <div className="wrap originbar__in">
          <p className="originbar__title">{e.hero.tilesTitle}</p>
          <ul className="originbar__list">
            {stockTiles.map((o) => <li key={o.code}><a href={o.href}><Flag iso={o.iso} />{o.label}<small>{o.count}</small></a></li>)}
          </ul>
        </div>
      </section>

      <section className="wrap block" id="find">
        <Finder t={e.finder} dests={finderDests} links={finderLinks} makes={{ cars: makesFor('cars'), trucks: makesFor('trucks'), machinery: makesFor('machinery') }} models={{ ...modelsFor('cars'), ...modelsFor('trucks'), ...modelsFor('machinery') }} />
        <ul className="truststrip">{[e.trust.t1, e.trust.t2, e.trust.t3, e.trust.t4].map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <div className="wrap block withrail withrail--3">
        <SideRail lang={lang} stock={railStock} target={dest} showStock />
        <div className="hmain">
        <div className="prefbar">
          <StockPrefBar label={t.selectors.stockCountry} initial={stock} options={stockOptionsAll(lang).map((o) => ({ code: o.code, iso: o.iso, label: o.label, count: o.count }))} />
          {dest && <p className="note">{fmt(pt.showing, { country: countryName(lang, dest.iso) })} <DestClear label={pt.clear} /></p>}
          {!live.length && <p className="note">{t.search.none}</p>}
        </div>
        {stock !== 'all' && stockSecs.map((s) => <Section key={s.ty} title={s.title} items={s.items} href={s.href} />)}
        {stock === 'all' && <>
        <Section id="japan" title={e.sections.jp} items={secJapan} href={listingPath(lang, { stock: 'japan', condition: 'used', type: 'cars', filters: {} })} />
        <Section title={e.sections.trucks} items={secTrucks} href={listingPath(lang, { stock: 'japan', condition: 'used', type: 'trucks', filters: {} })} />
        <Section title={e.sections.ae} items={secUae} href={listingPath(lang, { stock: 'uae', condition: 'used', type: 'cars', filters: {} })} />
        <Section title={e.sections.sgth} items={secSgTh} href={listingPath(lang, { stock: 'thailand', condition: 'used', type: 'cars', filters: {} })} />
        <Section title={e.sections.mach} items={secMach} href={listingPath(lang, { stock: 'china', condition: 'used', type: 'machinery', filters: {} })} />
        </>}
        </div>
        <RightRail lang={lang} />
      </div>

      <section className="dest" id="destinations">
        <div className="wrap">
          <h2>{h.byDestination}</h2>
          <p className="lead">{h.destinationLead}</p>
          <div className="dest__grid">
            {regions.map((rg) => (
              <div key={rg}>
                <h3>{REGION_LABEL[rg][lang]}</h3>
                <ul>
                  {TARGET_COUNTRIES.filter((c) => c.region === rg).sort((a, b) => cn(a).localeCompare(cn(b), lang)).map((c) => (
                    <li key={c.slug}><a href={targetPath(cl(c), c)} hrefLang={cl(c)}><Flag iso={c.iso} />{cn(c)}</a></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap block" aria-labelledby="howh">
        <h2 id="howh">{e.how.title}</h2>
        <p className="muted">{e.how.lead}</p>
        <ol className="steps6">
          {[1, 2, 3, 4, 5, 6].map((n) => <li key={n}><span className="why__n">{n}</span><h3>{(e.how as any)[`s${n}t`]}</h3><p>{(e.how as any)[`s${n}`]}</p></li>)}
        </ol>
      </section>

      <section className="wrap block">
        <h2>{e.why2.title}</h2>
        <div className="why">
          {[1, 2, 3, 4].map((n) => <div key={n} className="why__item"><span className="why__n">0{n}</span><h3>{(e.why2 as any)[`p${n}t`]}</h3><p>{(e.why2 as any)[`p${n}`]}</p></div>)}
        </div>
      </section>

      <section className="wrap block" id="stories">
        <h2>{e.stories.title}</h2>
        <div className="qgrid qgrid--3">
          {WRITTEN_TESTIMONIALS.slice(0, 3).map((q) => <blockquote key={q.name} className="quote"><p>“{q.text}”</p><footer>— {q.name}</footer></blockquote>)}
        </div>
        <div className="vt__grid vt__grid--3">
          {HOME_VIDEOS.map((v) => <VideoCard key={v.id} v={v} play={TESTI_I18N[lang].play} />)}
        </div>
        <p><a href={staticPath(lang, 'testimonials')}>{TESTI_I18N[lang].viewAll} →</a></p>
      </section>

      <section className="wrap block" id="guides">
        <div className="block__head"><h2>{e.guides.title}</h2><a href={staticPath(lang, 'contact-us')}>{e.guides.team} →</a></div>
        <p className="muted">{e.guides.lead}</p>
        <ul className="guides">
          {guideCountries.map((c) => <li key={c.slug}><a href={targetPath(cl(c), c)} hrefLang={cl(c)}><Flag iso={c.iso} />{cn(c)}</a></li>)}
        </ul>
      </section>

      <section className="wrap block" id="faq">
        <div className="block__head"><h2>{e.faq.title}</h2><a href={staticPath(lang, 'faqs')}>{e.faq.all} →</a></div>
        <div className="faqs">{faqItems.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
      </section>


      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(org)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqLd)} />
    </>
  );
}

export { stockLabel };
