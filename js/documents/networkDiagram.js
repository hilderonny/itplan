/**
 * Network diagram (spec „Netzplan: Switches, Patchfelder und Netze;
 * einfaches, regelbasiertes Layout“) as SVG string. Pure, testable.
 *
 * Rows from top to bottom:
 *   1. firewalls and routers
 *   2. switches connected to a row-1 device (core)
 *   3. other switches (access)
 *   4. patch panels
 * Lines: connections between network devices (traced through patch
 * panels, labelled with both ports) and switch ↔ patch panel (number of
 * patched ports). In each device box: the VLANs / networks of its ports.
 */
import { esc } from './blocks.js';
import { buildCablingIndex, tracePath, portLabel } from '../logic/pathTrace.js';

const WIDTH = 680;
const BOX_W = 150;
const BOX_H = 54;
const ROW_H = 120;
const TOP = 16;
const ROUTING = ['firewall', 'router'];

/**
 * Computes nodes and links (separate from drawing, for tests).
 * @returns {{nodes: {id, name, kind, row, networks: string[]}[], links: {a, b, label}[]}}
 */
export function networkTopology(data) {
  const index = buildCablingIndex(data);
  const devices = (data.device ?? []).filter((d) => [...ROUTING, 'switch'].includes(d.type));
  const deviceIds = new Set(devices.map((d) => d.id));
  const networks = new Map((data.network ?? []).map((n) => [n.id, n]));
  const portsOf = (id) => (data.port ?? []).filter((p) => p.ownerId === id);

  // links between network devices (paths may run through patch panels)
  const links = new Map();
  for (const d of devices) {
    for (const p of portsOf(d.id).filter((x) => index.cableByPort.has(x.id))) {
      const path = tracePath(index, p.id);
      const ends = path.items.filter((i) => i.kind === 'port' && i.ownerStore === 'device' && !i.transit);
      const far = ends.find((e) => e.port.id !== p.id);
      if (!far || !deviceIds.has(far.owner.id) || far.owner.id === d.id) continue;
      const [a, b] = [d.id, far.owner.id].sort();
      const key = `${a}|${b}`;
      if (!links.has(key)) {
        const [pa, pb] = a === d.id ? [p, far.port] : [far.port, p];
        links.set(key, { a, b, label: `${portLabel(pa)} ↔ ${portLabel(pb)}`, count: 0 });
      }
      links.get(key).count += 1;
    }
  }
  // each cable was seen from both ends
  for (const l of links.values()) {
    l.count = Math.max(1, Math.round(l.count / 2));
    if (l.count > 1) l.label = `${l.count} Verbindungen`;
  }

  // switch ↔ patch panel: patched front ports
  const panelLinks = new Map();
  for (const pp of data.patchPanel ?? []) {
    for (const p of portsOf(pp.id).filter((x) => x.side === 'front')) {
      const cable = index.cableByPort.get(p.id);
      if (!cable) continue;
      const other = index.ports.get(cable.portAId === p.id ? cable.portBId : cable.portAId);
      if (!other || !deviceIds.has(other.ownerId)) continue;
      const key = `${other.ownerId}|${pp.id}`;
      panelLinks.set(key, (panelLinks.get(key) ?? 0) + 1);
    }
  }

  const routing = new Set(devices.filter((d) => ROUTING.includes(d.type)).map((d) => d.id));
  const linkedToRouting = (id) => [...links.values()].some((l) => (l.a === id && routing.has(l.b)) || (l.b === id && routing.has(l.a)));
  const vlanText = (ids) => [...ids].map((id) => networks.get(id)).filter(Boolean)
    .sort((x, y) => (x.vlan ?? 9999) - (y.vlan ?? 9999)).map((n) => (n.vlan ? `${n.vlan}` : n.name));
  const nodes = devices.map((d) => {
    const ids = new Set();
    for (const p of portsOf(d.id)) for (const id of [p.networkId, ...(p.taggedNetworkIds ?? [])]) if (id) ids.add(id);
    const row = routing.has(d.id) ? 0 : linkedToRouting(d.id) ? 1 : 2;
    return { id: d.id, name: d.name, kind: d.type, row, networks: vlanText(ids) };
  });
  const usedPanels = new Set([...panelLinks.keys()].map((k) => k.split('|')[1]));
  for (const pp of data.patchPanel ?? []) {
    if (usedPanels.has(pp.id)) nodes.push({ id: pp.id, name: pp.name, kind: 'patchPanel', row: 3, networks: [] });
  }
  const allLinks = [...links.values(), ...[...panelLinks.entries()].map(([key, count]) => {
    const [a, b] = key.split('|');
    return { a, b, label: `${count} Port${count === 1 ? '' : 's'}`, panel: true };
  })];
  return { nodes, links: allLinks };
}

/** SVG markup of the network diagram ('' if there are no network devices). */
export function networkDiagramSvg(data) {
  const { nodes, links } = networkTopology(data);
  if (!nodes.some((n) => n.kind !== 'patchPanel')) return '';
  const rows = [0, 1, 2, 3].map((r) => nodes.filter((n) => n.row === r).sort((a, b) => String(a.name).localeCompare(String(b.name), 'de', { numeric: true }))).filter((r) => r.length);
  const pos = new Map();
  rows.forEach((row, r) => {
    const gap = WIDTH / row.length;
    row.forEach((n, i) => pos.set(n.id, { x: gap * i + (gap - BOX_W) / 2, y: TOP + r * ROW_H }));
  });
  const height = TOP + rows.length * ROW_H - (ROW_H - BOX_H) + 10;
  const parts = [];
  for (const l of links) {
    const a = pos.get(l.a);
    const b = pos.get(l.b);
    if (!a || !b) continue;
    const [upper, lower] = a.y <= b.y ? [a, b] : [b, a];
    const x1 = upper.x + BOX_W / 2;
    const y1 = upper.y + BOX_H + (upper.y === lower.y ? -BOX_H / 2 : 0);
    const x2 = lower.x + BOX_W / 2;
    const y2 = upper.y === lower.y ? lower.y + BOX_H / 2 : lower.y;
    parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${l.panel ? 'net-line-panel' : 'net-line'}"/>`);
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    parts.push(`<text x="${mx}" y="${my + 3}" class="net-link-label" text-anchor="middle">${esc(l.label)}</text>`);
  }
  for (const n of nodes) {
    const { x, y } = pos.get(n.id);
    parts.push(`<rect x="${x}" y="${y}" width="${BOX_W}" height="${BOX_H}" rx="5" class="net-box net-${n.kind}"/>`);
    parts.push(`<text x="${x + BOX_W / 2}" y="${y + 17}" class="net-name" text-anchor="middle">${esc(n.name)}</text>`);
    const kind = { firewall: 'Firewall', router: 'Router', switch: 'Switch', patchPanel: 'Patchfeld' }[n.kind] ?? '';
    parts.push(`<text x="${x + BOX_W / 2}" y="${y + 31}" class="net-kind" text-anchor="middle">${esc(kind)}</text>`);
    if (n.networks.length) parts.push(`<text x="${x + BOX_W / 2}" y="${y + 45}" class="net-vlans" text-anchor="middle">VLAN ${esc(n.networks.join(', '))}</text>`);
  }
  return `<svg class="net-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}" role="img" aria-label="Netzplan">${parts.join('')}</svg>`;
}
