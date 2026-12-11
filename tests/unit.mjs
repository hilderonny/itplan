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

console.log(failures ? `\n${failures} test(s) failed.` : '\nAll unit tests passed.');
process.exit(failures ? 1 : 0);
