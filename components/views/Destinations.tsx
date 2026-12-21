import type { Lang } from '@/lib/config';
import { TARGET_COUNTRIES, type Region } from '@/data/countries';
import { countryName } from '@/lib/i18n';
import { REGION_LABEL } from '@/lib/regions';
import { targetPath, staticPath, type Resolved } from '@/lib/route';
import { breadcrumbs } from '@/lib/labels';
import { Breadcrumbs } from '../ui';
import { Flag } from '../Flag';

type StaticRoute = Extract<Resolved, { kind: 'static' }>;

const REGIONS: Region[] = [
  'east-africa',
  'southern-africa',
  'west-africa',
  'central-africa',
  'north-africa',
  'caribbean',
  'central-america',
  'south-america',
  'north-america',
  'europe'
];

export function DestinationsView({ lang, r }: { lang: Lang; r: StaticRoute }) {
  return (
    <>
      <Breadcrumbs lang={lang} crumbs={breadcrumbs(lang, r)} />
      <section className="wrap destinations-page">
        <header className="destinations-page__head">
          <span className="destinations-page__eyebrow">GLOBAL VEHICLE EXPORT</span>
          <h1>Explore Our Vehicle Export Destinations</h1>
          <p>Choose your destination to explore country-specific vehicle import information, available stock and the next steps for importing with Universal Motors.</p>
        </header>

        <div className="destinations-page__regions">
          {REGIONS.map((region) => {
            const countries = TARGET_COUNTRIES
              .filter((country) => country.region === region)
              .sort((a, b) => countryName(lang, a.iso).localeCompare(countryName(lang, b.iso), lang));
            if (!countries.length) return null;
            return (
              <section className="destination-region" key={region} aria-labelledby={`region-${region}`}>
                <h2 id={`region-${region}`}>{REGION_LABEL[region][lang]}</h2>
                <div className="destination-cards">
                  {countries.map((country) => (
                    <a className="destination-card" href={targetPath(lang, country)} key={country.slug}>
                      <Flag iso={country.iso} />
                      <span>{countryName(lang, country.iso)}</span>
                      <span className="destination-card__arrow" aria-hidden="true">→</span>
                    </a>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <aside className="destinations-guide">
          <div>
            <h2>New to importing a vehicle?</h2>
            <p>Follow our quick guide to understand vehicle eligibility, quotations, documents and shipping.</p>
          </div>
          <a className="btn btn--primary" href={staticPath('en', 'quick-import-guide')} hrefLang="en">Quick Import Guide <span aria-hidden="true">→</span></a>
        </aside>
      </section>
    </>
  );
}
