/**
 * Domain operations of the server (the former IndexedDB part of
 * js/data/repository.js). The HTTP layer (server/server.js) calls these.
 *
 * Rules enforced here (valid for all users at once):
 *   - every record gets a UUID `id` and `createdAt`/`updatedAt` (server time)
 *   - project-bound records must carry a `projectId`
 *   - saving a record that someone else changed meanwhile is refused
 *     (the client sends the `updatedAt` it loaded; see ConflictError)
 *   - a cable connects two different ports; a port has at most one cable
 *   - deleting follows schema.js REFERENCES (shared js/data/integrity.js)
 *   - deleting a project deletes all its records
 */
import { randomUUID } from 'node:crypto';
import * as db from './database.js';
import { STORE_NAMES, DEFAULT_CHOICE_LISTS, CHOICE_DEFAULTS_VERSION } from '../js/data/schema.js';
import { planDeletion, clearedRecords } from '../js/data/integrity.js';

/** Error with a German message and an HTTP status for the client. */
export class ClientError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/** Current time as ISO string. */
export function now() {
  return new Date().toISOString();
}

/** Throws if `store` is not a known project-bound store. */
export function assertStore(store) {
  if (!STORE_NAMES.includes(store)) throw new ClientError(`Unbekannter Datenbereich: ${store}`, 404);
}

/** Lists records (all projects, or the records of one project). */
export function list(store, projectId) {
  assertStore(store);
  return db.listRecords(store, store === 'project' ? undefined : projectId);
}

/** One record or undefined. */
export function get(store, id) {
  assertStore(store);
  return db.getRecord(store, id);
}

/** Fills id, timestamps and note; checks projectId and edit conflicts. */
function prepare(store, record, timestamp) {
  const data = { ...record };
  if (store !== 'project' && !data.projectId) throw new ClientError(`Datensatz in ${store} braucht eine projectId.`);
  const old = data.id ? db.getRecord(store, data.id) : undefined;
  if (old && data.updatedAt && old.updatedAt !== data.updatedAt) {
    throw new ClientError('Der Datensatz wurde inzwischen von jemand anderem geändert. Bitte die Seite neu laden und die Änderung erneut eingeben.', 409);
  }
  data.id ||= randomUUID();
  data.createdAt = old?.createdAt ?? data.createdAt ?? timestamp;
  data.updatedAt = timestamp;
  data.note ??= '';
  return data;
}

/**
 * Creates or updates records of one store in one transaction.
 * @returns {object[]} the stored records
 */
export function saveMany(store, records) {
  assertStore(store);
  if (!Array.isArray(records)) throw new ClientError('Liste von Datensätzen erwartet.');
  const timestamp = now();
  return db.inTransaction(() => records.map((record) => {
    const data = prepare(store, record, timestamp);
    if (store === 'cable') assertCablePortsFree(data);
    db.putRecord(store, data);
    return data;
  }));
}

/** Checks the cable rules before saving. */
function assertCablePortsFree(cable) {
  if (!cable.portAId || !cable.portBId) throw new ClientError('Ein Kabel braucht zwei Ports.');
  if (cable.portAId === cable.portBId) throw new ClientError('Ein Kabel kann nicht zweimal am selben Port enden.');
  const ports = [cable.portAId, cable.portBId];
  const used = db.listRecords('cable', cable.projectId)
    .some((c) => c.id !== cable.id && (ports.includes(c.portAId) || ports.includes(c.portBId)));
  if (used) throw new ClientError('Mindestens einer der Ports ist bereits mit einem anderen Kabel verbunden.');
}

/** All records of a project grouped by store (`{ project: [p], site: [...] }`). */
export function loadProjectData(projectId) {
  const data = {};
  for (const name of STORE_NAMES) {
    data[name] = name === 'project' ? [db.getRecord('project', projectId)].filter(Boolean) : db.listRecords(name, projectId);
  }
  return data;
}

/** All records of all stores grouped by store. */
export function loadAllData() {
  return Object.fromEntries(STORE_NAMES.map((name) => [name, db.listRecords(name)]));
}

/** Deletes a project and all its records. */
export function removeProject(projectId) {
  db.inTransaction(() => db.deleteProjectRecords(projectId));
}

/** What deleting a record would do (see js/data/integrity.js). */
export function deletionPlan(store, id) {
  const record = get(store, id);
  if (!record) return { remove: [], clear: [], blockers: [] };
  return planDeletion(loadProjectData(record.projectId), store, id);
}

/**
 * Deletes a record with everything that belongs to it and clears
 * references to it, in one transaction.
 */
export function removeWithDependents(store, id) {
  const plan = deletionPlan(store, id);
  if (plan.blockers.length) throw new ClientError('Das Objekt wird noch verwendet und kann nicht gelöscht werden.', 409);
  const deletedIds = new Set(plan.remove.map((r) => r.record.id));
  const updates = clearedRecords(plan, deletedIds);
  const timestamp = now();
  db.inTransaction(() => {
    for (const { store: s, record } of plan.remove) db.deleteRecord(s, record.id);
    for (const { store: s, record } of updates) db.putRecord(s, { ...record, updatedAt: timestamp });
  });
}

/**
 * Writes records grouped by store exactly as given (import; no
 * timestamp changes, no conflict check — the client asked the user).
 */
export function putAll(data) {
  db.inTransaction(() => {
    for (const name of Object.keys(data ?? {}).filter((n) => STORE_NAMES.includes(n))) {
      for (const record of data[name]) {
        if (record && typeof record.id === 'string') db.putRecord(name, record);
      }
    }
  });
}

/**
 * Looks up existing records by id for many stores.
 * @param {Object<string, string[]>} idsByStore
 * @returns {Object<string, Object<string, object>>} store → id → record
 */
export function findExisting(idsByStore) {
  const result = {};
  for (const name of Object.keys(idsByStore ?? {}).filter((n) => STORE_NAMES.includes(n))) {
    result[name] = {};
    for (const id of idsByStore[name]) {
      const record = db.getRecord(name, id);
      if (record) result[name][id] = record;
    }
  }
  return result;
}

/** All choice lists. */
export function listChoiceLists() {
  return db.listChoiceLists();
}

/** Stores choice lists (overwrites lists with the same id). */
export function putChoiceLists(lists) {
  if (!Array.isArray(lists) || lists.some((l) => typeof l?.id !== 'string')) throw new ClientError('Ungültige Auswahllisten.');
  db.inTransaction(() => { for (const l of lists) db.putChoiceList(l); });
}

/**
 * Brings the choice lists up to the current defaults (runs at server start):
 *   - adds lists that are missing
 *   - adds entries introduced after the list's `defaultsVersion` (once;
 *     entries the user removed afterwards stay removed)
 * Labels and order the user changed are never touched.
 */
export function ensureDefaultChoiceLists() {
  const existing = new Map(db.listChoiceLists().map((l) => [l.id, l]));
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
  if (changed.length) putChoiceLists(changed);
}
