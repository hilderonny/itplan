/**
 * Rack occupancy (pure functions, testable in Node).
 *
 * Height units (HE / U) are numbered from 1 at the bottom. An item at
 * `rackPosition` p with `heightUnits` h occupies units p … p+h-1.
 * Items are devices and patch panels (anything with rackId/rackPosition).
 */

/** Units occupied by one item, or [] if it has no position. */
export function occupiedUnits(item) {
  const start = Number(item.rackPosition);
  if (!Number.isInteger(start) || start < 1) return [];
  const height = Math.max(1, Number(item.heightUnits) || 1);
  return Array.from({ length: height }, (_, i) => start + i);
}

/**
 * Computes the occupancy of a rack.
 * @param {{heightUnits: number}} rack
 * @param {object[]} items devices / patch panels in this rack
 * @returns {{rows: {unit: number, items: object[]}[], overlaps: object[][], outOfRange: object[], unplaced: object[]}}
 *   rows from top (highest unit) to bottom; `overlaps` lists item groups sharing a unit.
 */
export function rackOccupancy(rack, items) {
  const total = Math.max(1, Number(rack.heightUnits) || 42);
  const byUnit = new Map();
  const outOfRange = [];
  const unplaced = [];
  for (const item of items) {
    const units = occupiedUnits(item);
    if (units.length === 0) { unplaced.push(item); continue; }
    if (units[units.length - 1] > total) outOfRange.push(item);
    for (const unit of units) {
      if (!byUnit.has(unit)) byUnit.set(unit, []);
      byUnit.get(unit).push(item);
    }
  }
  const rows = [];
  for (let unit = total; unit >= 1; unit -= 1) rows.push({ unit, items: byUnit.get(unit) ?? [] });
  const seen = new Set();
  const overlaps = [];
  for (const group of byUnit.values()) {
    if (group.length < 2) continue;
    const key = group.map((i) => i.id).sort().join('|');
    if (!seen.has(key)) { seen.add(key); overlaps.push(group); }
  }
  return { rows, overlaps, outOfRange, unplaced };
}

/**
 * German warnings for one item placed in a rack (overlap, out of range).
 * @param {object} item the edited device/patch panel
 * @param {object|undefined} rack
 * @param {object[]} others other items in the same rack
 * @param {(o: object) => string} title display name of an item
 */
export function placementWarnings(item, rack, others, title) {
  if (!rack) return item.rackPosition ? ['Eine HE-Position ist nur mit Rack sinnvoll.'] : [];
  const units = occupiedUnits(item);
  if (units.length === 0) return [];
  const warnings = [];
  const total = Number(rack.heightUnits) || 42;
  if (units[units.length - 1] > total) warnings.push(`Das Rack hat nur ${total} Höheneinheiten.`);
  const mine = new Set(units);
  for (const other of others) {
    if (other.id === item.id) continue;
    if (occupiedUnits(other).some((u) => mine.has(u))) warnings.push(`Überschneidung mit ${title(other)} im Rack.`);
  }
  return warnings;
}
