/**
 * Users, passwords and sessions.
 *
 * Responsibilities:
 *   - password hashing (scrypt from node:crypto, random salt per user)
 *   - login/logout with a random session token in an HttpOnly cookie
 *   - user management for admins (roles: 'admin', 'author')
 *   - first start: create the user `admin` (password from option/env or random)
 *
 * Rules:
 *   - password hashes never leave the server (see publicUser)
 *   - the last admin cannot be deleted or demoted
 */
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import * as db from './database.js';
import { ClientError, now } from './records.js';

export const ROLES = ['admin', 'author'];
const COOKIE = 'itplan_session';
const SESSION_DAYS = 30;
const MIN_PASSWORD = 8;

/** Hashes a password as `scrypt$<salt hex>$<hash hex>`. */
export function hashPassword(password) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 64).toString('hex')}`;
}

/** True if `password` matches the stored hash. */
export function verifyPassword(password, stored) {
  const [kind, saltHex, hashHex] = String(stored).split('$');
  if (kind !== 'scrypt') return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = scryptSync(String(password), Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(actual, expected);
}

/** User without password hash (safe to send to the browser). */
export function publicUser(u) {
  return { id: u.id, name: u.name, displayName: u.displayName, role: u.role, createdAt: u.createdAt, updatedAt: u.updatedAt };
}

/**
 * Creates the user `admin` if there are no users yet.
 * @param {string} [password] initial password; random if empty
 * @returns {string|null} the password if a user was created, else null
 */
export function ensureAdmin(password) {
  if (db.listUsers().length) return null;
  const pw = password || randomBytes(9).toString('base64url');
  const t = now();
  db.putUser({ id: randomUUID(), name: 'admin', displayName: 'Administrator', role: 'admin', passwordHash: hashPassword(pw), createdAt: t, updatedAt: t });
  return pw;
}

/** Reads the session token from the Cookie header. */
export function tokenFromRequest(req) {
  const cookies = Object.fromEntries((req.headers.cookie ?? '').split(';').map((c) => c.trim().split('=')));
  return cookies[COOKIE] ?? '';
}

/** The logged-in user of a request or undefined. */
export function currentUser(req) {
  const token = tokenFromRequest(req);
  if (!token) return undefined;
  const session = db.getSession(token);
  if (!session) return undefined;
  if (Date.parse(session.createdAt) < Date.now() - SESSION_DAYS * 86400000) {
    db.deleteSession(token);
    return undefined;
  }
  return db.getUser(session.userId);
}

/**
 * Checks name and password and starts a session.
 * @returns {{user: object, cookie: string}} cookie = Set-Cookie header value
 */
export function login(name, password) {
  const u = db.getUserByName(String(name ?? '').trim());
  if (!u || !verifyPassword(password ?? '', u.passwordHash)) throw new ClientError('Benutzername oder Passwort falsch.', 401);
  db.deleteSessionsBefore(new Date(Date.now() - SESSION_DAYS * 86400000).toISOString());
  const token = randomBytes(32).toString('base64url');
  db.putSession(token, u.id, now());
  return { user: publicUser(u), cookie: `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_DAYS * 86400}` };
}

/** Ends the session of a request; returns the Set-Cookie value that clears the cookie. */
export function logout(req) {
  const token = tokenFromRequest(req);
  if (token) db.deleteSession(token);
  return `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`;
}

/** All users (without hashes). */
export function listUsers() {
  return db.listUsers().map(publicUser);
}

function checkPassword(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) {
    throw new ClientError(`Das Passwort muss mindestens ${MIN_PASSWORD} Zeichen lang sein.`);
  }
}

function adminCount() {
  return db.listUsers().filter((u) => u.role === 'admin').length;
}

/**
 * Creates or updates a user (admin only). On update the password is
 * changed only if one is given.
 * @param {{id?, name, displayName, role, password?}} input
 */
export function saveUser(input) {
  const name = String(input?.name ?? '').trim();
  const displayName = String(input?.displayName ?? '').trim();
  if (!/^[A-Za-z0-9._-]{2,40}$/.test(name)) throw new ClientError('Benutzername: 2–40 Zeichen, nur Buchstaben, Ziffern, Punkt, Bindestrich, Unterstrich.');
  if (!displayName) throw new ClientError('Bitte den vollständigen Namen angeben (er erscheint in den Dokumenten).');
  if (!ROLES.includes(input.role)) throw new ClientError('Unbekannte Rolle.');
  const old = input.id ? db.getUser(input.id) : undefined;
  if (input.id && !old) throw new ClientError('Benutzer nicht gefunden.', 404);
  const sameName = db.getUserByName(name);
  if (sameName && sameName.id !== old?.id) throw new ClientError('Der Benutzername ist schon vergeben.');
  if (old?.role === 'admin' && input.role !== 'admin' && adminCount() === 1) throw new ClientError('Der letzte Administrator kann nicht herabgestuft werden.');
  if (!old || input.password) checkPassword(input.password);
  const t = now();
  const u = {
    id: old?.id ?? randomUUID(), name, displayName, role: input.role,
    passwordHash: input.password ? hashPassword(input.password) : old.passwordHash,
    createdAt: old?.createdAt ?? t, updatedAt: t,
  };
  db.putUser(u);
  if (old && input.password) db.deleteSessionsOfUser(u.id);
  return publicUser(u);
}

/** Deletes a user (admin only; not oneself, not the last admin). */
export function deleteUser(id, actingUser) {
  const u = db.getUser(id);
  if (!u) throw new ClientError('Benutzer nicht gefunden.', 404);
  if (u.id === actingUser.id) throw new ClientError('Das eigene Konto kann nicht gelöscht werden.');
  if (u.role === 'admin' && adminCount() === 1) throw new ClientError('Der letzte Administrator kann nicht gelöscht werden.');
  db.deleteUser(id);
}

/** Changes the own password (needs the current one); other sessions end. */
export function changeOwnPassword(req, user, currentPassword, newPassword) {
  if (!verifyPassword(currentPassword ?? '', user.passwordHash)) throw new ClientError('Das bisherige Passwort ist falsch.');
  checkPassword(newPassword);
  db.putUser({ ...user, passwordHash: hashPassword(newPassword), updatedAt: now() });
  db.deleteSessionsOfUser(user.id, tokenFromRequest(req));
}

/** Sets a new password for a user by name (command line, emergency). */
export function resetPassword(name, password) {
  const u = db.getUserByName(name);
  if (!u) throw new Error(`Benutzer ${name} nicht gefunden.`);
  checkPassword(password);
  db.putUser({ ...u, passwordHash: hashPassword(password), updatedAt: now() });
  db.deleteSessionsOfUser(u.id);
}
