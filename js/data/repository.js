/**
 * Central data layer of the browser app. The UI reads and writes domain
 * data ONLY through these functions. They call the server API
 * (js/data/api.js); the server stores the data and enforces the rules:
 *   - every record gets a UUID `id` and `createdAt`/`updatedAt` timestamps
 *   - project-bound records must carry a `projectId`
 *   - saving a record someone else changed meanwhile fails (conflict)
 *   - a cable connects two different ports; a port has at most one cable
 *   - deleting a record follows the rules in schema.js REFERENCES
 *   - deleting a project deletes all records of that project
 * Helpers that create several records (ports, tasks, device copy) stay
 * here and use saveMany.
 */
import { api } from './api.js';
import { STORE_NAMES } from './schema.js';
import { DEFAULT_TASKS } from '../logic/progress.js';
import { uuid } from '../util/uuid.js';

/** Current time as ISO string (one place, so tests can rely on the format). */
export function now() {
  return new Date().toISOString();
}

/** Plain deep copy (Vue's reactive proxies → plain JSON data). */
function toPlain(value) {
  return JSON.parse(JSON.stringify(value));
}

/** Throws if `storeName` is not a known project-bound store. */
function assertStore(storeName) {
  if (!STORE_NAMES.includes(storeName)) throw new Error(`Unknown store: ${storeName}`);
}

const enc = encodeURIComponent;

/**
 * Lists records of a store. For `project` all projects are returned,
 * for other stores only those of the given project.
 * @param {string} storeName
 * @param {string} [projectId]
 * @returns {Promise<object[]>}
 */
export function list(storeName, projectId) {
  assertStore(storeName);
  return api('GET', `records/${enc(storeName)}${projectId === undefined ? '' : `?projectId=${enc(projectId)}`}`);
}

/**
 * Reads one record by id.
 * @returns {Promise<object|undefined>}
 */
export async function get(storeName, id) {
  assertStore(storeName);
  try {
    return await api('GET', `records/${enc(storeName)}/${enc(id)}`);
  } catch (e) {
    if (e.status === 404) return undefined;
    throw e;
  }
}

/**
 * Creates or updates a record. Missing `id` → new record.
 * Returns the stored record (with timestamps set by the server).
 * @param {string} storeName
 * @param {object} record
 * @returns {Promise<object>}
 */
export async function save(storeName, record) {
  return (await saveMany(storeName, [record]))[0];
}

/**
 * Creates or updates several records of one store in one transaction
 * (bulk entry). Same rules as save().
 * @returns {Promise<object[]>} the stored records
 */
export function saveMany(storeName, records) {
  assertStore(storeName);
  return api('POST', `records/${enc(storeName)}`, toPlain(records));
}

/**
 * Deletes a project and every record that belongs to it.
 * @param {string} projectId
 */
export function removeProject(projectId) {
  return api('DELETE', `projects/${enc(projectId)}`);
}

/**
 * Returns all records of a project grouped by store name
 * (`{ project: [p], site: [...], ... }`). Used for export and documents.
 */
export function loadProjectData(projectId) {
  return api('GET', `projects/${enc(projectId)}`);
}

/** Returns all records of all stores grouped by store name. */
export function loadAllData() {
  return api('GET', 'data');
}

/**
 * Writes records grouped by store name in one transaction (no timestamp
 * changes — records are stored exactly as given). Used by import.
 * @param {Object<string, object[]>} data
 */
export function putAll(data) {
  return api('POST', 'import', toPlain(data));
}

/**
 * Looks up existing records by id, for many stores at once.
 * @param {Object<string, string[]>} idsByStore
 * @returns {Promise<Object<string, Map<string, object>>>} store → (id → record)
 */
export async function findExisting(idsByStore) {
  const found = await api('POST', 'find-existing', idsByStore);
  return Object.fromEntries(Object.entries(found).map(([store, byId]) => [store, new Map(Object.entries(byId))]));
}

/**
 * Describes what deleting a record would do (see js/data/integrity.js).
 * @returns {Promise<{remove, clear, blockers}>}
 */
export function deletionPlan(storeName, id) {
  assertStore(storeName);
  return api('GET', `deletion-plan/${enc(storeName)}/${enc(id)}`);
}

/**
 * Deletes a record together with everything that belongs to it
 * (cascade) and empties references to it (clear), in one transaction.
 * @throws Error (German message) if other records block the deletion
 */
export function removeWithDependents(storeName, id) {
  assertStore(storeName);
  return api('DELETE', `records/${enc(storeName)}/${enc(id)}`);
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
    const front = { id: uuid(), side: 'front' };
    const back = { id: uuid(), side: 'back' };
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
  const ports = (await list('port', device.projectId)).filter((p) => p.ownerId === deviceId);
  if (ports.length) {
    // new ids, pass-through couplings point to the copied ports, MAC addresses are unique per device
    const newIds = new Map(ports.map((p) => [p.id, uuid()]));
    await saveMany('port', ports.map((p) => ({
      ...p, id: newIds.get(p.id), createdAt: undefined, ownerId: saved.id, macAddress: '',
      coupledPortId: newIds.get(p.coupledPortId) ?? null,
    })));
  }
  return saved;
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
  return api('GET', 'choice-lists');
}

/** Stores one choice list (insert or replace). */
export function saveChoiceList(list) {
  return putChoiceLists([list]);
}

/** Stores choice lists (overwrites lists with the same id). */
export function putChoiceLists(lists) {
  return api('PUT', 'choice-lists', toPlain(lists));
}
