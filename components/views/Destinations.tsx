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

        <section className="destinations-guide" aria-labelledby="destinations-guide-title">
          <div>
            <span className="destinations-page__eyebrow">QUICK IMPORT GUIDE</span>
            <h2 id="destinations-guide-title">Importing a vehicle in a few simple steps</h2>
            <p>Before choosing a vehicle, check the import rules for your destination country. Requirements for vehicle age, steering position, inspection and registration vary by market.</p>
          </div>
          <ol className="destinations-guide__steps">
            <li><strong>Choose your destination.</strong> Open your country page above to review local information.</li>
            <li><strong>Check eligibility.</strong> Confirm current import and registration rules with the relevant authority or a licensed clearing agent.</li>
            <li><strong>Select a vehicle.</strong> Browse available stock or ask our team to source a vehicle. Confirm its stock ID, condition and specifications.</li>
            <li><strong>Request a quotation.</strong> Check the vehicle price, FOB or CIF basis, shipping and any additional destination charges.</li>
            <li><strong>Prepare documents and shipping.</strong> Confirm the required export documents, shipping method and clearance arrangements with your sales contact and local agent.</li>
          </ol>
        </section>
      </section>
    </>
  );
}
