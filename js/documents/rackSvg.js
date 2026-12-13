/**
 * Front view of a rack as SVG string (pure function, testable in Node).
 * Height units are drawn from top (highest) to bottom (HE 1); each
 * device / patch panel is a box spanning its units. Overlapping items
 * are drawn semi-transparent and red so the conflict is visible. Power
 * strips without position are mounted vertically (0 HE) and are listed
 * below the rack.
 */
import { esc } from './blocks.js';
import { occupiedUnits } from '../logic/rack.js';

const UNIT_H = 16;
const NUM_W = 26;
const RACK_W = 260;
const PAD = 6;

/**
 * @param {{name: string, heightUnits: number}} rack
 * @param {{name: string, rackPosition: number, heightUnits: number, kind: 'device'|'patchPanel', type?: string}[]} items
 * @param {(item: object) => string} [subtitle] second text line, e.g. model
 * @returns {string} SVG markup
 */
export function rackSvg(rack, items, subtitle = () => '') {
  const total = Math.max(1, Number(rack.heightUnits) || 42);
  const width = NUM_W + RACK_W + PAD * 2;
  const vertical = items.filter((i) => i.type === 'pdu' && !Number(i.rackPosition)).map((i) => i.name);
  const height = total * UNIT_H + PAD * 2 + 22 + (vertical.length ? 16 : 0);
  const top = PAD + 22;
  const y = (unit) => top + (total - unit) * UNIT_H; // top edge of a unit row
  const parts = [];
  parts.push(`<text x="${width / 2}" y="${PAD + 12}" class="rack-title" text-anchor="middle">${esc(rack.name)} (${total} HE)</text>`);
  parts.push(`<rect x="${PAD + NUM_W}" y="${top}" width="${RACK_W}" height="${total * UNIT_H}" class="rack-frame"/>`);
  for (let unit = 1; unit <= total; unit += 1) {
    parts.push(`<text x="${PAD + NUM_W - 4}" y="${y(unit) + UNIT_H - 4}" class="rack-unit" text-anchor="end">${unit}</text>`);
    parts.push(`<line x1="${PAD + NUM_W}" x2="${PAD + NUM_W + RACK_W}" y1="${y(unit)}" y2="${y(unit)}" class="rack-line"/>`);
  }
  const used = new Map();
  for (const item of items) for (const u of occupiedUnits(item)) used.set(u, (used.get(u) ?? 0) + 1);
  for (const item of items) {
    const units = occupiedUnits(item).filter((u) => u <= total);
    if (!units.length) continue;
    const highest = Math.max(...units);
    const h = units.length * UNIT_H;
    const conflict = units.some((u) => used.get(u) > 1);
    const kindClass = item.kind === 'patchPanel' ? 'rack-patch' : item.type === 'pdu' || item.type === 'ups' ? 'rack-power' : 'rack-device';
    const cls = `rack-item ${kindClass}${conflict ? ' rack-conflict' : ''}`;
    const sub = subtitle(item);
    const textY = y(highest) + Math.min(h, UNIT_H * 2) / 2 + (sub && h >= UNIT_H * 2 ? -1 : 4);
    parts.push(`<rect x="${PAD + NUM_W + 3}" y="${y(highest) + 1}" width="${RACK_W - 6}" height="${h - 2}" rx="2" class="${cls}"/>`);
    parts.push(`<text x="${PAD + NUM_W + 10}" y="${textY}" class="rack-label">${esc(item.name)}</text>`);
    if (sub && h >= UNIT_H * 2) parts.push(`<text x="${PAD + NUM_W + 10}" y="${textY + 13}" class="rack-sub">${esc(sub)}</text>`);
    else if (sub) parts.push(`<text x="${PAD + NUM_W + RACK_W - 10}" y="${textY}" class="rack-sub" text-anchor="end">${esc(sub)}</text>`);
  }
  if (vertical.length) {
    parts.push(`<text x="${PAD + NUM_W}" y="${top + total * UNIT_H + 13}" class="rack-sub">Senkrecht (0 HE): ${esc(vertical.join(', '))}</text>`);
  }
  return `<svg class="rack-svg" xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Rackansicht ${esc(rack.name)}">${parts.join('')}</svg>`;
}
