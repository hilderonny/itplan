/**
 * Central data layer. The UI reads and writes domain data ONLY through
 * these functions — never through indexedDB or db.js directly.
 *
 * Rules enforced here:
 *   - every record gets a UUID `id` and `createdAt`/`updatedAt` timestamps
 *   - project-bound records must carry a `projectId`
 *   - deleting a project deletes all records of that project in all stores
 *   - a cable connects two different ports; a port has at most one cable
 *   - deleting a record follows the rules in schema.js REFERENCES
 *     (see deletionPlan / removeWithDependents)
 */
import { transaction, promisify } from './db.js';
import { STORE_NAMES, CHOICE_LIST_STORE, DEFAULT_CHOICE_LISTS, CHOICE_DEFAULTS_VERSION } from './schema.js';
import { planDeletion, clearedRecords } from './integrity.js';
import { DEFAULT_TASKS } from '../logic/progress.js';

/** Current time as ISO string (one place, so tests can rely on the format). */
export function now() {
  return new Date().toISOString();
}

/**
 * Returns a plain deep copy. IndexedDB cannot store Vue's reactive
 * proxies (DataCloneError), so everything is copied before writing.
 */
function toPlain(value) {
  return JSON.parse(JSON.stringify(value));
}

/** Throws if `storeName` is not a known project-bound store. */
function assertStore(storeName) {
  if (!STORE_NAMES.includes(storeName)) throw new Error(`Unknown store: ${storeName}`);
}

/**
 * Lists records of a store. For `project` all projects are returned,
 * for other stores only those of the given project.
 * @param {string} storeName
 * @param {string} [projectId]
 * @returns {Promise<object[]>}
 */
export function list(storeName, projectId) {
  assertStore(storeName);
  return transaction([storeName], 'readonly', (s) => {
    const store = s[storeName];
    if (storeName === 'project' || projectId === undefined) return promisify(store.getAll());
    return promisify(store.index('projectId').getAll(projectId));
  });
}

/**
 * Reads one record by id.
 * @returns {Promise<object|undefined>}
 */
export function get(storeName, id) {
  assertStore(storeName);
  return transaction([storeName], 'readonly', (s) => promisify(s[storeName].get(id)));
}

/**
 * Creates or updates a record. Missing `id` → new record.
 * Sets timestamps and returns the stored record (a plain copy).
 * @param {string} storeName
 * @param {object} record
 * @returns {Promise<object>}
 */
export async function save(storeName, record) {
  assertStore(storeName);
  const data = toPlain(record);
  if (storeName !== 'project' && !data.projectId) {
    throw new Error(`Record in ${storeName} needs a projectId`);
  }
  const timestamp = now();
  if (!data.id) {
    data.id = crypto.randomUUID();
    data.createdAt = timestamp;
  }
  data.createdAt ??= timestamp;
  data.updatedAt = timestamp;
  data.note ??= '';
  if (storeName === 'cable') await assertCablePortsFree(data);
  return transaction([storeName], 'readwrite', async (s) => {
    await promisify(s[storeName].put(data));
    return data;
  });
}

/**
 * Checks the cable rules before saving.
 * @throws Error (German message) if a port is missing, used twice or already cabled
 */
async function assertCablePortsFree(cable) {
  if (!cable.portAId || !cable.portBId) throw new Error('Ein Kabel braucht zwei Ports.');
  if (cable.portAId === cable.portBId) throw new Error('Ein Kabel kann nicht zweimal am selben Port enden.');
  const others = await transaction(['cable'], 'readonly', async (s) => [
    ...(await promisify(s.cable.index('portAId').getAll(cable.portAId))),
    ...(await promisify(s.cable.index('portBId').getAll(cable.portAId))),
    ...(await promisify(s.cable.index('portAId').getAll(cable.portBId))),
    ...(await promisify(s.cable.index('portBId').getAll(cable.portBId))),
  ]);
  if (others.some((c) => c.id !== cable.id)) {
    throw new Error('Mindestens einer der Ports ist bereits mit einem anderen Kabel verbunden.');
  }
}

/**
 * Deletes one record by id WITHOUT checking references. UI code should
 * use removeWithDependents instead.
 */
export function remove(storeName, id) {
  assertStore(storeName);
  return transaction([storeName], 'readwrite', (s) => promisify(s[storeName].delete(id)));
}

/**
 * Deletes a project and every record that belongs to it.
 * @param {string} projectId
 */
export function removeProject(projectId) {
  return transaction(STORE_NAMES, 'readwrite', async (s) => {
    for (const name of STORE_NAMES) {
      if (name === 'project') continue;
      const keys = await promisify(s[name].index('projectId').getAllKeys(projectId));
      for (const key of keys) s[name].delete(key);
    }
    await promisify(s.project.delete(projectId));
  });
}

/**
 * Returns all records of a project grouped by store name
 * (`{ project: [p], site: [...], ... }`). Used for export and documents.
 */
export function loadProjectData(projectId) {
  return transaction(STORE_NAMES, 'readonly', async (s) => {
    const data = {};
    for (const name of STORE_NAMES) {
      data[name] = name === 'project'
        ? [await promisify(s.project.get(projectId))].filter(Boolean)
        : await promisify(s[name].index('projectId').getAll(projectId));
    }
    return data;
  });
}

/** Returns all records of all stores grouped by store name. */
export function loadAllData() {
  return transaction(STORE_NAMES, 'readonly', async (s) => {
    const data = {};
    for (const name of STORE_NAMES) data[name] = await promisify(s[name].getAll());
    return data;
  });
}

/**
 * Writes records grouped by store name in one transaction (no timestamp
 * changes — records are stored exactly as given). Used by import.
 * @param {Object<string, object[]>} data
 */
export function putAll(data) {
  data = toPlain(data);
  const names = Object.keys(data).filter((n) => STORE_NAMES.includes(n));
  if (names.length === 0) return Promise.resolve();
  return transaction(names, 'readwrite', (s) => {
    for (const name of names) for (const record of data[name]) s[name].put(record);
  });
}

/**
 * Looks up existing records by id, for many stores at once.
 * @param {Object<string, string[]>} idsByStore
 * @returns {Promise<Object<string, Map<string, object>>>} store → (id → record)
 */
export function findExisting(idsByStore) {
  const names = Object.keys(idsByStore).filter((n) => STORE_NAMES.includes(n));
  if (names.length === 0) return Promise.resolve({});
  return transaction(names, 'readonly', async (s) => {
    const result = {};
    for (const name of names) {
      result[name] = new Map();
      for (const id of idsByStore[name]) {
        const record = await promisify(s[name].get(id));
        if (record) result[name].set(id, record);
      }
    }
    return result;
  });
}

/**
 * Describes what deleting a record would do (see js/data/integrity.js).
 * @returns {Promise<{remove, clear, blockers}>}
 */
export async function deletionPlan(storeName, id) {
  const record = await get(storeName, id);
  if (!record) return { remove: [], clear: [], blockers: [] };
  return planDeletion(await loadProjectData(record.projectId), storeName, id);
}

/**
 * Deletes a record together with everything that belongs to it
 * (cascade) and empties references to it (clear), in one transaction.
 * @throws Error (German message) if other records block the deletion
 */
export async function removeWithDependents(storeName, id) {
  const plan = await deletionPlan(storeName, id);
  if (plan.blockers.length) {
    throw new Error('Das Objekt wird noch verwendet und kann nicht gelöscht werden.');
  }
  const deletedIds = new Set(plan.remove.map((r) => r.record.id));
  const updates = clearedRecords(plan, deletedIds);
  const timestamp = now();
  const names = [...new Set([...plan.remove, ...updates].map((r) => r.store))];
  if (names.length === 0) return;
  await transaction(names, 'readwrite', (s) => {
    for (const { store, record } of plan.remove) s[store].delete(record.id);
    for (const { store, record } of updates) s[store].put(toPlain({ ...record, updatedAt: timestamp }));
  });
}

/**
 * Creates several records of one store in one transaction
 * (bulk entry). Same rules as save().
 * @returns {Promise<object[]>} the stored records
 */
export function saveMany(storeName, records) {
  assertStore(storeName);
  const timestamp = now();
  const prepared = records.map((record) => {
    const data = toPlain(record);
    if (storeName !== 'project' && !data.projectId) throw new Error(`Record in ${storeName} needs a projectId`);
    data.id ??= crypto.randomUUID();
    data.createdAt ??= timestamp;
    data.updatedAt = timestamp;
    data.note ??= '';
    return data;
  });
  return transaction([storeName], 'readwrite', (s) => {
    for (const data of prepared) s[storeName].put(data);
    return prepared;
  });
}

/**
 * Creates front/back port pairs for a passive component (outlet or patch
 * panel), one pair per connector, coupled via `coupledPortId`.
 * @param {'outlet'|'patchPanel'} ownerType
 * @param {object} owner the outlet / patch panel record
 * @param {string[]} connectors e.g. ['A', 'B'] or ['1', …, '24']
 * @param {string} [type] port type value (choice list portType)
 */
export function createPassivePorts(ownerType, owner, connectors, type = 'rj45') {
  const ports = [];
  for (const connector of connectors) {
    const front = { id: crypto.randomUUID(), side: 'front' };
    const back = { id: crypto.randomUUID(), side: 'back' };
    for (const [port, other] of [[front, back], [back, front]]) {
      ports.push({
        ...port, projectId: owner.projectId, ownerType, ownerId: owner.id, connector, number: '',
        type, speed: '', coupledPortId: other.id, networkId: null, taggedNetworkIds: [], markedFree: false,
      });
    }
  }
  return saveMany('port', ports);
}

/**
 * Creates ports on a device (bulk entry).
 * @param {object} device
 * @param {string[]} numbers port names, e.g. from portNumbers()
 * @param {{type?: string, speed?: string, networkId?: string|null}} [props]
 */
export function createDevicePorts(device, numbers, props = {}) {
  return saveMany('port', numbers.map((number) => ({
    projectId: device.projectId, ownerType: 'device', ownerId: device.id, number, connector: '', side: null,
    type: props.type ?? 'rj45', speed: props.speed ?? '', coupledPortId: null,
    networkId: props.networkId ?? null, taggedNetworkIds: [], markedFree: false,
  })));
}

/**
 * Couples two ports of a pass-through device (powerline adapter, media
 * converter) or removes the coupling of a port (otherId = null). Former
 * partners of both ports are released.
 * @param {object[]} ports all ports of the device
 */
export function setPortCoupling(ports, portId, otherId) {
  const byId = new Map(ports.map((p) => [p.id, { ...p }]));
  const changed = new Set();
  const release = (id) => {
    const p = byId.get(id);
    if (!p?.coupledPortId) return;
    const partner = byId.get(p.coupledPortId);
    if (partner) { partner.coupledPortId = null; changed.add(partner.id); }
    p.coupledPortId = null;
    changed.add(p.id);
  };
  release(portId);
  if (otherId) {
    release(otherId);
    byId.get(portId).coupledPortId = otherId;
    byId.get(otherId).coupledPortId = portId;
    changed.add(otherId);
  }
  changed.add(portId);
  return saveMany('port', [...changed].map((id) => byId.get(id)));
}

/**
 * Copies a device as template: all fields and its ports, but with a new
 * name, without rack position, serial number, IP addresses and cables.
 * @returns {Promise<object>} the new device
 */
export async function copyDevice(deviceId) {
  const device = await get('device', deviceId);
  if (!device) throw new Error('Gerät nicht gefunden.');
  const copy = {
    ...device, id: undefined, createdAt: undefined,
    name: `${device.name} (Kopie)`, serialNumber: '', rackPosition: null,
  };
  const saved = await save('device', copy);
  const ports = await transaction(['port'], 'readonly', (s) => promisify(s.port.index('ownerId').getAll(deviceId)));
  if (ports.length) {
    // new ids, pass-through couplings point to the copied ports, MAC addresses are unique per device
    const newIds = new Map(ports.map((p) => [p.id, crypto.randomUUID()]));
    await saveMany('port', ports.map((p) => ({
      ...p, id: newIds.get(p.id), createdAt: undefined, ownerId: saved.id, macAddress: '',
      coupledPortId: newIds.get(p.coupledPortId) ?? null,
    })));
  }
  return saved;
}

/**
 * Writes a device import plan (js/logic/inventoryImport.js): new and
 * updated devices, ports with MAC addresses and IP addresses — rows with
 * status create/update only.
 * @returns {Promise<{devices: number, ports: number, ipAddresses: number}>}
 */
export async function importDevicePlan(plan) {
  const rows = plan.rows.filter((r) => r.status === 'create' || r.status === 'update');
  const devices = rows.map((r) => r.device);
  const ports = rows.flatMap((r) => r.ports);
  const ipAddresses = rows.flatMap((r) => r.ipAddresses);
  if (devices.length) await saveMany('device', devices);
  if (ports.length) await saveMany('port', ports);
  if (ipAddresses.length) await saveMany('ipAddress', ipAddresses);
  return { devices: devices.length, ports: ports.length, ipAddresses: ipAddresses.length };
}

/**
 * Creates the predefined checklist (manual tasks) of a project.
 * @returns {Promise<object[]>} the created task records
 */
export function createDefaultTasks(projectId) {
  return saveMany('task', DEFAULT_TASKS.map((t) => ({
    projectId, area: t.area, description: t.description, status: 'open', doneAt: '', predefined: true,
  })));
}

/** True if at least one project exists. */
export async function hasData() {
  return (await list('project')).length > 0;
}

/** Returns all choice lists (global, not project-bound). */
export function listChoiceLists() {
  return transaction([CHOICE_LIST_STORE], 'readonly', (s) => promisify(s[CHOICE_LIST_STORE].getAll()));
}

/**
 * Brings the choice lists up to the current defaults (runs at start):
 *   - adds lists that are missing (introduced by a newer app version)
 *   - adds entries introduced after the list's `defaultsVersion` (once;
 *     entries the user removed afterwards stay removed)
 * Labels and order the user changed are never touched.
 */
export async function ensureDefaultChoiceLists() {
  const existing = new Map((await listChoiceLists()).map((l) => [l.id, l]));
  const changed = [];
  for (const def of DEFAULT_CHOICE_LISTS) {
    const list = existing.get(def.id);
    if (!list) {
      changed.push({ ...structuredClone(def), defaultsVersion: CHOICE_DEFAULTS_VERSION });
      continue;
    }
    const version = list.defaultsVersion ?? 1;
    if (version >= CHOICE_DEFAULTS_VERSION) continue;
    const values = new Set(list.entries.map((e) => e.value));
    const added = def.entries.filter((e) => (e.since ?? 1) > version && !values.has(e.value));
    changed.push({ ...list, entries: [...list.entries, ...structuredClone(added)], defaultsVersion: CHOICE_DEFAULTS_VERSION });
  }
  if (changed.length) await putChoiceLists(changed);
}

/** Stores one choice list (insert or replace). */
export function saveChoiceList(list) {
  return putChoiceLists([list]);
}

/** Stores choice lists (overwrites lists with the same id). */
export function putChoiceLists(lists) {
  lists = toPlain(lists);
  return transaction([CHOICE_LIST_STORE], 'readwrite', (s) => {
    for (const list of lists) s[CHOICE_LIST_STORE].put(list);
  });
}
