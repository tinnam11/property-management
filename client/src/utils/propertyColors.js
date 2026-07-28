// Categorical color assignment: fixed by property identity (order in the
// `properties` list, which is stable — insertion order from the CSV), never
// re-assigned when a filter changes which properties are visible.
const SLOTS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)'];

export function buildPropertyColorMap(properties) {
  const map = new Map();
  properties.forEach((p, i) => map.set(p.id, SLOTS[i % SLOTS.length]));
  return map;
}
