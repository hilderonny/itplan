/**
 * Unit tests for pure logic modules (no browser needed):
 *
 *   node tests/unit.mjs
 *
 * Only modules without Vue/IndexedDB imports can be tested here
 * (js/logic/*, js/data/integrity.js, js/data/schema.js).
 */
import assert from 'node:assert/strict';
import { parseIPv4, formatIPv4, parseCidr, isInCidr, cidrWarnings, addressWarnings } from '../js/logic/ip.js';
import { occupiedUnits, rackOccupancy, placementWarnings } from '../js/logic/rack.js';
import { planDeletion, clearedRecords } from '../js/data/integrity.js';
import { expandRange, portNumbers, parseConnectors } from '../js/logic/bulk.js';
import { normalizeMac } from '../js/logic/mac.js';
import { toCsv } from '../js/logic/csv.js';
import { upsLoads, outageStatus } from '../js/logic/power.js';
import { createZip, crc32 } from '../js/logic/zip.js';
import { buildNetboxExport, slugify } from '../js/export/netbox.js';
import { buildTableExport } from '../js/export/tables.js';
import { readFileSync } from 'node:fs';
import { ENTITIES, AREAS as ENTITY_AREAS } from '../js/model/entities.js';
import { searchProject } from '../js/model/search.js';
import { RULES, evaluateRules } from '../js/logic/rules.js';
import { computeProgress, AREAS, DEFAULT_TASKS } from '../js/logic/progress.js';
import { PAGES, getHelp, searchHelp } from '../js/help/index.js';
import { esc, table } from '../js/documents/blocks.js';
import { rackSvg } from '../js/documents/rackSvg.js';
import { buildTechnicalDocument, scopeToSite, compactRanges } from '../js/documents/technical.js';
import { buildOperationsManual } from '../js/documents/operations.js';
import { buildSecurityDocument } from '../js/documents/security.js';
import { buildOrganisationDocument } from '../js/documents/organisation.js';
import { dependencyLevels, dependencyGraphSvg } from '../js/documents/dependencyGraph.js';
import { formatMinutes, documentVersion, DOCUMENT_LIST } from '../js/documents/common.js';
import { buildAcceptanceDocument } from '../js/documents/acceptance.js';
import { networkTopology, networkDiagramSvg } from '../js/documents/networkDiagram.js';
import * as serverDb from '../server/database.js';
import * as records from '../server/records.js';
import * as auth from '../server/auth.js';
import { DEFAULT_CHOICE_LISTS } from '../js/data/schema.js';
import { uuid } from '../js/util/uuid.js';
import { formatDateTime } from '../js/documents/blocks.js';
import { buildCablingIndex, tracePath, reversePath, portLabel, endsAtPassive } from '../js/logic/pathTrace.js';

let failures = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`✔ ${name}`);
  } catch (err) {
    failures += 1;
    console.log(`✘ ${name}\n  ${err.message}`);
  }
}

// ---------- ip.js ----------
test('parseIPv4 / formatIPv4', () => {
  assert.equal(parseIPv4('10.0.0.1'), 167772161);
  assert.equal(parseIPv4('256.0.0.1'), null);
  assert.equal(parseIPv4('10.0.0'), null);
  assert.equal(parseIPv4('a.b.c.d'), null);
  assert.equal(formatIPv4(167772161), '10.0.0.1');
});
test('parseCidr', () => {
  const r = parseCidr('192.168.1.0/24');
  assert.equal(formatIPv4(r.network), '192.168.1.0');
  assert.equal(formatIPv4(r.broadcast), '192.168.1.255');
  assert.equal(parseCidr('10.0.0.0/33'), null);
  assert.equal(parseCidr('10.0.0.0'), null);
});
test('isInCidr', () => {
  assert.ok(isInCidr('10.10.20.5', '10.10.20.0/24'));
  assert.ok(!isInCidr('10.10.21.5', '10.10.20.0/24'));
});
test('cidrWarnings', () => {
  assert.deepEqual(cidrWarnings('10.0.0.0/24'), []);
  assert.equal(cidrWarnings('10.0.0.5/24').length, 1);
  assert.equal(cidrWarnings('quatsch').length, 1);
});
test('addressWarnings', () => {
  assert.deepEqual(addressWarnings('10.0.0.5', '10.0.0.0/24'), []);
  assert.match(addressWarnings('10.0.1.5', '10.0.0.0/24')[0], /nicht im Adressbereich/);
  assert.match(addressWarnings('10.0.0.0', '10.0.0.0/24')[0], /Netzadresse/);
  assert.match(addressWarnings('10.0.0.255', '10.0.0.0/24')[0], /Broadcast/);
  assert.deepEqual(addressWarnings('fe80::1', '10.0.0.0/24'), []);
});

// ---------- rack.js ----------
test('occupiedUnits', () => {
  assert.deepEqual(occupiedUnits({ rackPosition: 5, heightUnits: 2 }), [5, 6]);
  assert.deepEqual(occupiedUnits({ rackPosition: null }), []);
});
test('rackOccupancy finds overlaps, out of range, unplaced', () => {
  const items = [
    { id: 'a', rackPosition: 1, heightUnits: 2 },
    { id: 'b', rackPosition: 2, heightUnits: 1 },
    { id: 'c', rackPosition: 10, heightUnits: 2 },
    { id: 'd', rackPosition: null },
  ];
  const r = rackOccupancy({ heightUnits: 10 }, items);
  assert.equal(r.rows.length, 10);
  assert.equal(r.rows[0].unit, 10);
  assert.equal(r.overlaps.length, 1);
  assert.deepEqual(r.outOfRange.map((i) => i.id), ['c']);
  assert.deepEqual(r.unplaced.map((i) => i.id), ['d']);
});
test('placementWarnings', () => {
  const rack = { heightUnits: 42 };
  const others = [{ id: 'x', name: 'SW', rackPosition: 10, heightUnits: 1 }];
  assert.equal(placementWarnings({ id: 'y', rackPosition: 10, heightUnits: 2 }, rack, others, (o) => o.name).length, 1);
  assert.equal(placementWarnings({ id: 'y', rackPosition: 11 }, rack, others, (o) => o.name).length, 0);
});

// ---------- integrity.js ----------
const data = {
  site: [{ id: 's1' }],
  room: [{ id: 'r1', siteId: 's1' }],
  rack: [],
  device: [{ id: 'd1', roomId: 'r1' }, { id: 'd2', roomId: 'r1' }],
  port: [
    { id: 'p1', ownerType: 'device', ownerId: 'd1', networkId: 'n1' },
    { id: 'p2', ownerType: 'device', ownerId: 'd2', taggedNetworkIds: ['n1', 'n2'] },
  ],
  cable: [{ id: 'c1', portAId: 'p1', portBId: 'p2' }],
  network: [{ id: 'n1' }, { id: 'n2' }],
  ipAddress: [{ id: 'i1', networkId: 'n1', deviceId: 'd1' }],
};
test('deleting a site with rooms is blocked', () => {
  const plan = planDeletion(data, 'site', 's1');
  assert.deepEqual(plan.blockers.map((b) => b.record.id), ['r1']);
});
test('deleting a device cascades to ports, cables, IP addresses', () => {
  const plan = planDeletion(data, 'device', 'd1');
  assert.deepEqual(plan.blockers, []);
  assert.deepEqual(plan.remove.map((r) => r.record.id).sort(), ['c1', 'd1', 'i1', 'p1']);
});
test('deleting a network is blocked by IP addresses, clears port references', () => {
  const plan = planDeletion(data, 'network', 'n1');
  assert.deepEqual(plan.blockers.map((b) => b.record.id), ['i1']);
  const cleared = clearedRecords(plan, new Set(['n1']));
  const p1 = cleared.find((c) => c.record.id === 'p1').record;
  const p2 = cleared.find((c) => c.record.id === 'p2').record;
  assert.equal(p1.networkId, null);
  assert.deepEqual(p2.taggedNetworkIds, ['n2']);
  assert.deepEqual(data.port[1].taggedNetworkIds, ['n1', 'n2'], 'original record unchanged');
});

// ---------- bulk.js ----------
test('expandRange', () => {
  assert.deepEqual(expandRange('D-101 bis D-103'), ['D-101', 'D-102', 'D-103']);
  assert.deepEqual(expandRange('PC-08 - PC-10'), ['PC-08', 'PC-09', 'PC-10']);
  assert.deepEqual(expandRange('D-1..D-2'), ['D-1', 'D-2']);
  assert.deepEqual(expandRange('Büro 1-2'), ['Büro 1-2']);
  assert.throws(() => expandRange('D-5 bis E-7'));
  assert.throws(() => expandRange('D-9 bis D-1'));
  assert.throws(() => expandRange('D-1 bis D-9999'));
});
test('portNumbers / parseConnectors', () => {
  assert.deepEqual(portNumbers('Gi1/0/', 1, 3), ['Gi1/0/1', 'Gi1/0/2', 'Gi1/0/3']);
  assert.throws(() => portNumbers('', 1, 0));
  assert.deepEqual(parseConnectors('A, B'), ['A', 'B']);
  assert.deepEqual(parseConnectors(''), ['A']);
});

// ---------- pathTrace.js ----------
// PC eth0 → outlet D1 A (front/back) → patch panel PF 1 (back/front) → switch port 1 (network n1)
const cabling = {
  device: [{ id: 'pc', name: 'PC-1' }, { id: 'sw', name: 'SW-1' }],
  outlet: [{ id: 'd1', name: 'D-1' }],
  patchPanel: [{ id: 'pf', name: 'PF-1' }],
  port: [
    { id: 'pc0', ownerType: 'device', ownerId: 'pc', number: 'eth0' },
    { id: 'dF', ownerType: 'outlet', ownerId: 'd1', connector: 'A', side: 'front', coupledPortId: 'dB' },
    { id: 'dB', ownerType: 'outlet', ownerId: 'd1', connector: 'A', side: 'back', coupledPortId: 'dF' },
    { id: 'pB', ownerType: 'patchPanel', ownerId: 'pf', connector: '1', side: 'back', coupledPortId: 'pF' },
    { id: 'pF', ownerType: 'patchPanel', ownerId: 'pf', connector: '1', side: 'front', coupledPortId: 'pB' },
    { id: 'sw1', ownerType: 'device', ownerId: 'sw', number: '1', networkId: 'n1', taggedNetworkIds: ['n2'] },
    { id: 'sw2', ownerType: 'device', ownerId: 'sw', number: '2' },
  ],
  cable: [
    { id: 'c1', portAId: 'pc0', portBId: 'dF', kind: 'connection' },
    { id: 'c2', portAId: 'dB', portBId: 'pB', kind: 'installation' },
    { id: 'c3', portAId: 'pF', portBId: 'sw1', kind: 'patch' },
  ],
};
const ids = (path) => path.items.filter((i) => i.kind === 'port').map((i) => i.port.id);
test('tracePath from end device to switch', () => {
  const path = tracePath(buildCablingIndex(cabling), 'pc0');
  assert.deepEqual(ids(path), ['pc0', 'dF', 'dB', 'pB', 'pF', 'sw1']);
  assert.equal(path.start.status, 'device');
  assert.equal(path.end.status, 'device');
  assert.deepEqual(path.networkIds, ['n1', 'n2']);
  assert.equal(path.items.filter((i) => i.kind === 'cable').length, 3);
});
test('tracePath from a passive port shows the whole path', () => {
  const path = tracePath(buildCablingIndex(cabling), 'pB');
  // oriented from the end device to the switch, whatever port we start at
  assert.deepEqual(ids(path), ['pc0', 'dF', 'dB', 'pB', 'pF', 'sw1']);
  assert.equal(path.start.status, 'device');
  assert.equal(path.end.status, 'device');
});
test('reversePath', () => {
  const path = reversePath(tracePath(buildCablingIndex(cabling), 'pc0'));
  assert.deepEqual(ids(path), ['sw1', 'pF', 'pB', 'dB', 'dF', 'pc0']);
});
test('broken path ends at patch panel with message', () => {
  const data = { ...cabling, cable: cabling.cable.filter((c) => c.id !== 'c3') };
  const index = buildCablingIndex(data);
  const path = tracePath(index, 'pc0');
  assert.equal(path.end.status, 'open');
  assert.equal(path.end.message, 'Patchfeld PF-1, Port 1 (Vorderseite): kein Kabel');
  assert.ok(endsAtPassive(index, path));
  assert.deepEqual(path.networkIds, []);
});
test('unconnected device port', () => {
  const index = buildCablingIndex(cabling);
  const path = tracePath(index, 'sw2');
  assert.equal(path.items.length, 1);
  assert.equal(path.end.status, 'open');
  assert.ok(!endsAtPassive(index, path));
});
test('loop is detected', () => {
  // outlet front patched back to its own back side via a patch panel round trip
  const data = {
    ...cabling,
    cable: [{ id: 'x1', portAId: 'dF', portBId: 'pB' }, { id: 'x2', portAId: 'pF', portBId: 'dB' }],
  };
  const path = tracePath(buildCablingIndex(data), 'dF');
  assert.ok([path.start.status, path.end.status].includes('loop'));
});
test('pass-through device (powerline adapters) continues the path', () => {
  // PC eth0 → PL-A lan ≈ PL-A pl → cable → PL-B pl ≈ PL-B lan → switch port 2
  const data = structuredClone(cabling);
  data.device.push({ id: 'plA', name: 'PL-A' }, { id: 'plB', name: 'PL-B' });
  data.port.push(
    { id: 'aL', ownerType: 'device', ownerId: 'plA', number: 'LAN', coupledPortId: 'aP' },
    { id: 'aP', ownerType: 'device', ownerId: 'plA', number: 'Strom', coupledPortId: 'aL' },
    { id: 'bP', ownerType: 'device', ownerId: 'plB', number: 'Strom', coupledPortId: 'bL' },
    { id: 'bL', ownerType: 'device', ownerId: 'plB', number: 'LAN', coupledPortId: 'bP' },
    { id: 'pc2', ownerType: 'device', ownerId: 'pc', number: 'eth1' },
  );
  data.cable.push({ id: 'k1', portAId: 'pc2', portBId: 'aL' }, { id: 'k2', portAId: 'aP', portBId: 'bP' }, { id: 'k3', portAId: 'bL', portBId: 'sw2' });
  data.port.find((p) => p.id === 'sw2').networkId = 'n7';
  const path = tracePath(buildCablingIndex(data), 'pc2');
  assert.deepEqual(ids(path), ['pc2', 'aL', 'aP', 'bP', 'bL', 'sw2']);
  assert.equal(path.end.status, 'device');
  assert.deepEqual(path.networkIds, ['n7']);
  assert.ok(path.items.filter((i) => i.transit).length === 4);
  // starting at an adapter port shows the whole path too
  assert.deepEqual(ids(tracePath(buildCablingIndex(data), 'bP')), ['pc2', 'aL', 'aP', 'bP', 'bL', 'sw2']);
});
test('normalizeMac', () => {
  assert.equal(normalizeMac('00-1a-2b-3c-4d-5e'), '00:1A:2B:3C:4D:5E');
  assert.equal(normalizeMac('001a.2b3c.4d5e'), '00:1A:2B:3C:4D:5E');
  assert.equal(normalizeMac(''), '');
  assert.equal(normalizeMac('00:1A:2B:3C:4D'), null);
});
test('portLabel', () => {
  assert.equal(portLabel({ number: 'Gi1/0/1' }), 'Gi1/0/1');
  assert.equal(portLabel({ connector: '12', side: 'back' }), '12 (Rückseite)');
});

// ---------- rules.js / progress.js (on the example project) ----------
const example = JSON.parse(readFileSync(new URL('../examples/beispielprojekt.json', import.meta.url), 'utf8')).data;
const TODAY = '2026-12-11';
const findingsOf = (data, ruleId) => evaluateRules(data, { today: TODAY }).find((r) => r.rule.id === ruleId).findings.map((f) => f.text);
test('example: printer behind powerline adapters reaches the switch', () => {
  const index = buildCablingIndex(example);
  const printer = example.device.find((d) => d.name === 'DR-205');
  const path = tracePath(index, example.port.find((p) => p.ownerId === printer.id).id);
  assert.equal(path.end.status, 'device');
  assert.equal(path.items.filter((i) => i.kind === 'port').at(-1).owner.name, 'SW-ACC-01');
});
test('toCsv dialects', () => {
  assert.equal(toCsv(['a', 'b'], [['x;y', 'ü']], 'excel'), '﻿a;b\r\n"x;y";ü\r\n');
  assert.equal(toCsv(['a', 'b'], [['x,y', null]], 'netbox'), 'a,b\r\n"x,y",\r\n');
});
test('createZip writes a valid stored archive', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')).toString(16), 'cbf43926');
  const zip = createZip([{ name: 'a.csv', content: 'x' }, { name: 'ä.csv', content: 'yz' }]);
  const view = new DataView(zip.buffer);
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint16(zip.length - 12, true), 2, 'two entries in end record');
});
test('NetBox export of the example project', () => {
  const tables = buildNetboxExport(example);
  assert.deepEqual(tables.map((t) => t.file.slice(0, 2)), Array.from({ length: 22 }, (_, i) => String(i + 1).padStart(2, '0')));
  const t = (file) => tables.find((x) => x.file.includes(file));
  const row = (file, first) => t(file).rows.find((r) => r[0] === first);
  assert.deepEqual(row('sites', 'Hauptsitz').slice(0, 3), ['Hauptsitz', 'hauptsitz', 'active']);
  const srv = row('devices', 'SRV-01');
  assert.deepEqual([srv[3], srv[4], srv[5], srv[6], srv[7], srv[8], srv[10]], ['R250', 'Hauptsitz', 'Serverraum 0.10', 'RK-01', 20, 'front', 'SB-R250-11']);
  assert.ok(row('devices', 'PF-01') && row('devices', 'D-101'), 'patch panels and outlets are devices');
  assert.equal(t('rear-ports').rows.length, t('front-ports').rows.length);
  assert.deepEqual(t('interfaces').rows.find((r) => r[0] === 'SW-CORE-01' && r[1] === 'Te1/0/1').slice(2, 3), ['10gbase-x-sfpp']);
  const cable = t('cables').rows.find((r) => r[8] === 'D-101A');
  assert.deepEqual(cable.slice(0, 8), ['D-101', 'dcim.rearport', 'A', 'PF-01', 'dcim.rearport', '1', 'cat7', 'connected']);
  const ip = t('ip-addresses').rows.find((r) => r[0] === '10.10.99.20/24');
  assert.deepEqual([ip[3], ip[4]], ['AP-201', 'eth0'], 'single port → interface assignment');
  assert.equal(t('wireless-lans').rows.find((r) => r[0] === 'Musterfirma-Gast')[2], 40);
  assert.equal(slugify('Büro 1.01 / Süd'), 'buero-1-01-sued');
  // power (stage 9)
  assert.deepEqual(t('power-panels').rows.map((r) => r[1]).sort(), ['Ausfallsicheres Hausnetz Hauptsitz', 'Hausnetz Hauptsitz']);
  assert.ok(t('power-ports').rows.some((r) => r[0] === 'SRV-01' && r[1] === 'PSU 2' && r[2] === 400));
  assert.ok(t('power-outlets').rows.some((r) => r[0] === 'USV-01' && r[1] === 'Ausgang PDU-A'));
  const powerCables = t('power-cables').rows;
  assert.ok(powerCables.some((r) => r[1] === 'SRV-01' && r[3] === 'PSU 2' && r[5] === 'PDU-B' && r[7] === '1'));
  assert.ok(powerCables.some((r) => r[1] === 'PDU-A' && r[5] === 'USV-01' && r[7] === 'Ausgang PDU-A'));
  assert.ok(powerCables.some((r) => r[1] === 'PDU-B' && r[6] === 'dcim.powerfeed' && r[7] === 'UV-EG F7 (16 A, NEA)'));
});
test('table export of the example project', () => {
  const tables = buildTableExport(example);
  const dev = tables.find((x) => x.file === 'geraete.csv').rows.find((r) => r[0] === 'SRV-01');
  assert.deepEqual([dev[8], dev[9], dev[11], dev[12]], ['RK-01', '20-21', '10.10.10.11', '00:1A:2B:00:00:11']);
  const patch = tables.find((x) => x.file === 'patchliste.csv').rows.find((r) => r[0] === 'D-104' && r[1] === 'A');
  assert.equal(patch[7], 'Patchfeld PF-01, Port 7 (Vorderseite): kein Kabel');
  assert.ok(tables.every((x) => x.rows.every((r) => r.length === x.headers.length)), 'all rows as wide as the header');
});
test('rule catalogue is well-formed', () => {
  const areaIds = AREAS.map((a) => a.id);
  assert.equal(new Set(RULES.map((r) => r.id)).size, RULES.length, 'unique rule ids');
  for (const r of RULES) {
    assert.ok(areaIds.includes(r.area) && ['error', 'warning', 'hint'].includes(r.severity) && r.title && getHelp(r.helpId), r.id);
  }
});
test('example project: expected findings', () => {
  assert.deepEqual(findingsOf(example, 'device-serial'), ['SRV-02: Seriennummer fehlt.', 'TEL-101: Seriennummer fehlt.']);
  assert.deepEqual(findingsOf(example, 'path-ends-passive'), ['Pfad von DR-102 endet: Patchfeld PF-01, Port 7 (Vorderseite): kein Kabel.']);
  assert.deepEqual(findingsOf(example, 'ip-valid'), []);
  assert.deepEqual(findingsOf(example, 'rack-overlap'), []);
  assert.deepEqual(findingsOf(example, 'device-ip'), []);
});
test('example project: operations, security, organisation findings', () => {
  assert.deepEqual(findingsOf(example, 'server-backup'), []);
  assert.deepEqual(findingsOf(example, 'backup-restore-test'), ['Backup Dateiserver: letzter Restore-Test am 02.06.2025 ist älter als 12 Monate.']);
  assert.deepEqual(findingsOf(example, 'service-monitoring'), ['Dienst DHCP: kein Monitoring-Check.']);
  assert.deepEqual(findingsOf(example, 'emergency-rto-rpo'), []);
  assert.deepEqual(findingsOf(example, 'admin-permission'), []);
  assert.deepEqual(findingsOf(example, 'device-contract'), [
    'NAS-01: Wartungsvertrag endet in 51 Tagen.', 'SRV-01: Wartungsvertrag endet in 51 Tagen.',
    'SRV-02: Wartungsvertrag endet in 51 Tagen.', 'USV-01: kein Wartungs- oder Supportvertrag.']);
  assert.deepEqual(findingsOf(example, 'escalation-contact'), []);
});
test('example project: acceptance findings', () => {
  assert.deepEqual(findingsOf(example, 'open-item-owner'), [
    'Offener Punkt „Beschriftung der Patchkabel im Rack RK-01 nachholen.“: seit 01.12.2026 überfällig.',
    'Offener Punkt „USV-Abschaltung der Server einrichten und erneut testen.“: kein Verantwortlicher.']);
  assert.deepEqual(findingsOf(example, 'failed-test-open-item'), []);
  assert.deepEqual(findingsOf(example, 'service-tested'), ['Dienst Dateiserver: kein bestandener Test.', 'Dienst DHCP: kein bestandener Test.']);
  const data = structuredClone(example);
  data.openItem = [];
  assert.equal(findingsOf(data, 'failed-test-open-item').length, 2);
  data.acceptanceTest = [];
  assert.deepEqual(findingsOf(data, 'tests-exist'), ['Es sind noch keine Abnahmetests dokumentiert.']);
});
test('rules for WLAN, VPN and fibre', () => {
  assert.deepEqual(findingsOf(example, 'wlan-access-point'), []);
  assert.deepEqual(findingsOf(example, 'vpn-monitoring'), ['VPN Homeoffice-VPN: kein Monitoring-Check.']);
  assert.deepEqual(findingsOf(example, 'wlan-security'), []);
  const data = structuredClone(example);
  const guest = data.network.find((n) => n.name === 'Gäste');
  data.port.forEach((p) => { p.taggedNetworkIds = (p.taggedNetworkIds ?? []).filter((id) => id !== guest.id); });
  data.wlan.find((w) => w.ssid === 'Musterfirma').security = 'wpa2Personal';
  assert.deepEqual(findingsOf(data, 'wlan-access-point'), ['WLAN Musterfirma-Gast: Netz Gäste liegt am Switch-Port von AP-201 nicht an.']);
  assert.deepEqual(findingsOf(data, 'wlan-security'), ['WLAN Musterfirma: schwache Verschlüsselung.']);
  data.cable.push({ id: 'f1', kind: 'installation', category: 'os2', label: 'Gebäude B', portAId: 'x', portBId: 'y' });
  assert.deepEqual(findingsOf(data, 'fiber-attenuation'), ['LWL-Strecke Gebäude B: keine Dämpfungsmessung eingetragen.']);
});
test('rules for stage 5 detect problems', () => {
  const data = structuredClone(example);
  data.backupJob = data.backupJob.filter((b) => b.refId !== data.device.find((d) => d.name === 'SRV-01').id);
  data.emergencyScenario[0].rtoMinutes = null;
  data.service[1].startOrder = 1; // DHCP before/with AD
  data.contact.forEach((c) => { c.escalationLevel = null; });
  assert.ok(findingsOf(data, 'server-backup').some((t) => t.startsWith('SRV-01')));
  assert.deepEqual(findingsOf(data, 'emergency-rto-rpo'), ['Notfallszenario Ausfall Serverraum: RTO oder RPO fehlt.']);
  assert.deepEqual(findingsOf(data, 'service-start-order'), ['Dienst DHCP startet vor Active Directory / DNS, hängt aber davon ab.']);
  assert.equal(findingsOf(data, 'escalation-contact').length, 1);
  const empty = { project: [{ id: 'p' }], device: [{ id: 's', name: 'S', type: 'server' }] };
  assert.deepEqual(findingsOf(empty, 'emergency-exists'), ['Es ist noch kein Notfallszenario erfasst.']);
  assert.deepEqual(findingsOf(empty, 'server-backup'), ['S: kein Backup-Job für das Gerät oder seine Dienste.']);
});
test('rules detect errors', () => {
  const data = structuredClone(example);
  data.ipAddress[1].address = data.ipAddress[0].address; // duplicate
  data.device.find((d) => d.name === 'SRV-01').rackPosition = 17; // overlaps SRV-02
  assert.equal(findingsOf(data, 'ip-valid').filter((t) => t.includes('mehrfach')).length, 2);
  assert.match(findingsOf(data, 'rack-overlap')[0], /Überschneidung bei HE 17, 18/);
  const sw = { project: [{ id: 'p' }], device: [{ id: 's', name: 'SW', type: 'switch', serialNumber: 'x', roomId: 'r' }], port: [] };
  assert.deepEqual(findingsOf(sw, 'network-device-ports'), ['SW hat noch keine Ports.']);
});
test('progress: acceptance, tasks, traffic lights', () => {
  const result = computeProgress(evaluateRules(example, { today: TODAY }), example.findingAcceptance, example.task);
  const tech = result.areas.find((a) => a.id === 'technical');
  assert.equal(tech.light, 'yellow'); // open warnings
  assert.equal(tech.warnings, 3); // SRV-02 serial, printer path, SRV-02 PSU redundancy; TEL-101 is accepted
  assert.ok(result.findings.some((f) => f.accepted && f.text.startsWith('TEL-101')));
  const security = result.areas.find((a) => a.id === 'security');
  assert.equal(security.light, 'yellow'); // 1 of 2 tasks done
  assert.equal(result.areas.find((a) => a.id === 'operations').light, 'red'); // restore test too old
  // all tasks done + all findings accepted → green
  const tasks = example.task.map((t) => ({ ...t, status: 'done' }));
  const acceptAll = result.findings.map((f) => ({ ruleId: f.rule.id, refType: f.refType, refId: f.refId }));
  const done = computeProgress(evaluateRules(example, { today: TODAY }), acceptAll, tasks);
  assert.ok(done.areas.every((a) => a.light === 'green' && a.percent === 100));
  assert.equal(done.total.light, 'green');
  // red on open error
  const broken = structuredClone(example);
  broken.ipAddress[0].address = '192.168.1.1';
  assert.equal(computeProgress(evaluateRules(broken, { today: TODAY }), [], []).total.light, 'red');
});
test('progress: empty project', () => {
  const result = computeProgress(evaluateRules({ project: [{ id: 'p', startDate: '2026-01-01', endDate: '2026-02-01' }] }), [], []);
  assert.equal(result.areas.find((a) => a.id === 'operations').light, 'none');
  assert.equal(DEFAULT_TASKS.length, 10);
});

// ---------- help ----------
test('help pages are complete and searchable', () => {
  for (const page of PAGES) {
    assert.ok(page.id && page.title && page.what, `page ${page.id} incomplete`);
    assert.ok(page.when?.length && page.content?.length && page.example && page.mistakes?.length, `page ${page.id} misses a section`);
  }
  assert.equal(new Set(PAGES.map((p) => p.id)).size, PAGES.length, 'unique ids');
  assert.ok(searchHelp('VLAN').length >= 2);
  assert.equal(getHelp('glossary').title, 'Glossar');
});
test('every editable entity has a help page and valid parents', () => {
  for (const store of ENTITY_AREAS) {
    const def = ENTITIES[store];
    assert.ok(getHelp(def.helpId), `${store}: help page ${def.helpId}`);
    for (const f of def.fields) {
      if (['ref', 'refList'].includes(f.type)) assert.ok(ENTITIES[f.store] || f.store === 'port', `${store}.${f.key} → ${f.store}`);
    }
  }
});
test('help page templates match the entity fields', async () => {
  const { DEFAULT_CHOICE_LISTS } = await import('../js/data/schema.js');
  const choiceValues = (list) => DEFAULT_CHOICE_LISTS.find((l) => l.id === list).entries.map((e) => e.value);
  for (const store of ENTITY_AREAS) {
    const page = getHelp(ENTITIES[store].helpId);
    const template = page.templates?.[store];
    assert.ok(template, `${store}: help page ${page.id} has no template`);
    for (const [key, value] of Object.entries(template)) {
      const f = ENTITIES[store].fields.find((x) => x.key === key);
      assert.ok(f, `${store}.${key} is not a field`);
      assert.ok(!['ref', 'polyRef', 'refList', 'port'].includes(f.type), `${store}.${key}: references are not templated`);
      if (f.type === 'choice') assert.ok(choiceValues(f.list).includes(value), `${store}.${key}: ${value} not in ${f.list}`);
      if (f.type === 'select') assert.ok(f.options.some((o) => o.value === value), `${store}.${key}: ${value}`);
      if (f.type === 'lines') assert.ok(Array.isArray(value), `${store}.${key} must be an array`);
    }
  }
});
test('naming hints on the help pages of named objects', () => {
  for (const id of ['sites-rooms', 'racks', 'devices', 'ports', 'patch-panels', 'outlets', 'cabling', 'networks', 'ip-addresses', 'power']) {
    assert.ok(getHelp(id).naming?.length, `${id} has naming hints`);
  }
  assert.ok(getHelp('patch-panels').naming.some((t) => t.includes('PF-001') && t.includes('keine Norm')));
  assert.ok(searchHelp('TIA-606').some((r) => r.id === 'naming'));
});
test('every abbreviation in the help pages is in the glossary', async () => {
  const { GLOSSARY } = await import('../js/help/index.js');
  const text = JSON.stringify(PAGES.map((p) => ({ ...p, templates: undefined }))).replace(/<[^>]+>/g, ' ');
  const glossary = GLOSSARY.terms.map((t) => t.term).join(' ');
  // names from the example project and ordinary words written in capitals
  const ignore = new Set(['ACC', 'CORE', 'CS24', 'EG', 'F7', 'FW', 'NR', 'O5', 'ORT', 'PF', 'R250', 'RK', 'SB', 'SRV', 'SW', 'TEL', 'TYP', 'IT', 'PC', 'PDF', 'SMS',
    'INF', 'NET', 'OPS', 'CON', 'DER', 'ORP', 'DIN', 'EN', 'ISO', 'IEC']);
  const missing = [...new Set(text.match(/\b[A-ZÄÖÜ][A-ZÄÖÜ0-9+]{1,5}\b/g))].filter((a) => !ignore.has(a) && !glossary.includes(a));
  assert.deepEqual(missing, []);
});
test('every entity help id exists', () => {
  const ids = ['project', 'sites-rooms', 'racks', 'devices', 'ports', 'patch-panels', 'outlets', 'cabling', 'path-tracing', 'networks', 'ip-addresses', 'choice-lists', 'technical-documentation', 'progress', 'services', 'backups', 'monitoring', 'runbooks', 'permissions', 'emergency', 'contacts', 'contracts', 'documents', 'acceptance-tests', 'open-items', 'search', 'wlan', 'vpn', 'data-export', 'power', 'naming'];
  for (const id of ids) assert.ok(getHelp(id), id);
});

// ---------- documents ----------
test('esc and table escape user data', () => {
  assert.equal(esc('<b>"x" & \'y\''), '&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;');
  assert.ok(!table(['A'], [['<script>alert(1)</script>']]).includes('<script>'));
});
test('rackSvg draws items and marks conflicts', () => {
  const svg = rackSvg({ name: 'R1', heightUnits: 10 }, [
    { name: 'SW<1>', rackPosition: 5, heightUnits: 1, kind: 'device' },
    { name: 'SRV', rackPosition: 5, heightUnits: 2, kind: 'device' },
  ]);
  assert.ok(svg.startsWith('<svg') && svg.includes('SW&lt;1&gt;'));
  assert.equal((svg.match(/rack-conflict/g) ?? []).length, 2);
});
test('compactRanges', () => {
  assert.equal(compactRanges(['1', '2', '3', '5', '9', '10']), '1–3, 5, 9–10');
});
test('technical document from the example project', () => {
  const doc = buildTechnicalDocument(example, { date: '2026-12-11', version: '2.1' });
  assert.deepEqual(doc.chapters.map((c) => c.id), ['sites', 'racks', 'inventory', 'networks', 'ipplan', 'patchlist', 'power', 'findings']);
  assert.ok(doc.html.includes('Version</dt><dd>2.1'));
  assert.ok(doc.html.includes('11.12.2026'));
  assert.ok(doc.html.includes('<td>D-101</td><td>A</td><td>Büro 1.01</td><td>PC-101 · eth0</td><td>PF-01 · 1</td><td>SW-ACC-01 · Gi1/0/1</td><td>Clients (VLAN 20)</td>'));
  assert.ok(doc.html.includes('Patchfeld PF-01, Port 7 (Vorderseite): kein Kabel'));
  assert.ok(doc.html.includes('Unbelegte Ports: 9–24'));
  assert.ok(doc.html.includes('Warnung: SRV-02: Seriennummer fehlt.'));
  assert.ok(!doc.html.includes('TEL-101: Seriennummer fehlt.'), 'accepted finding not listed');
  assert.equal((doc.html.match(/<svg class="rack-svg"/g) ?? []).length, 1);
  assert.ok(doc.html.includes('<h3>WLANs</h3>') && doc.html.includes('Musterfirma-Gast'));
  assert.ok(doc.html.includes('<h3>VPN-Verbindungen</h3>') && doc.html.includes('vpn.nord.musterfirma.example'));
  assert.ok(doc.html.includes('MAC 00:1A:2B:10:01:01'));
  assert.ok(doc.html.includes('Faser 1/2, 0,4 dB'));
  assert.ok(doc.html.includes('<td>D-202</td><td>B</td><td>Büro 2.01</td><td>DR-205 · eth0</td>'), 'printer behind powerline in patch list');
});
test('technical document escapes names', () => {
  const data = structuredClone(example);
  data.device[0].name = '<img src=x onerror=alert(1)>';
  const doc = buildTechnicalDocument(data, {});
  assert.ok(!doc.html.includes('<img src=x'));
});
test('operations manual from the example project', () => {
  const doc = buildOperationsManual(example, { date: '2026-12-11' });
  assert.deepEqual(doc.chapters.map((c) => c.id), ['services', 'startup', 'backup', 'monitoring', 'runbooks', 'findings']);
  assert.ok(doc.html.includes('<svg class="dep-svg"'));
  assert.ok(doc.html.includes('02.06.2025 (älter als 12 Monate)'));
  assert.ok(doc.html.includes('<li>Freigaben von einem Client aus öffnen</li>'));
  assert.ok(doc.html.includes('Fehler: Backup Dateiserver'));
});
test('security and organisation documents from the example project', () => {
  const sec = buildSecurityDocument(example, { date: '2026-12-11' });
  assert.ok(sec.html.includes('48 h (2 Tage)'));
  assert.ok(sec.html.includes('adm-beispiel'));
  assert.deepEqual(sec.chapters.map((c) => c.id), ['permissions', 'emergency', 'contacts', 'startup', 'outage', 'findings']);
  assert.ok(sec.html.includes('<td>Dateiserver</td><td>SRV-02</td><td>läuft weiter über USV USV-01 (ca. 15 min bei Volllast)</td>'));
  assert.ok(buildOperationsManual(example, { date: '2026-12-11' }).html.includes('läuft weiter über USV USV-01'));
  const org = buildOrganisationDocument(example, { date: '2026-12-11' });
  assert.ok(org.html.includes('31.01.2027 (in 51 Tagen)'));
  assert.ok(org.html.includes('Warnung: USV-01: kein Wartungs- oder Supportvertrag.'));
});
test('acceptance document from the example project', () => {
  const doc = buildAcceptanceDocument(example, { date: '2026-12-12' });
  assert.deepEqual(doc.chapters.map((c) => c.id), ['tests', 'openitems', 'status', 'protocol', 'findings']);
  assert.ok(doc.html.includes('6 Tests: 4 bestanden, 1 mit Einschränkungen, 1 nicht bestanden.'));
  assert.ok(doc.html.includes('01.12.2026 (überfällig)'));
  assert.ok(doc.html.includes('Test Restore Dateiserver'));
  assert.ok(doc.html.includes('Offene Punkte bei Übergabe: 3'));
  assert.equal((doc.html.match(/class="doc-sign"/g) ?? []).length, 2);
});
test('network topology of the example project', () => {
  const t = networkTopology(example);
  const nameOf = (id) => [...example.device, ...example.patchPanel].find((x) => x.id === id).name;
  assert.deepEqual(t.nodes.map((n) => `${n.name}:${n.row}`), ['FW-01:0', 'SW-CORE-01:1', 'SW-ACC-01:2', 'PF-01:3', 'PF-02:3']);
  assert.deepEqual(t.links.map((l) => `${nameOf(l.a)}-${nameOf(l.b)} ${l.label}`).sort(), [
    'FW-01-SW-CORE-01 port1 ↔ Te1/0/23', 'SW-ACC-01-PF-01 4 Ports', 'SW-ACC-01-PF-02 3 Ports', 'SW-CORE-01-SW-ACC-01 Te1/0/24 ↔ Gi1/0/48']
    .sort());
  assert.deepEqual(t.nodes.find((n) => n.name === 'SW-CORE-01').networks, ['10', '20', '30', '99']);
  assert.ok(networkDiagramSvg(example).startsWith('<svg class="net-svg"'));
  assert.equal(networkDiagramSvg({ device: [] }), '');
});
test('project search', () => {
  const titles = (q) => searchProject(example, q).map((r) => `${r.store}:${r.title}`);
  assert.deepEqual(titles('SB-R250-11'), ['device:SRV-01']);
  assert.ok(titles('srv-01').includes('device:SRV-01') && titles('srv-01').includes('ipAddress:10.10.10.11'));
  assert.deepEqual(titles('dateiserver restore'), ['backupJob:Backup Dateiserver', 'acceptanceTest:Restore Dateiserver', 'openItem:Restore-Zeit Dateiserver auf unter 2 Stunden bringen (zweite NAS-Freigabe nutzen).']);
  assert.deepEqual(titles(''), []);
  assert.ok(searchProject(example, '001a2b200205').some((r) => r.title === 'DR-205 · eth0' && r.match === 'MAC-Adresse: 00:1A:2B:20:02:05'));
  const hit = searchProject(example, 'SB-R250-11')[0];
  assert.equal(hit.match, 'Seriennummer: SB-R250-11');
});
test('version per document (stage 7)', () => {
  assert.ok(buildTechnicalDocument(example, { date: '2026-12-13' }).html.includes('Version</dt><dd>1.2'));
  assert.ok(buildOperationsManual(example, { date: '2026-12-13' }).html.includes('Version</dt><dd>1.0'));
  const protocol = buildAcceptanceDocument(example, { date: '2026-12-13' }).html;
  assert.ok(protocol.includes('Version</dt><dd>0.9'));
  assert.ok(protocol.includes('<td>Technische Dokumentation</td><td>1.2</td>'));
  assert.ok(protocol.includes('<td>Organisatorisches</td><td>1.1</td>'));
  // projects from before stage 7: one documentVersion for all documents
  const old = structuredClone(example);
  delete old.project[0].documentVersions;
  old.project[0].documentVersion = '3.0';
  assert.equal(documentVersion(old.project[0], 'security'), '3.0');
  assert.equal(documentVersion({}, 'security'), '1.0');
  assert.deepEqual(DOCUMENT_LIST.map((d) => d.id), ['technical', 'operations', 'security', 'organisation', 'acceptance']);
});
test('power: rules, rack view, chapter (stage 8)', () => {
  assert.deepEqual(findingsOf(example, 'power-feed'), []);
  assert.deepEqual(findingsOf(example, 'ups-data'), []);
  const data = structuredClone(example);
  const pduA = data.device.find((d) => d.name === 'PDU-A');
  pduA.feedUpsId = null;
  data.device.find((d) => d.name === 'PDU-B').feedType = '';
  data.device.find((d) => d.name === 'USV-01').runtimeMinutes = null;
  assert.deepEqual(findingsOf(data, 'power-feed'), ['PDU-A: Einspeisung „USV“, aber keine USV ausgewählt.', 'PDU-B: Einspeisung nicht festgelegt.']);
  assert.deepEqual(findingsOf(data, 'ups-data'), ['USV-01: Wirkleistung oder Überbrückungszeit fehlt.']);
  assert.ok(!findingsOf(example, 'device-location').some((t) => t.startsWith('PDU')), 'vertical power strips need no HE position');
  const doc = buildTechnicalDocument(example, { date: '2026-12-13' });
  assert.deepEqual(doc.chapters.map((c) => c.id), ['sites', 'racks', 'inventory', 'networks', 'ipplan', 'patchlist', 'power', 'findings']);
  assert.ok(doc.html.includes('<td>PDU-A</td><td>RK-01 / senkrecht</td><td>12</td><td>USV USV-01</td>'));
  assert.ok(doc.html.includes('Ausfallsicheres Hausnetz'));
  assert.ok(doc.html.includes('3000 VA / 2700 W'));
  assert.ok(doc.html.includes('Senkrecht (0 HE): PDU-A, PDU-B'));
});
test('power supplies: logic and rules (stage 9)', () => {
  const byId = new Map(Object.values(example).flat().map((r) => [r.id, r]));
  const dev = (name) => example.device.find((d) => d.name === name);
  assert.deepEqual(upsLoads(example).map((l) => [l.ups.name, l.watts, l.percent]), [['USV-01', 1900, 70]]);
  assert.equal(outageStatus(dev('SRV-01'), example, byId).status, 'both');
  assert.equal(outageStatus(dev('SRV-01'), example, byId).label, 'läuft weiter (USV USV-01 und ausfallsicheres Hausnetz)');
  assert.equal(outageStatus(dev('SRV-02'), example, byId).status, 'ups');
  assert.match(outageStatus(dev('SRV-02'), example, byId).label, /USV-01 \(ca\. 15 min/);
  assert.equal(outageStatus(dev('PC-101'), example, byId).status, 'unknown');
  assert.deepEqual(findingsOf(example, 'psu-redundancy'), ['SRV-02: alle Netzteile an derselben Steckdosenleiste PDU-A – keine Redundanz.']);
  assert.deepEqual(findingsOf(example, 'device-power'), []);
  const data = structuredClone(example);
  const pduB = data.device.find((d) => d.name === 'PDU-B');
  pduB.feedType = 'ups'; pduB.feedUpsId = data.device.find((d) => d.name === 'USV-01').id; // B side now also behind the UPS
  data.powerSupply.find((p) => p.deviceId === dev('NAS-01').id && p.name === 'PSU 1').socket = '1'; // collides with SRV-01 PSU 1
  data.powerSupply = data.powerSupply.filter((p) => p.deviceId !== dev('FW-01').id);
  assert.ok(findingsOf(data, 'psu-redundancy').includes('SRV-01: alle Netzteile hängen an derselben Einspeisung (USV USV-01).'));
  assert.ok(findingsOf(data, 'pdu-socket')[0].includes('PDU-A Steckplatz 1 ist mehrfach belegt'));
  assert.deepEqual(findingsOf(data, 'device-power'), ['FW-01: kein Netzteil an einer Steckdosenleiste.']);
  assert.match(findingsOf(data, 'ups-load')[0], /USV-01: Netzteile mit zusammen 2880 W angeschlossen, das sind 107 %/);
  const mainsOnly = { ...data, device: data.device.map((d) => (d.type === 'pdu' ? { ...d, feedType: 'mains' } : d)) };
  const mainsById = new Map(Object.values(mainsOnly).flat().map((r) => [r.id, r]));
  assert.equal(outageStatus(mainsById.get(dev('SRV-01').id), mainsOnly, mainsById).status, 'fails');
  const doc = buildTechnicalDocument(example, { date: '2026-12-13' }).html;
  assert.ok(doc.includes('<td>SRV-01</td><td>PSU 2</td><td>400 W</td><td>PDU-B</td><td>1</td><td>Ausfallsicheres Hausnetz</td>'));
  assert.ok(doc.includes('1900 W (70 %)'));
});
test('dependency graph levels and cycles', () => {
  const services = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B', dependsOnIds: ['a'] }, { id: 'c', name: 'C', dependsOnIds: ['b', 'a'] }];
  const levels = dependencyLevels(services);
  assert.deepEqual([levels.get('a'), levels.get('b'), levels.get('c')], [0, 1, 2]);
  const cyclic = [{ id: 'x', name: 'X', dependsOnIds: ['y'] }, { id: 'y', name: 'Y', dependsOnIds: ['x'] }];
  assert.ok(dependencyGraphSvg(cyclic).startsWith('<svg'));
  assert.equal(dependencyGraphSvg([]), '');
});
test('formatMinutes', () => {
  assert.equal(formatMinutes(30), '30 min');
  assert.equal(formatMinutes(240), '4 h');
  assert.equal(formatMinutes(1440), '24 h (1 Tag)');
  assert.equal(formatMinutes(null), '–');
});
test('scopeToSite keeps only records of the site', () => {
  const data = structuredClone(example);
  data.site.push({ id: 'other', name: 'Außenstelle' });
  data.room.push({ id: 'r2', siteId: 'other', name: 'Lager' });
  const scoped = scopeToSite(data, 'other');
  assert.deepEqual(scoped.room.map((r) => r.id), ['r2']);
  assert.equal(scoped.device.length, 0);
  assert.equal(scoped.network.length, example.network.length);
  assert.equal(scopeToSite(data, null), data);
});

// ---------- server (in-memory SQLite) ----------
test('uuid has version-4 format', () => {
  assert.match(uuid(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(uuid(), uuid());
});
test('formatDateTime', () => {
  assert.equal(formatDateTime(new Date(2026, 11, 14, 9, 5)), '14.12.2026 09:05');
});
test('server: records, conflicts, cable rule, deletion', () => {
  serverDb.openDatabase(':memory:');
  const [p] = records.saveMany('project', [{ name: 'P' }]);
  assert.ok(p.id && p.createdAt && p.updatedAt && p.note === '');
  assert.throws(() => records.saveMany('device', [{ name: 'x' }]), /projectId/);
  const [d] = records.saveMany('device', [{ projectId: p.id, name: 'SW' }]);
  const ports = records.saveMany('port', [{ projectId: p.id, ownerType: 'device', ownerId: d.id }, { projectId: p.id, ownerType: 'device', ownerId: d.id }, { projectId: p.id, ownerType: 'device', ownerId: d.id }]);
  records.saveMany('cable', [{ projectId: p.id, portAId: ports[0].id, portBId: ports[1].id }]);
  assert.throws(() => records.saveMany('cable', [{ projectId: p.id, portAId: ports[1].id, portBId: ports[2].id }]), (e) => e.status === 400);
  // conflict: stale updatedAt is refused
  const stale = { ...d, updatedAt: '2000-01-01T00:00:00.000Z' };
  assert.throws(() => records.saveMany('device', [stale]), (e) => e.status === 409);
  // transaction: a failing batch stores nothing
  assert.throws(() => records.saveMany('device', [{ projectId: p.id, name: 'ok' }, stale]));
  assert.equal(records.list('device', p.id).length, 1);
  // deleting the device cascades ports and cables
  records.removeWithDependents('device', d.id);
  assert.equal(records.list('port', p.id).length, 0);
  assert.equal(records.list('cable', p.id).length, 0);
  assert.equal(records.loadProjectData(p.id).project.length, 1);
  records.removeProject(p.id);
  assert.equal(records.list('project').length, 0);
  serverDb.closeDatabase();
});
test('server: choice lists get new default entries once', () => {
  serverDb.openDatabase(':memory:');
  const old = structuredClone(DEFAULT_CHOICE_LISTS.find((l) => l.id === 'deviceType'));
  old.entries = old.entries.filter((e) => !['powerline', 'mediaConverter'].includes(e.value));
  records.putChoiceLists([old]); // older database: no defaultsVersion
  records.ensureDefaultChoiceLists();
  const lists = records.listChoiceLists();
  assert.equal(lists.length, DEFAULT_CHOICE_LISTS.length);
  assert.ok(lists.find((l) => l.id === 'deviceType').entries.some((e) => e.value === 'powerline'));
  serverDb.closeDatabase();
});
test('server: users, login, roles', () => {
  serverDb.openDatabase(':memory:');
  assert.equal(auth.ensureAdmin('admin-passwort'), 'admin-passwort');
  assert.equal(auth.ensureAdmin('x'), null);
  const { user, cookie } = auth.login('admin', 'admin-passwort');
  assert.equal(user.role, 'admin');
  assert.equal(user.passwordHash, undefined);
  const req = { headers: { cookie: cookie.split(';')[0] } };
  assert.equal(auth.currentUser(req).name, 'admin');
  assert.throws(() => auth.login('admin', 'falsch'), (e) => e.status === 401);
  assert.throws(() => auth.saveUser({ name: 'm', displayName: 'M', role: 'author', password: 'langes-passwort' }), /Benutzername/);
  assert.throws(() => auth.saveUser({ name: 'mm', displayName: 'M', role: 'author', password: 'kurz' }), /8 Zeichen/);
  const author = auth.saveUser({ name: 'mm', displayName: 'Maria Meier', role: 'author', password: 'langes-passwort' });
  assert.throws(() => auth.saveUser({ name: 'mm', displayName: 'X', role: 'author', password: 'langes-passwort' }), /vergeben/);
  const admin = auth.currentUser(req);
  assert.throws(() => auth.saveUser({ ...auth.publicUser(admin), role: 'author' }), /letzte Administrator/);
  assert.throws(() => auth.deleteUser(admin.id, admin), /eigene Konto/);
  auth.deleteUser(author.id, admin);
  assert.equal(auth.listUsers().length, 1);
  auth.logout(req);
  assert.equal(auth.currentUser(req), undefined);
  serverDb.closeDatabase();
});

console.log(failures ? `\n${failures} test(s) failed.` : '\nAll unit tests passed.');
process.exit(failures ? 1 : 0);
