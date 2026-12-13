/**
 * Builds examples/beispielprojekt.json – the fictional test case
 * "Musterfirma GmbH, Hauptsitz" (offices + server room).
 *
 *   node examples/build-example.mjs
 *
 * IDs are derived from stable keys (UUID v5 style), so re-running the
 * script keeps all ids and a re-import updates the existing project
 * instead of creating a duplicate. Extend this script (not the JSON)
 * when new areas are added.
 */
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DEFAULT_TASKS } from '../js/logic/progress.js';

const TIMESTAMP = '2026-12-11T09:00:00.000Z';

/** Stable UUID from a key, e.g. id('device:SW-CORE-01'). */
function id(key) {
  const h = createHash('sha1').update(`itplan-example:${key}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${(8 + (parseInt(h[16], 16) % 4)).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const PROJECT = id('project');
const data = {};
/** Adds a record with common fields; `key` makes the id stable. */
function add(store, key, fields) {
  const record = { id: id(`${store}:${key}`), projectId: PROJECT, note: '', createdAt: TIMESTAMP, updatedAt: TIMESTAMP, ...fields };
  (data[store] ??= []).push(record);
  return record;
}

// ---------- Project ----------
data.project = [{
  id: PROJECT, name: 'Beispielprojekt Musterfirma', status: 'implementation',
  description: 'Fiktiver Testfall: Neuaufbau der IT am Hauptsitz der Musterfirma GmbH mit Serverraum und drei Büros.',
  startDate: '2026-10-01', endDate: '2027-01-31', logo: '', headerText: 'Musterfirma GmbH',
  documentVersions: { technical: '1.2', operations: '1.0', security: '1.0', organisation: '1.1', acceptance: '0.9' },
  note: '', createdAt: TIMESTAMP, updatedAt: TIMESTAMP,
}];

// ---------- Site and rooms ----------
const site = add('site', 'HQ', { name: 'Hauptsitz', street: 'Musterstraße 1', zip: '12345', city: 'Musterstadt' });
const rooms = {};
for (const [key, name, type] of [
  ['SR', 'Serverraum 0.10', 'serverRoom'],
  ['B101', 'Büro 1.01', 'office'],
  ['B102', 'Büro 1.02', 'office'],
  ['B201', 'Büro 2.01', 'office'],
  ['B205', 'Lager 2.05', 'other'],
]) rooms[key] = add('room', key, { name, type, siteId: site.id });

// ---------- Rack ----------
const rack = add('rack', 'RK-01', { name: 'RK-01', roomId: rooms.SR.id, heightUnits: 42 });

// ---------- Devices ----------
const devices = {};
function device(name, fields) {
  devices[name] = add('device', name, {
    name, type: 'other', manufacturer: '', model: '', serialNumber: '', firmware: '',
    rackId: null, rackPosition: null, heightUnits: 1, roomId: null, workplace: '', ...fields,
  });
}
const inRack = (rackPosition, heightUnits = 1) => ({ rackId: rack.id, rackPosition, heightUnits });
device('FW-01', { type: 'firewall', manufacturer: 'Beispiel Networks', model: 'FW 500', serialNumber: 'FW5-0001', firmware: '7.4.2', ...inRack(41) });
device('SW-CORE-01', { type: 'switch', manufacturer: 'Beispiel Networks', model: 'CS 24X', serialNumber: 'CS24-1001', firmware: '10.2', ...inRack(38) });
device('SW-ACC-01', { type: 'switch', manufacturer: 'Beispiel Networks', model: 'AS 48P', serialNumber: 'AS48-2001', firmware: '10.2', ...inRack(35) });
device('SRV-01', { type: 'server', manufacturer: 'Serverbau AG', model: 'R250', serialNumber: 'SB-R250-11', firmware: 'Hypervisor 8.0', ...inRack(20, 2) });
device('SRV-02', { type: 'server', manufacturer: 'Serverbau AG', model: 'R250', serialNumber: '', firmware: 'Hypervisor 8.0', ...inRack(17, 2) });
device('NAS-01', { type: 'storage', manufacturer: 'Datenspeicher GmbH', model: 'NAS 8', serialNumber: 'DS8-777', firmware: '4.1', ...inRack(14, 2) });
device('USV-01', { type: 'ups', manufacturer: 'Strom & Co', model: 'USV 3000 RM', serialNumber: 'SC3000-5', firmware: '2.3', ...inRack(1, 3), capacityVA: 3000, capacityW: 2700, runtimeMinutes: 15, feedType: 'mains', circuit: 'UV-EG F3 (16 A)' });
// power strips mounted vertically (0 HE): A side behind the UPS, B side on the safe building supply
device('PDU-A', { type: 'pdu', manufacturer: 'Strom & Co', model: 'PDU 12x C13', serialNumber: 'SC-PDU-1001', rackId: rack.id, rackPosition: null, heightUnits: 0, socketCount: 12, feedType: 'ups', feedUpsId: devices['USV-01'].id, circuit: '' });
device('PDU-B', { type: 'pdu', manufacturer: 'Strom & Co', model: 'PDU 12x C13', serialNumber: 'SC-PDU-1002', rackId: rack.id, rackPosition: null, heightUnits: 0, socketCount: 12, feedType: 'safeMains', circuit: 'UV-EG F7 (16 A, NEA)' });
device('PC-101', { type: 'pc', manufacturer: 'Rechner KG', model: 'Office 5', serialNumber: 'RK-O5-101', roomId: rooms.B101.id, workplace: 'AP 1.01-1' });
device('PC-102', { type: 'pc', manufacturer: 'Rechner KG', model: 'Office 5', serialNumber: 'RK-O5-102', roomId: rooms.B101.id, workplace: 'AP 1.01-2' });
device('TEL-101', { type: 'phone', manufacturer: 'Telefonbau', model: 'IP 20', roomId: rooms.B101.id, workplace: 'AP 1.01-1' });
device('PC-103', { type: 'pc', manufacturer: 'Rechner KG', model: 'Office 5', serialNumber: 'RK-O5-103', roomId: rooms.B102.id, workplace: 'AP 1.02-1' });
device('DR-102', { type: 'printer', manufacturer: 'Druckwerk', model: 'Laser 400', serialNumber: 'DW-400-9', roomId: rooms.B102.id, workplace: 'Flur vor 1.02' });
device('PC-201', { type: 'pc', manufacturer: 'Rechner KG', model: 'Office 5', serialNumber: 'RK-O5-201', roomId: rooms.B201.id, workplace: 'AP 2.01-1' });
device('AP-201', { type: 'accessPoint', manufacturer: 'Beispiel Networks', model: 'WAP 6', serialNumber: 'WAP6-31', roomId: rooms.B201.id, workplace: 'Decke' });
// Lager 2.05 has no network outlet: printer connected via powerline from D-202 B
device('PL-01', { type: 'powerline', manufacturer: 'Netzstrom', model: 'PL 1200', serialNumber: 'NS-PL-0815', roomId: rooms.B201.id, workplace: 'an Dose D-202 B' });
device('PL-02', { type: 'powerline', manufacturer: 'Netzstrom', model: 'PL 1200', serialNumber: 'NS-PL-0816', roomId: rooms.B205.id, workplace: 'Steckdose neben Regal' });
device('DR-205', { type: 'printer', manufacturer: 'Druckwerk', model: 'Etikett 40', serialNumber: 'DW-E40-3', roomId: rooms.B205.id, workplace: 'Versandtisch' });

// ---------- Networks and IP addresses ----------
const networks = {};
for (const [key, name, purpose, addressRange, vlan] of [
  ['SRV', 'Server', 'Server und Speicher', '10.10.10.0/24', 10],
  ['CLI', 'Clients', 'Arbeitsplatzrechner und Drucker', '10.10.20.0/24', 20],
  ['VOIP', 'VoIP', 'IP-Telefone', '10.10.30.0/24', 30],
  ['MGMT', 'Management', 'Verwaltungszugänge von Netzwerkgeräten, USV', '10.10.99.0/24', 99],
  ['GUEST', 'Gäste', 'Gäste-WLAN, nur Internetzugang', '10.10.40.0/24', 40],
  ['VPNC', 'VPN-Clients', 'Adressen für Homeoffice-VPN', '10.10.50.0/24', null],
]) networks[key] = add('network', key, { name, purpose, addressRange, vlan });

for (const [address, net, dev, dnsName] of [
  ['10.10.99.1', 'MGMT', 'FW-01', 'fw-01.musterfirma.internal'],
  ['10.10.99.2', 'MGMT', 'SW-CORE-01', 'sw-core-01.musterfirma.internal'],
  ['10.10.99.3', 'MGMT', 'SW-ACC-01', 'sw-acc-01.musterfirma.internal'],
  ['10.10.99.10', 'MGMT', 'USV-01', 'usv-01.musterfirma.internal'],
  ['10.10.10.1', 'SRV', 'FW-01', 'gw-srv.musterfirma.internal'],
  ['10.10.10.11', 'SRV', 'SRV-01', 'srv-01.musterfirma.internal'],
  ['10.10.10.12', 'SRV', 'SRV-02', 'srv-02.musterfirma.internal'],
  ['10.10.10.20', 'SRV', 'NAS-01', 'nas-01.musterfirma.internal'],
  ['10.10.20.1', 'CLI', 'FW-01', 'gw-cli.musterfirma.internal'],
  ['10.10.20.50', 'CLI', 'DR-102', 'dr-102.musterfirma.internal'],
  ['10.10.99.20', 'MGMT', 'AP-201', 'ap-201.musterfirma.internal'],
  ['10.10.20.51', 'CLI', 'DR-205', 'dr-205.musterfirma.internal'],
  ['10.10.30.1', 'VOIP', 'FW-01', 'gw-voip.musterfirma.internal'],
]) add('ipAddress', address, { address, networkId: networks[net].id, deviceId: devices[dev].id, dnsName });

// ---------- Power supplies (stage 9) ----------
// A side PDU-A behind USV-01, B side PDU-B on the safe building supply.
// SRV-02 deliberately has both supplies on PDU-A (no redundancy → warning).
for (const [dev, psus] of Object.entries({
  'SRV-01': [['PSU 1', 400, 'PDU-A', '1'], ['PSU 2', 400, 'PDU-B', '1']],
  'SRV-02': [['PSU 1', 400, 'PDU-A', '2'], ['PSU 2', 400, 'PDU-A', '3']],
  'NAS-01': [['PSU 1', 150, 'PDU-A', '4'], ['PSU 2', 150, 'PDU-B', '2']],
  'SW-CORE-01': [['PSU 1', 120, 'PDU-A', '5'], ['PSU 2', 120, 'PDU-B', '3']],
  'SW-ACC-01': [['PSU 1', 370, 'PDU-A', '6'], ['PSU 2', 370, 'PDU-B', '4']],
  'FW-01': [['PSU 1', 60, 'PDU-A', '7']],
})) {
  for (const [name, wattage, pdu, socket] of psus) {
    add('powerSupply', `${dev}:${name}`, { deviceId: devices[dev].id, name, wattage, pduId: devices[pdu].id, socket });
  }
}

// ---------- Patch panels and outlets ----------
const patchPanels = {};
patchPanels['PF-01'] = add('patchPanel', 'PF-01', { name: 'PF-01', rackId: rack.id, rackPosition: 37, heightUnits: 1, note: 'Etage 1' });
patchPanels['PF-02'] = add('patchPanel', 'PF-02', { name: 'PF-02', rackId: rack.id, rackPosition: 36, heightUnits: 1, note: 'Etage 2' });

const outlets = {};
for (const [name, room] of [['D-101', 'B101'], ['D-102', 'B101'], ['D-103', 'B102'], ['D-104', 'B102'], ['D-201', 'B201'], ['D-202', 'B201']]) {
  outlets[name] = add('outlet', name, { name, roomId: rooms[room].id });
}

// ---------- Ports ----------
/** ports[ownerName][portName] → port record; passive: portName = "<connector>:front|back". */
const ports = {};
function devicePort(dev, number, fields = {}) {
  const p = add('port', `${dev}:${number}`, {
    ownerType: 'device', ownerId: devices[dev].id, number, connector: '', side: null, type: 'rj45', speed: '1 GbE',
    coupledPortId: null, networkId: null, taggedNetworkIds: [], markedFree: false, ...fields,
  });
  (ports[dev] ??= {})[number] = p;
  return p;
}
function passivePorts(ownerType, owner, connectors) {
  for (const connector of connectors) {
    const front = add('port', `${owner.name}:${connector}:front`, { ownerType, ownerId: owner.id, connector, number: '', side: 'front', type: 'rj45', speed: '', networkId: null, taggedNetworkIds: [], markedFree: false });
    const back = add('port', `${owner.name}:${connector}:back`, { ownerType, ownerId: owner.id, connector, number: '', side: 'back', type: 'rj45', speed: '', networkId: null, taggedNetworkIds: [], markedFree: false });
    front.coupledPortId = back.id;
    back.coupledPortId = front.id;
    (ports[owner.name] ??= {})[`${connector}:front`] = front;
    ports[owner.name][`${connector}:back`] = back;
  }
}
for (const pf of Object.values(patchPanels)) passivePorts('patchPanel', pf, Array.from({ length: 24 }, (_, i) => String(i + 1)));
for (const o of Object.values(outlets)) passivePorts('outlet', o, ['A', 'B']);

const net = (key) => networks[key].id;
// Access switch: 48 ports, clients by default; port 2 phone (VoIP), 9 access point, 48 uplink
for (let i = 1; i <= 48; i += 1) {
  const number = `Gi1/0/${i}`;
  const fields = { networkId: net('CLI'), markedFree: i >= 13 && i <= 47 };
  if (i === 2) fields.networkId = net('VOIP');
  if (i === 9) Object.assign(fields, { networkId: net('MGMT'), taggedNetworkIds: [net('CLI'), net('VOIP'), net('GUEST')] });
  if (i === 48) Object.assign(fields, { networkId: net('MGMT'), taggedNetworkIds: [net('CLI'), net('VOIP')], type: 'sfp', speed: '10 GbE', markedFree: false });
  devicePort('SW-ACC-01', number, fields);
}
// Core switch: 24 ports 10 GbE; servers, UPS, firewall and uplink
for (let i = 1; i <= 24; i += 1) {
  const fields = { type: 'sfpPlus', speed: '10 GbE', networkId: i <= 8 ? net('SRV') : null, markedFree: i >= 9 && i <= 22 };
  if (i === 8) Object.assign(fields, { networkId: net('MGMT'), type: 'rj45', speed: '1 GbE' });
  if (i === 23) Object.assign(fields, { networkId: net('MGMT'), taggedNetworkIds: [net('SRV'), net('CLI'), net('VOIP')] });
  if (i === 24) Object.assign(fields, { networkId: net('MGMT'), taggedNetworkIds: [net('CLI'), net('VOIP')] });
  devicePort('SW-CORE-01', `Te1/0/${i}`, fields);
}
for (let i = 1; i <= 8; i += 1) devicePort('FW-01', `port${i}`, i === 8 ? { note: 'WAN – Internetanschluss des Providers' } : {});
for (const dev of ['SRV-01', 'SRV-02', 'NAS-01']) for (const n of ['eth0', 'eth1']) devicePort(dev, n, { type: 'sfpPlus', speed: '10 GbE' });
devicePort('USV-01', 'mgmt');
const MACS = { 'PC-101': '00:1A:2B:10:01:01', 'DR-102': '00:1A:2B:20:01:02', 'AP-201': '00:1A:2B:30:02:01', 'DR-205': '00:1A:2B:20:02:05' };
for (const dev of ['PC-101', 'PC-102', 'PC-103', 'DR-102', 'PC-201', 'AP-201', 'DR-205']) devicePort(dev, 'eth0', { macAddress: MACS[dev] ?? '' });
ports['SRV-01'].eth0.macAddress = '00:1A:2B:00:00:11';
// powerline adapters: LAN and power-line side are coupled (pass-through)
for (const pl of ['PL-01', 'PL-02']) {
  const lan = devicePort(pl, 'LAN');
  const power = devicePort(pl, 'Stromnetz', { type: 'powerline', speed: '1200 Mbit/s (brutto)' });
  lan.coupledPortId = power.id;
  power.coupledPortId = lan.id;
}
devicePort('TEL-101', 'LAN');

// ---------- Cables ----------
function cable(a, b, kind, fields = {}) {
  return add('cable', `${a.id}|${b.id}`, { portAId: a.id, portBId: b.id, kind, category: 'cat6a', color: 'grey', lengthM: null, label: '', ...fields });
}
// Installation cables: outlet back side ↔ patch panel back side
const install = [
  ['D-101', 'A', 'PF-01', 1], ['D-101', 'B', 'PF-01', 2], ['D-102', 'A', 'PF-01', 3], ['D-102', 'B', 'PF-01', 4],
  ['D-103', 'A', 'PF-01', 5], ['D-103', 'B', 'PF-01', 6], ['D-104', 'A', 'PF-01', 7], ['D-104', 'B', 'PF-01', 8],
  ['D-201', 'A', 'PF-02', 1], ['D-201', 'B', 'PF-02', 2], ['D-202', 'A', 'PF-02', 3], ['D-202', 'B', 'PF-02', 4],
];
for (const [outlet, conn, pf, n] of install) {
  cable(ports[outlet][`${conn}:back`], ports[pf][`${n}:back`], 'installation', { color: 'white', category: 'cat7', lengthM: pf === 'PF-01' ? 28 : 41, label: `${outlet}${conn}` });
}
// Patch cables: patch panel front ↔ access switch. PF-01 port 7 (D-104 A, printer) is deliberately NOT patched.
for (const [pf, n, sw, color] of [
  ['PF-01', 1, 1, 'blue'], ['PF-01', 2, 2, 'green'], ['PF-01', 3, 3, 'blue'], ['PF-01', 5, 5, 'blue'],
  ['PF-02', 1, 9, 'yellow'], ['PF-02', 3, 11, 'blue'], ['PF-02', 4, 12, 'blue'],
]) cable(ports[pf][`${n}:front`], ports['SW-ACC-01'][`Gi1/0/${sw}`], 'patch', { color, lengthM: 1 });
// Connection cables: end device ↔ outlet front side
for (const [dev, port, outlet, conn] of [
  ['PC-101', 'eth0', 'D-101', 'A'], ['TEL-101', 'LAN', 'D-101', 'B'], ['PC-102', 'eth0', 'D-102', 'A'],
  ['PC-103', 'eth0', 'D-103', 'A'], ['DR-102', 'eth0', 'D-104', 'A'], ['AP-201', 'eth0', 'D-201', 'A'], ['PC-201', 'eth0', 'D-202', 'A'],
  ['PL-01', 'LAN', 'D-202', 'B'],
]) cable(ports[dev][port], ports[outlet][`${conn}:front`], 'connection', { category: 'cat6', lengthM: 3 });
// Server room: direct patch cables to the core switch, uplinks
const core = (n) => ports['SW-CORE-01'][`Te1/0/${n}`];
for (const [dev, port, n] of [['SRV-01', 'eth0', 1], ['SRV-01', 'eth1', 2], ['SRV-02', 'eth0', 3], ['SRV-02', 'eth1', 4], ['NAS-01', 'eth0', 5], ['NAS-01', 'eth1', 6]]) {
  cable(ports[dev][port], core(n), 'patch', { category: 'os2', color: 'grey', lengthM: 2, label: `${dev} ${port}` });
}
cable(ports['USV-01'].mgmt, core(8), 'patch', { color: 'grey', lengthM: 3 });
cable(ports['FW-01'].port1, core(23), 'patch', { color: 'red', lengthM: 1, label: 'FW-Trunk' });
cable(ports['SW-ACC-01']['Gi1/0/48'], core(24), 'patch', { category: 'os2', color: 'yellow', lengthM: 1, label: 'Uplink ACC-01', fibers: 'Faser 1/2', attenuationDb: 0.4 });
// powerline: adapter to adapter over the power line, then the printer
cable(ports['PL-01'].Stromnetz, ports['PL-02'].Stromnetz, 'powerline', { category: null, color: null, lengthM: 25, label: 'Stromkreis 2.3' });
cable(ports['PL-02'].LAN, ports['DR-205'].eth0, 'connection', { category: 'cat6', lengthM: 2 });

// ---------- Operations: services, backups, monitoring, runbooks ----------
const services = {};
function service(key, name, dev, startOrder, dependsOn, description) {
  services[key] = add('service', key, { name, deviceId: devices[dev].id, startOrder, dependsOnIds: dependsOn.map((k) => services[k].id), description });
}
service('AD', 'Active Directory / DNS', 'SRV-01', 1, [], 'Anmeldung, Benutzerverwaltung und Namensauflösung für alle Arbeitsplätze.');
service('DHCP', 'DHCP', 'SRV-01', 2, ['AD'], 'Vergibt Adressen im Netz Clients und VoIP.');
service('FILE', 'Dateiserver', 'SRV-02', 3, ['AD'], 'Abteilungslaufwerke und Benutzerprofile.');
service('ERP', 'Warenwirtschaft', 'SRV-02', 4, ['AD', 'FILE'], 'Warenwirtschaft mit Datenbank, Zugriff aus allen Büros.');
const ref = (type, key) => ({ refType: type, refId: (type === 'device' ? devices : services)[key].id });
add('backupJob', 'SRV-01', { ...ref('device', 'SRV-01'), target: 'NAS-01, Kopie in Cloud-Speicher', schedule: 'täglich 22:00', retention: '30 Tage, 12 Monatssicherungen', lastRestoreTest: '2026-11-15' });
add('backupJob', 'FILE', { ...ref('service', 'FILE'), target: 'NAS-01, Kopie in Cloud-Speicher', schedule: 'täglich 22:30', retention: '30 Tage, 12 Monatssicherungen', lastRestoreTest: '2025-06-02', note: 'Restore-Test steht aus (Termin mit Fachabteilung).' });
add('backupJob', 'ERP', { ...ref('service', 'ERP'), target: 'NAS-01', schedule: 'stündlich Transaktionslog, täglich Vollsicherung', retention: '14 Tage', lastRestoreTest: '2026-10-20' });
add('backupJob', 'NAS-01', { ...ref('device', 'NAS-01'), target: 'Cloud-Speicher (verschlüsselt)', schedule: 'täglich 02:00', retention: '90 Tage', lastRestoreTest: '2026-09-30' });
for (const [key, type, target, subject, threshold, alertPath] of [
  ['AD-ping', 'service', 'AD', 'Dienst und Anmeldung erreichbar', 'kritisch bei Ausfall > 2 min', 'E-Mail an IT, SMS an Bereitschaft'],
  ['FILE-disk', 'service', 'FILE', 'freier Speicher Datenlaufwerk', 'Warnung < 20 %, kritisch < 10 %', 'E-Mail an IT'],
  ['ERP-db', 'service', 'ERP', 'Datenbankdienst und Antwortzeit', 'Warnung > 2 s, kritisch bei Ausfall', 'E-Mail an IT, SMS an Bereitschaft'],
  ['USV', 'device', 'USV-01', 'Netzbetrieb und Batteriezustand', 'sofort bei Batteriebetrieb', 'SMS an Bereitschaft'],
  ['SW-CORE', 'device', 'SW-CORE-01', 'Erreichbarkeit (Ping) und Port-Status Uplinks', 'kritisch bei Ausfall', 'E-Mail an IT'],
]) add('monitoringCheck', key, { ...ref(type, target), subject, threshold, alertPath });
add('runbook', 'restart-file', { ...ref('service', 'FILE'), title: 'Neustart Dateiserver', occasion: 'monatliche Updates, Störung „Netzlaufwerk reagiert nicht“',
  steps: ['Nutzer 15 Minuten vorher per E-Mail informieren', 'Offene Dateien in der Freigabeverwaltung prüfen', 'Updates installieren und Server neu starten', 'Freigaben von einem Client aus öffnen', 'Monitoring auf grün prüfen'] });
add('runbook', 'new-user', { ...ref('service', 'AD'), title: 'Neuen Benutzer anlegen', occasion: 'Neueinstellung',
  steps: ['Benutzer in der richtigen Abteilungs-OU anlegen', 'Gruppen gemäß Rollenvorlage zuweisen', 'Postfach und Laufwerke prüfen', 'Startpasswort persönlich übergeben'] });

// ---------- Security: permissions and emergency scenarios ----------
for (const [key, role, account, type, target, scope] of [
  ['dom-admin', 'Domänen-Admin', 'adm-beispiel', 'service', 'AD', 'Vollzugriff'],
  ['net-core', 'Netzwerk-Admin', 'netadmin', 'device', 'SW-CORE-01', 'Konfiguration'],
  ['net-acc', 'Netzwerk-Admin', 'netadmin', 'device', 'SW-ACC-01', 'Konfiguration'],
  ['net-fw', 'Firewall-Admin', 'fwadmin', 'device', 'FW-01', 'Regelwerk und Updates'],
  ['backup', 'Backup-Operator', 'svc-backup', 'device', 'NAS-01', 'Sichern und Wiederherstellen'],
  ['erp', 'Anwendungsbetreuer', 'erp-admin', 'service', 'ERP', 'Anwendungsverwaltung, keine Serverrechte'],
]) add('permission', key, { ...ref(type, target), role, account, scope, vaultLocation: `Tresor „IT-Admin“ › ${role}` });
add('emergencyScenario', 'serverroom', {
  name: 'Ausfall Serverraum', trigger: 'Brand- oder Wassermelder im Serverraum, alle Server unerreichbar. Ausgerufen durch IT-Leitung.',
  serviceIds: Object.values(services).map((x) => x.id), rtoMinutes: 2880, rpoMinutes: 1440,
  recoverySteps: ['Notfallteam gemäß Eskalationsliste informieren', 'Ersatzhardware beim Systemhaus abrufen', 'Active Directory aus Cloud-Kopie wiederherstellen', 'DHCP und Dateiserver wiederherstellen', 'Warenwirtschaft wiederherstellen und mit Fachabteilung prüfen'],
});
add('emergencyScenario', 'ransomware', {
  name: 'Ransomware-Befall', trigger: 'Verschlüsselte Dateien oder Erpressernachricht auf Clients oder Servern.',
  serviceIds: [services.FILE.id, services.ERP.id], rtoMinutes: 1440, rpoMinutes: 1440,
  recoverySteps: ['Betroffene Systeme vom Netz trennen (nicht ausschalten)', 'IT-Leitung und Geschäftsführung informieren', 'Infektionsweg ermitteln, Zugangsdaten ändern', 'Saubere Sicherung bestimmen und wiederherstellen'],
});

// ---------- Organisation: contacts, contracts, SLAs ----------
const contacts = {};
for (const [key, name, company, role, phone, email, escalationLevel] of [
  ['hotline', 'IT-Hotline', 'Systemhaus Beispiel GmbH', 'Störungsannahme', '0123 456-0', 'hotline@systemhaus.example', 1],
  ['lead', 'Erika Beispiel', 'Musterfirma GmbH', 'IT-Leitung', '0123 789-11', 'e.beispiel@musterfirma.example', 2],
  ['vendor', 'Herstellersupport', 'Beispiel Networks', 'Hersteller-Hotline', '0800 000 111', '', null],
  ['isp', 'Provider-Störungsstelle', 'Netzanbieter AG', 'Internetanschluss', '0800 222 333', '', 1],
]) contacts[key] = add('contact', key, { name, company, role, phone, email, escalationLevel });
const dev = (...names) => names.map((n) => devices[n].id);
add('contract', 'net', { name: 'Wartung Netzwerk 2026-114', kind: 'maintenance', contactId: contacts.hotline.id, startDate: '2026-10-01', endDate: '2029-09-30', term: '36 Monate, Kündigung 3 Monate zum Ende', deviceIds: dev('FW-01', 'SW-CORE-01', 'SW-ACC-01', 'AP-201') });
add('contract', 'server', { name: 'Serverwartung 2024-031', kind: 'maintenance', contactId: contacts.hotline.id, startDate: '2024-02-01', endDate: '2027-01-31', term: '36 Monate, Verlängerung angefragt', deviceIds: dev('SRV-01', 'SRV-02', 'NAS-01') });
add('contract', 'firmware', { name: 'Herstellersupport Switches', kind: 'support', contactId: contacts.vendor.id, startDate: '2026-10-01', endDate: '2031-09-30', term: '5 Jahre', deviceIds: dev('SW-CORE-01', 'SW-ACC-01') });
add('sla', 'FILE', { serviceId: services.FILE.id, availabilityPercent: 99.5, responseTime: '4 Stunden', serviceTime: 'Mo–Fr 8–18 Uhr' });
add('sla', 'ERP', { serviceId: services.ERP.id, availabilityPercent: 99, responseTime: '8 Stunden', serviceTime: 'Mo–Fr 8–18 Uhr' });

// ---------- WLANs and VPN connections ----------
add('wlan', 'staff', { ssid: 'Musterfirma', networkId: networks.CLI.id, security: 'wpa3Enterprise', band: 'dual', accessPointIds: dev('AP-201'), hidden: false, vaultLocation: 'Zertifikate über Active Directory (802.1X)' });
add('wlan', 'guest', { ssid: 'Musterfirma-Gast', networkId: networks.GUEST.id, security: 'wpa3Personal', band: 'dual', accessPointIds: dev('AP-201'), hidden: false, vaultLocation: 'Tresor „IT-Admin“ › WLAN Gast' });
const vpnNorth = add('vpn', 'north', { name: 'VPN Außenstelle Nord', kind: 'siteToSite', deviceId: devices['FW-01'].id, remoteEndpoint: 'vpn.nord.musterfirma.example',
  remoteNetworks: '10.20.0.0/16', localNetworkIds: [networks.SRV.id, networks.CLI.id], clientNetworkId: null, protocol: 'ipsec', authentication: 'Zertifikate (CA der Musterfirma)', contactId: contacts.hotline.id });
add('vpn', 'homeoffice', { name: 'Homeoffice-VPN', kind: 'clientAccess', deviceId: devices['FW-01'].id, remoteEndpoint: '', remoteNetworks: '',
  localNetworkIds: [networks.SRV.id], clientNetworkId: networks.VPNC.id, protocol: 'wireguard', authentication: 'Gerätezertifikat + MFA', contactId: null });
add('monitoringCheck', 'vpn-north', { refType: 'vpn', refId: vpnNorth.id, subject: 'Tunnelstatus', threshold: 'kritisch, wenn Tunnel > 5 min down', alertPath: 'E-Mail an IT, SMS an Bereitschaft' });
add('permission', 'vpn-users', { refType: 'vpn', refId: vpnNorth.id, role: 'VPN-Administrator', account: 'fwadmin', scope: 'Tunnelkonfiguration', vaultLocation: 'Tresor „IT-Admin“ › Firewall' });

// ---------- Acceptance: tests and open items ----------
const tests = {};
for (const [key, name, kind, type, target, date, result, evidence, note] of [
  ['fw-failover', 'Failover Internetanschluss', 'failover', 'device', 'FW-01', '2026-12-05', 'passed', 'Protokoll Test-01.pdf', ''],
  ['core-uplink', 'Ausfall Uplink Access-Switch', 'failover', 'device', 'SW-ACC-01', '2026-12-05', 'passed', 'Protokoll Test-02.pdf', ''],
  ['ad-login', 'Anmeldung an allen Arbeitsplätzen', 'function', 'service', 'AD', '2026-12-07', 'passed', 'Checkliste Arbeitsplätze', ''],
  ['file-restore', 'Restore Dateiserver', 'restore', 'service', 'FILE', '2026-12-08', 'limited', 'Protokoll Test-04.pdf', 'Wiederherstellung dauerte 5 Stunden statt der geplanten 2 Stunden.'],
  ['erp-load', 'Lasttest Warenwirtschaft', 'load', 'service', 'ERP', '2026-12-09', 'passed', 'Messprotokoll 50 parallele Nutzer', ''],
  ['usv-test', 'USV-Abschalttest', 'failover', 'device', 'USV-01', '2026-12-10', 'failed', 'Protokoll Test-06.pdf', 'Server fahren nicht automatisch herunter, Abschaltsignal kommt nicht an.'],
]) tests[key] = add('acceptanceTest', key, { name, kind, ...ref(type, target), date, result, evidence, note });
add('openItem', 'restore-time', { description: 'Restore-Zeit Dateiserver auf unter 2 Stunden bringen (zweite NAS-Freigabe nutzen).', refType: 'acceptanceTest', refId: tests['file-restore'].id, responsibleContactId: contacts.hotline.id, dueDate: '2027-01-15', status: 'inProgress' });
add('openItem', 'labels', { description: 'Beschriftung der Patchkabel im Rack RK-01 nachholen.', refType: 'rack', refId: rack.id, responsibleContactId: contacts.hotline.id, dueDate: '2026-12-01', status: 'open' });
add('openItem', 'usv', { description: 'USV-Abschaltung der Server einrichten und erneut testen.', refType: 'acceptanceTest', refId: tests['usv-test'].id, responsibleContactId: null, dueDate: '2027-01-10', status: 'open' });
add('openItem', 'ip-plan', { description: 'IP-Plan mit dem Betrieb abgestimmt und Reservierungen ergänzt.', refType: 'network', refId: networks.MGMT.id, responsibleContactId: contacts.lead.id, dueDate: '2026-11-30', status: 'done' });

// ---------- Progress: checklist and an accepted finding ----------
const doneTasks = {
  'Beschriftung vor Ort mit der Dokumentation abgeglichen': '2026-12-02',
  'Zugangsdaten im Passwortsafe hinterlegt': '2026-11-20',
};
for (const t of DEFAULT_TASKS) {
  const doneAt = doneTasks[t.description] ?? '';
  add('task', t.description, { area: t.area, description: t.description, status: doneAt ? 'done' : 'open', doneAt, predefined: true });
}
add('task', 'own:wlan', { area: 'acceptance', description: 'WLAN-Ausleuchtung in Etage 2 gemessen', status: 'inProgress', doneAt: '', predefined: false });
add('findingAcceptance', 'TEL-101:serial', {
  ruleId: 'device-serial', refType: 'device', refId: devices['TEL-101'].id,
  reason: 'Leasing-Telefon des Providers, Seriennummer wird dort geführt.',
});

// ---------- Write file ----------
const file = {
  format: 'itplan', schemaVersion: 1, exportedAt: TIMESTAMP, scope: 'project', choiceLists: [],
  data,
};
const target = fileURLToPath(new URL('./beispielprojekt.json', import.meta.url));
writeFileSync(target, JSON.stringify(file, null, 2) + '\n');
console.log(`written ${target}`);
