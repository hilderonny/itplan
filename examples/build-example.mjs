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
device('USV-01', { type: 'ups', manufacturer: 'Strom & Co', model: 'USV 3000 RM', serialNumber: 'SC3000-5', firmware: '2.3', ...inRack(1, 3) });
device('PC-101', { type: 'pc', manufacturer: 'Rechner KG', model: 'Office 5', serialNumber: 'RK-O5-101', roomId: rooms.B101.id, workplace: 'AP 1.01-1' });
device('PC-102', { type: 'pc', manufacturer: 'Rechner KG', model: 'Office 5', serialNumber: 'RK-O5-102', roomId: rooms.B101.id, workplace: 'AP 1.01-2' });
device('TEL-101', { type: 'phone', manufacturer: 'Telefonbau', model: 'IP 20', roomId: rooms.B101.id, workplace: 'AP 1.01-1' });
device('PC-103', { type: 'pc', manufacturer: 'Rechner KG', model: 'Office 5', serialNumber: 'RK-O5-103', roomId: rooms.B102.id, workplace: 'AP 1.02-1' });
device('DR-102', { type: 'printer', manufacturer: 'Druckwerk', model: 'Laser 400', serialNumber: 'DW-400-9', roomId: rooms.B102.id, workplace: 'Flur vor 1.02' });
device('PC-201', { type: 'pc', manufacturer: 'Rechner KG', model: 'Office 5', serialNumber: 'RK-O5-201', roomId: rooms.B201.id, workplace: 'AP 2.01-1' });
device('AP-201', { type: 'accessPoint', manufacturer: 'Beispiel Networks', model: 'WAP 6', serialNumber: 'WAP6-31', roomId: rooms.B201.id, workplace: 'Decke' });

// ---------- Networks and IP addresses ----------
const networks = {};
for (const [key, name, purpose, addressRange, vlan] of [
  ['SRV', 'Server', 'Server und Speicher', '10.10.10.0/24', 10],
  ['CLI', 'Clients', 'Arbeitsplatzrechner und Drucker', '10.10.20.0/24', 20],
  ['VOIP', 'VoIP', 'IP-Telefone', '10.10.30.0/24', 30],
  ['MGMT', 'Management', 'Verwaltungszugänge von Netzwerkgeräten, USV', '10.10.99.0/24', 99],
]) networks[key] = add('network', key, { name, purpose, addressRange, vlan });

for (const [address, net, dev, dnsName] of [
  ['10.10.99.1', 'MGMT', 'FW-01', 'fw-01.muster.local'],
  ['10.10.99.2', 'MGMT', 'SW-CORE-01', 'sw-core-01.muster.local'],
  ['10.10.99.3', 'MGMT', 'SW-ACC-01', 'sw-acc-01.muster.local'],
  ['10.10.99.10', 'MGMT', 'USV-01', 'usv-01.muster.local'],
  ['10.10.10.1', 'SRV', 'FW-01', 'gw-srv.muster.local'],
  ['10.10.10.11', 'SRV', 'SRV-01', 'srv-01.muster.local'],
  ['10.10.10.12', 'SRV', 'SRV-02', 'srv-02.muster.local'],
  ['10.10.10.20', 'SRV', 'NAS-01', 'nas-01.muster.local'],
  ['10.10.20.1', 'CLI', 'FW-01', 'gw-cli.muster.local'],
  ['10.10.20.50', 'CLI', 'DR-102', 'dr-102.muster.local'],
  ['10.10.99.20', 'MGMT', 'AP-201', 'ap-201.muster.local'],
  ['10.10.30.1', 'VOIP', 'FW-01', 'gw-voip.muster.local'],
]) add('ipAddress', address, { address, networkId: networks[net].id, deviceId: devices[dev].id, dnsName });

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
  const fields = { networkId: net('CLI'), markedFree: i >= 12 && i <= 47 };
  if (i === 2) fields.networkId = net('VOIP');
  if (i === 9) Object.assign(fields, { networkId: net('MGMT'), taggedNetworkIds: [net('CLI'), net('VOIP')] });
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
for (const dev of ['PC-101', 'PC-102', 'PC-103', 'DR-102', 'PC-201', 'AP-201']) devicePort(dev, 'eth0');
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
  ['PF-02', 1, 9, 'yellow'], ['PF-02', 3, 11, 'blue'],
]) cable(ports[pf][`${n}:front`], ports['SW-ACC-01'][`Gi1/0/${sw}`], 'patch', { color, lengthM: 1 });
// Connection cables: end device ↔ outlet front side
for (const [dev, port, outlet, conn] of [
  ['PC-101', 'eth0', 'D-101', 'A'], ['TEL-101', 'LAN', 'D-101', 'B'], ['PC-102', 'eth0', 'D-102', 'A'],
  ['PC-103', 'eth0', 'D-103', 'A'], ['DR-102', 'eth0', 'D-104', 'A'], ['AP-201', 'eth0', 'D-201', 'A'], ['PC-201', 'eth0', 'D-202', 'A'],
]) cable(ports[dev][port], ports[outlet][`${conn}:front`], 'connection', { category: 'cat6', lengthM: 3 });
// Server room: direct patch cables to the core switch, uplinks
const core = (n) => ports['SW-CORE-01'][`Te1/0/${n}`];
for (const [dev, port, n] of [['SRV-01', 'eth0', 1], ['SRV-01', 'eth1', 2], ['SRV-02', 'eth0', 3], ['SRV-02', 'eth1', 4], ['NAS-01', 'eth0', 5], ['NAS-01', 'eth1', 6]]) {
  cable(ports[dev][port], core(n), 'patch', { category: 'os2', color: 'grey', lengthM: 2, label: `${dev} ${port}` });
}
cable(ports['USV-01'].mgmt, core(8), 'patch', { color: 'grey', lengthM: 3 });
cable(ports['FW-01'].port1, core(23), 'patch', { color: 'red', lengthM: 1, label: 'FW-Trunk' });
cable(ports['SW-ACC-01']['Gi1/0/48'], core(24), 'patch', { category: 'os2', color: 'yellow', lengthM: 1, label: 'Uplink ACC-01' });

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
