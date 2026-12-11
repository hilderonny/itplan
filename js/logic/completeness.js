/**
 * Completeness checks per area group (pure functions over project data,
 * testable in Node). They never block anything; they only list what is
 * still missing. Not shown in the UI yet: they are the starting point for
 * the progress rules of stage 4 (rule catalogue, traffic lights).
 * (Originally written for the wizard, which was removed at the user's request.)
 *
 * Each check returns findings: { text, store, id } — `store`/`id` point to
 * the record to open (store may be 'project').
 *
 * Device type groups refer to the default values of the choice list
 * `deviceType`; entries added by users are not classified.
 */
import { buildCablingIndex, tracePath } from './pathTrace.js';
import { addressWarnings } from './ip.js';

export const NETWORK_DEVICE_TYPES = ['switch', 'router', 'firewall'];
export const END_DEVICE_TYPES = ['pc', 'laptop', 'printer', 'phone', 'accessPoint'];
export const NEEDS_IP_TYPES = ['server', 'switch', 'router', 'firewall', 'storage', 'ups', 'printer', 'accessPoint'];

const byName = (a, b) => String(a.name ?? '').localeCompare(String(b.name ?? ''), 'de', { numeric: true });
const list = (data, store) => [...(data[store] ?? [])].sort(byName);

/** Step 1 – project: master data and sites. */
export function checkProject(data) {
  const findings = [];
  const project = data.project?.[0];
  if (project && (!project.startDate || !project.endDate)) findings.push({ text: 'Projektzeitraum (Beginn/Ende) fehlt.', store: 'project', id: project.id });
  if (!data.site?.length) findings.push({ text: 'Noch kein Standort erfasst.', store: 'site', id: null });
  for (const s of list(data, 'site')) {
    if (!s.street || !s.city) findings.push({ text: `Standort ${s.name}: Anschrift unvollständig.`, store: 'site', id: s.id });
  }
  return findings;
}

/** Step 2 – premises: rooms per site, room types, racks. */
export function checkPremises(data) {
  const findings = [];
  for (const s of list(data, 'site')) {
    if (!(data.room ?? []).some((r) => r.siteId === s.id)) findings.push({ text: `Standort ${s.name} hat noch keine Räume.`, store: 'site', id: s.id });
  }
  for (const r of list(data, 'room')) {
    if (!r.type) findings.push({ text: `Raum ${r.name}: Raumtyp fehlt.`, store: 'room', id: r.id });
  }
  if (data.room?.length && !data.rack?.length) findings.push({ text: 'Noch kein Rack erfasst.', store: 'rack', id: null });
  return findings;
}

/** Step 3 – hardware: location, rack position, serial number, ports of network devices. */
export function checkHardware(data) {
  const findings = [];
  const portCount = new Map();
  for (const p of data.port ?? []) portCount.set(p.ownerId, (portCount.get(p.ownerId) ?? 0) + 1);
  for (const d of list(data, 'device')) {
    if (!d.rackId && !d.roomId) findings.push({ text: `${d.name}: Standort (Rack oder Raum) fehlt.`, store: 'device', id: d.id });
    if (d.rackId && !d.rackPosition) findings.push({ text: `${d.name}: HE-Position im Rack fehlt.`, store: 'device', id: d.id });
    if (!d.serialNumber && !END_DEVICE_TYPES.includes(d.type)) findings.push({ text: `${d.name}: Seriennummer fehlt.`, store: 'device', id: d.id });
    if (NETWORK_DEVICE_TYPES.includes(d.type) && !portCount.get(d.id)) findings.push({ text: `${d.name} hat noch keine Ports.`, store: 'device', id: d.id });
  }
  for (const p of list(data, 'patchPanel')) {
    if (!p.rackPosition) findings.push({ text: `Patchfeld ${p.name}: HE-Position fehlt.`, store: 'patchPanel', id: p.id });
  }
  return findings;
}

/** Step 4 – cabling: outlets without installation cable, broken paths, unconnected end devices. */
export function checkCabling(data) {
  const findings = [];
  const index = buildCablingIndex(data);
  const outletNames = new Map((data.outlet ?? []).map((o) => [o.id, o.name]));
  const ports = [...index.ports.values()].sort((a, b) => String(a.connector).localeCompare(String(b.connector), 'de', { numeric: true }));
  for (const o of list(data, 'outlet')) {
    for (const p of ports.filter((x) => x.ownerId === o.id && x.side === 'back')) {
      if (!index.cableByPort.has(p.id)) findings.push({ text: `Dose ${outletNames.get(o.id)}, Anschluss ${p.connector}: kein Verlegekabel zum Patchfeld.`, store: 'outlet', id: o.id });
    }
  }
  // paths that start at an end device but end open at a passive component
  const reported = new Set();
  for (const d of list(data, 'device').filter((x) => END_DEVICE_TYPES.includes(x.type))) {
    const devicePorts = ports.filter((p) => p.ownerId === d.id);
    if (!devicePorts.some((p) => index.cableByPort.has(p.id))) {
      findings.push({ text: `Endgerät ${d.name} ist an keine Dose angeschlossen.`, store: 'device', id: d.id });
      continue;
    }
    for (const p of devicePorts.filter((x) => index.cableByPort.has(x.id))) {
      const path = tracePath(index, p.id);
      for (const end of [path.start, path.end]) {
        if (end.status !== 'device' && !reported.has(end.message)) {
          reported.add(end.message);
          findings.push({ text: `Pfad von ${d.name} endet: ${end.message}.`, store: 'device', id: d.id });
        }
      }
    }
  }
  return findings;
}

/** Step 5 – networks: address ranges, IP addresses, switch ports without network. */
export function checkNetworks(data) {
  const findings = [];
  const networks = new Map((data.network ?? []).map((n) => [n.id, n]));
  for (const n of list(data, 'network')) {
    if (!n.addressRange) findings.push({ text: `Netz ${n.name}: Adressbereich fehlt.`, store: 'network', id: n.id });
  }
  for (const a of data.ipAddress ?? []) {
    for (const w of addressWarnings(a.address, networks.get(a.networkId)?.addressRange)) {
      findings.push({ text: `${a.address}: ${w}`, store: 'ipAddress', id: a.id });
    }
  }
  const index = buildCablingIndex(data);
  const devices = new Map((data.device ?? []).map((d) => [d.id, d]));
  for (const d of list(data, 'device').filter((x) => x.type === 'switch')) {
    const missing = (data.port ?? []).filter((p) => p.ownerId === d.id && index.cableByPort.has(p.id) && !p.networkId && !(p.taggedNetworkIds ?? []).length);
    if (missing.length) findings.push({ text: `${d.name}: ${missing.length} verbundene Port(s) ohne Netz.`, store: 'device', id: d.id });
  }
  const withIp = new Set((data.ipAddress ?? []).map((a) => a.deviceId));
  for (const d of [...devices.values()].sort(byName)) {
    if (NEEDS_IP_TYPES.includes(d.type) && !withIp.has(d.id)) findings.push({ text: `${d.name} hat keine IP-Adresse.`, store: 'device', id: d.id });
  }
  return findings;
}
