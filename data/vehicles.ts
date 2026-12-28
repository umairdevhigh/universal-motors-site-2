import type { BodyType, Colour, Condition, Drivetrain, Fuel, StockCountryCode, Steering, Transmission, VType } from './taxonomy';
import { CURRENT_INVENTORY } from './current-inventory.generated';

export type Status = 'available' | 'reserved' | 'sold';
export type StockOwner = 'uml' | 'dealers';

export interface Vehicle {
  stockId: string; // unique, permanent; lowercased in URLs
  imageUrl?: string; // verified image URL from the live inventory record
  type: VType;
  stockCountry: StockCountryCode;
  stockOwner?: StockOwner;
  condition: Condition;
  brand: string;
  model: string; // model slug
  modelName: string;
  body: BodyType;
  year: number;
  priceUsd: number | null; // FOB USD; null = price on request
  mileageKm?: number;
  hours?: number; // machinery
  engineCc?: number;
  transmission?: Transmission;
  fuel: Fuel;
  drivetrain: Drivetrain;
  steering: Steering;
  colour?: Colour;
  doors?: number;
  seats?: number;
  status: Status;
  legacyId?: number; // id used in old /global/results/... URLs
  addedAt: string;
  /** true = sample record added for this build (not from the live feed); replace from the stock API */
  demo?: boolean;
}

type V = Omit<Vehicle, 'condition' | 'drivetrain' | 'addedAt' | 'stockOwner'> & { drivetrain?: Drivetrain; addedAt?: string };
const v = (x: V): Vehicle => ({ condition: 'used', drivetrain: '2wd', stockOwner: 'uml', addedAt: '2026-11-20', ...x });

// ---------- The 34 listings of the approved reference marketplace (14 Dec 2026). Legacy IDs from its detail links.
// Rav4 2021 engine size was printed as "30,200 cc" in the reference; left blank until the feed confirms it. ----------
const LIVE: Vehicle[] = [
  v({ stockId: 'JPDC09857', legacyId: 59281, type: 'cars', stockCountry: 'japan', brand: 'toyota', model: 'aqua', modelName: 'Aqua', body: 'hatchback', year: 2022, priceUsd: 16600, mileageKm: 22300, engineCc: 1500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', status: 'available', addedAt: '2026-12-14' }),
  v({ stockId: 'JPDC09856', legacyId: 59280, type: 'cars', stockCountry: 'japan', brand: 'toyota', model: 'harrier-hybrid', modelName: 'Harrier Hybrid', body: 'suv', year: 2024, priceUsd: 30500, mileageKm: 35300, engineCc: 2500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', status: 'available', addedAt: '2026-12-14' }),
  v({ stockId: 'JPDC09855', legacyId: 59279, type: 'cars', stockCountry: 'japan', brand: 'toyota', model: 'aqua', modelName: 'Aqua', body: 'hatchback', year: 2018, priceUsd: 11700, mileageKm: 22300, engineCc: 1500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', status: 'available', addedAt: '2026-12-14' }),
  v({ stockId: 'JPDC09854', legacyId: 59278, type: 'cars', stockCountry: 'japan', brand: 'toyota', model: 'noah', modelName: 'Noah', body: 'mini-van', year: 2025, priceUsd: 27900, mileageKm: 20300, engineCc: 1800, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', status: 'available', addedAt: '2026-12-13' }),
  v({ stockId: 'JPDC09853', legacyId: 59277, type: 'cars', stockCountry: 'japan', brand: 'toyota', model: 'rav4', modelName: 'Rav4', body: 'suv', year: 2021, priceUsd: 22000, mileageKm: 20300, transmission: 'automatic', fuel: 'petrol', steering: 'right-hand', status: 'available', addedAt: '2026-12-13' }),
  v({ stockId: 'JPDC09852', legacyId: 59276, type: 'cars', stockCountry: 'japan', brand: 'toyota', model: 'alphard', modelName: 'Alphard', body: 'mini-van', year: 2023, priceUsd: 36100, mileageKm: 30200, engineCc: 2500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', status: 'available', addedAt: '2026-12-13' }),
  v({ stockId: 'JPDC09851', legacyId: 59275, type: 'cars', stockCountry: 'japan', brand: 'toyota', model: 'sienta', modelName: 'Sienta', body: 'mini-van', year: 2019, priceUsd: 13900, mileageKm: 34600, engineCc: 1500, transmission: 'automatic', fuel: 'petrol', steering: 'right-hand', status: 'available', addedAt: '2026-12-12' }),
  v({ stockId: 'JPDT00020', legacyId: 72, type: 'trucks', stockCountry: 'japan', brand: 'mitsubishi', model: 'fighter', modelName: 'Fighter', body: 'truck', year: 1996, priceUsd: 21000, mileageKm: 676000, engineCc: 7540, transmission: 'manual', fuel: 'diesel', steering: 'right-hand', status: 'reserved', addedAt: '2026-12-12' }),
  v({ stockId: 'JPDT00014', legacyId: 64, type: 'trucks', stockCountry: 'japan', brand: 'mitsubishi', model: 'super-great', modelName: 'Super Great', body: 'truck', year: 1998, priceUsd: 24564, mileageKm: 381482, engineCc: 12020, transmission: 'manual', fuel: 'diesel', steering: 'right-hand', status: 'available', addedAt: '2026-12-11' }),
  v({ stockId: 'JPDT00002', legacyId: 2, type: 'trucks', stockCountry: 'japan', brand: 'mitsubishi', model: 'canter', modelName: 'Canter', body: 'truck', year: 2000, priceUsd: 9600, mileageKm: 300300, engineCc: 4210, transmission: 'manual', fuel: 'diesel', steering: 'right-hand', status: 'available', addedAt: '2026-12-11' }),
  v({ stockId: 'JPDT00013', legacyId: 62, type: 'trucks', stockCountry: 'japan', brand: 'mitsubishi', model: 'fighter', modelName: 'Fighter', body: 'truck', year: 2002, priceUsd: 10500, mileageKm: 919000, engineCc: 8200, transmission: 'manual', fuel: 'diesel', steering: 'right-hand', status: 'available', addedAt: '2026-12-11' }),
  v({ stockId: 'JPDT00012', legacyId: 61, type: 'trucks', stockCountry: 'japan', brand: 'mitsubishi', model: 'fighter', modelName: 'Fighter', body: 'truck', year: 2003, priceUsd: 10500, mileageKm: 382000, engineCc: 8200, transmission: 'manual', fuel: 'diesel', steering: 'right-hand', status: 'available', addedAt: '2026-12-10' }),
  v({ stockId: 'JPDT00001', legacyId: 1, type: 'trucks', stockCountry: 'japan', brand: 'hino', model: 'dutro', modelName: 'Dutro', body: 'truck', year: 2005, priceUsd: 9600, mileageKm: 168900, engineCc: 4890, transmission: 'manual', fuel: 'diesel', steering: 'right-hand', status: 'available', addedAt: '2026-12-10' }),
  v({ stockId: 'AEDT00002', legacyId: 59, type: 'trucks', stockCountry: 'uae', brand: 'isuzu', model: 'forward', modelName: 'Forward', body: 'truck', year: 2005, priceUsd: 23350, mileageKm: 41000, engineCc: 7200, transmission: 'manual', fuel: 'diesel', steering: 'left-hand', status: 'available', addedAt: '2026-12-10' }),
  v({ stockId: 'AEDC04714', legacyId: 59205, type: 'cars', stockCountry: 'uae', brand: 'toyota', model: 'hilux', modelName: 'Hilux', body: 'pick-up', year: 2021, priceUsd: 28000, mileageKm: 45000, engineCc: 2800, transmission: 'automatic', fuel: 'diesel', steering: 'left-hand', status: 'reserved', addedAt: '2026-12-09' }),
  v({ stockId: 'AEDC04713', legacyId: 58589, type: 'cars', stockCountry: 'uae', brand: 'toyota', model: 'yaris-cross', modelName: 'Yaris Cross', body: 'suv', year: 2026, priceUsd: 22700, mileageKm: 14600, engineCc: 1500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'left-hand', status: 'available', addedAt: '2026-12-09' }),
  v({ stockId: 'AEDC04712', legacyId: 58184, type: 'cars', stockCountry: 'uae', brand: 'toyota', model: 'hilux', modelName: 'Hilux', body: 'pick-up', year: 2023, priceUsd: 32200, mileageKm: 11353, engineCc: 2800, transmission: 'automatic', fuel: 'diesel', steering: 'left-hand', status: 'available', addedAt: '2026-12-08' }),
  v({ stockId: 'AEDC04711', legacyId: 57917, type: 'cars', stockCountry: 'uae', brand: 'toyota', model: 'hilux', modelName: 'Hilux', body: 'pick-up', year: 2019, priceUsd: 23500, mileageKm: 47000, engineCc: 2800, transmission: 'automatic', fuel: 'diesel', steering: 'left-hand', status: 'reserved', addedAt: '2026-12-08' }),
  v({ stockId: 'AEDC04709', legacyId: 57643, type: 'cars', stockCountry: 'uae', brand: 'toyota', model: 'yaris-cross', modelName: 'Yaris Cross', body: 'suv', year: 2023, priceUsd: 21500, mileageKm: 12300, engineCc: 1500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'left-hand', status: 'available', addedAt: '2026-12-08' }),
  v({ stockId: 'AEDC04704', legacyId: 56679, type: 'cars', stockCountry: 'uae', brand: 'toyota', model: 'hilux', modelName: 'Hilux', body: 'pick-up', year: 2019, priceUsd: 23850, mileageKm: 11353, engineCc: 2800, transmission: 'automatic', fuel: 'diesel', steering: 'left-hand', status: 'available', addedAt: '2026-12-07' }),
  v({ stockId: 'THDC11107', legacyId: 59204, type: 'cars', stockCountry: 'thailand', brand: 'toyota', model: 'hilux', modelName: 'Hilux', body: 'pick-up', year: 2018, priceUsd: 15200, mileageKm: 58941, engineCc: 2400, transmission: 'automatic', fuel: 'diesel', steering: 'right-hand', status: 'reserved', addedAt: '2026-12-07' }),
  v({ stockId: 'THDC11106', legacyId: 59050, type: 'cars', stockCountry: 'thailand', brand: 'toyota', model: 'hilux', modelName: 'Hilux', body: 'pick-up', year: 2018, priceUsd: 18300, mileageKm: 58000, engineCc: 2400, transmission: 'automatic', fuel: 'diesel', steering: 'right-hand', status: 'available', addedAt: '2026-12-06' }),
  v({ stockId: 'THDC11105', legacyId: 59048, type: 'cars', stockCountry: 'thailand', brand: 'toyota', model: 'fortuner', modelName: 'Fortuner', body: 'suv', year: 2017, priceUsd: 19850, mileageKm: 67000, engineCc: 2400, transmission: 'automatic', fuel: 'diesel', steering: 'right-hand', status: 'available', addedAt: '2026-12-06' }),
  v({ stockId: 'SGDC04013', legacyId: 58877, type: 'cars', stockCountry: 'singapore', brand: 'subaru', model: 'forester', modelName: 'Forester', body: 'suv', year: 2017, priceUsd: 8100, mileageKm: 31500, engineCc: 2000, transmission: 'automatic', fuel: 'petrol', steering: 'right-hand', status: 'available', addedAt: '2026-12-06' }),
  v({ stockId: 'SGDC04012', legacyId: 58876, type: 'cars', stockCountry: 'singapore', brand: 'bmw', model: 'x1', modelName: 'X1', body: 'suv', year: 2016, priceUsd: 7600, mileageKm: 38500, engineCc: 1998, transmission: 'automatic', fuel: 'petrol', steering: 'right-hand', status: 'available', addedAt: '2026-12-05' }),
  v({ stockId: 'SGDC04011', legacyId: 58875, type: 'cars', stockCountry: 'singapore', brand: 'bmw', model: 'x3', modelName: 'X3', body: 'suv', year: 2016, priceUsd: 8100, mileageKm: 31000, engineCc: 1997, transmission: 'automatic', fuel: 'petrol', steering: 'right-hand', status: 'available', addedAt: '2026-12-05' }),
  v({ stockId: 'SGDC04010', legacyId: 58874, type: 'cars', stockCountry: 'singapore', brand: 'kia', model: 'rio', modelName: 'Rio', body: 'hatchback', year: 2017, priceUsd: 7800, mileageKm: 31000, engineCc: 1600, transmission: 'automatic', fuel: 'petrol', steering: 'right-hand', status: 'available', addedAt: '2026-12-05' }),
  v({ stockId: 'JPDM00002', legacyId: 65, type: 'machinery', stockCountry: 'japan', brand: 'caterpillar', model: '308', modelName: '308', body: 'excavator', year: 2010, priceUsd: 17000, hours: 4999, transmission: 'manual', fuel: 'diesel', steering: 'right-hand', status: 'available', addedAt: '2026-12-04' }),
  v({ stockId: 'CNDM00061', legacyId: 66, type: 'machinery', stockCountry: 'china', brand: 'doosan', model: 'dx-140', modelName: 'DX 140', body: 'excavator', year: 2010, priceUsd: 30450, hours: 270, transmission: 'manual', fuel: 'diesel', steering: 'left-hand', status: 'reserved', addedAt: '2026-12-04' }),
  v({ stockId: 'CNDM00036', legacyId: 36, type: 'machinery', stockCountry: 'china', brand: 'komatsu', model: '210', modelName: '210', body: 'excavator', year: 2014, priceUsd: 28000, hours: 2000, transmission: 'manual', fuel: 'diesel', steering: 'left-hand', status: 'available', addedAt: '2026-12-03' }),
  v({ stockId: 'CNDM00020', legacyId: 20, type: 'machinery', stockCountry: 'china', brand: 'caterpillar', model: '320', modelName: '320', body: 'excavator', year: 2015, priceUsd: 25900, hours: 3100, transmission: 'manual', fuel: 'diesel', steering: 'left-hand', status: 'available', addedAt: '2026-12-03' }),
  v({ stockId: 'CNDM00041', legacyId: 41, type: 'machinery', stockCountry: 'china', brand: 'komatsu', model: '210', modelName: '210', body: 'excavator', year: 2015, priceUsd: 28900, hours: 2000, transmission: 'manual', fuel: 'diesel', steering: 'left-hand', status: 'available', addedAt: '2026-12-03' }),
  v({ stockId: 'CNDM00044', legacyId: 44, type: 'machinery', stockCountry: 'china', brand: 'komatsu', model: '210', modelName: '210', body: 'excavator', year: 2015, priceUsd: 32800, hours: 2030, transmission: 'manual', fuel: 'diesel', steering: 'left-hand', status: 'available', addedAt: '2026-12-02' }),
  v({ stockId: 'CNDM00004', legacyId: 4, type: 'machinery', stockCountry: 'china', brand: 'caterpillar', model: '320', modelName: '320', body: 'excavator', year: 2016, priceUsd: 26000, hours: 2565, transmission: 'manual', fuel: 'diesel', steering: 'left-hand', status: 'available', addedAt: '2026-12-02' }),
];

// ---------- Records from the report's redirect map (p.13) ----------
// Stock IDs and legacy IDs are real; specs beyond make/model/year are placeholders until the feed is connected.
const REPORT: Vehicle[] = [
  v({ stockId: 'JPDC09079', legacyId: 57112, type: 'cars', stockCountry: 'japan', brand: 'toyota', model: 'aqua', modelName: 'Aqua', body: 'hatchback', year: 2022, priceUsd: null, mileageKm: 28000, engineCc: 1500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'blue', doors: 5, seats: 5, status: 'available', demo: true }),
  v({ stockId: 'JPDC09151', legacyId: 57301, type: 'cars', stockCountry: 'japan', brand: 'toyota', model: 'esquire', modelName: 'Esquire', body: 'mini-van', year: 2018, priceUsd: null, mileageKm: 52000, engineCc: 2000, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'white', doors: 5, seats: 7, status: 'available', demo: true })
];

// ---------- Sample Japanese stock for development/QA only (demo: true) ----------
// These examples exercise filters during development and must never appear in the public catalogue.
const d = (x: Omit<V, 'stockCountry' | 'type' | 'steering'> & Partial<Pick<V, 'stockCountry' | 'type' | 'steering'>>) =>
  v({ stockCountry: 'japan', type: 'cars', steering: 'right-hand', ...x, demo: true } as V);
const DEMO: Vehicle[] = [
  d({ stockId: 'JPDC08801', brand: 'honda', model: 'fit', modelName: 'Fit', body: 'hatchback', year: 2019, priceUsd: 8400, mileageKm: 48500, engineCc: 1500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'silver', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08802', brand: 'honda', model: 'vezel', modelName: 'Vezel', body: 'suv', year: 2020, priceUsd: 15800, mileageKm: 39200, engineCc: 1500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'pearl', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08803', brand: 'honda', model: 'freed', modelName: 'Freed', body: 'mini-van', year: 2018, priceUsd: 11200, mileageKm: 61000, engineCc: 1500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'white', doors: 5, seats: 7, status: 'available' }),
  d({ stockId: 'JPDC08804', brand: 'nissan', model: 'note', modelName: 'Note e-Power', body: 'hatchback', year: 2020, priceUsd: 9100, mileageKm: 33500, engineCc: 1200, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'red', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08805', brand: 'nissan', model: 'x-trail', modelName: 'X-Trail', body: 'suv', year: 2018, priceUsd: 13900, mileageKm: 72400, engineCc: 2000, transmission: 'automatic', fuel: 'petrol', drivetrain: '4wd', steering: 'right-hand', colour: 'black', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08806', brand: 'nissan', model: 'serena', modelName: 'Serena', body: 'mini-van', year: 2019, priceUsd: 12600, mileageKm: 55100, engineCc: 2000, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'white', doors: 5, seats: 8, status: 'available' }),
  d({ stockId: 'JPDC08807', brand: 'mazda', model: 'demio', modelName: 'Demio', body: 'hatchback', year: 2017, priceUsd: 6900, mileageKm: 58300, engineCc: 1500, transmission: 'automatic', fuel: 'diesel', steering: 'right-hand', colour: 'blue', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08808', brand: 'mazda', model: 'cx-5', modelName: 'CX-5', body: 'suv', year: 2019, priceUsd: 17400, mileageKm: 44800, engineCc: 2200, transmission: 'automatic', fuel: 'diesel', drivetrain: '4wd', steering: 'right-hand', colour: 'red', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08809', brand: 'subaru', model: 'forester', modelName: 'Forester', body: 'suv', year: 2018, priceUsd: 14700, mileageKm: 66200, engineCc: 2500, transmission: 'automatic', fuel: 'petrol', drivetrain: '4wd', steering: 'right-hand', colour: 'gray', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08810', brand: 'subaru', model: 'impreza', modelName: 'Impreza Sport', body: 'hatchback', year: 2017, priceUsd: 8800, mileageKm: 70900, engineCc: 1600, transmission: 'automatic', fuel: 'petrol', drivetrain: '4wd', steering: 'right-hand', colour: 'white', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08811', brand: 'suzuki', model: 'swift', modelName: 'Swift', body: 'hatchback', year: 2019, priceUsd: 7600, mileageKm: 41200, engineCc: 1200, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'yellow', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08812', brand: 'suzuki', model: 'jimny', modelName: 'Jimny', body: 'suv', year: 2020, priceUsd: 16900, mileageKm: 22400, engineCc: 660, transmission: 'manual', fuel: 'petrol', drivetrain: '4wd', steering: 'right-hand', colour: 'green', doors: 3, seats: 4, status: 'available' }),
  d({ stockId: 'JPDC08813', brand: 'mitsubishi', model: 'outlander-phev', modelName: 'Outlander PHEV', body: 'suv', year: 2018, priceUsd: 15200, mileageKm: 63700, engineCc: 2000, transmission: 'automatic', fuel: 'plug-in-hybrid', drivetrain: '4wd', steering: 'right-hand', colour: 'white', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08814', brand: 'toyota', model: 'land-cruiser-prado', modelName: 'Land Cruiser Prado', body: 'suv', year: 2017, priceUsd: 33900, mileageKm: 81200, engineCc: 2800, transmission: 'automatic', fuel: 'diesel', drivetrain: '4wd', steering: 'right-hand', colour: 'pearl', doors: 5, seats: 7, status: 'available' }),
  d({ stockId: 'JPDC08815', brand: 'toyota', model: 'voxy', modelName: 'Voxy', body: 'mini-van', year: 2019, priceUsd: 15600, mileageKm: 49800, engineCc: 2000, transmission: 'automatic', fuel: 'petrol', steering: 'right-hand', colour: 'black', doors: 5, seats: 8, status: 'available' }),
  d({ stockId: 'JPDC08816', brand: 'toyota', model: 'probox', modelName: 'Probox', body: 'van', year: 2018, priceUsd: 7200, mileageKm: 88400, engineCc: 1500, transmission: 'automatic', fuel: 'petrol', steering: 'right-hand', colour: 'white', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08817', brand: 'toyota', model: 'corolla-fielder', modelName: 'Corolla Fielder', body: 'station-wagon', year: 2018, priceUsd: 9900, mileageKm: 57600, engineCc: 1500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'silver', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08818', brand: 'toyota', model: 'hiace-van', modelName: 'Hiace Van', body: 'van', year: 2017, priceUsd: 21800, mileageKm: 112300, engineCc: 2800, transmission: 'automatic', fuel: 'diesel', steering: 'right-hand', colour: 'white', doors: 5, seats: 6, status: 'available' }),
  d({ stockId: 'JPDC08819', brand: 'toyota', model: 'vitz', modelName: 'Vitz', body: 'hatchback', year: 2018, priceUsd: 6800, mileageKm: 45300, engineCc: 1000, transmission: 'automatic', fuel: 'petrol', steering: 'right-hand', colour: 'pearl', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08820', brand: 'toyota', model: 'premio', modelName: 'Premio', body: 'sedan', year: 2017, priceUsd: 10400, mileageKm: 62100, engineCc: 1500, transmission: 'automatic', fuel: 'petrol', steering: 'right-hand', colour: 'silver', doors: 4, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08821', brand: 'toyota', model: 'prius', modelName: 'Prius', body: 'hatchback', year: 2018, priceUsd: 11900, mileageKm: 54700, engineCc: 1800, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'white', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08822', brand: 'toyota', model: 'aqua', modelName: 'Aqua', body: 'hatchback', year: 2019, priceUsd: 9800, mileageKm: 38900, engineCc: 1500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'blue', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08823', brand: 'toyota', model: 'aqua', modelName: 'Aqua', body: 'hatchback', year: 2017, priceUsd: 8300, mileageKm: 59200, engineCc: 1500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'red', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08824', brand: 'lexus', model: 'rx', modelName: 'RX 450h', body: 'suv', year: 2018, priceUsd: 31500, mileageKm: 51400, engineCc: 3500, transmission: 'automatic', fuel: 'hybrid-petrol', drivetrain: '4wd', steering: 'right-hand', colour: 'black', doors: 5, seats: 5, status: 'available' }),
  d({ stockId: 'JPDC08825', brand: 'daihatsu', model: 'tanto', modelName: 'Tanto', body: 'mini-van', year: 2019, priceUsd: 6200, mileageKm: 36800, engineCc: 660, transmission: 'automatic', fuel: 'petrol', steering: 'right-hand', colour: 'beige', doors: 5, seats: 4, status: 'available' }),
  d({ stockId: 'JPDC08826', brand: 'toyota', model: 'land-cruiser', modelName: 'Land Cruiser', body: 'suv', year: 2016, priceUsd: 42500, mileageKm: 96500, engineCc: 4600, transmission: 'automatic', fuel: 'petrol', drivetrain: '4wd', steering: 'right-hand', colour: 'white', doors: 5, seats: 8, status: 'available' }),
  d({ stockId: 'JPDC08827', brand: 'isuzu', model: 'elf', modelName: 'Elf', body: 'truck', type: 'trucks', year: 2015, priceUsd: 15900, mileageKm: 142000, engineCc: 3000, transmission: 'manual', fuel: 'diesel', steering: 'right-hand', colour: 'white', doors: 2, seats: 3, status: 'available' }),
  d({ stockId: 'JPDC08828', brand: 'toyota', model: 'hilux', modelName: 'Hilux', body: 'pick-up', year: 2019, priceUsd: 24800, mileageKm: 41800, engineCc: 2400, transmission: 'manual', fuel: 'diesel', drivetrain: '4wd', steering: 'right-hand', colour: 'white', doors: 4, seats: 5, status: 'available' })
];
// trucks in the demo list need the truck stock-id prefix
DEMO.forEach((x) => { if (x.type === 'trucks') x.stockId = x.stockId.replace('JPDC', 'JPDT'); });

// ---------- Sample brand-new vehicles for development/QA only (demo: true) ----------
// Do not publish these as real inventory until they are replaced by verified source records.
const n = (x: Parameters<typeof d>[0]) => ({ ...d(x), condition: 'new' as const, addedAt: '2026-12-10' });
const NEW_DEMO: Vehicle[] = [
  n({ stockId: 'JPDC09901', brand: 'toyota', model: 'land-cruiser-prado', modelName: 'Land Cruiser Prado', body: 'suv', year: 2026, priceUsd: 58900, mileageKm: 10, engineCc: 2800, transmission: 'automatic', fuel: 'diesel', drivetrain: '4wd', steering: 'right-hand', colour: 'white', doors: 5, seats: 7, status: 'available' }),
  n({ stockId: 'JPDC09902', brand: 'toyota', model: 'aqua', modelName: 'Aqua', body: 'hatchback', year: 2026, priceUsd: 21400, mileageKm: 10, engineCc: 1500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'blue', doors: 5, seats: 5, status: 'available' }),
  n({ stockId: 'JPDC09903', brand: 'toyota', model: 'harrier-hybrid', modelName: 'Harrier Hybrid', body: 'suv', year: 2026, priceUsd: 41200, mileageKm: 10, engineCc: 2500, transmission: 'automatic', fuel: 'hybrid-petrol', drivetrain: '4wd', steering: 'right-hand', colour: 'black', doors: 5, seats: 5, status: 'available' }),
  n({ stockId: 'JPDC09904', brand: 'honda', model: 'vezel', modelName: 'Vezel', body: 'suv', year: 2026, priceUsd: 26800, mileageKm: 10, engineCc: 1500, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'pearl', doors: 5, seats: 5, status: 'available' }),
  n({ stockId: 'JPDC09905', brand: 'suzuki', model: 'jimny', modelName: 'Jimny', body: 'suv', year: 2026, priceUsd: 24900, mileageKm: 10, engineCc: 660, transmission: 'manual', fuel: 'petrol', drivetrain: '4wd', steering: 'right-hand', colour: 'green', doors: 3, seats: 4, status: 'available' }),
  n({ stockId: 'JPDC09906', brand: 'nissan', model: 'serena', modelName: 'Serena', body: 'mini-van', year: 2026, priceUsd: 28700, mileageKm: 10, engineCc: 2000, transmission: 'automatic', fuel: 'hybrid-petrol', steering: 'right-hand', colour: 'white', doors: 5, seats: 8, status: 'available' }),
  n({ stockId: 'JPDT09907', brand: 'toyota', model: 'hilux', modelName: 'Hilux', body: 'pick-up', type: 'trucks', year: 2026, priceUsd: 36900, mileageKm: 10, engineCc: 2400, transmission: 'manual', fuel: 'diesel', drivetrain: '4wd', steering: 'right-hand', colour: 'white', doors: 4, seats: 5, status: 'available' }),
  n({ stockId: 'JPDT09908', brand: 'isuzu', model: 'elf', modelName: 'Elf', body: 'truck', type: 'trucks', year: 2026, priceUsd: 33500, mileageKm: 10, engineCc: 3000, transmission: 'manual', fuel: 'diesel', steering: 'right-hand', colour: 'white', doors: 2, seats: 3, status: 'available' }),
  n({ stockId: 'JPDM09901', brand: 'komatsu', model: 'pc30', modelName: 'PC30 Mini Excavator', body: 'excavator', type: 'machinery', year: 2026, priceUsd: 28900, hours: 10, engineCc: 1500, transmission: 'manual', fuel: 'diesel', steering: 'right-hand', colour: 'yellow', status: 'available' }),
  n({ stockId: 'JPDM09902', brand: 'caterpillar', model: '320', modelName: '320 Hydraulic Excavator', body: 'excavator', type: 'machinery', year: 2026, priceUsd: 98500, hours: 10, engineCc: 6600, transmission: 'manual', fuel: 'diesel', steering: 'right-hand', colour: 'yellow', status: 'available' }),
  n({ stockId: 'JPDM09903', brand: 'komatsu', model: 'pc200', modelName: 'PC200 Excavator', body: 'excavator', type: 'machinery', year: 2026, priceUsd: 76500, hours: 10, engineCc: 6000, transmission: 'manual', fuel: 'diesel', steering: 'right-hand', colour: 'yellow', status: 'available' })
];

const FALLBACK_VEHICLES: Vehicle[] = [...LIVE, ...REPORT, ...DEMO, ...NEW_DEMO];
// Demo fixtures remain available to QA code but are never counted or shown as public stock.
// Use the live verified feed whenever available; use curated non-demo records only as an outage fallback.
const PUBLIC_INVENTORY: Vehicle[] = CURRENT_INVENTORY.length >= 10
  ? CURRENT_INVENTORY
  : FALLBACK_VEHICLES.filter((x) => !x.demo);
export const VEHICLES: Vehicle[] = [...new Map(PUBLIC_INVENTORY.map((x) => [x.stockId, { ...x, stockOwner: x.stockId === 'AEDC04713' ? 'dealers' as const : (x.stockOwner || 'uml') }])).values()];

export const byStockId = new Map(VEHICLES.map((x) => [x.stockId.toLowerCase(), x]));
export const byLegacyId = new Map(VEHICLES.filter((x) => x.legacyId).map((x) => [x.legacyId!, x]));

export const productSlug = (x: Vehicle) => `${x.brand}-${x.model}-${x.year}`;

// Model lookups (model slugs belong to a brand + body + stock type)
export function modelsFor(brand: string) {
  const m = new Map<string, { slug: string; name: string; body: string; type: string }>();
  VEHICLES.filter((x) => x.brand === brand).forEach((x) => m.set(x.model, { slug: x.model, name: x.modelName, body: x.body, type: x.type }));
  return [...m.values()];
}
export const ALL_MODELS = new Map<string, { brand: string; name: string }>();
VEHICLES.forEach((x) => ALL_MODELS.set(x.model, { brand: x.brand, name: x.modelName }));
