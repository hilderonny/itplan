/**
 * HTTP access to the server API. Only js/data/repository.js,
 * js/data/session.js and the user administration use this module.
 *
 * Rules:
 *   - paths are relative (`api/...`), so the app also works behind a
 *     reverse proxy under a sub-path
 *   - errors are thrown as Error with the server's German message and
 *     `status`; a 401 (session expired) notifies `onUnauthorized`
 */

let unauthorizedHandler = () => {};

/** Registers the function called when the server answers 401. */
export function onUnauthorized(handler) {
  unauthorizedHandler = handler;
}

/**
 * Calls the API and returns the parsed JSON answer.
 * @param {'GET'|'POST'|'PUT'|'DELETE'} method
 * @param {string} path e.g. `records/device?projectId=…`
 * @param {any} [body] sent as JSON
 * @returns {Promise<any>}
 */
export async function api(method, path, body) {
  let res;
  try {
    res = await fetch(`api/${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    });
  } catch {
    throw new Error('Der Server ist nicht erreichbar.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== 'login') unauthorizedHandler();
    const err = new Error(data.error || `Fehler ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}
