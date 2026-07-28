// Day-number date arithmetic — all rent roll dates are plain "YYYY-MM-DD"
// strings with no time/timezone component, so comparisons are done as
// integers (days since epoch) rather than via Date objects.

export function toDayNumber(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function fromDayNumber(dayNum) {
  return new Date(dayNum * 86400000).toISOString().slice(0, 10);
}

export function addDays(iso, n) {
  return fromDayNumber(toDayNumber(iso) + n);
}

export function daysBetween(startIso, endIso) {
  return toDayNumber(endIso) - toDayNumber(startIso) + 1; // inclusive
}

export function formatDateDisplay(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  });
}

export function formatCurrency(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', maximumFractionDigits: 0,
  }).format(value);
}

export function formatPercent(value, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${(value * 100).toFixed(digits)}%`;
}
