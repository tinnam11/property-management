import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';

// snake_case CSV columns -> camelCase API fields, with type coercion.
const FIELD_MAP = [
  ['snapshot_date', 'snapshotDate', String],
  ['property_id', 'propertyId', String],
  ['property_name', 'propertyName', String],
  ['unit_id', 'unitId', String],
  ['unit_number', 'unitNumber', String],
  ['unit_type', 'unitType', String],
  ['bedrooms', 'bedrooms', Number],
  ['bathrooms', 'bathrooms', Number],
  ['square_feet', 'squareFeet', Number],
  ['market_rent', 'marketRent', Number],
  ['status', 'status', String],
  ['resident_name', 'residentName', (v) => v || null],
  ['monthly_rent', 'monthlyRent', (v) => (v === '' ? null : Number(v))],
  ['lease_start_date', 'leaseStartDate', (v) => v || null],
  ['lease_end_date', 'leaseEndDate', (v) => v || null],
  ['move_in_date', 'moveInDate', (v) => v || null],
  ['move_out_date', 'moveOutDate', (v) => v || null],
];

function loadRentRoll(csvPath) {
  const raw = readFileSync(csvPath, 'utf8');
  const records = parse(raw, { columns: true, skip_empty_lines: true });

  const rows = records.map((record) => {
    const row = {};
    for (const [csvKey, jsKey, coerce] of FIELD_MAP) {
      row[jsKey] = coerce(record[csvKey]);
    }
    return row;
  });

  const propertiesById = new Map();
  let asOfDate = null;
  for (const row of rows) {
    if (!propertiesById.has(row.propertyId)) {
      propertiesById.set(row.propertyId, { id: row.propertyId, name: row.propertyName, unitCount: 0 });
    }
    if (!asOfDate || row.snapshotDate > asOfDate) asOfDate = row.snapshotDate;
  }
  // unitCount = distinct units per property, not row count (rows repeat daily).
  const seenUnits = new Set();
  for (const row of rows) {
    const key = `${row.propertyId}:${row.unitId}`;
    if (!seenUnits.has(key)) {
      seenUnits.add(key);
      propertiesById.get(row.propertyId).unitCount += 1;
    }
  }

  return {
    asOfDate,
    properties: Array.from(propertiesById.values()),
    rows,
  };
}

export { loadRentRoll };
