/**
 * UUID v4 generator. `crypto.randomUUID()` exists only in secure contexts
 * (HTTPS or localhost); the app is also served over plain HTTP in the LAN,
 * so the UUID is built from `crypto.getRandomValues()`, which works everywhere.
 */

/** Returns a new random UUID (version 4). */
export function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
