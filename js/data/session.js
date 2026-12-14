/**
 * Logged-in user of the browser app (reactive).
 *
 * Responsibilities: ask the server who is logged in, log in and out,
 * forget the user when the server answers 401 (session expired).
 * The user's `displayName` is printed into generated documents.
 */
import { reactive } from 'vue';
import { api, onUnauthorized } from './api.js';

/** `session.user` is null when nobody is logged in; `checked` after the first check. */
export const session = reactive({ user: null, checked: false });

onUnauthorized(() => { session.user = null; });

/** Asks the server for the current user (on start). */
export async function checkSession() {
  try {
    session.user = await api('GET', 'me');
  } catch {
    session.user = null;
  }
  session.checked = true;
}

/**
 * Logs in. Throws Error with a German message on wrong credentials.
 * @param {string} name
 * @param {string} password
 */
export async function login(name, password) {
  session.user = await api('POST', 'login', { name, password });
}

/** Logs out. */
export async function logout() {
  await api('POST', 'logout', {}).catch(() => {});
  session.user = null;
}

/** True if the logged-in user is an administrator. */
export function isAdmin() {
  return session.user?.role === 'admin';
}
