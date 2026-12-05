require('dotenv').config();
const mongoose = require('mongoose');
const Shipment = require('../models/Shipment');
const CarrierTarget = require('../models/CarrierTarget');
const { connectDB } = require('../config/db');

// Deterministic PRNG (Mulberry32) so seeded analytics are reproducible
function createRng(seed = 20261204) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CARRIER_PROFILES = [
  {
    carrier: 'DHL Global Forwarding',
    primaryMode: 'Air',
    targetOtdPct: 95,
    targetCostPerKg: 4.1,
    targetUtilizationPct: 82,
    contractAnnualVolume: 140,
    accountTier: 'Strategic',
    baseDelayProb: 0.11,
    costMultiplier: 1.04
  },
  {
    carrier: 'FedEx Freight',
    primaryMode: 'Road',
    targetOtdPct: 94,
    targetCostPerKg: 0.95,
    targetUtilizationPct: 85,
    contractAnnualVolume: 160,
    accountTier: 'Strategic',
    baseDelayProb: 0.13,
    costMultiplier: 0.98
  },
  {
    carrier: 'Maersk Line',
    primaryMode: 'Ocean',
    targetOtdPct: 88,
    targetCostPerKg: 0.42,
    targetUtilizationPct: 88,
    contractAnnualVolume: 110,
    accountTier: 'Core',
    baseDelayProb: 0.28,
    costMultiplier: 1.02
  },
  {
    carrier: 'UPS Supply Chain',
    primaryMode: 'Air',
    targetOtdPct: 94,
    targetCostPerKg: 3.9,
    targetUtilizationPct: 80,
    contractAnnualVolume: 120,
    accountTier: 'Strategic',
    baseDelayProb: 0.14,
    costMultiplier: 1.01
  },
  {
    carrier: 'XPO Logistics',
    primaryMode: 'Road',
    targetOtdPct: 91,
    targetCostPerKg: 0.88,
    targetUtilizationPct: 80,
    contractAnnualVolume: 130,
    accountTier: 'Core',
    baseDelayProb: 0.24,
    costMultiplier: 1.09
  },
  {
    carrier: 'DB Schenker Rail',
    primaryMode: 'Rail',
    targetOtdPct: 92,
    targetCostPerKg: 0.55,
    targetUtilizationPct: 86,
    contractAnnualVolume: 90,
    accountTier: 'Regional',
    baseDelayProb: 0.16,
    costMultiplier: 0.93
  }
];

const LANES = [
  {
    origin: { city: 'Shanghai', state: 'SH', region: 'Asia Pacific', facilityCode: 'AP-PVG-01' },
    destination: { city: 'Los Angeles', state: 'CA', region: 'North America', facilityCode: 'NA-LAX-02' },
    distanceKm: 10450,
    modes: ['Ocean', 'Air'],
    crossBorder: true
  },
  {
    origin: { city: 'Shenzhen', state: 'GD', region: 'Asia Pacific', facilityCode: 'AP-SZX-01' },
    destination: { city: 'Rotterdam', state: 'ZH', region: 'Europe', facilityCode: 'EU-RTM-01' },
    distanceKm: 19200,
    modes: ['Ocean', 'Air'],
    crossBorder: true
  },
  {
    origin: { city: 'Chicago', state: 'IL', region: 'North America', facilityCode: 'NA-ORD-01' },
    destination: { city: 'Dallas', state: 'TX', region: 'North America', facilityCode: 'NA-DFW-03' },
    distanceKm: 1550,
    modes: ['Road', 'Rail', 'Air'],
    crossBorder: false
  },
  {
    origin: { city: 'Atlanta', state: 'GA', region: 'North America', facilityCode: 'NA-ATL-01' },
    destination: { city: 'Newark', state: 'NJ', region: 'North America', facilityCode: 'NA-EWR-02' },
    distanceKm: 1380,
    modes: ['Road', 'Rail', 'Air'],
    crossBorder: false
  },
  {
    origin: { city: 'Frankfurt', state: 'HE', region: 'Europe', facilityCode: 'EU-FRA-01' },
    destination: { city: 'Paris', state: 'IDF', region: 'Europe', facilityCode: 'EU-CDG-02' },
    distanceKm: 575,
    modes: ['Road', 'Rail', 'Air'],
    crossBorder: false
  },
  {
    origin: { city: 'Munich', state: 'BY', region: 'Europe', facilityCode: 'EU-MUC-01' },
    destination: { city: 'Milan', state: 'MI', region: 'Europe', facilityCode: 'EU-MXP-01' },
    distanceKm: 495,
    modes: ['Road', 'Rail', 'Air'],
    crossBorder: false
  },
  {
    origin: { city: 'Mumbai', state: 'MH', region: 'Asia Pacific', facilityCode: 'AP-BOM-01' },
    destination: { city: 'Dubai', state: 'DU', region: 'Middle East & Africa', facilityCode: 'ME-DXB-01' },
    distanceKm: 1930,
    modes: ['Ocean', 'Air'],
    crossBorder: true
  },
  {
    origin: { city: 'Singapore', state: 'SG', region: 'Asia Pacific', facilityCode: 'AP-SIN-01' },
    destination: { city: 'Sydney', state: 'NSW', region: 'Asia Pacific', facilityCode: 'AP-SYD-01' },
    distanceKm: 6300,
    modes: ['Ocean', 'Air'],
    crossBorder: true
  },
  {
    origin: { city: 'Monterrey', state: 'NL', region: 'Latin America', facilityCode: 'LA-MTY-01' },
    destination: { city: 'Houston', state: 'TX', region: 'North America', facilityCode: 'NA-IAH-01' },
    distanceKm: 740,
    modes: ['Road', 'Rail'],
    crossBorder: true
  },
  {
    origin: { city: 'Sao Paulo', state: 'SP', region: 'Latin America', facilityCode: 'LA-GRU-01' },
    destination: { city: 'Miami', state: 'FL', region: 'North America', facilityCode: 'NA-MIA-01' },
    distanceKm: 6570,
    modes: ['Air', 'Ocean'],
    crossBorder: true
  }
];

const CATEGORIES = ['Electronics', 'Pharmaceuticals', 'Automotive', 'FMCG', 'Industrial Equipment'];
const SEGMENTS = ['Enterprise', 'Mid-Market', 'Retail', 'Distributor'];

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function addDays(date, days) {
  const d = new Date(date.getTime());
  d.setUTCDate(d.getUTCDate() + Math.round(days));
  return d;
}

function generateShipments(count = 600) {
  const rng = createRng(20261204);
  const endAnchor = new Date('2026-12-01T00:00:00Z');
  const shipments = [];

  for (let i = 1; i <= count; i++) {
    const lane = pick(rng, LANES);
    const mode = pick(rng, lane.modes);

    // Choose a carrier aligned with mode, occasionally mixed
    const modeCarriers = CARRIER_PROFILES.filter((c) => c.primaryMode === mode);
    const carrierObj = modeCarriers.length ? pick(rng, modeCarriers) : pick(rng, CARRIER_PROFILES);

    // Spread ship dates across last 365 days with slight Q4 volume surge
    const dayOffset = Math.floor(Math.pow(rng(), 0.92) * 360);
    const shipDate = addDays(endAnchor, -dayOffset);
    const orderLead = 1 + Math.floor(rng() * 3);
    const orderDate = addDays(shipDate, -orderLead);

    const month = shipDate.getUTCMonth() + 1; // 1..12
    const isPeakSeason = month >= 10 || month === 12;

    // Mode-specific weight, volume, transit days, cost structure
    let weightKg;
    let promisedTransitDays;
    let ratePerKg;
    let ratePerKm;

    if (mode === 'Air') {
      weightKg = Math.round((120 + rng() * 1800) * 10) / 10;
      promisedTransitDays = lane.distanceKm > 5000 ? 4 : 2;
      ratePerKg = 3.2 + rng() * 1.4;
      ratePerKm = 0.25 + rng() * 0.15;
    } else if (mode === 'Ocean') {
      weightKg = Math.round((3500 + rng() * 18000) * 10) / 10;
      promisedTransitDays = Math.max(10, Math.round(lane.distanceKm / 620));
      ratePerKg = 0.28 + rng() * 0.18;
      ratePerKm = 0.18 + rng() * 0.12;
    } else if (mode === 'Rail') {
      weightKg = Math.round((2500 + rng() * 14000) * 10) / 10;
      promisedTransitDays = Math.max(2, Math.round(lane.distanceKm / 550));
      ratePerKg = 0.42 + rng() * 0.2;
      ratePerKm = 0.55 + rng() * 0.25;
    } else {
      // Road
      weightKg = Math.round((800 + rng() * 9500) * 10) / 10;
      promisedTransitDays = Math.max(1, Math.round(lane.distanceKm / 650));
      ratePerKg = 0.68 + rng() * 0.35;
      ratePerKm = 0.95 + rng() * 0.4;
    }

    const promisedDeliveryDate = addDays(shipDate, promisedTransitDays);

    // Determine delay likelihood
    let delayProb = carrierObj.baseDelayProb;
    if (isPeakSeason) delayProb += 0.08;
    if (lane.crossBorder) delayProb += 0.05;
    if (mode === 'Ocean' && lane.origin.region === 'Asia Pacific') delayProb += 0.07;

    const isDelayed = rng() < delayProb;
    let delayDays = 0;
    let delayReason = 'None';
    let customsDelayCostUsd = 0;

    if (isDelayed) {
      if (mode === 'Ocean') {
        delayDays = 2 + Math.floor(rng() * 7);
        delayReason = rng() < 0.52 ? 'Port Congestion' : lane.crossBorder && rng() < 0.5 ? 'Customs Hold' : 'Weather';
      } else if (mode === 'Air') {
        delayDays = 1 + Math.floor(rng() * 3);
        delayReason = lane.crossBorder && rng() < 0.55 ? 'Documentation Error' : rng() < 0.5 ? 'Customs Hold' : 'Weather';
      } else {
        delayDays = 1 + Math.floor(rng() * 4);
        delayReason = rng() < 0.45 ? 'Carrier Capacity' : rng() < 0.65 ? 'Last-Mile Traffic' : 'Weather';
      }

      if (delayReason === 'Customs Hold' || delayReason === 'Documentation Error') {
        customsDelayCostUsd = Math.round((220 + rng() * 880) * 100) / 100;
      } else if (delayReason === 'Port Congestion') {
        customsDelayCostUsd = Math.round((150 + rng() * 550) * 100) / 100;
      }
    }

    const isInTransit = dayOffset <= 2 && rng() < 0.45;
    const isReturned = !isInTransit && isDelayed && rng() < 0.06;

    const actualDeliveryDate = isInTransit
      ? null
      : addDays(promisedDeliveryDate, delayDays > 0 ? delayDays : -Math.floor(rng() * 2) * 0);

    let status = 'Delivered';
    if (isInTransit) status = 'In Transit';
    else if (isReturned) status = 'Returned';
    else if (delayDays > 0) status = 'Delayed';

    // Load utilization: Road & XPO sometimes under-utilized to expose consolidation insights
    let loadUtilizationPct = Math.round(68 + rng() * 28);
    if (mode === 'Road' && rng() < 0.35) {
      loadUtilizationPct = Math.round(42 + rng() * 18);
    }

    const baseFreight = (weightKg * ratePerKg * 0.65 + lane.distanceKm * ratePerKm * 0.35) * carrierObj.costMultiplier;
    const peakMultiplier = isPeakSeason ? 1.12 : 1.0;
    const shippingCostUsd = Math.round(baseFreight * peakMultiplier * 100) / 100;
    const fuelPct = mode === 'Air' ? 0.16 : mode === 'Road' ? 0.14 : 0.11;
    const fuelSurchargeUsd = Math.round(shippingCostUsd * (fuelPct + rng() * 0.04) * 100) / 100;

    const productCategory = pick(rng, CATEGORIES);
    const valuePerKg =
      productCategory === 'Pharmaceuticals'
        ? 95
        : productCategory === 'Electronics'
        ? 68
        : productCategory === 'Automotive'
        ? 28
        : productCategory === 'Industrial Equipment'
        ? 24
        : 12;

    const orderValueUsd = Math.round(weightKg * valuePerKg * (0.85 + rng() * 0.35) * 100) / 100;
    const volumeCbm = Math.round((weightKg / (mode === 'Air' ? 220 : 340)) * 100) / 100;
    const palletCount = Math.max(1, Math.round(volumeCbm / 1.4));
    const inFull = isReturned ? false : rng() > (delayDays > 2 ? 0.14 : 0.03);

    shipments.push({
      shipmentId: `SHP-2026-${String(i).padStart(4, '0')}`,
      orderDate,
      shipDate,
      promisedDeliveryDate,
      actualDeliveryDate,
      origin: lane.origin,
      destination: lane.destination,
      carrier: carrierObj.carrier,
      transportMode: mode,
      productCategory,
      customerSegment: pick(rng, SEGMENTS),
      weightKg,
      volumeCbm: Math.max(0.2, volumeCbm),
      distanceKm: lane.distanceKm,
      palletCount,
      loadUtilizationPct: Math.min(100, loadUtilizationPct),
      shippingCostUsd,
      fuelSurchargeUsd,
      customsDelayCostUsd,
      orderValueUsd,
      status,
      inFull,
      delayDays,
      delayReason
    });
  }

  return shipments;
}

async function seedDatabase({ clearExisting = true, count = 600 } = {}) {
  if (clearExisting) {
    await Shipment.deleteMany({});
    await CarrierTarget.deleteMany({});
  }

  const targets = CARRIER_PROFILES.map(({ baseDelayProb, costMultiplier, ...rest }) => rest);
  await CarrierTarget.insertMany(targets, { ordered: false }).catch(() => {});

  const docs = generateShipments(count);
  // Use create/insertMany; pre-validate hook runs on save/create or validateSync
  const prepared = docs.map((d) => new Shipment(d));
  await Shipment.bulkSave(prepared);

  return {
    shipmentsInserted: prepared.length,
    targetsInserted: targets.length
  };
}

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      const result = await seedDatabase({ clearExisting: true, count: 600 });
      console.log(`[Seed] Completed:`, result);
      await mongoose.disconnect();
      process.exit(0);
    } catch (err) {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    }
  })();
}

module.exports = { seedDatabase, generateShipments, CARRIER_PROFILES };
