import { readFile, writeFile } from "node:fs/promises";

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
// Discover every published detail sitemap instead of relying on only the first shard.
const sitemapDocuments = [];
for (const sitemapPath of ["/sitemap.xml", "/sitemap_index.xml", "/sitemap-index.xml", "/detail-001-sitemap.xml"]) {
  try {
    const response = await fetch(origin + sitemapPath, { headers, signal: AbortSignal.timeout(15000) });
    if (response.ok) sitemapDocuments.push({ url: origin + sitemapPath, text: await response.text() });
  } catch (error) {
    console.warn("Sitemap source unavailable: " + sitemapPath + " (" + String(error) + ")");
  }
}
const discoveredSitemapRefs = [...new Set(sitemapDocuments.flatMap((doc) =>
  [...doc.text.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => {
    try { return new URL(m[1].trim(), doc.url).href; } catch { return ""; }
  }).filter((url) => url && /sitemap/i.test(new URL(url).pathname) && !url.endsWith("/sitemap.xml") && !url.endsWith("/sitemap_index.xml") && !url.endsWith("/sitemap-index.xml"))
))];
const sitemapRefs = discoveredSitemapRefs;
console.log("Discovered " + sitemapRefs.length + " published inventory sitemap shards.");
for (let i = 0; i < sitemapRefs.length; i += 4) {
  const batch = await Promise.allSettled(sitemapRefs.slice(i, i + 4).map(async (url) => {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(url + ": HTTP " + response.status);
    return { url, text: await response.text() };
  }));
  for (const result of batch) {
    if (result.status === "fulfilled") sitemapDocuments.push(result.value);
    else console.warn("Linked sitemap skipped: " + String(result.reason));
  }
}
// Some installations publish numbered detail shards without a sitemap index.
if (sitemapRefs.length === 0) {
  for (let n = 2; n <= 8; n++) {
    const path = "/detail-" + String(n).padStart(3, "0") + "-sitemap.xml";
    try {
      const response = await fetch(origin + path, { headers, signal: AbortSignal.timeout(10000) });
      if (response.ok) sitemapDocuments.push({ url: origin + path, text: await response.text() });
    } catch (error) {
      console.warn("Optional sitemap shard unavailable: " + path);
    }
  }
}
const sitemapLinks = [...new Set(sitemapDocuments.flatMap((doc) =>
  [...doc.text.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => {
    try { return new URL(m[1].trim(), doc.url).pathname; } catch { return ""; }
  }).filter((path) => /\/(?:cars|trucks|machinery)\/\d+$/.test(path))
))];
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
// Also follow the live make/type/location links exposed by the source site.
const linkedCategoryUrls = [...html.matchAll(/href=["']([^"']*\/global\/results\/[^"']+)["']/g)].map((m) => {
  try {
    const url = new URL(m[1].replace(/&amp;/g, "&"), origin);
    return url.pathname + url.search;
  } catch { return ""; }
}).filter((path) => path.startsWith("/global/results/"));
const allCategoryUrls = [...new Set([...categoryUrls, ...linkedCategoryUrls])];
const categoryPages = [];
let categoryFailures = 0;
for (let i = 0; i < allCategoryUrls.length; i += 5) {
  const batch = await Promise.allSettled(allCategoryUrls.slice(i, i + 5).map(async (path) => {
    const response = await fetch(new URL(path, origin), { headers, signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(path + ": HTTP " + response.status);
    return { path, html: await response.text() };
  }));
  for (const result of batch) {
    if (result.status === "fulfilled") categoryPages.push(result.value);
    else { categoryFailures++; console.warn("Category source skipped: " + String(result.reason)); }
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
console.log("Universal Motors category sources fetched: " + categoryPages.length + "/" + allCategoryUrls.length + ".");
const discoveredHrefs = [...new Set([...sitemapLinks, ...homepageLinks, ...discoveredDetailLinks, ...busDetailLinks])];
const hrefs = [...discoveredHrefs].sort((a, b) => Number(b.split("/").pop()) - Number(a.split("/").pop()));
// Keep build time bounded while prioritizing the newest published detail pages.
const MAX_DETAIL_PAGES_PER_BUILD = 1600;
const selectedHrefs = hrefs.slice(0, MAX_DETAIL_PAGES_PER_BUILD);
console.log("Universal Motors detail pages: " + hrefs.length + " discovered; importing up to " + selectedHrefs.length + " newest pages this build.");
if (hrefs.length < 10) {
  console.warn("Inventory sync skipped: too few published product URLs (" + hrefs.length + "). Keeping last generated snapshot.");
  process.exit(0);
}
console.log("Universal Motors published sitemap: " + sitemapLinks.length + " product URLs discovered.");
const slug = (s) => String(s || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const number = (v) => v == null || v === "" ? undefined : Number(v);
const country = { Japan: "japan", "United Arab Emirates": "uae", Thailand: "thailand", China: "china", Singapore: "singapore", "South Korea": "south-korea", Germany: "germany", "United Kingdom": "uk", "United States": "usa" };
const countryCode = { JP: "japan", AE: "uae", TH: "thailand", CN: "china", SG: "singapore", KR: "south-korea", DE: "germany", UK: "uk", US: "usa" };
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
for (let i = 0; i < selectedHrefs.length; i += 10) {
  const batch = await Promise.allSettled(selectedHrefs.slice(i, i + 10).map(fetchVehicle));
  for (let j = 0; j < batch.length; j++) {
    const result = batch[j];
    if (result.status === "fulfilled") records.push(result.value);
    else failed.push({ path: selectedHrefs[i + j], reason: String(result.reason) });
  }
}
// The homepage also embeds a larger JSON stock payload than the featured cards expose.
 // Import valid records from that payload as well; this currently surfaces additional dealer trucks
 // that have no visible "View Full Details" card link on the homepage.
const knownStockIds = new Set(records.map((r) => r.stockId));
const embeddedMarkerCount = sourcePages.reduce((total, html) => total + (html.match(/stockCode/g) || []).length, 0);
console.log("Inventory embedded stockCode markers found: " + embeddedMarkerCount + ".");
let embeddedImported = 0;
let embeddedParseFailures = 0;
let embeddedDuplicates = 0;
let embeddedInvalidIds = 0;
const embeddedInvalidSamples = [];
let embeddedMissingFields = 0;
let embeddedKeySample = "";
for (const sourceHtml of sourcePages) {
  for (const match of sourceHtml.matchAll(/stockCode/g)) {
  const index = match.index ?? -1;
  if (index < 0) continue;
  // Source HTML serializes the payload with varying quote escaping. Locate object boundaries
  // structurally rather than depending on one exact escaped spelling of the stockCode key.
  const start = sourceHtml.lastIndexOf("{", index);
  if (start < 0) continue;
  // Match the full JSON object, including any nested image/metadata objects.
  let depth = 0;
  let end = -1;
  for (let cursor = start; cursor < sourceHtml.length; cursor++) {
    if (sourceHtml[cursor] === "{") depth++;
    else if (sourceHtml[cursor] === "}") {
      depth--;
      if (depth === 0) { end = cursor + 1; break; }
    }
  }
  if (end <= start) continue;
  try {
    const raw = sourceHtml.slice(start, end);
    let decoded = raw;
    for (let pass = 0; pass < 3; pass++) {
      try { decoded = JSON.parse('"' + decoded + '"'); } catch { break; }
    }
    const car = JSON.parse(decoded);
    if (!embeddedKeySample) embeddedKeySample = Object.keys(car).join(",");
    const stockId = String(car.stockCode || '').trim();
    if (!/^[A-Z]{2}D[CTMB][0-9]{5}$/.test(stockId)) {
      embeddedInvalidIds++;
      if (embeddedInvalidSamples.length < 12) embeddedInvalidSamples.push(stockId || "(empty)");
      continue;
    }
    if (knownStockIds.has(stockId)) { embeddedDuplicates++; continue; }
    const typeCode = stockId[3];
    const type = typeCode === 'B' ? 'buses' : typeCode === 'T' ? 'trucks' : typeCode === 'M' ? 'machinery' : 'cars';
    const location = car.locationName || 'Japan';
    const make = String(car.makeName || '').trim();
    const modelName = String(car.modelName || car.listingTitle || '').trim();
    const status = car.purchasedBy ? 'sold' : car.isReserved ? 'reserved' : car.isActive === false ? 'sold' : 'available';
    const item = {
      stockId,
      stockOwner: /it'?s\s+a\s+dealer\s+stock/i.test(sourceHtml.slice(Math.max(0, start - 3000), Math.min(sourceHtml.length, end + 3000)).replace(/<[^>]*>/g, ' ')) ? 'dealers' : 'uml',
      type,
      stockCountry: country[location] || countryCode[stockId.slice(0, 2)] || 'japan',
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
    if (!item.stockId || !item.imageUrl || !item.brand || !item.modelName) { embeddedMissingFields++; continue; }
    records.push(item);
    knownStockIds.add(stockId);
    embeddedImported++;
  } catch {
    embeddedParseFailures++;
  }
  }
}
console.log("Universal Motors embedded payloads: " + embeddedImported + " imported; " + embeddedDuplicates + " duplicates; " + embeddedInvalidIds + " invalid IDs; " + embeddedMissingFields + " missing required fields; " + embeddedParseFailures + " parse failures. Parsed keys: " + embeddedKeySample + ". Invalid ID samples: " + embeddedInvalidSamples.join(", "));

const failures = failed.length;
let unique = [...new Map(records.map((r) => [r.stockId, r])).values()];
// A transient upstream failure must not wipe vehicles from the last good snapshot.
// Keep older records only when this run was demonstrably incomplete; fresh records win by stock ID.
const previousSource = await readFile(new URL("../data/current-inventory.generated.ts", import.meta.url), "utf8").catch(() => "");
const previousMatch = previousSource.match(/export const CURRENT_INVENTORY: Vehicle\[\] = ([\s\S]*);\s*$/);
let previousRecords = [];
if (previousMatch) {
  try { previousRecords = JSON.parse(previousMatch[1]); } catch { previousRecords = []; }
}
const sourceIncomplete = categoryFailures > 0 || failed.length > 0 || sitemapDocuments.length === 0 || sitemapLinks.length === 0;
if (sourceIncomplete && previousRecords.length) {
  const currentIds = new Set(unique.map((item) => item.stockId));
  const retained = previousRecords.filter((item) => !currentIds.has(item.stockId));
  unique = [...unique, ...retained];
  console.warn("Inventory sync was incomplete; retained " + retained.length + " last-known records to prevent a temporary stock-count drop.");
}
if (unique.length < 10) {
  console.warn("Inventory sync skipped: only " + unique.length + " valid records; keeping last generated snapshot.");
  process.exit(0);
}
const content = "import type { Vehicle } from './vehicles';\n\n// Generated from public Universal Motors product detail pages during the Vercel build.\nexport const CURRENT_INVENTORY: Vehicle[] = " + JSON.stringify(unique, null, 2) + ";\n";
await writeFile(new URL("../data/current-inventory.generated.ts", import.meta.url), content);
console.log("Universal Motors inventory sync: " + unique.length + " unique products imported; " + failures + " detail pages skipped.");
for (const error of failed) console.warn("Skipped " + error.path + ": " + error.reason);
