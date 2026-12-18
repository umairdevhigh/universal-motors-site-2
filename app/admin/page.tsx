import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { VEHICLES } from '@/data/vehicles';
import { productPath } from '@/lib/route';
import { BRANDS, BODY_TYPES, STOCK_COUNTRIES, STEERING, TRANSMISSION, DRIVETRAIN, FUEL, COLOURS } from '@/data/taxonomy';
import { ADMIN_COOKIE, verifyToken } from '@/lib/adminAuth';
import { readEnquiries } from '@/lib/adminStore';
import AdminDashboard from '@/components/admin/AdminDashboard';

export const metadata: Metadata = { title: 'Admin Dashboard · Universal Motors', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

function tally(values: (string | number | undefined | null)[]) {
  const counts = new Map<string, number>();
  values.forEach((value) => {
    if (value !== undefined && value !== null && value !== '') {
      const key = String(value);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  });
  return [...counts.entries()].map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, undefined, { numeric: true }));
}
const pretty = (value: string) => value.split('-').map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join(' ');

export default async function AdminPage() {
  const jar = await cookies();
  if (!(await verifyToken(jar.get(ADMIN_COOKIE)?.value))) redirect('/admin/login/');

  const makes = new Map<string, { slug: string; name: string; count: number; models: Map<string, { name: string; count: number }> }>();
  for (const vehicle of VEHICLES) {
    const current = makes.get(vehicle.brand) || {
      slug: vehicle.brand,
      name: BRANDS[vehicle.brand]?.name || pretty(vehicle.brand),
      count: 0,
      models: new Map<string, { name: string; count: number }>()
    };
    current.count += 1;
    const model = current.models.get(vehicle.model) || { name: vehicle.modelName, count: 0 };
    model.count += 1;
    current.models.set(vehicle.model, model);
    makes.set(vehicle.brand, current);
  }

  const listings = VEHICLES.map((v) => {
    const stock = STOCK_COUNTRIES.find((x) => x.code === v.stockCountry);
    const path = productPath('en', v);
    return {
      stockId: v.stockId, title: v.year + ' ' + v.brand + ' ' + v.modelName,
      brand: BRANDS[v.brand]?.name || pretty(v.brand), brandSlug: v.brand,
      model: v.modelName, year: v.year, type: v.type, body: v.body,
      stockCountry: stock?.code || v.stockCountry, stockLabel: stock ? pretty(stock.code) : pretty(v.stockCountry),
      stockOwner: v.stockOwner || 'uml', stockOwnerLabel: (v.stockOwner || 'uml') === 'dealers' ? 'Dealer stock' : 'Universal Motors',
      status: v.status, condition: v.condition, priceUsd: v.priceUsd,
      demo: !!v.demo, path
    };
  });

  const statusCounts = {
    active: VEHICLES.filter((v) => v.status === 'available').length,
    reserved: VEHICLES.filter((v) => v.status === 'reserved').length,
    sold: VEHICLES.filter((v) => v.status === 'sold').length
  };
  const inventory = {
    summary: { total: VEHICLES.filter((v) => v.status !== 'sold').length, ...statusCounts, demo: VEHICLES.filter((v) => v.demo).length, uml: VEHICLES.filter((v) => (v.stockOwner || 'uml') === 'uml').length, dealers: VEHICLES.filter((v) => v.stockOwner === 'dealers').length },
    stockOrigins: STOCK_COUNTRIES.map((c) => ({ value: c.code, label: pretty(c.code), count: VEHICLES.filter((v) => v.stockCountry === c.code).length })).filter((x) => x.count > 0).sort((a, b) => b.count - a.count),
    makes: [...makes.values()].map((m) => ({
      slug: m.slug, name: m.name, count: m.count,
      models: [...m.models.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    filters: [
      { name: 'Vehicle type', values: tally(VEHICLES.map((v) => v.type).map(pretty)) },
      { name: 'Body style', values: tally(VEHICLES.map((v) => v.body).map(pretty)) },
      { name: 'Stock owner', values: tally(VEHICLES.map((v) => v.stockOwner || 'uml').map((x) => x === 'dealers' ? 'Dealer stock' : 'Universal Motors')) },
      { name: 'Stock origin', values: tally(VEHICLES.map((v) => STOCK_COUNTRIES.find((c) => c.code === v.stockCountry)?.code || v.stockCountry).map(pretty)) },
      { name: 'Condition', values: tally(VEHICLES.map((v) => v.condition).map(pretty)) },
      { name: 'Make', values: tally(VEHICLES.map((v) => BRANDS[v.brand]?.name || pretty(v.brand))) },
      { name: 'Model', values: tally(VEHICLES.map((v) => v.modelName)) },
      { name: 'Body / filter options', values: tally(BODY_TYPES.map(pretty).filter((x) => VEHICLES.some((v) => pretty(v.body) === x))) },
      { name: 'Steering', values: tally(STEERING.map(pretty).map((x) => x).filter((x) => VEHICLES.some((v) => pretty(v.steering) === x))) },
      { name: 'Transmission', values: tally(TRANSMISSION.map(pretty).filter((x) => VEHICLES.some((v) => pretty(v.transmission || '') === x))) },
      { name: 'Drivetrain', values: tally(DRIVETRAIN.map(pretty).filter((x) => VEHICLES.some((v) => pretty(v.drivetrain) === x))) },
      { name: 'Fuel', values: tally(FUEL.map(pretty).filter((x) => VEHICLES.some((v) => pretty(v.fuel) === x))) },
      { name: 'Colour', values: tally(COLOURS.map(pretty).filter((x) => VEHICLES.some((v) => pretty(v.colour || '') === x))) },
      { name: 'Year', values: tally(VEHICLES.map((v) => v.year)) },
      { name: 'Engine size (cc)', values: tally(VEHICLES.map((v) => v.engineCc)) },
      { name: 'Mileage band', values: tally(VEHICLES.map((v) => v.mileageKm === undefined ? undefined : v.mileageKm < 30000 ? 'Under 30,000 km' : v.mileageKm < 60000 ? '30,000–59,999 km' : v.mileageKm < 100000 ? '60,000–99,999 km' : v.mileageKm < 150000 ? '100,000–149,999 km' : '150,000+ km')) }
    ],
    listings
  };

  let leads = [] as Awaited<ReturnType<typeof readEnquiries>>;
  let storageError = false;
  try { leads = await readEnquiries(); } catch { storageError = true; }

  return <AdminDashboard inventory={inventory} initialLeads={leads} storageError={storageError} />;
}
