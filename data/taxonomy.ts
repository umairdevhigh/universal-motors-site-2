// Slug lookup lists (report p.12 and p.15: "Slug lookups", "Filter folders").
// Every URL value is validated against these lists. Unknown values return 404.
// Slugs are identical in every language; only labels are translated (see messages/*).

export const STOCK_COUNTRIES = [
  { slug: 'japan-stock', iso: 'JP', code: 'japan' },
  { slug: 'uae-stock', iso: 'AE', code: 'uae' },
  { slug: 'thailand-stock', iso: 'TH', code: 'thailand' },
  { slug: 'china-stock', iso: 'CN', code: 'china' },
  { slug: 'singapore-stock', iso: 'SG', code: 'singapore' },
  { slug: 'south-korea-stock', iso: 'KR', code: 'south-korea' },
  { slug: 'germany-stock', iso: 'DE', code: 'germany' },
  { slug: 'uk-stock', iso: 'GB', code: 'uk' },
  { slug: 'usa-stock', iso: 'US', code: 'usa' }
] as const;
export type StockCountryCode = (typeof STOCK_COUNTRIES)[number]['code'];
export const stockBySlug = (s: string) => STOCK_COUNTRIES.find((c) => c.slug === s);
export const stockByCode = (c: string) => STOCK_COUNTRIES.find((x) => x.code === c);

export const CONDITIONS = ['used', 'new'] as const;
export type Condition = (typeof CONDITIONS)[number];

export const TYPES = ['cars', 'trucks', 'machinery'] as const;
export type VType = (typeof TYPES)[number];

export const BRANDS: Record<string, { name: string; japanese: boolean }> = {
  toyota: { name: 'Toyota', japanese: true },
  honda: { name: 'Honda', japanese: true },
  nissan: { name: 'Nissan', japanese: true },
  mazda: { name: 'Mazda', japanese: true },
  subaru: { name: 'Subaru', japanese: true },
  suzuki: { name: 'Suzuki', japanese: true },
  mitsubishi: { name: 'Mitsubishi', japanese: true },
  lexus: { name: 'Lexus', japanese: true },
  daihatsu: { name: 'Daihatsu', japanese: true },
  isuzu: { name: 'Isuzu', japanese: true },
  hino: { name: 'Hino', japanese: true },
  komatsu: { name: 'Komatsu', japanese: true },
  dodge: { name: 'Dodge', japanese: false },
  howo: { name: 'Howo', japanese: false },
  caterpillar: { name: 'Caterpillar', japanese: false },
  doosan: { name: 'Doosan', japanese: false },
  bmw: { name: 'BMW', japanese: false },
  'land-rover': { name: 'Land Rover', japanese: false },
  hyundai: { name: 'Hyundai', japanese: false },
  kia: { name: 'KIA', japanese: false },
  mercedes: { name: 'Mercedes-Benz', japanese: false },
  'mercedes-benz': { name: 'Mercedes-Benz', japanese: false }
};

export const BODY_TYPES = [
  'sedan',
  'hatchback',
  'suv',
  'station-wagon',
  'mini-van',
  'van',
  'pick-up',
  'coupe',
  'truck',
  'excavator'
] as const;
export type BodyType = (typeof BODY_TYPES)[number];

// Option filters, in the fixed URL order decided in the report (p.12):
// steering, transmission, drivetrain, fuel, colour, model, year, engine, mileage.
export const STEERING = ['right-hand', 'left-hand'] as const;
export const TRANSMISSION = ['automatic', 'manual'] as const;
export const DRIVETRAIN = ['2wd', '4wd'] as const;
export const FUEL = ['petrol', 'diesel', 'hybrid-petrol', 'hybrid-diesel', 'electric', 'plug-in-hybrid'] as const;
export const COLOURS = ['white', 'black', 'silver', 'gray', 'blue', 'red', 'green', 'yellow', 'pearl', 'brown', 'beige'] as const;

export type Steering = (typeof STEERING)[number];
export type Transmission = (typeof TRANSMISSION)[number];
export type Drivetrain = (typeof DRIVETRAIN)[number];
export type Fuel = (typeof FUEL)[number];
export type Colour = (typeof COLOURS)[number];

// Range filters use set stop values so visitors cannot invent ranges such as /mileage-1-2/.
// A range is valid only when both ends are stop values and from < to (year: from <= to).
export const YEAR_MIN = 1990;
export const YEAR_MAX = 2026;
export const ENGINE_STOPS = [0, 660, 1000, 1300, 1500, 1800, 2000, 2500, 3000, 4000, 6000, 13000] as const;
export const MILEAGE_STOPS = [0, 10000, 30000, 60000, 100000, 150000, 200000, 400000, 1000000] as const;

export const OPTION_FILTER_ORDER = ['steering', 'transmission', 'drivetrain', 'fuel', 'colour', 'model', 'year', 'engine', 'mileage'] as const;
export type FilterKey = (typeof OPTION_FILTER_ORDER)[number];

export const STATIC_PAGES = [
  'about-universal-motors',
  'how-to-buy',
  'how-to-pay',
  'faqs',
  'testimonials',
  'contact-us',
  'global-offices',
  'privacy-policy',
  'terms-of-service',
  'info',
  'nap',
  'sitemap',
  'cookie-policy',
  'shipping-policy',
  'cancellation-refund-policy',
  'disclaimer',
  'blog',
  'destinations',
  'quick-import-guide'
] as const;
export type StaticPage = (typeof STATIC_PAGES)[number];
export const STATIC_SUBPAGES: Record<string, string[]> = { 'about-universal-motors': ['company-profile'], blog: ['import-used-car-from-japan-complete-guide', 'japanese-car-auction-sheet-how-to-read', 'roro-vs-container-car-shipping', 'calculate-total-landed-cost-imported-car', 'kenya-used-car-import-rules-and-costs', 'hybrid-vs-petrol-used-car', 'used-electric-car-battery-health-check', 'how-to-choose-right-suv-pickup-sedan', 'used-truck-prepurchase-inspection-checklist', 'buying-used-excavator-heavy-machinery', 'used-car-mileage-vs-age-what-matters', 'diesel-engine-inspection-used-vehicle', 'international-vehicle-fleet-procurement', 'right-hand-drive-vs-left-hand-drive-markets', 'after-import-used-car-maintenance-first-30-days', 'authors', 'authors/yousuf-sajid', 'authors/muhammad-umair', 'authors/arsalan-javed', 'authors/muhammad-waqas', 'authors/masoud-khan', 'authors/fizza-kindi', 'authors/filza-al-kindi', 'authors/muniba-khan'] };

// Reserved slugs: anything a target-country slug, brand slug or model slug must never equal.
export function reservedSlugs(): Set<string> {
  return new Set<string>([
    'en', 'fr', 'es', 'pt', 'sw', 'de', 'nl', 'pl', 'api', 'global', 'sitemaps', 'sitemap.xml', 'robots.txt', '_next',
    ...STOCK_COUNTRIES.map((s) => s.slug),
    ...CONDITIONS, ...TYPES, ...BODY_TYPES,
    ...STEERING, ...TRANSMISSION, ...DRIVETRAIN, ...FUEL, ...COLOURS,
    ...STATIC_PAGES
  ]);
}
