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
  ['10.10.30.1', 'VOIP', 'FW-01', 'gw-voip.muster.local'],
]) add('ipAddress', address, { address, networkId: networks[net].id, deviceId: devices[dev].id, dnsName });

// ---------- Write file ----------
const file = {
  format: 'itplan', schemaVersion: 1, exportedAt: TIMESTAMP, scope: 'project', choiceLists: [],
  data,
};
const target = fileURLToPath(new URL('./beispielprojekt.json', import.meta.url));
writeFileSync(target, JSON.stringify(file, null, 2) + '\n');
console.log(`written ${target}`);
