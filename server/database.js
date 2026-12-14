/**
 * SQLite storage of the server (built-in `node:sqlite`, no packages).
 *
 * Responsibilities:
 *   - open/create the database file and its tables
 *   - generic record storage: every domain record is stored as JSON in
 *     table `record` (store name + id), `projectId` as own column for lookups
 *   - choice lists (global), users and sessions
 *
 * Rules:
 *   - only server/records.js and server/auth.js use this module
 *   - node:sqlite is synchronous: one request handler runs without
 *     interruption, so a sequence of calls is atomic as long as it does not
 *     await anything. Multi-statement writes still use `inTransaction`.
 */
import { DatabaseSync } from 'node:sqlite';

let db = null;

/**
 * Opens the database file (created if missing) and creates the tables.
 * @param {string} path file path, or ':memory:' for tests
 */
export function openDatabase(path) {
  db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS record (
      store TEXT NOT NULL,
      id TEXT NOT NULL,
      projectId TEXT,
      data TEXT NOT NULL,
      PRIMARY KEY (store, id)
    );
    CREATE INDEX IF NOT EXISTS record_project ON record (projectId);
    CREATE TABLE IF NOT EXISTS choiceList (id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS user (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      displayName TEXT NOT NULL,
      role TEXT NOT NULL,
      passwordHash TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS session (
      token TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );
  `);
}

/** Closes the database (tests). */
export function closeDatabase() {
  db?.close();
  db = null;
}

/**
 * Runs `work()` inside one SQLite transaction (all or nothing).
 * @template T
 * @param {() => T} work synchronous function
 * @returns {T}
 */
export function inTransaction(work) {
  db.exec('BEGIN');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// ---------- domain records ----------

/** All records of a store, optionally only those of one project. */
export function listRecords(store, projectId) {
  const rows = projectId === undefined
    ? db.prepare('SELECT data FROM record WHERE store = ?').all(store)
    : db.prepare('SELECT data FROM record WHERE store = ? AND projectId = ?').all(store, projectId);
  return rows.map((r) => JSON.parse(r.data));
}

/** One record or undefined. */
export function getRecord(store, id) {
  const row = db.prepare('SELECT data FROM record WHERE store = ? AND id = ?').get(store, id);
  return row ? JSON.parse(row.data) : undefined;
}

/** Inserts or replaces a record exactly as given. */
export function putRecord(store, record) {
  db.prepare('INSERT OR REPLACE INTO record (store, id, projectId, data) VALUES (?, ?, ?, ?)')
    .run(store, record.id, store === 'project' ? record.id : record.projectId ?? null, JSON.stringify(record));
}

/** Deletes one record. */
export function deleteRecord(store, id) {
  db.prepare('DELETE FROM record WHERE store = ? AND id = ?').run(store, id);
}

/** Deletes a project and all its records (project rows have projectId = own id). */
export function deleteProjectRecords(projectId) {
  db.prepare('DELETE FROM record WHERE projectId = ?').run(projectId);
}

// ---------- choice lists ----------

/** All choice lists. */
export function listChoiceLists() {
  return db.prepare('SELECT data FROM choiceList').all().map((r) => JSON.parse(r.data));
}

/** Inserts or replaces a choice list. */
export function putChoiceList(list) {
  db.prepare('INSERT OR REPLACE INTO choiceList (id, data) VALUES (?, ?)').run(list.id, JSON.stringify(list));
}

// ---------- users and sessions ----------

/** All users (with password hash — callers must strip it before sending). */
export function listUsers() {
  return db.prepare('SELECT * FROM user ORDER BY name').all().map((u) => ({ ...u }));
}

/** One user by id or undefined. */
export function getUser(id) {
  const u = db.prepare('SELECT * FROM user WHERE id = ?').get(id);
  return u ? { ...u } : undefined;
}

/** One user by login name or undefined. */
export function getUserByName(name) {
  const u = db.prepare('SELECT * FROM user WHERE name = ?').get(name);
  return u ? { ...u } : undefined;
}

/** Inserts or replaces a user. */
export function putUser(u) {
  db.prepare(`INSERT OR REPLACE INTO user (id, name, displayName, role, passwordHash, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).run(u.id, u.name, u.displayName, u.role, u.passwordHash, u.createdAt, u.updatedAt);
}

/** Deletes a user and their sessions. */
export function deleteUser(id) {
  db.prepare('DELETE FROM session WHERE userId = ?').run(id);
  db.prepare('DELETE FROM user WHERE id = ?').run(id);
}

/** Stores a session token. */
export function putSession(token, userId, createdAt) {
  db.prepare('INSERT INTO session (token, userId, createdAt) VALUES (?, ?, ?)').run(token, userId, createdAt);
}

/** Session row or undefined. */
export function getSession(token) {
  const s = db.prepare('SELECT * FROM session WHERE token = ?').get(token);
  return s ? { ...s } : undefined;
}

/** Deletes one session. */
export function deleteSession(token) {
  db.prepare('DELETE FROM session WHERE token = ?').run(token);
}

/** Deletes all sessions of a user except `keepToken` (after a password change). */
export function deleteSessionsOfUser(userId, keepToken = '') {
  db.prepare('DELETE FROM session WHERE userId = ? AND token <> ?').run(userId, keepToken);
}

/** Deletes sessions created before the given ISO time. */
export function deleteSessionsBefore(isoTime) {
  db.prepare('DELETE FROM session WHERE createdAt < ?').run(isoTime);
}
