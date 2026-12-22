import { PREF_TEXT } from '@/lib/prefsText';
import { TESTI_I18N } from '@/data/testimonials';
import { COMPANY, CURRENCIES, CURRENCY_CODES, LANGS, LANG_META, type Lang } from '@/lib/config';
import { countryName, fmt, getMessages, numberFmt } from '@/lib/i18n';
import { brandName, stockLabel, vehicleName, type Crumb } from '@/lib/labels';
import { homePath, listingPath, pathInLang, productPath, staticPath, targetPath, listVehicles, type Resolved } from '@/lib/route';
import { abs, jsonLd } from '@/lib/seo';
import { STOCK_COUNTRIES, type StockCountryCode } from '@/data/taxonomy';
import { TARGET_COUNTRIES } from '@/data/countries';
import { VEHICLES, type Vehicle } from '@/data/vehicles';
import { getExtra } from '@/lib/extra';
import { CarArt } from './CarArt';
import { SaveButton, SavedPanel, WhatsAppFloat, type SavedItem } from './Extras';
import { DestSelector, WorldClocks, CurrencySelect, MobileNavToggle, Price, Providers, SearchBox, StockSelector, TrackLink } from './client';

const LISTING_PHOTOS: Record<string, string> = {
  JPDC09857: 'https://umstorage2026.blob.core.windows.net/umimages/6235b35c-c5a3-41f1-8f43-96158ca7650d-3f2bb260-54b7-4eeb-8c5b-8913d458bec7-imgi_2_images.jpeg',
  JPDC09856: 'https://umstorage2026.blob.core.windows.net/umimages/ea9358ea-c33b-40b2-bfcf-3e11f765af8f-77baadf8-3561-4d79-ae8a-9311dccb54e5-imgi_2_images.jpeg',
  JPDC09855: 'https://umstorage2026.blob.core.windows.net/umimages/e960685f-d9b1-4784-a7f3-3f54de788f6a-7a3fec6e-8822-49f7-9c44-9a0a89cf572f-imgi_2_images.jpeg',
  JPDC09854: 'https://umstorage2026.blob.core.windows.net/umimages/e8d73049-d626-490b-956e-02de51d48a20-f4efaaf1-4f90-4174-aaf9-bb4b1d9163b6-imgi_2_images.jpeg',
  JPDC09853: 'https://umstorage2026.blob.core.windows.net/umimages/a1c9530f-ca8c-4084-b3db-6f129045fb0d-394949fb-c35f-4b39-8e65-378e0db665a-imgi_2_images.jpeg',
  JPDC09852: 'https://umstorage2026.blob.core.windows.net/umimages/80d423d1-a6e4-4fac-93aa-f92721248949-7403ea0f-eb54-415d-b04b-cf078c61ccdc-imgi_15_images.jpeg',
  JPDC09851: 'https://umstorage2026.blob.core.windows.net/umimages/d777325c-7447-4e6d-986e-1826ba53dcbb-f826334d-8a12-4128-a0b6-f2ae93ef4b91-imgi_2_images.jpeg',
  JPDT00020: 'https://umstorage2026.blob.core.windows.net/umimages/43753ce2-597f-480f-a00f-4731d9f07ae8-227bdb7f-8c19-4f51-aec6-05b33ea8041c-WhatsApp%20Image%202026-11-26%20at%203.53.59%20PM.jpeg',
  JPDT00014: 'https://umstorage2026.blob.core.windows.net/umimages/1c3b0861-955e-42f7-8fd0-0fe7ca9f5f77-b7a0c12d-d5cf-42b7-a320-d4bfb797fc2d-WhatsApp%20Image%202026-08-21%20at%2012.02.01%20PM.jpeg',
  JPDT00002: 'https://umstorage2026.blob.core.windows.net/umimages/cc881758-985a-4c8b-9455-8538c5171920-3ad3c62c-2f39-4310-bb96-91639e7a341c-003_cropped.jpg',
  JPDT00013: 'https://umstorage2026.blob.core.windows.net/umimages/84d4b3f9-7636-4255-98f6-1821ba41f0d8-b271b03e-6e81-4400-929f-4a62d500a5d9-WhatsApp%20Image%202026-08-05%20at%2010.28.50%20AM.jpeg',
  JPDT00012: 'https://umstorage2026.blob.core.windows.net/umimages/107edcc9-a4f4-4178-ab69-599a99d0aad5-4bc2f2d3-fff1-4372-8a0b-0e0884a8c613-WhatsApp%20Image%202026-08-05%20at%2010.26.52%20AM%20%281%29.jpeg',
  JPDT00001: 'https://umstorage2026.blob.core.windows.net/umimages/cccfd757-df94-4e23-9dea-a7ba00164e5f-3fab8e12-57cd-4031-a9f2-f3969e636fd4-003_cropped.jpg',
  AEDT00002: 'https://umstorage2026.blob.core.windows.net/umimages/e4700fa1-fd3d-48bc-8e6e-ceb55c016ad2-4246fa7b-e6c1-42f9-9398-c0d35baf88ae-f.jpg',
  AEDC04714: 'https://umstorage2026.blob.core.windows.net/umimages/6b1921fd-3e9c-4e53-93b5-4ab1b9949612-588fd292-a4bd-4bc8-a150-e2da31901f24-WhatsApp%20Image%202026-12-11%20at%203.27.40%20PM%20%281%29.jpeg',
  AEDC04713: 'https://umstorage2026.blob.core.windows.net/umimages/436a247c-a48c-44d3-85f7-3d36075cd23c-88a595f1-12b3-4902-8122-733ca57f2bc2-imgi_2_images.jpeg',
  AEDC04712: 'https://umstorage2026.blob.core.windows.net/umimages/d3083932-89da-4c68-bca3-aa97c3d5fe0f-a095a814-a263-46af-a35b-4ed620bf8454-WhatsApp%20Image%202026-11-26%20at%205.16.36%20PM%20%281%29.jpeg',
  AEDC04711: 'https://umstorage2026.blob.core.windows.net/umimages/1f9e5f97-70f1-44ce-a48c-f6b1fbddf079-0845f714-f9d9-4d09-9310-daeeedfc8ad9-WhatsApp%20Image%202026-10-28%20at%203.45.04%20PM.jpeg',
  AEDC04709: 'https://umstorage2026.blob.core.windows.net/umimages/de30a49e-4aa2-4000-8478-c2abef8593e7-faaadd5d-cfc9-4652-a787-7dd991cb45ec-imgi_2_images.jpeg',
  AEDC04704: 'https://umstorage2026.blob.core.windows.net/umimages/637cfc53-10f6-435c-aca8-586086afcc2f-e9be0f5c-4ccc-4ecf-8051-46220358e3c5-imgi_14_6b77d7db-d670-45a7-9322-541600eaa409.jpg.jpeg',
  THDC11107: 'https://umstorage2026.blob.core.windows.net/umimages/1e0cd599-e362-4a64-a362-3becfe8f5861-7e0740e9-f4e3-45ca-a451-c5a941c25170-WhatsApp%20Image%202026-12-11%20at%201.02.50%20PM.jpeg',
  THDC11106: 'https://umstorage2026.blob.core.windows.net/umimages/60a2f1c0-cdb1-4bb9-af6b-75cf022f3337-a25066c2-85a1-4811-9127-81b0f6b0c98f-WhatsApp%20Image%202026-12-09%20at%203.48.58%20PM.jpeg',
  THDC11105: 'https://umstorage2026.blob.core.windows.net/umimages/e9e4921f-9225-49d0-840f-07370dddf924-d404660c-d3c7-4aa1-b226-43fc531648f3-WhatsApp%20Image%202026-12-09%20at%203.35.47%20PM.jpeg',
  SGDC04013: 'https://umstorage2026.blob.core.windows.net/umimages/c4b33c61-dc7a-4777-9a8f-70cf81a89d45-0751075f-59f9-4122-a26a-7773f390d5a5-imgi_4_SLK1703Z_photo_03.jpg',
  SGDC04012: 'https://umstorage2026.blob.core.windows.net/umimages/6d5be146-57a4-43b2-a62c-f3c5b9bdd15d-794b2ec1-48da-47ff-b8f4-0850f48ce0a0-imgi_4_SPL8409ASBY7711E_photo_03.jpg',
  SGDC04011: 'https://umstorage2026.blob.core.windows.net/umimages/850657de-69d2-4dfd-ba44-980c991b6418-fc782c44-0ede-4a61-83f9-233f6a24ee81-imgi_4_SNZ9064D_photo_03.jpg',
  SGDC04010: 'https://umstorage2026.blob.core.windows.net/umimages/a1a67d44-ea2b-4803-ac31-31f95ae05584-37563da9-ab4d-47d9-8b82-0192010bdb9a-imgi_4_SPL9409T_photo_03.jpg',
  JPDM00002: 'https://umstorage2026.blob.core.windows.net/umimages/dd726b7b-b13b-41f6-a924-e80154a0d48d-42bda313-8111-4542-aff4-d147d2273fe7-DSCN8852.JPG.jpeg',
  JPDC09079: 'https://umstorage2026.blob.core.windows.net/umimages/e6912f37-edef-4aaa-b3d1-c93a1ca6379c-a157cdc9-17cb-4d5a-be32-4d28916d26af-imgi_2_images.jpeg',
  JPDC08802: 'https://static.carfromjapan.com/car_9fd07b7f-ca37-4715-a96d-39cc375bd2bf_640_0',
  JPDC08804: 'https://static.carfromjapan.com/car_86cbb5be-677a-480b-93b2-ffb35b49ad8f_640_0',
  JPDC08812: 'https://sbimotor.com/uploads/car/images/506094/1560201463A.jpg',
  JPDC08801: 'https://sbimotor.com/uploads/car/images/29980/5349636_carP_l_1_jpg20220317-1536-9dtlr8.jpg',
  JPDC08806: 'https://sbimotor.com/uploads/car/images/1543688/35950314_01.jpg',
  JPDC08808: 'https://sbimotor.com/uploads/car/images/910581/04160756_01.jpg',
  JPDC08811: 'https://cdn.japanesecartrade.com/jct/vehicle_image/1_17695627256979626550b2b.jpeg',
  JPDC08815: 'https://sbimotor.com/uploads/car/images/730527/68d14c8b.jpg',
  JPDC08822: 'https://umstorage2026.blob.core.windows.net/umimages/e6912f37-edef-4aaa-b3d1-c93a1ca6379c-a157cdc9-17cb-4d5a-be32-4d28916d26af-imgi_2_images.jpeg',
  JPDC08825: 'https://sbimotor.com/uploads/car/images/412457/3778023_big_3e3a4f2a.jpg',
  JPDC08828: 'https://cdn.japanesecartrade.com/jct/vehicle_image/1_17704334536986abad24357.jpeg',
  JPDC09151: 'https://sbimotor.com/uploads/car/images/609360/7510388_carP_l_1_jpg20230905-7-1300fvz.jpg',
  JPDC08803: 'https://sbimotor.com/uploads/car/images/1543688/35950314_01.jpg',
  JPDC08805: 'https://picture1.goo-net.com/7000302767/30251121/J/70003027673025112100100.jpg',
  JPDC08809: 'https://sbimotor.com/uploads/car/images/945072/33465877_01.jpg',
  JPDC08813: 'https://sbimotor.com/uploads/car/images/810454/35150275_01.jpg',
  JPDC08816: 'https://autos-pctr.c.yimg.jp/BgIFgYJGVIVv8u0nVJvw8Bowpj4iI2N3puy4TctHqiTbPuuD01_CuNOwywnowye_8tG_mWotEi1jlh9poktsq2j1zXRXu_fF4pyfV9zOe0yhx_9GgVBHGM-NZLGn3y05wCsWE9g1IbKAF7DP3Oj8ehicbfiVwR7W-qwYboW3Z8kzk352IA2xPoavOXjJ9N_psab6V2hOHqoHSS0yWSBQBL-uvcG1dgCUMydo8eZG23Ki9z5WU_dGZmsHARsh3E4Z_K4kEWaRc0jyfbdz7GR0Zg%3D%3D',
  JPDC08817: 'https://autos-pctr.c.yimg.jp/BgIFgYJGVIVv8u0nVJvw8Bowpj4iI2N3puy4TctHqiTbPuuD01_CuNOwywnowye_8tG_mWotEi1jlh9poktsq2j1zXRXu_fF4pyfV9zOe0yhx_9GgVBHGM-NZLGn3y05wCsWE9g1IbKAF7DP3Oj8ehicbfiVwR7W-qwYboW3Z8kzk352IA2xPoavOXjJ9N_psab6V2hOHqoHSS0yWSBQBL-uvcG1dgCUMydo8eZG23Ki9z5WU_dGZmsHARsh3E4Z_K4kEWaRc0jyfbdz7GR0Zg%3D%3D',
  JPDC08819: 'https://img1.kurumaerabi.com/image/i/202509/1327/2f3b9b1d.jpg',
  JPDC08821: 'https://autos-pctr.c.yimg.jp/BgIFgYJGVIVv8u0nVJvw8Bowpj4iI2N3puy4TctHqiTbPuuD01_CuNOwywnowye_8tG_mWotEi1jlh9poktsq9DdNiWfFWf8Rp8PAtGm4is9_XrmBNsHDuBBSyfSQn2XD7OfMCA7M8Qj-HiHJXT2YW293HGgMVGDP6dt8QRch_RJL49kTnn_oJ-D6-BGdZbh8rpXRVeF_oeom5RIhMyQ0s4Soz8ynr3dmRzrY3tF_nTXBok3rm1xHN0Zi1zOPZwBO7brYMARrXy6K-fDngRfvg%3D%3D',
  JPDC08824: 'https://picture1.goo-net.com/7009572558/30250706/J/70095725583025070600600.jpg',
  JPDC08807: 'https://sbimotor.com/uploads/car/images/247115/5646722_carP_l_1_jpg20230206-7-1nfw87v.jpg',
  JPDC08810: 'https://img0.kurumaerabi.com/image/i/202603/0617/6ee35592.jpg',
  JPDC08814: 'https://d36dyyw8x5qpnf.cloudfront.net/public/images/sat-19160617/693564/1.jpeg',
  JPDC08818: 'https://sbimotor.com/uploads/car/images/730527/68d14c8b.jpg',
  JPDC08820: 'https://autos-pctr.c.yimg.jp/BgIFgYJGVIVv8u0nVJvw8Bowpj4iI2N3puy4TctHqiTbPuuD01_CuNOwywnowye_8tG_mWotEi1jlh9poktsq2j1zXRXu_fF4pyfV9zOe0yhx_9GgVBHGM-NZLGn3y05wCsWE9g1IbKAF7DP3Oj8ehicbfiVwR7W-qwYboW3Z8kzk352IA2xPoavOXjJ9N_psab6V2hOHqoHSS0yWSBQBL-uvcG1dgCUMydo8eZG23Ki9z5WU_dGZmsHARsh3E4Z_K4kEWaRc0jyfbdz7GR0Zg%3D%3D',
  JPDC08823: 'https://umstorage2026.blob.core.windows.net/umimages/e6912f37-edef-4aaa-b3d1-c93a1ca6379c-a157cdc9-17cb-4d5a-be32-4d28916d26af-imgi_2_images.jpeg',
  JPDC08826: 'https://cdn.japanesecartrade.com/jct/vehicle_image/1_176593827869421466ea387.jpeg',
  JPDT08827: 'https://umstorage2026.blob.core.windows.net/umimages/cc881758-985a-4c8b-9455-8538c5171920-3ad3c62c-2f39-4310-bb96-91639e7a341c-003_cropped.jpg',
  CNDM00061: 'https://umstorage2026.blob.core.windows.net/umimages/4b9656b9-1273-4552-9a2c-df7b80d5ada6-0bc4fbd9-8fc4-4668-87cc-777489447f55-75543.jpg.jpeg',
  CNDM00036: 'https://umstorage2026.blob.core.windows.net/umimages/788ee898-49d4-4735-ae07-906c1dcfcbe6-951678eb-8187-4b2b-ae9c-1611ae1b162d-imgi_7_2014-used-komatsu-pc210-7-excavator-pc-210-imported-from-japan-21ton-pc-210-7-original-mac.jpg',
  CNDM00020: 'https://umstorage2026.blob.core.windows.net/umimages/ec0bac73-7310-4812-8d97-014f073f6e10-de25a837-71cb-4db0-a303-2c4a275bc8b1-imgi_7_CATERPILLAR-320BL-China_8933_2148188637.jpg',
  CNDM00041: 'https://umstorage2026.blob.core.windows.net/umimages/24497a9e-f5e7-4b3b-8317-468ee518a8a1-3f8b9220-b41d-4be0-bb75-87f897e6b31a-imgi_2_2015-high-efficiency-excavator-komatsu-pc210-7-used-ori.jpg',
  CNDM00044: 'https://umstorage2026.blob.core.windows.net/umimages/6b860ca5-7584-4602-82b5-f11583d1cfcf-2443603b-c537-4f58-aebf-b5ec9f16e854-imgi_5_2015-cheap-used-excavator-komatsu-pc200-pc210-construction-machine.jpg',
  CNDM00004: 'https://umstorage2026.blob.core.windows.net/umimages/e6d0afe5-75f9-451e-a297-48de5edf9d31-e454f91c-bac6-4399-a32d-661893cf11d9-imgi_69_CATERPILLAR-320BL-excavator-China_8933_5038649068.jpg'
};

const rates = Object.fromEntries(Object.entries(CURRENCIES).map(([k, v]) => [k, { rate: v.rate, symbol: v.symbol, digits: v.digits }]));

export function stockOptionsAll(lang: Lang) {
  const all = { code: 'all', iso: undefined as string | undefined, label: PREF_TEXT[lang].allStock, href: listingPath(lang, { stock: 'all', filters: {} }), count: VEHICLES.filter((x) => x.status !== 'sold').length };
  return [all, ...stockOptions(lang)];
}

export function stockOptions(lang: Lang) {
  return STOCK_COUNTRIES.map((s) => ({
    code: s.code,
    iso: s.iso,
    label: stockLabel(lang, s.code),
    href: listingPath(lang, { stock: s.code, filters: {} }),
    count: VEHICLES.filter((x) => x.stockCountry === s.code && x.status !== 'sold').length
  })).filter((o) => o.count > 0);
}

export function Shell({ lang, r, stock, dest = 'global', children }: { lang: Lang; r: Resolved; stock: string; dest?: string; children: React.ReactNode }) {
  const t = getMessages(lang);
  return (
    <Providers rates={rates} lang={lang}>
      <a href="#main" className="skip">{t.common.skip}</a>
      <Header lang={lang} r={r} stock={stock} dest={dest} />
      <main id="main">{children}</main>
      <Footer lang={lang} />
      <WhatsAppFloat href={`https://wa.me/${COMPANY.whatsapp}?text=${encodeURIComponent(getExtra(lang).float.msg)}`} label={getExtra(lang).float.wa} />
    </Providers>
  );
}

function Logo({ lang }: { lang: Lang }) {
  return (
    <a href={homePath(lang)} className="logo" aria-label="Universal Motors">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="Universal Motors" width={64} height={60} className="logo__img" />
    </a>
  );
}

function Header({ lang, r, stock, dest }: { lang: Lang; r: Resolved; stock: string; dest: string }) {
  const t = getMessages(lang);
  const pt = PREF_TEXT[lang];
  const navStock = (stock === 'all' ? 'japan' : stock) as StockCountryCode;
  const e = getExtra(lang);
  return (
    <header className="hdr">
      <div className="hdr__top">
        <div className="wrap hdr__topin">
          <TrackLink event="click_phone" href={`tel:${COMPANY.phones[0].tel}`} className="hdr__tel">{COMPANY.phones[0].display}</TrackLink>
          <TrackLink event="click_whatsapp" href={`https://wa.me/${COMPANY.whatsapp}`} className="hdr__wa" target="_blank" rel="noopener">WhatsApp</TrackLink>
          <span className="hdr__stock">{e.util.stock} <b>{numberFmt(lang, stockOptionsAll(lang)[0].count)}</b></span>
          <WorldClocks items={[{ tz: 'Asia/Tokyo', iso: 'JP', label: pt.tokyo }, { tz: 'Asia/Dubai', iso: 'AE', label: pt.dubai }]} />
          <div className="hdr__sels">
            <StockSelector label={t.selectors.stockCountry} help={t.selectors.stockHelp} options={stockOptionsAll(lang)} initial={stock} />
            <DestSelector label={pt.importingTo} help={pt.destHelp} globalLabel={pt.global} initial={dest} options={TARGET_COUNTRIES.map((c) => ({ slug: c.slug, iso: c.iso, label: countryName(lang, c.iso) })).sort((a, b) => a.label.localeCompare(b.label, lang))} />
            <CurrencySelect label={t.selectors.currency} codes={CURRENCY_CODES} />
            <LanguageSwitcher lang={lang} r={r} />
          </div>
        </div>
      </div>
      <div className="wrap hdr__main">
        <Logo lang={lang} />
        <SearchBox lang={lang} stock={stock} labels={{ placeholder: t.search.placeholder, label: t.search.label, hint: t.search.hint, none: t.search.none, page: t.search.kindPage, archive: t.search.kindArchive, filter: t.search.kindFilter, listing: t.search.kindListing }} />
        <SavedPanel t={e.saved} tc={e.cmp} labels={e.util.saved} />
        <a className="hdr__account" href="/portal/" aria-label="Login to your account" title="Login"><svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="3.5" /><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0" /></svg></a>
        <a className="btn btn--primary btn--sm hdr__contact" href={staticPath(lang, 'contact-us')}>{e.nav2.contact}</a>
        <MobileNavToggle label={t.common.menu} />
      </div>
      <nav className="nav" aria-label="Main">
        <div className="wrap nav__in">
          <a href={homePath(lang)}>{e.nav2.home}</a>
          <a href={listingPath(lang, { stock: 'all', filters: {} })} className="nav__hl">{e.nav2.inventory}</a>
          {([
            { type: 'cars' as const, label: 'Cars' },
            { type: 'buses' as const, label: t.types.buses },
            { type: 'trucks' as const, label: t.nav.trucks },
            { type: 'machinery' as const, label: t.nav.machinery }
          ]).map((item) => (
            <div className="nav__category" key={item.type}>
              <a href={listingPath(lang, { stock: 'all', condition: 'used', type: item.type, filters: {} })}>{item.label}</a>
              <details className="nav__dropdown">
                <summary aria-label={`Choose new or used ${item.label.toLowerCase()}`}></summary>
              </details>
              <div className="nav__dropdown-menu">
                <a href={listingPath(lang, { stock: 'all', condition: 'used', type: item.type, filters: {} })}>Used {item.label}</a>
                <a href={listingPath(lang, { stock: 'all', condition: 'new', type: item.type, filters: {} })}>New {item.label}</a>
              </div>
            </div>
          ))}
          <a href={staticPath('en', 'destinations')} hrefLang="en">{t.nav.destinations}</a>
          <a href={staticPath(lang, 'how-to-buy')}>{e.nav2.howToBuy}</a>
          <a href={staticPath(lang, 'how-to-pay')}>{t.nav.howToPay}</a>
          <a href={staticPath('en', 'blog')} hrefLang="en">Blog & guides</a>
          <a href={staticPath(lang, 'faqs')}>{t.nav.faqs}</a>
          <a href={staticPath(lang, 'testimonials')}>{TESTI_I18N[lang].nav}</a>
          <a href={staticPath(lang, 'about-universal-motors')}>{e.nav2.about}</a>
        </div>
      </nav>
    </header>
  );
}

// Compact country flag tile used by the language menu.
function Flag({ iso, size = 'sm' }: { iso: string; size?: 'sm' | 'md' }) {
  const dimension = size === 'sm' ? { width: 20, height: 14 } : { width: 28, height: 20 };
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://flagcdn.com/${iso.toLowerCase()}.svg`}
      alt={`${iso} flag`}
      width={dimension.width}
      height={dimension.height}
      loading="lazy"
      style={{ ...dimension, display: 'inline-block', objectFit: 'cover', borderRadius: 2, flexShrink: 0, verticalAlign: 'middle' }}
    />
  );
}

// Language switcher: links to the SAME page in the other language (report p.18). Pure HTML, no JS.
function LanguageSwitcher({ lang, r }: { lang: Lang; r: Resolved }) {
  const t = getMessages(lang);
  return (
    <details className="dd lang">
      <summary className="dd__btn"><span className="sel__label">{t.selectors.language}</span><span className="flagname"><Flag iso={({ en: 'GB', fr: 'FR', es: 'ES', pt: 'PT', sw: 'KE', de: 'DE', nl: 'NL', pl: 'PL' } as Record<Lang, string>)[lang]} size="sm" /><span>{LANG_META[lang].native}</span></span></summary>
      <div className="dd__menu">
        {LANGS.map((l) => {
          const p = pathInLang(r, l);
          return p ? (
            <a key={l} href={p} hrefLang={l} lang={l} className={l === lang ? 'is-active' : ''}><span className="lang__option"><Flag iso={({ en: 'GB', fr: 'FR', es: 'ES', pt: 'PT', sw: 'KE', de: 'DE', nl: 'NL', pl: 'PL' } as Record<Lang, string>)[l]} size="sm" /><span>{LANG_META[l].native}</span></span><span className="dd__code">{l.toUpperCase()}</span></a>
          ) : (
            <span key={l} className="is-disabled" title={t.selectors.notPublished} lang={l}>{LANG_META[l].native}<span className="dd__code">{l.toUpperCase()}</span></span>
          );
        })}
      </div>
    </details>
  );
}

function Footer({ lang }: { lang: Lang }) {
  const t = getMessages(lang);
  const featured = ['kenya', 'tanzania', 'uganda', 'zambia', 'zimbabwe', 'jamaica', 'ghana', 'united-kingdom'];
  const destinations = featured.map((slug) => TARGET_COUNTRIES.find((c) => c.slug === slug)).filter(Boolean);
  const categories = (['cars', 'buses', 'trucks', 'machinery'] as const).filter((type) =>
    listVehicles({ stock: 'all', condition: 'used', type, filters: {} }).length > 0
  );
  const headOffice = COMPANY.offices[0];
  return (
    <footer className="ftr">
      <div className="ftr__cta">
        <div className="wrap ftr__cta-in">
          <div>
            <span className="ftr__eyebrow">YOUR NEXT VEHICLE STARTS HERE</span>
            <h2>Find the right vehicle. We’ll help you ship it.</h2>
            <p>Browse available stock or speak with our export team for a quotation.</p>
          </div>
          <div className="ftr__cta-actions">
            <a className="btn btn--primary" href={listingPath(lang, { stock: 'all', filters: {} })}>Explore all stock</a>
            <a className="btn btn--light" href={staticPath(lang, 'contact-us')}>Talk to our team</a>
          </div>
        </div>
      </div>
      <div className="wrap ftr__grid">
        <div className="ftr__brand">
          <Logo lang={lang} />
          <p className="ftr__tag">{t.footer.tagline}</p>
          <p className="ftr__hours">{t.footer.hours}</p>
          <p className="ftr__trust">International vehicle sourcing, export documentation and shipping support.</p>
          <a className="ftr__email" href={`mailto:${COMPANY.email.sales}`}>{COMPANY.email.sales}</a>
          <div className="ftr__socials" aria-label="Follow Universal Motors">
            <a href="https://www.facebook.com/universalmotorsltdofficial" target="_blank" rel="noopener noreferrer" aria-label="Facebook" title="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.5 1.6-1.5h1.7V3.6c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.1H7.3V13h2.8v8z"/></svg></a>
            <a href="https://www.instagram.com/universalmotorsltdofficial/" target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2"/><circle cx="17.8" cy="6.5" r="1.2" fill="currentColor"/></svg></a>
            <a href="https://www.linkedin.com/company/universal-motors-ltd/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" title="LinkedIn"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5.2 8.5H2.1V21h3.1zM3.65 3a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6M21.9 13.8c0-3.8-2-5.6-4.7-5.6-2.2 0-3.2 1.2-3.8 2V8.5h-3.1V21h3.1v-6.2c0-1.6.3-3.2 2.4-3.2s2.1 1.9 2.1 3.3V21h3.1z"/></svg></a>
            <a href="https://www.youtube.com/@universalmotorsltdofficial" target="_blank" rel="noopener noreferrer" aria-label="YouTube" title="YouTube"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M23 7.1a3 3 0 0 0-2.1-2.1C19 4.5 12 4.5 12 4.5s-7 0-8.9.5A3 3 0 0 0 1 7.1 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.9a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.9 31 31 0 0 0-.5-4.9M9.7 15.5v-7l6 3.5z"/></svg></a>
            <a href="https://www.tiktok.com/@universalmotorsltd" target="_blank" rel="noopener noreferrer" aria-label="TikTok" title="TikTok"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.6 7.1a6.4 6.4 0 0 1-4-1.4v8.1a5.8 5.8 0 1 1-5-5.7v3.2a2.7 2.7 0 1 0 1.8 2.5V2.5h3.2c.2 2 1.8 3.6 4 3.8z"/></svg></a>
            <a href="https://www.pinterest.com/universalmotorsltdofficial/" target="_blank" rel="noopener noreferrer" aria-label="Pinterest" title="Pinterest"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-3.6 19.3c0-.8 0-1.8.2-2.6l1.3-5.5s-.3-.6-.3-1.5c0-1.4.8-2.5 1.9-2.5.9 0 1.3.7 1.3 1.5 0 .9-.6 2.2-.9 3.5-.3 1 .5 1.9 1.5 1.9 1.8 0 3.2-1.9 3.2-4.6 0-2.4-1.7-4.1-4.2-4.1-2.9 0-4.6 2.2-4.6 4.4 0 .9.3 1.8.8 2.3.2.2.2.3.1.6l-.3 1c-.1.3-.3.4-.6.2-1.3-.6-2.1-2.4-2.1-3.9 0-3.2 2.3-6.2 6.7-6.2 3.5 0 6.2 2.5 6.2 5.8 0 3.5-2.2 6.4-5.3 6.4-1 0-2-.6-2.4-1.2l-.7 2.7c-.2 1-.9 2-1.3 2.7A10 10 0 1 0 12 2z"/></svg></a>
            <a href="https://www.threads.com/@universalmotorsltdofficial" target="_blank" rel="noopener noreferrer" aria-label="Threads" title="Threads"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2C6.2 2 3 5.8 3 11.8c0 6.3 3.2 10.2 9 10.2 4.8 0 8-2.8 8-7.1 0-3.3-1.8-5.3-4.8-6.1-.6-2.3-2.2-3.5-4.6-3.5-2.1 0-3.6 1-4.3 2.8l2.1.9c.4-1 1.1-1.5 2.2-1.5 1.1 0 1.8.5 2.2 1.5-.4 0-.8-.1-1.2-.1-3.4 0-5.5 1.8-5.5 4.5 0 2.5 1.9 4.2 4.6 4.2 2.7 0 4.4-1.6 4.5-4.2 1.4.7 2.1 1.9 2.1 3.6 0 3-2 4.8-5.3 4.8-4.3 0-6.7-3.1-6.7-8.5 0-4.8 2.3-7.5 6.7-7.5 3.4 0 5.4 1.5 6.2 4.5l2.2-.6C19.4 4.5 16.6 2 12 2zm-.3 13.4c-1.4 0-2.3-.7-2.3-1.8 0-1.3 1.1-2.1 3.1-2.1.5 0 1 .1 1.5.2 0 2.4-.8 3.7-2.3 3.7z"/></svg></a>
            <a href="https://x.com/globalusedcars" target="_blank" rel="noopener noreferrer" aria-label="X" title="X"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.6 5.5 22H2.3l7.3-8.4L1.8 2h6.5l4.5 6.8zm-1.1 18h1.7L7.3 3.9H5.5z"/></svg></a>
          </div>
        </div>
        <div>
          <h3>Browse inventory</h3>
          <ul>
            <li><a href={listingPath(lang, { stock: 'all', filters: {} })}>All available stock</a></li>
            {categories.map((type) => <li key={type}><a href={listingPath(lang, { stock: 'all', condition: 'used', type, filters: {} })}>Used {type[0].toUpperCase() + type.slice(1)}</a></li>)}
            {stockOptions(lang).map((o) => <li key={o.code}><a href={o.href}>{o.label}</a></li>)}
          </ul>
        </div>
        <div>
          <h3>Popular destinations</h3>
          <ul>{destinations.map((c) => c && <li key={c.slug}><a href={targetPath(lang, c)}>{countryName(lang, c.iso)}</a></li>)}
            <li><a href={staticPath('en', 'destinations')} hrefLang="en">View all destinations</a></li>
          </ul>
        </div>
        <div>
          <h3>Customer support</h3>
          <ul>
            <li><a href={staticPath(lang, 'how-to-buy')}>{t.nav.howToBuy}</a></li>
            <li><a href={staticPath('en', 'destinations')} hrefLang="en">All destinations</a></li>
            <li><a href={staticPath(lang, 'how-to-pay')}>{t.nav.howToPay}</a></li>
            <li><a href={staticPath(lang, 'faqs')}>{t.nav.faqs}</a></li>
            <li><a href={staticPath('en', 'blog')} hrefLang="en">Blogs & Guides</a></li>
            <li><a href={staticPath(lang, 'contact-us')}>{t.nav.contact}</a></li>
            <li><a href={staticPath(lang, 'testimonials')}>{TESTI_I18N[lang].nav}</a></li>
          </ul>
        </div>
        <div>
          <h3>About the company</h3>
          <ul>
            <li><a href={staticPath(lang, 'about-universal-motors')}>{t.nav.about}</a></li>
            <li><a href={staticPath(lang, 'about-universal-motors', 'company-profile')}>{t.nav.companyProfile}</a></li>
            <li><a href={staticPath(lang, 'global-offices')}>{t.nav.offices}</a></li>
            <li><a href={staticPath('en', 'info')} hrefLang="en">Information centre</a></li>
            <li><a href={staticPath('en', 'nap')} hrefLang="en">Business details (NAP)</a></li>
          </ul>
        </div>
        <div>
          <h3>Resources & policies</h3>
          <ul>
            <li><a href={staticPath('en', 'sitemap')} hrefLang="en">HTML sitemap</a></li>
            <li><a href={staticPath('en', 'privacy-policy')} hrefLang="en">Privacy policy</a></li>
            <li><a href={staticPath('en', 'cookie-policy')} hrefLang="en">Cookie policy</a></li>
            <li><a href={staticPath('en', 'terms-of-service')} hrefLang="en">Terms of service</a></li>
            <li><a href={staticPath('en', 'shipping-policy')} hrefLang="en">Shipping policy</a></li>
            <li><a href={staticPath('en', 'cancellation-refund-policy')} hrefLang="en">Cancellation & refunds</a></li>
            <li><a href={staticPath('en', 'disclaimer')} hrefLang="en">Disclaimer</a></li>
          </ul>
        </div>
      </div>
      <div className="wrap ftr__nap">
        <div>
          <strong>{COMPANY.name}</strong>
          <p><span>Head office:</span> {headOffice.address}</p>
        </div>
        <div>
          <strong>Contact</strong>
          <p><a href={`tel:${COMPANY.phones[0].tel}`}>{COMPANY.phones[0].display}</a> · <a href={`mailto:${COMPANY.email.info}`}>{COMPANY.email.info}</a></p>
        </div>
        <div>
          <strong>Office locations</strong>
          <p>{COMPANY.offices.map((o) => o.city).join(' · ')}</p>
        </div>
      </div>
      <div className="wrap ftr__legal">
        <span>{fmt(t.footer.rights, { year: new Date().getFullYear() })}</span>
        <span>Prices and availability are subject to confirmation. Import rules vary by destination.</span>
      </div>
    </footer>
  );
}

// Visible, linked breadcrumbs + BreadcrumbList that matches the trail exactly (report p.11).
export function Breadcrumbs({ lang, crumbs }: { lang: Lang; crumbs: Crumb[] }) {
  if (!crumbs.length) return null;
  const t = getMessages(lang);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, ...(c.href ? { item: abs(c.href) } : {}) }))
  };
  return (
    <nav className="crumbs" aria-label={t.common.breadcrumb}>
      <ol className="wrap">
        {crumbs.map((c, i) => (
          <li key={i}>{c.href ? <a href={c.href}>{c.name}</a> : <span aria-current="page">{c.name}</span>}</li>
        ))}
      </ol>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
    </nav>
  );
}

export function VehicleCard({ lang, x }: { lang: Lang; x: Vehicle }) {
  const t = getMessages(lang);
  const e = getExtra(lang);
  const name = vehicleName(x);
  const meta = [
    x.mileageKm !== undefined ? `${numberFmt(lang, x.mileageKm)} km` : x.hours !== undefined ? `${numberFmt(lang, x.hours)} h` : null,
    x.engineCc ? `${numberFmt(lang, x.engineCc)} cc` : null,
    x.transmission ? (t.filters.values as Record<string, string>)[x.transmission] : null,
    (t.filters.values as Record<string, string>)[x.fuel]
  ].filter(Boolean);
  const item: SavedItem = { id: x.stockId, url: productPath(lang, x), name, price: x.priceUsd, origin: stockLabel(lang, x.stockCountry), year: x.year, spec: [meta[0] as string, x.engineCc ? `${numberFmt(lang, x.engineCc)} cc` : '', x.transmission ? (t.filters.values as Record<string, string>)[x.transmission] : '', (t.filters.values as Record<string, string>)[x.fuel], (t.filters.values as Record<string, string>)[x.steering]] };
  return (
    <article className="vcard">
      <SaveButton item={item} t={e.card} className="vcard__save" />
      <a href={productPath(lang, x)} className="vcard__link">
        <div className="vcard__img">
          {(LISTING_PHOTOS[x.stockId] || x.imageUrl) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="vcard__photo" src={LISTING_PHOTOS[x.stockId] || x.imageUrl!} alt={`${name} ${x.year}`} loading="lazy" decoding="async" />
          ) : (
            <CarArt body={x.body} colour={x.colour} label={`${name} ${x.year} – ${(t.bodies as Record<string, string>)[x.body]}`} />
          )}
          {x.status !== 'available' && <span className={`tag tag--${x.status}`}>{x.status === 'sold' ? t.common.sold : t.common.reserved}</span>}
          <span className="vcard__flag">{stockLabel(lang, x.stockCountry)}</span>
          {x.status === 'available' && <span className="tag tag--used">{t.conditions[x.condition]}</span>}
        </div>
        <div className="vcard__body">
          <h3>{name} <span>{x.year}</span></h3>
          <p className="vcard__meta">{meta.join(' · ')}</p>
          <div className="vcard__foot">
            <Price usd={x.priceUsd} onRequest={t.common.priceOnRequest} indicativeLabel={t.common.indicative} />
            <code className="vcard__id">{x.stockId}</code>
          </div>
          <span className="vcard__more">{e.card.view} →</span>
        </div>
      </a>
    </article>
  );
}

export function VehicleGrid({ lang, items }: { lang: Lang; items: Vehicle[] }) {
  return <div className="vgrid">{items.map((x) => <VehicleCard key={x.stockId} lang={lang} x={x} />)}</div>;
}

export function ItemListLd({ lang, items }: { lang: Lang; items: Vehicle[] }) {
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: items.slice(0, 30).map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(productPath(lang, x)), name: `${vehicleName(x)} ${x.year}` }))
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />;
}

export { brandName };
