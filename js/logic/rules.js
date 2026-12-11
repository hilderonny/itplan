/**
 * Rule catalogue for the progress check (spec „Fortschritt: Regeln“).
 * Pure functions over project data, testable in Node.
 *
 * Every rule:
 *   id        stable id (stored in findingAcceptance.ruleId — never rename)
 *   area      document area (see AREAS in progress.js)
 *   severity  'error' (Fehler) | 'warning' (Warnung) | 'hint' (Hinweis)
 *   title     German short description
 *   helpId    help page explaining how to fix it
 *   check(data, ctx) → { checked: number, findings: [{ refType, refId, text }] }
 *       checked  = number of objects the rule looked at (for the percentage)
 *       refType/refId point to the record to open; refType may be 'project'
 *       or 'port' (opened on the port's device / patch panel / outlet)
 * ctx = shared lookups built once by `evaluateRules` (cabling index, …).
 *
 * To add a rule: append it to RULES (keep ids stable), add a unit test.
 * Rules for operations, security, organisation and acceptance (backup,
 * monitoring, contracts, emergency, open items) come with those entities
 * in stage 5/6.
 *
 * Device type groups refer to the default values of the choice list
 * `deviceType`; entries added by users are not classified.
 */
import { buildCablingIndex, tracePath } from './pathTrace.js';
import { addressWarnings, cidrWarnings } from './ip.js';
import { occupiedUnits } from './rack.js';

export const NETWORK_DEVICE_TYPES = ['switch', 'router', 'firewall'];
export const END_DEVICE_TYPES = ['pc', 'laptop', 'printer', 'phone', 'accessPoint'];
export const NEEDS_IP_TYPES = ['server', 'switch', 'router', 'firewall', 'storage', 'ups', 'printer', 'accessPoint'];

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
const sorted = (records) => [...(records ?? [])].sort((a, b) => collator.compare(a.name ?? '', b.name ?? ''));
const finding = (refType, refId, text) => ({ refType, refId, text });

export const RULES = [
  {
    id: 'project-period', area: 'technical', severity: 'hint', helpId: 'project',
    title: 'Projektzeitraum fehlt',
    check(data) {
      const p = data.project?.[0];
      if (!p) return { checked: 0, findings: [] };
      return { checked: 1, findings: p.startDate && p.endDate ? [] : [finding('project', p.id, 'Projektzeitraum (Beginn/Ende) fehlt.')] };
    },
  },
  {
    id: 'site-address', area: 'technical', severity: 'hint', helpId: 'sites-rooms',
    title: 'Standort ohne vollständige Anschrift',
    check(data) {
      const sites = sorted(data.site);
      return { checked: sites.length, findings: sites.filter((s) => !s.street || !s.city).map((s) => finding('site', s.id, `Standort ${s.name}: Anschrift unvollständig.`)) };
    },
  },
  {
    id: 'room-type', area: 'technical', severity: 'hint', helpId: 'sites-rooms',
    title: 'Raum ohne Raumtyp',
    check(data) {
      const rooms = sorted(data.room);
      return { checked: rooms.length, findings: rooms.filter((r) => !r.type).map((r) => finding('room', r.id, `Raum ${r.name}: Raumtyp fehlt.`)) };
    },
  },
  {
    id: 'device-serial', area: 'technical', severity: 'warning', helpId: 'devices',
    title: 'Gerät ohne Seriennummer',
    check(data) {
      const devices = sorted(data.device);
      return { checked: devices.length, findings: devices.filter((d) => !d.serialNumber).map((d) => finding('device', d.id, `${d.name}: Seriennummer fehlt.`)) };
    },
  },
  {
    id: 'device-location', area: 'technical', severity: 'warning', helpId: 'devices',
    title: 'Gerät ohne Standort oder Rack-Position',
    check(data) {
      const devices = sorted(data.device);
      const findings = [];
      for (const d of devices) {
        if (!d.rackId && !d.roomId) findings.push(finding('device', d.id, `${d.name}: Standort (Rack oder Raum) fehlt.`));
        else if (d.rackId && !d.rackPosition) findings.push(finding('device', d.id, `${d.name}: HE-Position im Rack fehlt.`));
      }
      for (const p of sorted(data.patchPanel).filter((x) => !x.rackPosition)) findings.push(finding('patchPanel', p.id, `Patchfeld ${p.name}: HE-Position fehlt.`));
      return { checked: devices.length + (data.patchPanel?.length ?? 0), findings };
    },
  },
  {
    id: 'rack-overlap', area: 'technical', severity: 'error', helpId: 'racks',
    title: 'Überschneidung oder Überhang im Rack',
    check(data) {
      const findings = [];
      for (const rack of sorted(data.rack)) {
        const items = [...(data.device ?? []), ...(data.patchPanel ?? [])].filter((d) => d.rackId === rack.id);
        const used = new Map();
        for (const it of items) for (const u of occupiedUnits(it)) used.set(u, [...(used.get(u) ?? []), it.name]);
        const clashes = [...used.entries()].filter(([, names]) => names.length > 1);
        if (clashes.length) findings.push(finding('rack', rack.id, `Rack ${rack.name}: Überschneidung bei HE ${clashes.map(([u]) => u).sort((a, b) => a - b).join(', ')} (${[...new Set(clashes.flatMap(([, n]) => n))].join(', ')}).`));
        const total = Number(rack.heightUnits) || 42;
        for (const it of items.filter((x) => occupiedUnits(x).some((u) => u > total))) findings.push(finding('rack', rack.id, `Rack ${rack.name}: ${it.name} ragt über ${total} HE hinaus.`));
      }
      return { checked: data.rack?.length ?? 0, findings };
    },
  },
  {
    id: 'network-device-ports', area: 'technical', severity: 'warning', helpId: 'ports',
    title: 'Netzwerkgerät ohne Ports',
    check(data) {
      const withPorts = new Set((data.port ?? []).map((p) => p.ownerId));
      const devices = sorted(data.device).filter((d) => NETWORK_DEVICE_TYPES.includes(d.type));
      return { checked: devices.length, findings: devices.filter((d) => !withPorts.has(d.id)).map((d) => finding('device', d.id, `${d.name} hat noch keine Ports.`)) };
    },
  },
  {
    id: 'switch-port-unused', area: 'technical', severity: 'hint', helpId: 'ports',
    title: 'Switch-Port ohne Verbindung und ohne Vermerk „frei“',
    check(data, ctx) {
      const findings = [];
      let checked = 0;
      for (const d of sorted(data.device).filter((x) => x.type === 'switch')) {
        const ports = (data.port ?? []).filter((p) => p.ownerId === d.id);
        checked += ports.length;
        const open = ports.filter((p) => !p.markedFree && !ctx.index.cableByPort.has(p.id))
          .sort((a, b) => collator.compare(a.number ?? '', b.number ?? ''));
        for (const p of open) findings.push(finding('port', p.id, `${d.name} · ${p.number}: weder verbunden noch als „frei“ vermerkt.`));
      }
      return { checked, findings };
    },
  },
  {
    id: 'switch-port-network', area: 'technical', severity: 'warning', helpId: 'ports',
    title: 'Verbundener Switch-Port ohne Netz',
    check(data, ctx) {
      const findings = [];
      let checked = 0;
      for (const d of sorted(data.device).filter((x) => x.type === 'switch')) {
        const ports = (data.port ?? []).filter((p) => p.ownerId === d.id && ctx.index.cableByPort.has(p.id));
        checked += ports.length;
        const missing = ports.filter((p) => !p.networkId && !(p.taggedNetworkIds ?? []).length);
        if (missing.length) findings.push(finding('device', d.id, `${d.name}: ${missing.length} verbundene Port(s) ohne Netz.`));
      }
      return { checked, findings };
    },
  },
  {
    id: 'outlet-installation', area: 'technical', severity: 'warning', helpId: 'outlets',
    title: 'Dosenanschluss ohne Verlegekabel',
    check(data, ctx) {
      const findings = [];
      const backs = (data.port ?? []).filter((p) => p.ownerType === 'outlet' && p.side === 'back');
      const outlets = new Map((data.outlet ?? []).map((o) => [o.id, o]));
      for (const p of backs.sort((a, b) => collator.compare(`${outlets.get(a.ownerId)?.name} ${a.connector}`, `${outlets.get(b.ownerId)?.name} ${b.connector}`))) {
        if (!ctx.index.cableByPort.has(p.id)) findings.push(finding('outlet', p.ownerId, `Dose ${outlets.get(p.ownerId)?.name}, Anschluss ${p.connector}: kein Verlegekabel zum Patchfeld.`));
      }
      return { checked: backs.length, findings };
    },
  },
  {
    id: 'path-ends-passive', area: 'technical', severity: 'warning', helpId: 'path-tracing',
    title: 'Pfad eines Endgeräts endet an einer passiven Komponente',
    check(data, ctx) {
      const findings = [];
      let checked = 0;
      const reported = new Set();
      for (const d of sorted(data.device).filter((x) => END_DEVICE_TYPES.includes(x.type))) {
        for (const p of (data.port ?? []).filter((x) => x.ownerId === d.id && ctx.index.cableByPort.has(x.id))) {
          checked += 1;
          const path = tracePath(ctx.index, p.id);
          for (const end of [path.start, path.end]) {
            if (end.status !== 'device' && !reported.has(end.message)) {
              reported.add(end.message);
              findings.push(finding('device', d.id, `Pfad von ${d.name} endet: ${end.message}.`));
            }
          }
        }
      }
      return { checked, findings };
    },
  },
  {
    id: 'end-device-unconnected', area: 'technical', severity: 'hint', helpId: 'cabling',
    title: 'Endgerät ohne Anschluss',
    check(data, ctx) {
      const devices = sorted(data.device).filter((d) => END_DEVICE_TYPES.includes(d.type));
      const connected = (d) => (data.port ?? []).some((p) => p.ownerId === d.id && ctx.index.cableByPort.has(p.id));
      return { checked: devices.length, findings: devices.filter((d) => !connected(d)).map((d) => finding('device', d.id, `Endgerät ${d.name} ist an keine Dose angeschlossen.`)) };
    },
  },
  {
    id: 'network-range', area: 'technical', severity: 'warning', helpId: 'networks',
    title: 'Netz ohne gültigen Adressbereich',
    check(data) {
      const networks = sorted(data.network);
      const findings = [];
      for (const n of networks) {
        if (!n.addressRange) findings.push(finding('network', n.id, `Netz ${n.name}: Adressbereich fehlt.`));
        else for (const w of cidrWarnings(n.addressRange)) findings.push(finding('network', n.id, `Netz ${n.name}: ${w}`));
      }
      return { checked: networks.length, findings };
    },
  },
  {
    id: 'ip-valid', area: 'technical', severity: 'error', helpId: 'ip-addresses',
    title: 'IP-Adresse ungültig, außerhalb des Netzes oder doppelt',
    check(data, ctx) {
      const addresses = data.ipAddress ?? [];
      const count = new Map();
      for (const a of addresses) count.set(a.address, (count.get(a.address) ?? 0) + 1);
      const findings = [];
      for (const a of addresses) {
        for (const w of addressWarnings(a.address, ctx.byId.get(a.networkId)?.addressRange)) findings.push(finding('ipAddress', a.id, `${a.address}: ${w}`));
        if (count.get(a.address) > 1) findings.push(finding('ipAddress', a.id, `${a.address}: Adresse ist mehrfach vergeben.`));
      }
      return { checked: addresses.length, findings };
    },
  },
  {
    id: 'device-ip', area: 'technical', severity: 'hint', helpId: 'ip-addresses',
    title: 'Gerät ohne feste IP-Adresse',
    check(data) {
      const withIp = new Set((data.ipAddress ?? []).map((a) => a.deviceId));
      const devices = sorted(data.device).filter((d) => NEEDS_IP_TYPES.includes(d.type));
      return { checked: devices.length, findings: devices.filter((d) => !withIp.has(d.id)).map((d) => finding('device', d.id, `${d.name} hat keine IP-Adresse.`)) };
    },
  },
];

/**
 * Runs all rules.
 * @param {object} data project data grouped by store
 * @returns {{rule: object, checked: number, findings: object[]}[]} one entry per rule
 */
export function evaluateRules(data) {
  const byId = new Map();
  for (const records of Object.values(data)) for (const r of records ?? []) byId.set(r.id, r);
  const ctx = { index: buildCablingIndex(data), byId };
  return RULES.map((rule) => ({ rule, ...rule.check(data, ctx) }));
}
