import { RightRail } from '../RightRail';
import { Flag } from '../Flag';
import { stockByCode } from '@/data/taxonomy';
import { COMPANY, type Lang } from '@/lib/config';
import { countryName, fmt, getMessages, inCountry, listFmt, numberFmt, toCountry } from '@/lib/i18n';
import { breadcrumbs, brandName, modelName, stockLabel } from '@/lib/labels';
import { allowedFor, listingPath, staticPath, targetPath, type Resolved } from '@/lib/route';
import { abs, jsonLd } from '@/lib/seo';
import type { Rule, TargetCountry } from '@/data/countries';
import { VEHICLES } from '@/data/vehicles';
import { EnquiryForm, TrackLink } from '../client';
import { Breadcrumbs, VehicleGrid } from '../ui';
import { SideRail } from '../SideRail';
import { formCountries, formLabels, stockSwitch } from './shared';

type T = Extract<Resolved, { kind: 'target' }>;

export function ruleText(lang: Lang, c: TargetCountry, r: Rule): string {
  const t = getMessages(lang).country;
  switch (r.k) {
    case 'age': return fmt(t.rule_age, { years: r.years, basis: r.basis === 'manufacture' ? t.rule_basis_manufacture : t.rule_basis_registration });
    case 'ageExcise': return t.rule_ageExcise;
    case 'agePenalty': return fmt(t.rule_agePenalty, { years: r.years });
    case 'lhdOnly': return t.rule_lhdOnly;
    case 'rhdPreferred': return t.rule_rhdPreferred;
    case 'lhdPreferred': return t.rule_lhdPreferred;
    case 'preInspection': return fmt(t.rule_preInspection, { body: r.body });
    case 'freeZoneOnly': return fmt(t.rule_freeZoneOnly, { zones: r.zones });
    case 'canada15': return t.rule_canada15;
    case 'euApproval': return fmt(t.rule_euApproval, { authority: r.authority });
    case 'ukIva': return t.rule_ukIva;
    case 'irelandVrt': return t.rule_irelandVrt;
    case 'landlocked': return fmt(t.rule_landlocked, { via: r.via });
  }
}

export function eligibleFor(c: TargetCountry) {
  return VEHICLES.filter((x) => x.status !== 'sold' && allowedFor(x, c));
}

export function TargetView({ lang, r }: { lang: Lang; r: T }) {
  const t = getMessages(lang);
  const ct = t.country;
  const c = r.target;
  const name = countryName(lang, c.iso);
  const vars = { country: name, inCountry: inCountry(lang, c.iso), toCountry: toCountry(lang, c.iso), ports: listFmt(lang, c.ports), port: c.ports[0], min: c.transitDays[0], max: c.transitDays[1], currency: c.currency };
  const eligible = eligibleFor(c);
  const primaryStock = c.defaultStock;
  const popular = c.popular.map((m) => eligible.find((x) => x.model === m)).filter(Boolean) as typeof eligible;
  const show = [...new Set([...popular, ...eligible.filter((x) => x.stockCountry === primaryStock), ...eligible])].slice(0, 8);
  const landlocked = c.rules.find((x) => x.k === 'landlocked') as Extract<Rule, { k: 'landlocked' }> | undefined;
  const ageRule = c.rules.find((x) => x.k === 'age' || x.k === 'lhdOnly' || x.k === 'canada15' || x.k === 'freeZoneOnly');

  const faqs: { q: string; a: string }[] = [
    { q: fmt(ct.faqTransitQ, vars), a: fmt(ct.faqTransitA, vars) },
    { q: ct.faqPortQ, a: fmt(ct.faqPortA, vars) },
    { q: fmt(ct.faqAgeQ, vars), a: ageRule ? fmt(ct.faqAgeA_rule, { rule: ruleText(lang, c, ageRule) }) : fmt(ct.faqAgeA_none, vars) },
    { q: fmt(ct.faqCurrencyQ, vars), a: ct.faqCurrencyA },
    { q: ct.faqDocsQ, a: ct.faqDocsA },
    { q: ct.faqCostQ, a: ct.faqCostA }
  ];
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };

  return (
    <>
      <Breadcrumbs lang={lang} crumbs={breadcrumbs(lang, r)} />

      {/* 1 · Hero */}
      <section className="chero">
        <div className="wrap chero__in">
          <div>
            <p className="eyebrow">{name} · {listFmt(lang, c.ports)}</p>
            <div className="chero__flag"><Flag iso={c.iso} size="lg" /></div>
            <h1>{fmt(ct.h1, vars)}</h1>
            <p className="lead">{fmt(ct.lead, { ...vars, eligible: numberFmt(lang, eligible.length) })}</p>
            <div className="cta-row">
              <a className="btn btn--primary" href={listingPath(lang, { stock: primaryStock, condition: 'used', type: 'cars', filters: {} }, c)}>{ct.ctaBrowse}</a>
              <a className="btn btn--light" href="#quote">{ct.ctaQuote}</a>
              <TrackLink event="click_whatsapp" params={{ destination_country: c.slug }} className="btn btn--outline" href={`https://wa.me/${COMPANY.whatsapp}`} target="_blank" rel="noopener">{ct.ctaContact}</TrackLink>
            </div>
          </div>
          <dl className="facts">
            <h2 className="facts__t">{ct.factsTitle}</h2>
            <div><dt>{ct.factPort}</dt><dd>{listFmt(lang, c.ports)}</dd></div>
            <div><dt>{ct.factTransit}</dt><dd>{fmt(ct.factTransitValue, vars)}</dd></div>
            <div><dt>{ct.factDrive}</dt><dd>{c.traffic === 'left' ? ct.driveLeft : ct.driveRight}</dd></div>
            <div><dt>{ct.factCurrency}</dt><dd>{c.currency}</dd></div>
          </dl>
        </div>
      </section>

      <div className="wrap csections withrail withrail--3">
        <SideRail lang={lang} stock={primaryStock} target={c} />
        <div className="cmain">
        {/* 2 · Inventory */}
        <section>
          <h2>{fmt(ct.inventoryTitle, vars)}</h2>
          {eligible.length ? (
            <>
              <p>{fmt(ct.inventoryLead, vars)} {[...new Set(c.popular)].map((m) => `${brandName(VEHICLES.find((x) => x.model === m)?.brand || '')} ${modelName(m)}`.trim()).join(', ')}.</p>
              <VehicleGrid lang={lang} items={show} />
              <nav className="stockbar" aria-label={ct.inventoryTitle.replace(/\{[^}]+\}/g, name).trim()}>
                {stockSwitch(lang, c, {}, true).map((s) => (
                  <a key={s.code} href={s.href} className={`stockbtn${s.code === primaryStock ? ' is-primary' : ''}`}>
                    <span className="stockbtn__name">{s.code === 'all' ? <span aria-hidden="true">🌐</span> : <Flag iso={stockByCode(s.code)!.iso} />}{s.label || stockLabel(lang, s.code as never)}</span>
                    <span className="stockbtn__n">{numberFmt(lang, s.count)}</span>
                  </a>
                ))}
              </nav>
            </>
          ) : <p className="empty">{fmt(ct.inventoryEmpty, vars)}</p>}
        </section>

        {/* 3 · Shipping */}
        <section className="cgrid">
          <div>
            <h2>{fmt(ct.shippingTitle, vars)}</h2>
            <p>{ct.shippingLead}</p>
            <ul className="ticks">
              <li>{fmt(ct.shippingPorts, vars)}</li>
              <li>{fmt(ct.shippingTransit, vars)}</li>
              {landlocked && <li>{fmt(ct.shippingLandlocked, { ...vars, via: landlocked.via })}</li>}
              <li>{ct.shippingMethods}</li>
              <li>{fmt(ct.trust2, { roro: COMPANY.shipping.roroPerMonth, container: COMPANY.shipping.containerPerMonth })}</li>
            </ul>
          </div>

          {/* 4 · Import rules */}
          <div>
            <h2>{fmt(ct.rulesTitle, vars)}</h2>
            <p>{fmt(ct.rulesLead, vars)}</p>
            <ul className="ticks">
              {c.rules.map((rule, i) => <li key={i}>{ruleText(lang, c, rule)}</li>)}
              <li>{ct.rulesDocs}</li>
              <li>{fmt(ct.rulesDuties, vars)}</li>
            </ul>
            <p className="note">{fmt(ct.rulesPending, vars)}</p>
          </div>
        </section>

        {/* 5 · How to buy */}
        <section>
          <h2>{fmt(ct.howTitle, vars)}</h2>
          <ol className="steps">
            {[1, 2, 3, 4, 5].map((n) => (
              <li key={n}><strong>{(ct as any)[`how${n}t`]}</strong><span>{fmt((ct as any)[`how${n}`], vars)}</span></li>
            ))}
          </ol>
          <p><a href={staticPath(lang, 'how-to-pay')}>{t.nav.howToPay} →</a></p>
        </section>

        {/* 6 · Trust */}
        <section className="trust">
          <h2>{fmt(ct.trustTitle, vars)}</h2>
          <ul className="trust__grid">
            <li>{ct.trust1}</li>
            <li>{fmt(ct.trust2, { roro: COMPANY.shipping.roroPerMonth, container: COMPANY.shipping.containerPerMonth })}</li>
            <li>{ct.trust3}</li>
            <li>{ct.trust4}</li>
          </ul>
        </section>

        {/* 7 · Enquiry form */}
        <section id="quote" className="panel">
          <h2>{fmt(ct.formTitle, vars)}</h2>
          <EnquiryForm labels={formLabels(lang)} countries={formCountries(lang)} defaultCountry={c.slug} lang={lang} source={targetPath(lang, c)} />
        </section>

        {/* 8 · FAQs */}
        <section>
          <h2>{fmt(ct.faqTitle, vars)}</h2>
          <div className="faq">
            {faqs.map((f, i) => <details key={i}><summary>{f.q}</summary><p>{f.a}</p></details>)}
          </div>
        </section>
        </div>
        <RightRail lang={lang} />
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqLd)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ '@context': 'https://schema.org', '@type': 'WebPage', name: fmt(ct.h1, vars), url: abs(targetPath(lang, c)), inLanguage: lang, about: { '@type': 'Country', name } })} />
    </>
  );
}
