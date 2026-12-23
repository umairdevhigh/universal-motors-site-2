import type { Metadata } from 'next';
import { seoStats } from '@/lib/seoStats';
import { LANG_META, NOINDEX, SITE_URL, GA4_ID } from '@/lib/config';
import FacetUrlManager from '@/components/admin/FacetUrlManager';

export const metadata: Metadata = { title: 'SEO dashboard', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const Stat = ({ n, l, tone }: { n: number | string; l: string; tone?: 'ok' | 'warn' | 'bad' }) => (
  <div className={`adm__stat${tone ? ` adm__stat--${tone}` : ''}`}><b>{n}</b><span>{l}</span></div>
);

export default function Page() {
  const s = seoStats();
  const c = s.census;
  const kindLabel = { landing: 'Landing', stock: 'Stock listings', vehicles: 'Vehicles' } as const;
  return (
    <main className="adm">
      <header className="adm__bar">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Universal Motors" className="adm__logo adm__logo--sm" />
        <h1>SEO dashboard</h1>
        <a className="btn btn--ghost btn--sm" href="/admin/">Admin dashboard</a>
        <a className="btn btn--ghost btn--sm" href="/admin/portal/">Portal administration</a>
        <a className="btn btn--ghost btn--sm" href="/" target="_blank" rel="noreferrer">View site</a>
        <form method="post" action="/api/admin/logout"><button className="btn btn--primary btn--sm" type="submit">Log out</button></form>
      </header>

      <section className={`adm__banner ${NOINDEX ? 'adm__banner--warn' : 'adm__banner--ok'}`}>
        {NOINDEX
          ? <><b>Site-wide noindex is ON.</b> Every page carries <code>noindex, nofollow</code> and robots.txt omits the sitemap. Figures below show what will be indexable once you set <code>NEXT_PUBLIC_NOINDEX=0</code> and redeploy.</>
          : <><b>Site is LIVE for indexing.</b> Pages are indexable according to the rules below.</>}
      </section>

      <section><h2>1. Index vs noindex</h2>
        <div className="adm__stats">
          <Stat n={s.hreflang.checked} l="Pages in sitemap (English URLs)" tone="ok" />
          <Stat n={c.gated.length} l="Indexable, held back by stage-2 gate" tone={c.gated.length ? 'warn' : 'ok'} />
          <Stat n={c.noindex.length} l="Listing combinations served noindex,follow" />
          <Stat n={s.sitemapTotal} l="Total sitemap URLs (all languages)" tone="ok" />
        </div>
        <p className="adm__note">Rule (Index/Crawl/Facet report): INDEX = Make AND (not restricted OR body OR model). Pages up to the vehicle-type layer are always indexable; empty combinations return 404. Census covers stock-country listing pages; target-country pages mirror them.</p>
        <details><summary>Noindex listing combinations ({c.noindex.length})</summary><ul className="adm__list">{c.noindex.slice(0, 80).map((r) => <li key={r.path}><code>{r.path}</code> <span>{r.count} vehicle{r.count > 1 ? 's' : ''}</span></li>)}</ul></details>
      </section>

      <FacetUrlManager />

      <section><h2>2. Stock hierarchy coverage</h2>
        <div className="adm__stats">
          <Stat n={c.indexed.length + c.gated.length + c.noindex.length} l="Detected listing URLs" />
          <Stat n={s.byOwner.find(([owner]) => owner === 'uml')?.[1] || 0} l="Universal Motors vehicle records" />
          <Stat n={s.byOwner.find(([owner]) => owner === 'dealers')?.[1] || 0} l="Dealer vehicle records" />
          <Stat n={s.byStock.length} l="Stock origins with inventory" />
        </div>
        <p className="adm__note">The URL census now includes country stock and global All Stock hierarchies, with owner-scoped branches for <code>/uml/</code> and <code>/dealers/</code>. Vehicle detail URLs are expected to include the owner folder immediately after the stock-country folder.</p>
      </section>

      <section><h2>3. Sitemap totals per language</h2>
        <table className="adm__table"><thead><tr><th>Language</th>{s.kinds.map((k) => <th key={k}>{kindLabel[k]}</th>)}<th>Total</th></tr></thead>
          <tbody>{s.sitemap.map((r) => <tr key={r.lang}><td>{LANG_META[r.lang].english} <code>{r.lang}</code></td>{r.counts.map((n, i) => <td key={i}>{n}</td>)}<td><b>{r.counts.reduce((a, n) => a + n, 0)}</b></td></tr>)}</tbody>
          <tfoot><tr><td>All</td>{s.kinds.map((_, i) => <td key={i}>{s.sitemap.reduce((a, r) => a + r.counts[i], 0)}</td>)}<td><b>{s.sitemapTotal}</b></td></tr></tfoot>
        </table>
        <p className="adm__note">Sitemap index: <a href="/sitemap.xml" target="_blank" rel="noreferrer">/sitemap.xml</a> ({s.sitemap.length * s.kinds.length} files). Static pages not yet translated are published in English only.</p>
      </section>

      <section><h2>4. Stage-2 sitemap gate</h2>
        <p>Indexable filter pages need at least <b>{s.minStock}</b> live vehicles to enter the sitemap. Waiting now: <b>{c.gated.length}</b>.</p>
        {c.gated.length > 0 ? <details open><summary>Pages waiting for stock ({c.gated.length})</summary><ul className="adm__list">{c.gated.slice(0, 80).map((r) => <li key={r.path}><code>{r.path}</code> <span>{r.count} in stock</span></li>)}</ul></details> : <p className="adm__ok">Nothing is waiting.</p>}
      </section>

      <section><h2>5. Listings: data and SEO-text quality</h2>
        <div className="adm__stats">
          <Stat n={s.totals.vehicles} l="Vehicles in data" />
          <Stat n={s.totals.real} l="Real records" />
          <Stat n={s.totals.demo} l="Demo records (replace with feed)" tone={s.totals.demo ? 'warn' : 'ok'} />
          <Stat n={s.quality.length} l="Listings with issues" tone={s.quality.length ? 'warn' : 'ok'} />
          <Stat n={`${s.photos.withPhotos}/${s.photos.total}`} l="Listings with real photos" tone="bad" />
        </div>
        <p className="adm__note">Photos: the data model has no image field yet, so cards and product pages use placeholder art. Real photos (with the alt-text rules in the Content Guidelines) arrive with the stock import. Automated titles and descriptions are generated in English; other languages use the translated templates.</p>
        {s.quality.length > 0 && <details><summary>Listings needing attention ({s.quality.length})</summary>
          <table className="adm__table"><thead><tr><th>Stock ID</th><th>Vehicle</th><th>Issues</th></tr></thead>
            <tbody>{s.quality.slice(0, 100).map((q) => <tr key={q.stockId}><td><code>{q.stockId}</code></td><td>{q.title}</td><td>{q.problems.join(', ')}</td></tr>)}</tbody></table></details>}
      </section>

      <section><h2>5. hreflang and canonical audit</h2>
        <div className="adm__stats">
          <Stat n={s.hreflang.checked} l="Pages checked (every language)" />
          <Stat n={s.hreflang.issues.length} l="Errors" tone={s.hreflang.issues.length ? 'bad' : 'ok'} />
        </div>
        <p className="adm__note">Checks per URL: resolves with 200 (no redirect/404), trailing slash, self-reference, reciprocal cluster, x-default → English.</p>
        {s.hreflang.issues.length ? <ul className="adm__list">{s.hreflang.issues.slice(0, 100).map((i, k) => <li key={k}><code>{i.path}</code> <span>{i.problem}</span></li>)}</ul> : <p className="adm__ok">No hreflang errors found.</p>}
      </section>

      <section><h2>6. Stock overview</h2>
        <div className="adm__cols">
          {([['Stock country', s.byStock], ['Condition', s.byCondition], ['Type', s.byType], ['Status', s.byStatus]] as const).map(([t, rows]) => (
            <table className="adm__table" key={t}><thead><tr><th>{t}</th><th>Vehicles</th></tr></thead><tbody>{rows.map(([k, n]) => <tr key={k}><td>{k}</td><td>{n}</td></tr>)}</tbody></table>
          ))}
        </div>
      </section>

      <section><h2>7. Setup and links</h2>
        <ul className="adm__list">
          <li>Site URL <code>{SITE_URL}</code></li>
          <li>GA4 <span>{GA4_ID ? `connected (${GA4_ID})` : 'not connected – set NEXT_PUBLIC_GA4_ID'}</span></li>
          <li>Enquiry webhook <span>{process.env.ENQUIRY_WEBHOOK_URL ? 'configured' : 'not set – ENQUIRY_WEBHOOK_URL'}</span></li>
          <li><a href={`https://search.google.com/search-console?resource_id=${encodeURIComponent(SITE_URL + '/')}`} target="_blank" rel="noreferrer">Google Search Console</a> – rankings, indexing and impressions appear here after launch</li>
          <li><a href="https://analytics.google.com/" target="_blank" rel="noreferrer">Google Analytics</a></li>
        </ul>
      </section>
    </main>
  );
}
