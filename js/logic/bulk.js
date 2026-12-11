/**
 * Helpers for bulk entry (pure functions, testable in Node).
 *   - expandRange("D-101 bis D-124") → ["D-101", …, "D-124"]
 *   - portNumbers("Gi1/0/", 1, 48)   → ["Gi1/0/1", …, "Gi1/0/48"]
 *   - parseConnectors("A, B")        → ["A", "B"]
 */

/** Maximum number of items one bulk entry may create (protects against typos). */
export const BULK_LIMIT = 500;

/**
 * Expands a name range. Accepted separators: "bis", "-" with spaces, "–", "..".
 * Both ends must share the same prefix and end with a number; leading zeros
 * are kept ("PC-01 bis PC-12" → "PC-01" … "PC-12").
 * A text without range returns [text].
 * @param {string} text
 * @returns {string[]}
 * @throws Error (German) if the range is invalid or too large
 */
export function expandRange(text) {
  const trimmed = String(text ?? '').trim();
  const match = trimmed.match(/^(.*?)\s*(?:\s+bis\s+|\s+-\s+|\s*–\s*|\s*\.\.\s*)\s*(.+)$/i);
  if (!match) return [trimmed];
  const [, from, to] = match;
  const a = from.match(/^(.*?)(\d+)$/);
  const b = to.match(/^(.*?)(\d+)$/);
  if (!a || !b || a[1] !== b[1]) {
    throw new Error('Ein Bereich braucht gleiche Anfänge und Endnummern, z. B. „D-101 bis D-124“.');
  }
  const start = Number(a[2]);
  const end = Number(b[2]);
  if (end < start) throw new Error('Das Ende des Bereichs liegt vor dem Anfang.');
  if (end - start + 1 > BULK_LIMIT) throw new Error(`Höchstens ${BULK_LIMIT} Einträge auf einmal.`);
  const width = a[2].startsWith('0') ? a[2].length : 0;
  const result = [];
  for (let n = start; n <= end; n += 1) result.push(a[1] + String(n).padStart(width, '0'));
  return result;
}

/**
 * Port numbers with prefix: portNumbers('Gi1/0/', 1, 3) → ['Gi1/0/1', 'Gi1/0/2', 'Gi1/0/3'].
 * @throws Error (German) for invalid counts
 */
export function portNumbers(prefix, start, count) {
  const first = Number(start);
  const n = Number(count);
  if (!Number.isInteger(first) || !Number.isInteger(n) || n < 1) throw new Error('Bitte Anzahl und Startnummer als ganze Zahlen angeben.');
  if (n > BULK_LIMIT) throw new Error(`Höchstens ${BULK_LIMIT} Ports auf einmal.`);
  return Array.from({ length: n }, (_, i) => `${prefix ?? ''}${first + i}`);
}

/** Connector labels from a comma/space separated list ("A, B" → ["A", "B"]); default ["A"]. */
export function parseConnectors(text) {
  const list = String(text ?? '').split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);
  return list.length ? [...new Set(list)] : ['A'];
}
