import { writeFile } from "node:fs/promises";

if (process.env.SKIP_INVENTORY_SYNC === "1") {
  console.log("Inventory sync skipped by CI; production builds retain the normal live inventory sync.");
  process.exit(0);
}

const origin = "https://www.universalmotorsltd.com";
const headers = { "User-Agent": "UniversalMotorsInventorySync/1.0 (+public product-page importer)" };
const html = await fetch(origin + "/", { headers, signal: AbortSignal.timeout(25000) }).then((r) => {
  if (!r.ok) throw new Error("Homepage request failed: " + r.status);
  return r.text();
});
const homepageLinks = [...html.matchAll(/href="([^"]*\/(?:cars|trucks|machinery)\/\d+)"/g)]
  .map((m) => m[1].replace(/&amp;/g, "&").replace(/\s+/g, ""));
// The official sitemap is the broadest published inventory source; homepage cards are only a small featured subset.
const sitemapResponse = await fetch(origin + "/detail-001-sitemap.xml", { headers, signal: AbortSignal.timeout(25000) });
const sitemapText = sitemapResponse.ok ? await sitemapResponse.text() : "";
const sitemapLinks = [...sitemapText.matchAll(/<loc>(.*?)<\/loc>/g)]
  .map((m) => {
    try { return new URL(m[1].trim()).pathname; } catch { return ""; }
  })
  .filter((path) => /\/(?:cars|trucks|machinery)\/\d+$/.test(path));
const categoryUrls = [
  "/global/results/toyota/cars?makeID=1",
  "/global/results/ford/cars?makeID=18",
  "/global/results/honda/cars?makeID=3",
  "/global/results/nissan/cars?makeID=2",
  "/global/results/isuzu/cars?makeID=69",
  "/global/results/mitsubishi/cars?makeID=4",
  "/global/results/mercedes-benz/cars?makeID=27",
  "/global/results/bmw/cars?makeID=12",
  "/global/results/mazda/cars?makeID=16",
  "/global/results/byd/cars?makeID=103",
  "/global/results/CN/cars?countryID=36",
  "/global/results/JP/cars?countryID=84",
  "/global/results/TH/cars?countryID=174",
  "/global/results/AE/cars?countryID=185",
  "/global/results/SG/cars?countryID=157",
  "/global/results/isuzu/trucks?makeID=8",
  "/global/results/howo/trucks?makeID=25",
  "/global/results/hino/trucks?makeID=10",
  "/global/results/JP/trucks?countryID=84",
  "/global/results/CN/trucks?countryID=36",
  "/global/results/AE/trucks?countryID=185",
  "/global/results/CN/machinery?countryID=36"
];
const busDetailLinks = [
  "/global/results/Toyota-Coaster-2020/cars/55793",
  "/global/results/Mitsubishi-Rosa-2004/cars/50989",
  "/global/results/Toyota-Coaster-2025/cars/50986",
  "/global/results/Mitsubishi-Rosa-1997/cars/49482",
  "/global/results/Toyota-Coaster-2000/cars/42616"
];
const BUS_LEGACY_IDS = new Set([55793, 50989, 50986, 49482, 42616]);
const categoryPages = [];
for (let i = 0; i < categoryUrls.length; i += 5) {
  const batch = await Promise.allSettled(categoryUrls.slice(i, i + 5).map(async (path) => {
    const response = await fetch(new URL(path, origin), { headers, signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(path + ": HTTP " + response.status);
    return { path, html: await response.text() };
  }));
  for (const result of batch) {
    if (result.status === "fulfilled") categoryPages.push(result.value);
    else console.warn("Category source skipped: " + String(result.reason));
  }
}
const sourcePages = [html, ...categoryPages.map((page) => page.html)];
const discoveredDetailLinks = sourcePages.flatMap((sourceHtml) =>
  [...sourceHtml.matchAll(/href=["']([^"']*\/(?:cars|trucks|machinery)\/\d+)(?:\?[^"']*)?["']/g)]
    .map((m) => {
      try { return new URL(m[1].replace(/&amp;/g, "&"), origin).pathname; } catch { return ""; }
    })
    .filter(Boolean)
);
console.log("Universal Motors category sources fetched: " + categoryPages.length + "/" + categoryUrls.length + ".");
const hrefs = [...new Set([...sitemapLinks, ...homepageLinks, ...discoveredDetailLinks, ...busDetailLinks])];
if (hrefs.length < 10) {
  console.warn("Inventory sync skipped: too few published product URLs (" + hrefs.length + "). Keeping last generated snapshot.");
  process.exit(0);
}
console.log("Universal Motors published sitemap: " + sitemapLinks.length + " product URLs discovered.");
const slug = (s) => String(s || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const number = (v) => v == null || v === "" ? undefined : Number(v);
const country = { Japan: "japan", "United Arab Emirates": "uae", Thailand: "thailand", China: "china", Singapore: "singapore", "South Korea": "south-korea", Germany: "germany", "United Kingdom": "uk", "United States": "usa" };
const bodyMap = { Bus: "bus", Sedan: "sedan", Hatchback: "hatchback", SUV: "suv", "Station Wagon": "station-wagon", "Mini Van": "mini-van", Van: "van", "Pick Up": "pick-up", Coupe: "coupe" };
const fuelMap = { Petrol: "petrol", Diesel: "diesel", "Hybrid (Petrol)": "hybrid-petrol", "Hybrid (Diesel)": "hybrid-diesel", Electric: "electric", "Plug-in Hybrid": "plug-in-hybrid" };
const colourMap = { White: "white", Black: "black", Silver: "silver", Gray: "gray", Grey: "gray", Blue: "blue", "Navy Blue": "blue", Red: "red", Green: "green", Yellow: "yellow", Pearl: "pearl", Beige: "beige", Brown: "brown" };
async function fetchVehicle(path) {
  let page = "";
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(new URL(path, origin), { headers, signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error("HTTP " + response.status);
      page = await response.text();
      break;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
  if (!page) throw new Error(path + ": " + String(lastError));

  const marker = '\\"car\\":{';
  const start = page.indexOf(marker);
  const end = page.indexOf('},\\"countries\\"', start);
  if (start < 0 || end < 0) throw new Error("No vehicle payload: " + path);
  const encoded = page.slice(start + marker.length, end + 1);
  const car = JSON.parse("{" + JSON.parse('"' + encoded + '"'));
  const legacyId = Number(path.split("/").pop());
  const type = BUS_LEGACY_IDS.has(legacyId) ? "buses" : path.includes("/cars/") ? "cars" : path.includes("/trucks/") ? "trucks" : "machinery";
  const location = car.locationName || "Japan";
  const make = String(car.makeName || "").trim();
  const modelName = String(car.modelName || car.listingTitle || "").trim();
  const status = car.purchasedBy ? "sold" : car.isReserved ? "reserved" : car.isActive === false ? "sold" : "available";
  const item = {
    stockId: car.stockCode,
    stockOwner: /it'?s\s+a\s+dealer\s+stock/i.test(page.replace(/<[^>]*>/g, ' ')) ? 'dealers' : 'uml',
    legacyId,
    type,
    stockCountry: country[location] || "japan",
    condition: String(car.conditionType).toLowerCase() === "new" ? "new" : "used",
    brand: slug(make),
    model: slug(modelName),
    modelName,
    body: type === "buses" ? "bus" : type === "trucks" ? "truck" : type === "machinery" ? "excavator" : (bodyMap[car.typeOfBody] || "suv"),
    year: number(car.year) || new Date().getFullYear(),
    priceUsd: number(car.price),
    mileageKm: type === "machinery" ? undefined : number(car.mileage),
    hours: type === "machinery" ? number(car.hours ?? car.mileage) : undefined,
    engineCc: number(car.engineSize),
    transmission: car.transmissionName === "Manual" ? "manual" : car.transmissionName === "Automatic" ? "automatic" : type === "cars" ? "automatic" : "manual",
    fuel: fuelMap[car.typeOfFuel] || (type === "cars" ? "petrol" : "diesel"),
    drivetrain: car.drivetrainType === "4WD" ? "4wd" : "2wd",
    steering: car.typeOfSteering === "Left Hand" ? "left-hand" : car.typeOfSteering === "Right Hand" ? "right-hand" : ["Japan", "Thailand", "Singapore"].includes(location) ? "right-hand" : "left-hand",
    colour: colourMap[car.colorName],
    doors: number(car.noOfDoors),
    seats: number(car.noOfSeats),
    status,
    addedAt: String(car.createdOn || new Date().toISOString()).slice(0, 10),
    imageUrl: car.imageUrl
  };
  for (const key of Object.keys(item)) if (item[key] === undefined || item[key] === null || item[key] === "") delete item[key];
  if (!item.stockId || !item.imageUrl) throw new Error("Incomplete vehicle record: " + path);
  return item;
}
const records = [];
const failed = [];
for (let i = 0; i < hrefs.length; i += 6) {
  const batch = await Promise.allSettled(hrefs.slice(i, i + 6).map(fetchVehicle));
  for (let j = 0; j < batch.length; j++) {
    const result = batch[j];
    if (result.status === "fulfilled") records.push(result.value);
    else failed.push({ path: hrefs[i + j], reason: String(result.reason) });
  }
}
// The homepage also embeds a larger JSON stock payload than the featured cards expose.
 // Import valid records from that payload as well; this currently surfaces additional dealer trucks
 // that have no visible "View Full Details" card link on the homepage.
const embeddedStart = '{\\\"stockId\\\":';
const embeddedNext = '},{\\\"stockId\\\":';
const knownStockIds = new Set(records.map((r) => r.stockId));
let embeddedImported = 0;
for (const sourceHtml of sourcePages) {
  for (const match of sourceHtml.matchAll(/stockCode/g)) {
  const index = match.index ?? -1;
  if (index < 0) continue;
  const start = sourceHtml.lastIndexOf(embeddedStart, index);
  if (start < 0) continue;
  const next = sourceHtml.indexOf(embeddedNext, index);
  const arrayEnd = sourceHtml.indexOf('}]', index);
  const end = next >= 0 && (arrayEnd < 0 || next < arrayEnd) ? next + 1 : arrayEnd >= 0 ? arrayEnd + 1 : -1;
  if (end <= start) continue;
  try {
    const raw = sourceHtml.slice(start, end);
    const car = JSON.parse(JSON.parse('"' + raw + '"'));
    const stockId = String(car.stockCode || '').trim();
    if (!/^(JP|AE|TH|SG|CN|KR|UK|US)D[CTM][0-9]{5}$/.test(stockId) || knownStockIds.has(stockId)) continue;
    const typeCode = stockId[3];
    const type = typeCode === 'T' ? 'trucks' : typeCode === 'M' ? 'machinery' : 'cars';
    const location = car.locationName || 'Japan';
    const make = String(car.makeName || '').trim();
    const modelName = String(car.modelName || car.listingTitle || '').trim();
    const status = car.purchasedBy ? 'sold' : car.isReserved ? 'reserved' : car.isActive === false ? 'sold' : 'available';
    const item = {
      stockId,
      stockOwner: /it'?s\s+a\s+dealer\s+stock/i.test(sourceHtml.slice(Math.max(0, start - 3000), Math.min(sourceHtml.length, end + 3000)).replace(/<[^>]*>/g, ' ')) ? 'dealers' : 'uml',
      type,
      stockCountry: country[location] || 'japan',
      condition: String(car.conditionType).toLowerCase() === 'new' ? 'new' : 'used',
      brand: slug(make),
      model: slug(modelName),
      modelName,
      body: type === 'buses' ? 'bus' : type === 'trucks' ? 'truck' : type === 'machinery' ? 'excavator' : (bodyMap[car.typeOfBody] || 'suv'),
      year: number(car.year) || new Date().getFullYear(),
      priceUsd: number(car.price) ?? null,
      mileageKm: type === 'machinery' ? undefined : number(car.mileage),
      hours: type === 'machinery' ? number(car.operationHours ?? car.hours) : undefined,
      engineCc: number(car.engineSize),
      transmission: car.transmissionName === 'Manual' ? 'manual' : car.transmissionName === 'Automatic' ? 'automatic' : type === 'cars' ? 'automatic' : 'manual',
      fuel: fuelMap[car.typeOfFuel] || (type === 'cars' ? 'petrol' : 'diesel'),
      drivetrain: car.drivetrainType === '4WD' ? '4wd' : '2wd',
      steering: car.typeOfSteering === 'Left Hand' || car.steeringTypeId === 2 ? 'left-hand' : car.typeOfSteering === 'Right Hand' || car.steeringTypeId === 1 ? 'right-hand' : ['Japan', 'Thailand', 'Singapore'].includes(location) ? 'right-hand' : 'left-hand',
      colour: colourMap[car.colorName],
      doors: number(car.noOfDoors),
      seats: number(car.noOfSeats),
      status,
      addedAt: String(car.createdOn || new Date().toISOString()).slice(0, 10),
      imageUrl: car.imageUrl
    };
    for (const key of Object.keys(item)) if (item[key] === undefined || item[key] === null || item[key] === '') delete item[key];
    if (!item.stockId || !item.imageUrl || !item.brand || !item.modelName) continue;
    records.push(item);
    knownStockIds.add(stockId);
    embeddedImported++;
  } catch {
    // Ignore non-record stockCode occurrences and malformed embedded fragments.
  }
  }
}
console.log("Universal Motors embedded payloads: " + embeddedImported + " additional products imported across homepage and category pages.");

const failures = failed.length;
const unique = [...new Map(records.map((r) => [r.stockId, r])).values()];
if (unique.length < 10) {
  console.warn("Inventory sync skipped: only " + unique.length + " valid records; keeping last generated snapshot.");
  process.exit(0);
}
const content = "import type { Vehicle } from './vehicles';\n\n// Generated from public Universal Motors product detail pages during the Vercel build.\nexport const CURRENT_INVENTORY: Vehicle[] = " + JSON.stringify(unique, null, 2) + ";\n";
await writeFile(new URL("../data/current-inventory.generated.ts", import.meta.url), content);
console.log("Universal Motors inventory sync: " + unique.length + " unique products imported; " + failures + " detail pages skipped.");
for (const error of failed) console.warn("Skipped " + error.path + ": " + error.reason);
