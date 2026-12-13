/**
 * MAC address helpers (pure, testable in Node).
 */

/**
 * Normalises a MAC address to "AA:BB:CC:DD:EE:FF".
 * Accepts ":", "-", "." or no separators (e.g. "aabb.ccdd.eeff").
 * @returns {string|null} normalised address, '' for empty input, null if invalid
 */
export function normalizeMac(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return '';
  const hex = raw.replace(/[:\-.\s]/g, '');
  if (!/^[0-9a-fA-F]{12}$/.test(hex)) return null;
  return hex.toUpperCase().match(/../g).join(':');
}
