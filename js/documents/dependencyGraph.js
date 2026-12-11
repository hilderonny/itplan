/**
 * Service dependency graph as SVG string (pure, testable in Node).
 * Simple rule-based layout: column = dependency depth (services without
 * dependencies on the left), arrows point from a service to the services
 * it depends on. Arrows that skip a column are drawn as an arc above the
 * boxes so they do not seem to end at a box in between. Cycles are cut.
 */
import { esc } from './blocks.js';

const BOX_W = 170;
const BOX_H = 40;
const COL_GAP = 60;
const ROW_GAP = 14;
const PAD = 10;
/** Space above the boxes for arcs of edges that skip columns. */
const ARC_SPACE = 40;

/** Dependency depth per service id (0 = depends on nothing). */
export function dependencyLevels(services) {
  const byId = new Map(services.map((s) => [s.id, s]));
  const levels = new Map();
  const visit = (s, stack) => {
    if (levels.has(s.id)) return levels.get(s.id);
    if (stack.has(s.id)) return 0; // cycle
    stack.add(s.id);
    const deps = (s.dependsOnIds ?? []).map((id) => byId.get(id)).filter(Boolean);
    const level = deps.length ? 1 + Math.max(...deps.map((d) => visit(d, stack))) : 0;
    stack.delete(s.id);
    levels.set(s.id, level);
    return level;
  };
  for (const s of services) visit(s, new Set());
  return levels;
}

/**
 * @param {object[]} services service records
 * @param {(s: object) => string} subtitle e.g. device name
 * @returns {string} SVG markup ('' without services)
 */
export function dependencyGraphSvg(services, subtitle = () => '') {
  if (!services.length) return '';
  const levels = dependencyLevels(services);
  const columns = [];
  for (const s of [...services].sort((a, b) => (a.startOrder ?? 999) - (b.startOrder ?? 999) || String(a.name).localeCompare(String(b.name), 'de'))) {
    const level = levels.get(s.id);
    (columns[level] ??= []).push(s);
  }
  const pos = new Map();
  const top = PAD + ARC_SPACE;
  columns.forEach((col, c) => col.forEach((s, r) => pos.set(s.id, { x: PAD + c * (BOX_W + COL_GAP), y: top + r * (BOX_H + ROW_GAP), col: c })));
  const width = PAD * 2 + columns.length * BOX_W + (columns.length - 1) * COL_GAP;
  const height = top + PAD + Math.max(...columns.map((c) => c.length)) * (BOX_H + ROW_GAP) - ROW_GAP;
  const parts = ['<defs><marker id="dep-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="dep-arrow"/></marker></defs>'];
  for (const s of services) {
    const from = pos.get(s.id);
    for (const id of s.dependsOnIds ?? []) {
      const to = pos.get(id);
      if (!to) continue;
      if (from.col - to.col > 1) {
        // skips a column: leave from the top edge, arc above all boxes, enter the target from above
        const x1 = from.x + 20;
        const x2 = to.x + BOX_W - 20;
        const arcY = PAD + 6 + (from.col - to.col) * 4;
        parts.push(`<path d="M${x1},${from.y} C${x1},${arcY} ${x2},${arcY} ${x2},${to.y}" class="dep-line" marker-end="url(#dep-arrow)"/>`);
        continue;
      }
      const x1 = from.x;
      const y1 = from.y + BOX_H / 2;
      const x2 = to.x + BOX_W;
      const y2 = to.y + BOX_H / 2;
      const mid = (x1 + x2) / 2;
      parts.push(`<path d="M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}" class="dep-line" marker-end="url(#dep-arrow)"/>`);
    }
  }
  for (const s of services) {
    const { x, y } = pos.get(s.id);
    parts.push(`<rect x="${x}" y="${y}" width="${BOX_W}" height="${BOX_H}" rx="4" class="dep-box"/>`);
    parts.push(`<text x="${x + 8}" y="${y + 17}" class="dep-name">${esc(s.startOrder ? `${s.startOrder}. ` : '')}${esc(s.name)}</text>`);
    parts.push(`<text x="${x + 8}" y="${y + 32}" class="dep-sub">${esc(subtitle(s))}</text>`);
  }
  return `<svg class="dep-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Abhängigkeiten der Dienste">${parts.join('')}</svg>`;
}
