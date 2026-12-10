/**
 * Central data layer. The UI reads and writes domain data ONLY through
 * these functions — never through indexedDB or db.js directly.
 *
 * Rules enforced here:
 *   - every record gets a UUID `id` and `createdAt`/`updatedAt` timestamps
 *   - project-bound records must carry a `projectId`
 *   - deleting a project deletes all records of that project in all stores
 */
import { transaction, promisify } from './db.js';
import { STORE_NAMES, CHOICE_LIST_STORE } from './schema.js';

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
export function save(storeName, record) {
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
  return transaction([storeName], 'readwrite', async (s) => {
    await promisify(s[storeName].put(data));
    return data;
  });
}

/** Deletes one record by id. Does not cascade (use removeProject for projects). */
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

/** True if at least one project exists. */
export async function hasData() {
  return (await list('project')).length > 0;
}

/** Returns all choice lists (global, not project-bound). */
export function listChoiceLists() {
  return transaction([CHOICE_LIST_STORE], 'readonly', (s) => promisify(s[CHOICE_LIST_STORE].getAll()));
}

/** Stores choice lists (overwrites lists with the same id). */
export function putChoiceLists(lists) {
  lists = toPlain(lists);
  return transaction([CHOICE_LIST_STORE], 'readwrite', (s) => {
    for (const list of lists) s[CHOICE_LIST_STORE].put(list);
  });
}
