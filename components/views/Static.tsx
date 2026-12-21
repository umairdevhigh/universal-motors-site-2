import { COMPANY, type Lang } from '@/lib/config';
import { countryName, getMessages } from '@/lib/i18n';
import { breadcrumbs } from '@/lib/labels';
import { staticPath, type Resolved } from '@/lib/route';
import { jsonLd } from '@/lib/seo';
import { EnquiryForm, TrackLink } from '../client';
import { Breadcrumbs } from '../ui';
import { formCountries, formLabels } from './shared';

type S = Extract<Resolved, { kind: 'static' }>;

export function staticContent(lang: Lang, r: S) {
  const t = getMessages(lang);
  return (t.pages as any)[r.sub || r.page] as { title: string; description: string; body: string[] };
}

export function StaticView({ lang, r }: { lang: Lang; r: S }) {
  const t = getMessages(lang);
  const c = staticContent(lang, r);
  const key = r.sub || r.page;
  return (
    <>
      <Breadcrumbs lang={lang} crumbs={breadcrumbs(lang, r)} />
      <article className="wrap prose">
        <h1>{c.title}</h1>
        {key === 'how-to-buy' || key === 'quick-import-guide' ? (
          <ol className="steps">{c.body.map((p, i) => <li key={i}><span>{p}</span></li>)}</ol>
        ) : c.body.map((p, i) => <p key={i}>{p}</p>)}

        {key === 'about-universal-motors' && (
          <p><a href={staticPath(lang, 'about-universal-motors', 'company-profile')}>{t.nav.companyProfile} →</a> · <a href={staticPath(lang, 'global-offices')}>{t.nav.offices} →</a></p>
        )}

        {key === 'faqs' && (
          <>
            <div className="faq">{t.faqs.map((f, i) => <details key={i} open={i < 2}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
            <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: t.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) })} />
          </>
        )}

        {(key === 'global-offices' || key === 'contact-us' || key === 'company-profile' || key === 'nap') && (
          <div className="offices">
            {COMPANY.offices.map((o) => (
              <div key={o.id} className="office">
                <h2>{o.city} <small>{countryName(lang, o.iso)}</small></h2>
                <address>{o.address}</address>
              </div>
            ))}
          </div>
        )}

        {key === 'nap' && (
          <>
            <ul className="contact-list">
              {COMPANY.phones.map((p) => <li key={p.tel}><TrackLink event="click_phone" href={`tel:${p.tel}`}>{p.display}</TrackLink> <small>{p.label}</small></li>)}
              <li><TrackLink event="click_whatsapp" href={`https://wa.me/${COMPANY.whatsapp}`} target="_blank" rel="noopener">WhatsApp</TrackLink></li>
              <li><a href={`mailto:${COMPANY.email.sales}`}>{COMPANY.email.sales}</a></li>
              <li><a href={`mailto:${COMPANY.email.info}`}>{COMPANY.email.info}</a></li>
            </ul>
            <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: COMPANY.name,
              url: 'https://www.universalmotorsltd.com/',
              email: [COMPANY.email.sales, COMPANY.email.info],
              contactPoint: COMPANY.phones.map((p) => ({ '@type': 'ContactPoint', telephone: p.display, contactType: 'sales and customer enquiries' })),
              address: COMPANY.offices.map((o) => ({ '@type': 'PostalAddress', streetAddress: o.address, addressLocality: o.city, addressCountry: o.iso }))
            })} />
          </>
        )}

        {key === 'contact-us' && (
          <>
            <ul className="contact-list">
              {COMPANY.phones.map((p) => <li key={p.tel}><TrackLink event="click_phone" href={`tel:${p.tel}`}>{p.display}</TrackLink> <small>{countryName(lang, p.label === 'Germany' ? 'DE' : p.label === 'Japan' ? 'JP' : 'AE')}</small></li>)}
              <li><TrackLink event="click_whatsapp" href={`https://wa.me/${COMPANY.whatsapp}`} target="_blank" rel="noopener">WhatsApp {COMPANY.phones[0].display}</TrackLink></li>
              <li><a href={`mailto:${COMPANY.email.sales}`}>{COMPANY.email.sales}</a></li>
              <li><a href={`mailto:${COMPANY.email.info}`}>{COMPANY.email.info}</a></li>
            </ul>
            <section className="panel">
              <h2>{t.form.title}</h2>
              <EnquiryForm labels={formLabels(lang)} countries={formCountries(lang)} lang={lang} source={staticPath(lang, 'contact-us')} />
            </section>
          </>
        )}
      </article>
    </>
  );
}
