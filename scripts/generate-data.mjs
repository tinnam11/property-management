#!/usr/bin/env node
// Generates data/rent_roll.csv — a synthetic-but-realistic 90-day daily rent roll
// snapshot for 3 properties / 150 units, since no dataset was provided with the
// assessment. See DESIGN.md §1 for rationale. Deterministic (seeded RNG) so the
// output here is reproducible: `node scripts/generate-data.mjs`.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = join(__dirname, '..', 'data', 'rent_roll.csv');

// ---------------------------------------------------------------------------
// Seeded RNG (mulberry32) — deterministic across runs/platforms.
// ---------------------------------------------------------------------------
function mulberry32(seed) {
  let a = seed;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20241203);
const randInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const randRange = (lo, hi) => lo + rng() * (hi - lo);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
function pickWeighted(items) {
  const total = items.reduce((s, i) => s + i.weight, 0);
  let r = rng() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return items[items.length - 1];
}

// ---------------------------------------------------------------------------
// Day-number date arithmetic (avoids calendar-math bugs with plain Date).
// ---------------------------------------------------------------------------
const dayNum = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / 86400000);
const toISO = (dn) => new Date(dn * 86400000).toISOString().slice(0, 10);

const SIM_START = dayNum(2019, 1, 1);
const WINDOW_START = dayNum(2024, 12, 3);
const WINDOW_END = dayNum(2025, 3, 1);
const SIM_END = WINDOW_END;

// ---------------------------------------------------------------------------
// Name pool (synthetic).
// ---------------------------------------------------------------------------
const FIRST_NAMES = [
  'James','Maria','Robert','Linda','Michael','Patricia','David','Jennifer','William','Elizabeth',
  'Carlos','Ana','Wei','Fatima','Omar','Priya','Noah','Emma','Liam','Olivia',
  'Sofia','Lucas','Mia','Ethan','Ava','Daniel','Grace','Marcus','Nina','Jamal',
  'Yuki','Diego','Chloe','Amir','Hannah','Tyrone','Isabella','Kevin','Sara','Andre',
  'Ravi','Julia','Samuel','Layla','Victor','Rachel','Malik','Claire','Hassan','Megan',
];
const LAST_NAMES = [
  'Smith','Johnson','Williams','Brown','Jones','Garcia','Miller','Davis','Rodriguez','Martinez',
  'Hernandez','Lopez','Wilson','Anderson','Thomas','Taylor','Moore','Jackson','Martin','Lee',
  'Perez','Thompson','White','Harris','Sanchez','Clark','Ramirez','Lewis','Robinson','Walker',
  'Young','Allen','King','Wright','Scott','Torres','Nguyen','Hill','Flores','Green',
  'Adams','Nelson','Baker','Hall','Rivera','Campbell','Mitchell','Carter','Roberts','Diaz',
];
function pickName() {
  return `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
}

// ---------------------------------------------------------------------------
// Properties + unit mix. rentTier orders unit types from most to least
// affordable within a property so market_rent scales sensibly with size.
// ---------------------------------------------------------------------------
const PROPERTIES = [
  {
    id: 'maple-court', name: 'Maple Court Apartments',
    floors: 5, unitsPerFloor: 10, rentBand: [1100, 1650],
    mix: [
      { type: 'Studio', bedrooms: 0, bathrooms: 1, sqftRange: [480, 560], weight: 0.2, tier: 0 },
      { type: '1BR/1BA', bedrooms: 1, bathrooms: 1, sqftRange: [620, 750], weight: 0.5, tier: 1 },
      { type: '2BR/1BA', bedrooms: 2, bathrooms: 1, sqftRange: [850, 980], weight: 0.3, tier: 2 },
    ],
  },
  {
    id: 'riverside-commons', name: 'Riverside Commons',
    floors: 6, unitsPerFloor: 10, rentBand: [1400, 2200],
    mix: [
      { type: '1BR/1BA', bedrooms: 1, bathrooms: 1, sqftRange: [680, 780], weight: 0.35, tier: 0 },
      { type: '2BR/2BA', bedrooms: 2, bathrooms: 2, sqftRange: [980, 1150], weight: 0.45, tier: 1 },
      { type: '3BR/2BA', bedrooms: 3, bathrooms: 2, sqftRange: [1250, 1450], weight: 0.2, tier: 2 },
    ],
  },
  {
    id: 'the-hawthorne', name: 'The Hawthorne',
    floors: 8, unitsPerFloor: 5, rentBand: [1800, 3200],
    mix: [
      { type: '1BR/1BA', bedrooms: 1, bathrooms: 1, sqftRange: [720, 820], weight: 0.3, tier: 0 },
      { type: '2BR/2BA', bedrooms: 2, bathrooms: 2, sqftRange: [1050, 1200], weight: 0.45, tier: 1 },
      { type: 'Penthouse 3BR/2.5BA', bedrooms: 3, bathrooms: 2.5, sqftRange: [1600, 1900], weight: 0.25, tier: 2 },
    ],
  },
];

function tierRent(property, tier) {
  const maxTier = Math.max(...property.mix.map((m) => m.tier));
  const [lo, hi] = property.rentBand;
  const base = lo + (tier / maxTier) * (hi - lo);
  return base * randRange(0.95, 1.05);
}

// ---------------------------------------------------------------------------
// Build unit roster.
// ---------------------------------------------------------------------------
const units = [];
for (const property of PROPERTIES) {
  for (let floor = 1; floor <= property.floors; floor++) {
    for (let seq = 1; seq <= property.unitsPerFloor; seq++) {
      const unitNumber = `${floor}${String(seq).padStart(2, '0')}`;
      const spec = pickWeighted(property.mix);
      const sqft = randInt(spec.sqftRange[0], spec.sqftRange[1]);
      const marketRent = Math.round(tierRent(property, spec.tier) / 5) * 5;
      units.push({
        id: `${property.id}-${unitNumber}`,
        propertyId: property.id,
        propertyName: property.name,
        unitNumber,
        unitType: spec.type,
        bedrooms: spec.bedrooms,
        bathrooms: spec.bathrooms,
        sqft,
        marketRent,
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Simulate lease history per unit from SIM_START through SIM_END, alternating
// occupied/vacant spans. Staggered start offsets keep transitions from all
// lining up on the same day across units.
// ---------------------------------------------------------------------------
function simulateUnit(unit) {
  const records = [];
  let cursor = SIM_START + randInt(0, 220);
  let occupied = true;
  while (cursor <= SIM_END) {
    if (occupied) {
      const lengthDays = randInt(240, 900);
      const end = cursor + lengthDays;
      records.push({
        type: 'lease',
        start: cursor,
        end,
        resident: pickName(),
        baseRent: unit.marketRent * randRange(0.95, 1.05),
        annualIncreaseRate: randRange(0.025, 0.055),
      });
      cursor = end;
      occupied = false;
    } else {
      const gap = rng() < 0.15 ? 0 : randInt(5, 45);
      records.push({ type: 'vacant', start: cursor, end: cursor + gap });
      cursor += gap;
      occupied = true;
    }
  }
  return records;
}

function recordAt(records, day) {
  // Records are contiguous and sorted by construction; linear scan is fine
  // at this scale (~15 records/unit).
  for (const r of records) {
    if (day >= r.start && day < r.end) return r;
  }
  return records[records.length - 1];
}

// ---------------------------------------------------------------------------
// Emit one row per unit per day in [WINDOW_START, WINDOW_END].
// ---------------------------------------------------------------------------
const HEADER = [
  'snapshot_date', 'property_id', 'property_name', 'unit_id', 'unit_number',
  'unit_type', 'bedrooms', 'bathrooms', 'square_feet', 'market_rent',
  'status', 'resident_name', 'monthly_rent',
  'lease_start_date', 'lease_end_date', 'move_in_date', 'move_out_date',
];

const lines = [HEADER.join(',')];

function csvField(value) {
  if (value === null || value === undefined) return '';
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

let totalRows = 0;
for (const unit of units) {
  const records = simulateUnit(unit);
  for (let day = WINDOW_START; day <= WINDOW_END; day++) {
    const record = recordAt(records, day);
    const row = {
      snapshot_date: toISO(day),
      property_id: unit.propertyId,
      property_name: unit.propertyName,
      unit_id: unit.id,
      unit_number: unit.unitNumber,
      unit_type: unit.unitType,
      bedrooms: unit.bedrooms,
      bathrooms: unit.bathrooms,
      square_feet: unit.sqft,
      market_rent: unit.marketRent,
      status: '', resident_name: '', monthly_rent: '',
      lease_start_date: '', lease_end_date: '', move_in_date: '', move_out_date: '',
    };
    if (record.type === 'lease') {
      const yearsIn = Math.floor((day - record.start) / 365);
      const rent = record.baseRent * Math.pow(1 + record.annualIncreaseRate, yearsIn);
      row.status = 'occupied';
      row.resident_name = record.resident;
      row.monthly_rent = Math.round(rent);
      row.lease_start_date = toISO(record.start);
      row.lease_end_date = toISO(record.start + 365 * (yearsIn + 1));
      row.move_in_date = toISO(record.start);
    } else {
      row.status = 'vacant';
      row.move_out_date = toISO(record.start);
    }
    lines.push(HEADER.map((key) => csvField(row[key])).join(','));
    totalRows++;
  }
}

writeFileSync(OUT_PATH, lines.join('\n') + '\n', 'utf8');
console.log(`Wrote ${totalRows} rows (${units.length} units × ${WINDOW_END - WINDOW_START + 1} days) to ${OUT_PATH}`);
