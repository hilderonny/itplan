/**
 * CSV writing (pure, testable in Node).
 *
 * Two dialects:
 *   'netbox' – comma separated, plain UTF-8 (NetBox bulk import, other tools)
 *   'excel'  – semicolon separated with UTF-8 byte order mark, so that
 *              German Excel opens the file with correct umlauts
 */

/** One CSV line; fields with separator, quote or line break are quoted. */
export function toCsvLine(values, sep = ';') {
  return values.map((v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[";,\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(sep);
}

/**
 * Complete CSV text.
 * @param {string[]} headers
 * @param {Array<Array<string|number|null>>} rows
 * @param {'netbox'|'excel'} dialect
 */
export function toCsv(headers, rows, dialect = 'excel') {
  const sep = dialect === 'netbox' ? ',' : ';';
  const lines = [headers, ...rows].map((r) => toCsvLine(r, sep));
  return (dialect === 'excel' ? '﻿' : '') + lines.join('\r\n') + '\r\n';
}
