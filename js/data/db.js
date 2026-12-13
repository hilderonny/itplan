/**
 * Low-level IndexedDB access. This is the ONLY module that touches
 * `indexedDB` directly. Everything else goes through repository.js.
 *
 * Responsibilities:
 *   - open the database and create/upgrade object stores from schema.js
 *   - seed default choice lists on first start
 *   - offer a small promise-based transaction helper
 */
import { DB_NAME, DB_VERSION, STORES, CHOICE_LIST_STORE, DEFAULT_CHOICE_LISTS, CHOICE_DEFAULTS_VERSION } from './schema.js';

let dbPromise = null;

/**
 * Opens the database (once) and returns the IDBDatabase.
 * @returns {Promise<IDBDatabase>}
 */
export function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => upgrade(request.result, request.transaction);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return dbPromise;
}

/**
 * Creates missing stores and indexes. Runs inside the version-change
 * transaction, so it must not await anything.
 */
function upgrade(db, transaction) {
  for (const def of STORES) {
    const store = db.objectStoreNames.contains(def.name)
      ? transaction.objectStore(def.name)
      : db.createObjectStore(def.name, { keyPath: 'id' });
    const indexes = def.name === 'project' ? def.indexes : ['projectId', ...def.indexes];
    for (const field of indexes) {
      if (!store.indexNames.contains(field)) store.createIndex(field, field);
    }
  }
  if (!db.objectStoreNames.contains(CHOICE_LIST_STORE)) {
    const store = db.createObjectStore(CHOICE_LIST_STORE, { keyPath: 'id' });
    for (const list of DEFAULT_CHOICE_LISTS) store.put({ ...structuredClone(list), defaultsVersion: CHOICE_DEFAULTS_VERSION });
  }
}

/** Wraps an IDBRequest in a promise. */
export function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Runs `work(stores)` inside one transaction and resolves when the
 * transaction has completed. `stores` maps store name → IDBObjectStore.
 * @param {string[]} storeNames
 * @param {'readonly'|'readwrite'} mode
 * @param {(stores: Object<string, IDBObjectStore>) => any} work
 * @returns {Promise<any>} the value returned (or resolved) by `work`
 */
export async function transaction(storeNames, mode, work) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeNames, mode);
    const stores = Object.fromEntries(storeNames.map((n) => [n, tx.objectStore(n)]));
    let result;
    Promise.resolve(work(stores)).then((r) => { result = r; }, (err) => { tx.abort(); reject(err); });
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
