/**
 * CSV parsing (pure, testable in Node).
 *
 * Handles what spreadsheet exports produce in practice: separator ";"
 * (German Excel), "," or tab (detected automatically), quoted fields with
 * separators, line breaks and doubled quotes inside, a UTF-8 byte order
 * mark, CRLF line ends and empty trailing lines.
 */

/** Picks the separator that occurs most often (outside quotes) in the first line. */
export function detectDelimiter(text) {
  const firstLine = [];
  let quoted = false;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    if (!quoted && (ch === '\n' || ch === '\r')) break;
    if (!quoted) firstLine.push(ch);
  }
  const counts = [';', ',', '\t'].map((d) => [d, firstLine.filter((c) => c === d).length]);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ';';
}

/**
 * Parses CSV text.
 * @param {string} text
 * @param {string} [delimiter] detected if omitted
 * @returns {{headers: string[], rows: string[][], delimiter: string}}
 *   rows have the same length as headers (padded with '')
 */
export function parseCsv(text, delimiter) {
  const source = String(text ?? '').replace(/^﻿/, '');
  const sep = delimiter ?? detectDelimiter(source);
  const records = [];
  let record = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') { field += '"'; i += 1; } else if (ch === '"') quoted = false; else field += ch;
    } else if (ch === '"' && field === '') {
      quoted = true;
    } else if (ch === sep) {
      record.push(field); field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i += 1;
      record.push(field); field = '';
      records.push(record); record = [];
    } else {
      field += ch;
    }
  }
  if (field !== '' || record.length) { record.push(field); records.push(record); }
  const nonEmpty = records.filter((r) => r.some((c) => c.trim() !== ''));
  const headers = (nonEmpty[0] ?? []).map((h) => h.trim());
  const rows = nonEmpty.slice(1).map((r) => headers.map((_, i) => (r[i] ?? '').trim()));
  return { headers, rows, delimiter: sep };
}

/** Text of an uploaded file: UTF-8, or Windows-1252 (older Excel exports) if not valid UTF-8. */
export function decodeBytes(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

/** Builds a CSV line (separator ";", quotes where needed). */
export function toCsvLine(values, sep = ';') {
  return values.map((v) => {
    const s = String(v ?? '');
    return /[";\n\r,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(sep);
}
