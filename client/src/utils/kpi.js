// KPI math over the rent roll. See DESIGN.md §6.
//
// The historical CSV only covers Dec 3, 2024 - Mar 1, 2025 (asOfDate = the
// last day). Live actions (move-in/out, rent increase) mutate that last day
// only, in place, in the browser. So every KPI here is computed off an
// "effective" snapshot per day: the historical row for any day before
// asOfDate, or the live (possibly edited) unit state for asOfDate itself.
// That single rule is what makes a live action move the KPIs immediately,
// with no separate event log required.

import { toDayNumber, daysBetween } from './dates';

export function buildSnapshotIndex(rows) {
  const byDate = new Map();
  for (const row of rows) {
    if (!byDate.has(row.snapshotDate)) byDate.set(row.snapshotDate, new Map());
    byDate.get(row.snapshotDate).set(row.unitId, row);
  }
  const datesSorted = Array.from(byDate.keys()).sort();
  return { byDate, datesSorted };
}

export function effectiveRowsForDate(date, index, liveUnits, asOfDate) {
  if (date === asOfDate) return Array.from(liveUnits.values());
  const dayMap = index.byDate.get(date);
  return dayMap ? Array.from(dayMap.values()) : [];
}

function datesInRange(index, startDate, endDate) {
  const startNum = toDayNumber(startDate);
  const endNum = toDayNumber(endDate);
  return index.datesSorted.filter((d) => {
    const n = toDayNumber(d);
    return n >= startNum && n <= endNum;
  });
}

function emptyTotals() {
  return { totalUnitDays: 0, occupiedUnitDays: 0 };
}

export function computeOccupancy({ index, properties, liveUnits, asOfDate, startDate, endDate }) {
  const byProperty = {};
  for (const p of properties) byProperty[p.id] = emptyTotals();
  const overall = emptyTotals();

  const dates = datesInRange(index, startDate, endDate);
  for (const date of dates) {
    const rows = effectiveRowsForDate(date, index, liveUnits, asOfDate);
    for (const row of rows) {
      const bucket = byProperty[row.propertyId];
      if (!bucket) continue;
      bucket.totalUnitDays += 1;
      overall.totalUnitDays += 1;
      if (row.status === 'occupied') {
        bucket.occupiedUnitDays += 1;
        overall.occupiedUnitDays += 1;
      }
    }
  }

  const rate = (t) => (t.totalUnitDays > 0 ? t.occupiedUnitDays / t.totalUnitDays : 0);
  const result = { byProperty: {}, overall: { ...overall, rate: rate(overall) } };
  for (const p of properties) result.byProperty[p.id] = { ...byProperty[p.id], rate: rate(byProperty[p.id]) };
  return result;
}

export function computeAvgRent({ index, properties, liveUnits, asOfDate, endDate }) {
  const rows = effectiveRowsForDate(endDate, index, liveUnits, asOfDate);
  const sums = {};
  for (const p of properties) sums[p.id] = { total: 0, count: 0 };
  const overallSum = { total: 0, count: 0 };

  for (const row of rows) {
    if (row.status !== 'occupied' || row.monthlyRent == null) continue;
    const bucket = sums[row.propertyId];
    if (!bucket) continue;
    bucket.total += row.monthlyRent;
    bucket.count += 1;
    overallSum.total += row.monthlyRent;
    overallSum.count += 1;
  }

  const avg = (b) => (b.count > 0 ? b.total / b.count : null);
  const result = { byProperty: {}, overall: { ...overallSum, avgRent: avg(overallSum) } };
  for (const p of properties) result.byProperty[p.id] = { ...sums[p.id], avgRent: avg(sums[p.id]) };
  return result;
}

export function computeMoveEvents({ index, properties, liveUnits, asOfDate, startDate, endDate }) {
  const byProperty = {};
  for (const p of properties) byProperty[p.id] = { moveIns: 0, moveOuts: 0 };
  const overall = { moveIns: 0, moveOuts: 0 };

  const startNum = toDayNumber(startDate);
  const endNum = toDayNumber(endDate);

  for (let i = 1; i < index.datesSorted.length; i++) {
    const prevDate = index.datesSorted[i - 1];
    const date = index.datesSorted[i];
    const dateNum = toDayNumber(date);
    if (dateNum < startNum || dateNum > endNum) continue;

    const prevRows = effectiveRowsForDate(prevDate, index, liveUnits, asOfDate);
    const curRows = effectiveRowsForDate(date, index, liveUnits, asOfDate);
    const prevByUnit = new Map(prevRows.map((r) => [r.unitId, r]));

    for (const row of curRows) {
      const prev = prevByUnit.get(row.unitId);
      if (!prev) continue;
      const bucket = byProperty[row.propertyId];
      if (prev.status === 'vacant' && row.status === 'occupied') {
        if (bucket) bucket.moveIns += 1;
        overall.moveIns += 1;
      } else if (prev.status === 'occupied' && row.status === 'vacant') {
        if (bucket) bucket.moveOuts += 1;
        overall.moveOuts += 1;
      }
    }
  }

  return { byProperty, overall };
}

// Daily series (unweighted, per-day snapshot values) for the trend chart —
// distinct from the range-weighted occupancy rate used in the KPI cards.
export function computeTrendSeries({ index, properties, liveUnits, asOfDate }) {
  return index.datesSorted.map((date) => {
    const rows = effectiveRowsForDate(date, index, liveUnits, asOfDate);
    const point = { date };
    for (const p of properties) {
      const propRows = rows.filter((r) => r.propertyId === p.id);
      const occupied = propRows.filter((r) => r.status === 'occupied');
      point[p.id] = {
        occupancyPct: propRows.length ? occupied.length / propRows.length : 0,
        avgRent: occupied.length
          ? occupied.reduce((s, r) => s + (r.monthlyRent || 0), 0) / occupied.length
          : null,
      };
    }
    return point;
  });
}

export function rangePresets(asOfDate, earliestDate) {
  return [
    { id: 'full', label: 'Full period', start: earliestDate, end: asOfDate },
    { id: 'last30', label: 'Last 30 days', start: fromEndMinus(asOfDate, 29, earliestDate), end: asOfDate },
    { id: 'last7', label: 'Last 7 days', start: fromEndMinus(asOfDate, 6, earliestDate), end: asOfDate },
  ];
}

function fromEndMinus(endDate, n, earliestDate) {
  const dn = Math.max(toDayNumber(endDate) - n, toDayNumber(earliestDate));
  return new Date(dn * 86400000).toISOString().slice(0, 10);
}

export { daysBetween };
