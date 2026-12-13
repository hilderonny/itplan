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
 * ctx = shared lookups built once by `evaluateRules`: index (cabling),
 *       byId, today ('YYYY-MM-DD', injectable for tests).
 *
 * To add a rule: append it to RULES (keep ids stable), add a unit test.
 *
 * Device type groups refer to the default values of the choice list
 * `deviceType`; entries added by users are not classified.
 */
import { buildCablingIndex, tracePath } from './pathTrace.js';
import { addressWarnings, cidrWarnings } from './ip.js';
import { occupiedUnits } from './rack.js';
import { feedOfPdu, suppliesOf, upsLoads } from './power.js';

export const NETWORK_DEVICE_TYPES = ['switch', 'router', 'firewall'];
export const END_DEVICE_TYPES = ['pc', 'laptop', 'printer', 'phone', 'accessPoint'];
export const NEEDS_IP_TYPES = ['server', 'switch', 'router', 'firewall', 'storage', 'ups', 'printer', 'accessPoint'];
export const SERVER_TYPES = ['server', 'storage'];
export const FIBER_CATEGORIES = ['om3', 'om4', 'os2'];
/** Devices that need a maintenance or support contract. */
export const CONTRACT_DEVICE_TYPES = ['server', 'storage', 'switch', 'router', 'firewall', 'ups', 'accessPoint'];
/** Devices whose administrative access belongs in the permission concept. */
export const ADMIN_DEVICE_TYPES = ['server', 'storage', 'switch', 'router', 'firewall'];

/** Days from `from` to `to` (both 'YYYY-MM-DD'). */
export function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}

/** True if a polymorphic record (refType/refId) concerns the device or one of its services. */
function concernsDevice(record, device, servicesOnDevice) {
  return (record.refType === 'device' && record.refId === device.id)
    || (record.refType === 'service' && servicesOnDevice.has(record.refId));
}
function servicesOn(data, deviceId) {
  return new Set((data.service ?? []).filter((x) => x.deviceId === deviceId).map((x) => x.id));
}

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
        else if (d.rackId && !d.rackPosition && d.type !== 'pdu') findings.push(finding('device', d.id, `${d.name}: HE-Position im Rack fehlt.`));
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

  {
    id: 'fiber-attenuation', area: 'technical', severity: 'hint', helpId: 'cabling',
    title: 'LWL-Verlegekabel ohne gemessene Dämpfung',
    check(data) {
      const fibers = (data.cable ?? []).filter((c) => c.kind === 'installation' && FIBER_CATEGORIES.includes(c.category));
      return {
        checked: fibers.length,
        findings: fibers.filter((c) => c.attenuationDb === null || c.attenuationDb === undefined)
          .map((c) => finding('cable', c.id, `LWL-Strecke ${c.label || '(ohne Beschriftung)'}: keine Dämpfungsmessung eingetragen.`)),
      };
    },
  },
  {
    id: 'wlan-access-point', area: 'technical', severity: 'warning', helpId: 'wlan',
    title: 'WLAN ohne Access Point oder VLAN liegt am Access Point nicht an',
    check(data, ctx) {
      const wlans = [...(data.wlan ?? [])].sort((a, b) => collator.compare(a.ssid ?? '', b.ssid ?? ''));
      const findings = [];
      for (const w of wlans) {
        const aps = (w.accessPointIds ?? []).map((id) => ctx.byId.get(id)).filter(Boolean);
        if (!aps.length) { findings.push(finding('wlan', w.id, `WLAN ${w.ssid}: kein Access Point zugeordnet.`)); continue; }
        for (const ap of aps) {
          const cabled = (data.port ?? []).filter((p) => p.ownerId === ap.id && ctx.index.cableByPort.has(p.id));
          if (!cabled.length || !w.networkId) continue;
          const networks = new Set(cabled.flatMap((p) => tracePath(ctx.index, p.id).networkIds));
          if (!networks.has(w.networkId)) findings.push(finding('wlan', w.id, `WLAN ${w.ssid}: Netz ${ctx.byId.get(w.networkId)?.name ?? ''} liegt am Switch-Port von ${ap.name} nicht an.`));
        }
      }
      return { checked: wlans.length, findings };
    },
  },

  {
    id: 'power-feed', area: 'technical', severity: 'warning', helpId: 'power',
    title: 'USV oder Steckdosenleiste ohne Einspeisung',
    check(data, ctx) {
      const list = sorted(data.device).filter((d) => d.type === 'ups' || d.type === 'pdu');
      const findings = [];
      for (const d of list) {
        if (!d.feedType) findings.push(finding('device', d.id, `${d.name}: Einspeisung nicht festgelegt.`));
        else if (d.feedType === 'ups' && !ctx.byId.get(d.feedUpsId)) findings.push(finding('device', d.id, `${d.name}: Einspeisung „USV“, aber keine USV ausgewählt.`));
      }
      return { checked: list.length, findings };
    },
  },
  {
    id: 'ups-data', area: 'technical', severity: 'hint', helpId: 'power',
    title: 'USV ohne Leistung oder Überbrückungszeit',
    check(data) {
      const list = sorted(data.device).filter((d) => d.type === 'ups');
      return {
        checked: list.length,
        findings: list.filter((d) => !d.capacityW || !d.runtimeMinutes).map((d) => finding('device', d.id, `${d.name}: Wirkleistung oder Überbrückungszeit fehlt.`)),
      };
    },
  },

  {
    id: 'device-power', area: 'technical', severity: 'warning', helpId: 'power',
    title: 'Rack-Gerät ohne Stromanschluss an einer Steckdosenleiste',
    check(data) {
      // only racks that have power strips: otherwise power is simply not documented (yet)
      const racksWithPdu = new Set((data.device ?? []).filter((d) => d.type === 'pdu' && d.rackId).map((d) => d.rackId));
      const devices = sorted(data.device).filter((d) => racksWithPdu.has(d.rackId) && !['pdu', 'ups'].includes(d.type));
      return {
        checked: devices.length,
        findings: devices.filter((d) => !suppliesOf(data, d.id).some((p) => p.pduId))
          .map((d) => finding('device', d.id, `${d.name}: kein Netzteil an einer Steckdosenleiste.`)),
      };
    },
  },
  {
    id: 'psu-redundancy', area: 'technical', severity: 'warning', helpId: 'power',
    title: 'Redundante Netzteile ohne getrennte Einspeisung',
    check(data, ctx) {
      const devices = sorted(data.device).filter((d) => suppliesOf(data, d.id).filter((p) => p.pduId).length >= 2);
      const findings = [];
      for (const d of devices) {
        const supplies = suppliesOf(data, d.id).filter((p) => p.pduId);
        if (new Set(supplies.map((p) => p.pduId)).size === 1) {
          findings.push(finding('device', d.id, `${d.name}: alle Netzteile an derselben Steckdosenleiste ${ctx.byId.get(supplies[0].pduId)?.name ?? ''} – keine Redundanz.`));
        } else if (new Set(supplies.map((p) => feedOfPdu(ctx.byId.get(p.pduId), ctx.byId).key)).size === 1) {
          findings.push(finding('device', d.id, `${d.name}: alle Netzteile hängen an derselben Einspeisung (${feedOfPdu(ctx.byId.get(supplies[0].pduId), ctx.byId).label}).`));
        }
      }
      return { checked: devices.length, findings };
    },
  },
  {
    id: 'pdu-socket', area: 'technical', severity: 'error', helpId: 'power',
    title: 'Steckplatz einer Steckdosenleiste doppelt belegt oder nicht vorhanden',
    check(data, ctx) {
      const supplies = (data.powerSupply ?? []).filter((p) => p.pduId && p.socket !== '' && p.socket !== null && p.socket !== undefined);
      const findings = [];
      const used = new Map();
      for (const p of supplies) {
        const key = `${p.pduId}|${p.socket}`;
        used.set(key, [...(used.get(key) ?? []), p]);
        const pdu = ctx.byId.get(p.pduId);
        const n = Number(p.socket);
        if (pdu?.socketCount && Number.isInteger(n) && (n < 1 || n > pdu.socketCount)) {
          findings.push(finding('device', p.deviceId, `${ctx.byId.get(p.deviceId)?.name}: Steckplatz ${p.socket} gibt es an ${pdu.name} nicht (${pdu.socketCount} Steckplätze).`));
        }
      }
      for (const list of used.values()) {
        if (list.length > 1) {
          const pdu = ctx.byId.get(list[0].pduId);
          findings.push(finding('device', list[0].deviceId, `${pdu?.name} Steckplatz ${list[0].socket} ist mehrfach belegt (${list.map((p) => `${ctx.byId.get(p.deviceId)?.name} ${p.name}`).join(', ')}).`));
        }
      }
      return { checked: supplies.length, findings };
    },
  },
  {
    id: 'ups-load', area: 'technical', severity: 'warning', helpId: 'power',
    title: 'USV zu mehr als 80 % ausgelastet',
    check(data) {
      const loads = upsLoads(data).filter((l) => l.capacityW);
      return {
        checked: loads.length,
        findings: loads.filter((l) => l.percent > 80).map((l) => finding('device', l.ups.id, `${l.ups.name}: Netzteile mit zusammen ${l.watts} W angeschlossen, das sind ${l.percent} % der Wirkleistung (${l.capacityW} W).`)),
      };
    },
  },

  // ---------- Betriebshandbuch ----------
  {
    id: 'server-backup', area: 'operations', severity: 'error', helpId: 'backups',
    title: 'Server ohne Backup-Job',
    check(data) {
      const servers = sorted(data.device).filter((d) => SERVER_TYPES.includes(d.type));
      const findings = servers.filter((d) => !(data.backupJob ?? []).some((b) => concernsDevice(b, d, servicesOn(data, d.id))))
        .map((d) => finding('device', d.id, `${d.name}: kein Backup-Job für das Gerät oder seine Dienste.`));
      return { checked: servers.length, findings };
    },
  },
  {
    id: 'backup-restore-test', area: 'operations', severity: 'error', helpId: 'backups',
    title: 'Backup ohne Restore-Test oder Test älter als 12 Monate',
    check(data, ctx) {
      const jobs = data.backupJob ?? [];
      const findings = [];
      for (const b of jobs) {
        const name = ctx.byId.get(b.refId)?.name ?? '?';
        if (!b.lastRestoreTest) findings.push(finding('backupJob', b.id, `Backup ${name}: noch kein Restore-Test.`));
        else if (daysBetween(b.lastRestoreTest, ctx.today) > 365) findings.push(finding('backupJob', b.id, `Backup ${name}: letzter Restore-Test am ${b.lastRestoreTest.split('-').reverse().join('.')} ist älter als 12 Monate.`));
      }
      return { checked: jobs.length, findings };
    },
  },
  {
    id: 'service-monitoring', area: 'operations', severity: 'warning', helpId: 'monitoring',
    title: 'Dienst ohne Monitoring-Check',
    check(data) {
      const services = sorted(data.service);
      const monitored = new Set((data.monitoringCheck ?? []).filter((m) => m.refType === 'service').map((m) => m.refId));
      return { checked: services.length, findings: services.filter((x) => !monitored.has(x.id)).map((x) => finding('service', x.id, `Dienst ${x.name}: kein Monitoring-Check.`)) };
    },
  },
  {
    id: 'service-start-order', area: 'operations', severity: 'hint', helpId: 'services',
    title: 'Startreihenfolge fehlt oder widerspricht den Abhängigkeiten',
    check(data, ctx) {
      const services = sorted(data.service);
      const findings = [];
      for (const x of services) {
        if (!x.startOrder) { findings.push(finding('service', x.id, `Dienst ${x.name}: Startreihenfolge fehlt.`)); continue; }
        for (const dep of (x.dependsOnIds ?? []).map((id) => ctx.byId.get(id)).filter(Boolean)) {
          if (dep.startOrder && dep.startOrder >= x.startOrder) findings.push(finding('service', x.id, `Dienst ${x.name} startet vor ${dep.name}, hängt aber davon ab.`));
        }
      }
      return { checked: services.length, findings };
    },
  },
  {
    id: 'runbook-steps', area: 'operations', severity: 'hint', helpId: 'runbooks',
    title: 'Runbook ohne Schritte',
    check(data) {
      const runbooks = data.runbook ?? [];
      return { checked: runbooks.length, findings: runbooks.filter((b) => !(b.steps ?? []).length).map((b) => finding('runbook', b.id, `Runbook „${b.title}“: keine Schritte.`)) };
    },
  },

  {
    id: 'vpn-monitoring', area: 'operations', severity: 'warning', helpId: 'vpn',
    title: 'VPN-Verbindung ohne Monitoring-Check',
    check(data) {
      const vpns = sorted(data.vpn);
      const monitored = new Set((data.monitoringCheck ?? []).filter((m) => m.refType === 'vpn').map((m) => m.refId));
      return { checked: vpns.length, findings: vpns.filter((v) => !monitored.has(v.id)).map((v) => finding('vpn', v.id, `VPN ${v.name}: kein Monitoring-Check.`)) };
    },
  },

  // ---------- Sicherheit und Notfall ----------
  {
    id: 'emergency-exists', area: 'security', severity: 'warning', helpId: 'emergency',
    title: 'Kein Notfallszenario erfasst',
    check(data) {
      if (!(data.device ?? []).some((d) => SERVER_TYPES.includes(d.type))) return { checked: 0, findings: [] };
      const p = data.project?.[0];
      return { checked: 1, findings: (data.emergencyScenario ?? []).length ? [] : [finding('project', p?.id, 'Es ist noch kein Notfallszenario erfasst.')] };
    },
  },
  {
    id: 'emergency-rto-rpo', area: 'security', severity: 'error', helpId: 'emergency',
    title: 'Notfallszenario ohne RTO/RPO',
    check(data) {
      const list = sorted(data.emergencyScenario);
      const missing = list.filter((e) => e.rtoMinutes === null || e.rtoMinutes === undefined || e.rpoMinutes === null || e.rpoMinutes === undefined);
      return { checked: list.length, findings: missing.map((e) => finding('emergencyScenario', e.id, `Notfallszenario ${e.name}: RTO oder RPO fehlt.`)) };
    },
  },
  {
    id: 'emergency-steps', area: 'security', severity: 'warning', helpId: 'emergency',
    title: 'Notfallszenario ohne betroffene Dienste oder Wiederanlaufschritte',
    check(data) {
      const list = sorted(data.emergencyScenario);
      const findings = [];
      for (const e of list) {
        if (!(e.serviceIds ?? []).length) findings.push(finding('emergencyScenario', e.id, `Notfallszenario ${e.name}: keine betroffenen Dienste.`));
        if (!(e.recoverySteps ?? []).length) findings.push(finding('emergencyScenario', e.id, `Notfallszenario ${e.name}: keine Wiederanlaufschritte.`));
      }
      return { checked: list.length, findings };
    },
  },
  {
    id: 'admin-permission', area: 'security', severity: 'hint', helpId: 'permissions',
    title: 'Server oder Netzwerkgerät ohne Berechtigungseintrag',
    check(data) {
      const devices = sorted(data.device).filter((d) => ADMIN_DEVICE_TYPES.includes(d.type));
      const findings = devices.filter((d) => !(data.permission ?? []).some((p) => concernsDevice(p, d, servicesOn(data, d.id))))
        .map((d) => finding('device', d.id, `${d.name}: keine Berechtigung im Berechtigungskonzept.`));
      return { checked: devices.length, findings };
    },
  },

  {
    id: 'wlan-security', area: 'security', severity: 'hint', helpId: 'wlan',
    title: 'WLAN mit schwacher oder fehlender Verschlüsselung',
    check(data) {
      const wlans = data.wlan ?? [];
      return {
        checked: wlans.length,
        findings: wlans.filter((w) => !w.security || ['wpa2Personal', 'open'].includes(w.security))
          .map((w) => finding('wlan', w.id, `WLAN ${w.ssid}: ${w.security ? 'schwache Verschlüsselung' : 'Verschlüsselung nicht angegeben'}.`)),
      };
    },
  },

  // ---------- Organisatorisches ----------
  {
    id: 'device-contract', area: 'organisation', severity: 'warning', helpId: 'contracts',
    title: 'Gerät ohne Wartungsvertrag oder Vertrag läuft in 90 Tagen ab',
    check(data, ctx) {
      const devices = sorted(data.device).filter((d) => CONTRACT_DEVICE_TYPES.includes(d.type));
      const contracts = (data.contract ?? []).filter((c) => ['maintenance', 'support'].includes(c.kind));
      const findings = [];
      for (const d of devices) {
        const covering = contracts.filter((c) => (c.deviceIds ?? []).includes(d.id));
        if (!covering.length) { findings.push(finding('device', d.id, `${d.name}: kein Wartungs- oder Supportvertrag.`)); continue; }
        const latestEnd = covering.some((c) => !c.endDate) ? null : covering.map((c) => c.endDate).sort().at(-1);
        if (latestEnd) {
          const days = daysBetween(ctx.today, latestEnd);
          if (days < 0) findings.push(finding('device', d.id, `${d.name}: Wartungsvertrag ist abgelaufen.`));
          else if (days <= 90) findings.push(finding('device', d.id, `${d.name}: Wartungsvertrag endet in ${days} Tagen.`));
        }
      }
      return { checked: devices.length, findings };
    },
  },
  {
    id: 'escalation-contact', area: 'organisation', severity: 'warning', helpId: 'contacts',
    title: 'Kein Kontakt für die erste Eskalationsstufe',
    check(data) {
      const p = data.project?.[0];
      if (!p) return { checked: 0, findings: [] };
      const ok = (data.contact ?? []).some((c) => Number(c.escalationLevel) === 1);
      return { checked: 1, findings: ok ? [] : [finding('project', p.id, 'Kein Kontakt mit Eskalationsstufe 1 (erster Ansprechpartner bei Störungen).')] };
    },
  },
  {
    id: 'contact-reachable', area: 'organisation', severity: 'hint', helpId: 'contacts',
    title: 'Kontakt ohne Telefon und E-Mail',
    check(data) {
      const contacts = sorted(data.contact);
      return { checked: contacts.length, findings: contacts.filter((c) => !c.phone && !c.email).map((c) => finding('contact', c.id, `Kontakt ${c.name}: weder Telefon noch E-Mail.`)) };
    },
  },
  {
    id: 'contract-partner', area: 'organisation', severity: 'hint', helpId: 'contracts',
    title: 'Vertrag ohne Vertragspartner oder Enddatum',
    check(data) {
      const contracts = sorted(data.contract);
      const findings = [];
      for (const c of contracts) {
        if (!c.contactId) findings.push(finding('contract', c.id, `Vertrag ${c.name}: kein Vertragspartner.`));
        if (!c.endDate) findings.push(finding('contract', c.id, `Vertrag ${c.name}: kein Enddatum.`));
      }
      return { checked: contracts.length, findings };
    },
  },

  // ---------- Abnahme und Abschluss ----------
  {
    id: 'open-item-owner', area: 'acceptance', severity: 'warning', helpId: 'open-items',
    title: 'Offener Punkt ohne Verantwortlichen oder überfällig',
    check(data, ctx) {
      const items = (data.openItem ?? []).filter((i) => i.status !== 'done');
      const findings = [];
      for (const i of items) {
        const text = String(i.description ?? '').split('\n')[0].slice(0, 60);
        if (!i.responsibleContactId) findings.push(finding('openItem', i.id, `Offener Punkt „${text}“: kein Verantwortlicher.`));
        if (i.dueDate && i.dueDate < ctx.today) findings.push(finding('openItem', i.id, `Offener Punkt „${text}“: seit ${i.dueDate.split('-').reverse().join('.')} überfällig.`));
      }
      return { checked: items.length, findings };
    },
  },
  {
    id: 'tests-exist', area: 'acceptance', severity: 'warning', helpId: 'acceptance-tests',
    title: 'Keine Abnahmetests dokumentiert',
    check(data) {
      if (!(data.service ?? []).length && !(data.device ?? []).length) return { checked: 0, findings: [] };
      const p = data.project?.[0];
      return { checked: 1, findings: (data.acceptanceTest ?? []).length ? [] : [finding('project', p?.id, 'Es sind noch keine Abnahmetests dokumentiert.')] };
    },
  },
  {
    id: 'failed-test-open-item', area: 'acceptance', severity: 'warning', helpId: 'acceptance-tests',
    title: 'Nicht bestandener Test ohne offenen Punkt',
    check(data) {
      const failed = sorted(data.acceptanceTest).filter((t) => t.result && t.result !== 'passed');
      const covered = new Set((data.openItem ?? []).filter((i) => i.refType === 'acceptanceTest').map((i) => i.refId));
      return { checked: failed.length, findings: failed.filter((t) => !covered.has(t.id)).map((t) => finding('acceptanceTest', t.id, `Test „${t.name}“ ${t.result === 'failed' ? 'nicht bestanden' : 'mit Einschränkungen'}, aber kein offener Punkt dazu.`)) };
    },
  },
  {
    id: 'service-tested', area: 'acceptance', severity: 'hint', helpId: 'acceptance-tests',
    title: 'Dienst ohne bestandenen Test',
    check(data) {
      const services = sorted(data.service);
      const passed = new Set((data.acceptanceTest ?? []).filter((t) => t.refType === 'service' && t.result === 'passed').map((t) => t.refId));
      return { checked: services.length, findings: services.filter((x) => !passed.has(x.id)).map((x) => finding('service', x.id, `Dienst ${x.name}: kein bestandener Test.`)) };
    },
  },
];

/**
 * Runs all rules.
 * @param {object} data project data grouped by store
 * @param {{today?: string}} [options] reference date 'YYYY-MM-DD' (default: today)
 * @returns {{rule: object, checked: number, findings: object[]}[]} one entry per rule
 */
export function evaluateRules(data, { today } = {}) {
  const byId = new Map();
  for (const records of Object.values(data)) for (const r of records ?? []) byId.set(r.id, r);
  const ctx = { index: buildCablingIndex(data), byId, today: today ?? new Date().toISOString().slice(0, 10) };
  return RULES.map((rule) => ({ rule, ...rule.check(data, ctx) }));
}
