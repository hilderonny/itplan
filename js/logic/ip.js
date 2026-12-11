/**
 * IPv4 helpers (pure functions, no DOM, no database — testable in Node).
 * IPv6 is accepted as free text but not checked.
 */

/**
 * Parses a dotted IPv4 address into a 32-bit unsigned number.
 * @param {string} text e.g. "10.0.0.1"
 * @returns {number|null} null if not a valid IPv4 address
 */
export function parseIPv4(text) {
  const parts = String(text ?? '').trim().split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part) || Number(part) > 255) return null;
    value = value * 256 + Number(part);
  }
  return value;
}

/** Formats a 32-bit number as dotted IPv4 address. */
export function formatIPv4(value) {
  return [24, 16, 8, 0].map((shift) => Math.floor(value / 2 ** shift) % 256).join('.');
}

/**
 * Parses a CIDR range like "10.0.0.0/24".
 * @returns {{network: number, prefix: number, size: number, broadcast: number}|null}
 *   `network` is the first address of the range (host bits cleared).
 */
export function parseCidr(text) {
  const [addressText, prefixText, extra] = String(text ?? '').trim().split('/');
  if (extra !== undefined || !/^\d{1,2}$/.test(prefixText ?? '')) return null;
  const prefix = Number(prefixText);
  const address = parseIPv4(addressText);
  if (address === null || prefix > 32) return null;
  const size = 2 ** (32 - prefix);
  const network = Math.floor(address / size) * size;
  return { network, prefix, size, broadcast: network + size - 1 };
}

/** True if `address` (text) lies inside `cidr` (text). False if either is invalid. */
export function isInCidr(address, cidr) {
  const ip = parseIPv4(address);
  const range = parseCidr(cidr);
  if (ip === null || !range) return false;
  return ip >= range.network && ip <= range.broadcast;
}

/**
 * Checks a CIDR text and returns German warnings (empty = fine).
 * Warns if host bits are set, e.g. "10.0.0.5/24".
 */
export function cidrWarnings(cidr) {
  if (!cidr) return [];
  const range = parseCidr(cidr);
  if (!range) return ['Adressbereich ist keine gültige IPv4-Angabe der Form 10.0.0.0/24.'];
  const address = parseIPv4(cidr.split('/')[0]);
  if (address !== range.network) {
    return [`Der Adressbereich sollte mit der Netzadresse beginnen: ${formatIPv4(range.network)}/${range.prefix}.`];
  }
  return [];
}

/**
 * Checks an IP address against its network and returns German warnings.
 * @param {string} address
 * @param {string} [cidr] address range of the assigned network
 */
export function addressWarnings(address, cidr) {
  if (!address) return [];
  const ip = parseIPv4(address);
  if (ip === null) return address.includes(':') ? [] : ['Keine gültige IPv4-Adresse.'];
  const range = parseCidr(cidr);
  if (!range) return [];
  if (ip < range.network || ip > range.broadcast) return [`Die Adresse liegt nicht im Adressbereich ${cidr} des Netzes.`];
  if (range.prefix <= 30 && ip === range.network) return ['Das ist die Netzadresse, sie ist keinem Gerät zuweisbar.'];
  if (range.prefix <= 30 && ip === range.broadcast) return ['Das ist die Broadcast-Adresse, sie ist keinem Gerät zuweisbar.'];
  return [];
}
