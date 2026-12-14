/**
 * itplan server: delivers the browser app and a small JSON API.
 * Only Node.js built-ins (node:http, node:sqlite, node:crypto) — no packages.
 *
 * Start:        node server/server.js
 * Password:     node server/server.js reset-password <user> <new password>
 *
 * Configuration (environment variables):
 *   ITPLAN_PORT            port (default 8080)
 *   ITPLAN_HOST            listen address (default 0.0.0.0)
 *   ITPLAN_DB              SQLite file (default data/itplan.db next to the app)
 *   ITPLAN_ADMIN_PASSWORD  password of the user `admin` created on first start
 *                          (random and printed to the log if not set)
 *
 * Rules:
 *   - every /api/ route except login needs a session; /api/users needs role admin
 *   - write requests must be JSON (Content-Type check, protects against
 *     cross-site form posts together with the SameSite cookie)
 *   - only index.html, css/, js/ and icons/ are delivered as files
 */
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './database.js';
import * as records from './records.js';
import * as auth from './auth.js';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const PUBLIC = ['index.html', 'css', 'js', 'icons'];
const MAX_BODY = 50 * 1024 * 1024;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
};

/** Sends a JSON answer. */
function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

/** Reads and parses the JSON request body. */
async function readJson(req) {
  if (!(req.headers['content-type'] ?? '').startsWith('application/json')) {
    throw new records.ClientError('Anfrage muss JSON sein.', 415);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new records.ClientError('Die Daten sind zu groß.', 413);
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw new records.ClientError('Ungültiges JSON.');
  }
}

/** Delivers a static app file (or 404). */
async function serveFile(res, urlPath) {
  let rel = normalize(decodeURIComponent(urlPath)).replace(/^[/\\]+/, '');
  if (rel === '' || rel === '.') rel = 'index.html';
  const top = rel.split(sep)[0];
  if (rel.includes('..') || !PUBLIC.includes(top)) {
    res.writeHead(404).end('Nicht gefunden');
    return;
  }
  try {
    const body = await readFile(join(ROOT, rel));
    res.writeHead(200, {
      'Content-Type': MIME[extname(rel)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
    });
    res.end(body);
  } catch {
    res.writeHead(404).end('Nicht gefunden');
  }
}

/**
 * Handles one API request. `parts` are the path segments after /api/.
 * @returns {Promise<void>}
 */
async function handleApi(req, res, parts, query) {
  const method = req.method;
  const route = `${method} ${parts[0] ?? ''}`;

  if (route === 'POST login') {
    const body = await readJson(req);
    const { user, cookie } = auth.login(body?.name, body?.password);
    return sendJson(res, 200, user, { 'Set-Cookie': cookie });
  }
  if (route === 'POST logout') {
    return sendJson(res, 200, {}, { 'Set-Cookie': auth.logout(req) });
  }

  const user = auth.currentUser(req);
  if (!user) throw new records.ClientError('Bitte anmelden.', 401);
  const body = method === 'GET' || method === 'DELETE' ? null : await readJson(req);
  if (method !== 'GET' && method !== 'DELETE' && body === null) throw new records.ClientError('Leere Anfrage.');
  // DELETE carries no body; still require the JSON header as CSRF guard
  if (method === 'DELETE' && !(req.headers['content-type'] ?? '').startsWith('application/json')) {
    throw new records.ClientError('Anfrage muss JSON sein.', 415);
  }
  const [, a, b] = parts;

  switch (route) {
    case 'GET me': return sendJson(res, 200, auth.publicUser(user));
    case 'POST password':
      auth.changeOwnPassword(req, user, body.currentPassword, body.newPassword);
      return sendJson(res, 200, {});

    case 'GET users': case 'POST users': case 'DELETE users':
      if (user.role !== 'admin') throw new records.ClientError('Nur für Administratoren.', 403);
      if (method === 'GET') return sendJson(res, 200, auth.listUsers());
      if (method === 'POST') return sendJson(res, 200, auth.saveUser(body));
      auth.deleteUser(a, user);
      return sendJson(res, 200, {});

    case 'GET records':
      if (b) {
        const record = records.get(a, b);
        if (!record) throw new records.ClientError('Nicht gefunden.', 404);
        return sendJson(res, 200, record);
      }
      return sendJson(res, 200, records.list(a, query.get('projectId') ?? undefined));
    case 'POST records': return sendJson(res, 200, records.saveMany(a, body));
    case 'DELETE records':
      records.assertStore(a);
      records.removeWithDependents(a, b);
      return sendJson(res, 200, {});
    case 'GET deletion-plan':
      records.assertStore(a);
      return sendJson(res, 200, records.deletionPlan(a, b));

    case 'GET projects': return sendJson(res, 200, records.loadProjectData(a));
    case 'DELETE projects':
      records.removeProject(a);
      return sendJson(res, 200, {});
    case 'GET data': return sendJson(res, 200, records.loadAllData());
    case 'POST import':
      records.putAll(body);
      return sendJson(res, 200, {});
    case 'POST find-existing': return sendJson(res, 200, records.findExisting(body));

    case 'GET choice-lists': return sendJson(res, 200, records.listChoiceLists());
    case 'PUT choice-lists':
      records.putChoiceLists(body);
      return sendJson(res, 200, {});
    default:
      throw new records.ClientError('Unbekannte Anfrage.', 404);
  }
}

/**
 * Opens the database and starts the HTTP server.
 * @param {{port?: number, host?: string, dbPath?: string, adminPassword?: string}} [options]
 * @returns {Promise<{server: import('node:http').Server, initialAdminPassword: string|null}>}
 */
export async function startServer(options = {}) {
  const dbPath = options.dbPath ?? join(ROOT, 'data', 'itplan.db');
  if (dbPath !== ':memory:') await mkdir(dirname(dbPath), { recursive: true });
  openDatabase(dbPath);
  records.ensureDefaultChoiceLists();
  const initialAdminPassword = auth.ensureAdmin(options.adminPassword);

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const apiIndex = url.pathname.indexOf('/api/');
    try {
      if (apiIndex >= 0) {
        const parts = url.pathname.slice(apiIndex + 5).split('/').filter(Boolean).map(decodeURIComponent);
        await handleApi(req, res, parts, url.searchParams);
      } else if (req.method === 'GET' || req.method === 'HEAD') {
        await serveFile(res, url.pathname);
      } else {
        res.writeHead(405).end();
      }
    } catch (err) {
      if (err instanceof records.ClientError) sendJson(res, err.status, { error: err.message });
      else {
        console.error(err);
        sendJson(res, 500, { error: 'Interner Fehler auf dem Server.' });
      }
    }
  });
  await new Promise((resolve) => server.listen(options.port ?? 8080, options.host ?? '0.0.0.0', resolve));
  return { server, initialAdminPassword };
}

// ---------- command line ----------
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dbPath = process.env.ITPLAN_DB || undefined;
  if (process.argv[2] === 'reset-password') {
    const [, , , name, password] = process.argv;
    openDatabase(dbPath ?? join(ROOT, 'data', 'itplan.db'));
    auth.resetPassword(name, password);
    console.log(`Passwort von ${name} geändert.`);
  } else {
    const port = Number(process.env.ITPLAN_PORT || 8080);
    const host = process.env.ITPLAN_HOST || '0.0.0.0';
    const { initialAdminPassword } = await startServer({ port, host, dbPath, adminPassword: process.env.ITPLAN_ADMIN_PASSWORD });
    if (initialAdminPassword && !process.env.ITPLAN_ADMIN_PASSWORD) {
      console.log(`Erster Start: Benutzer "admin" angelegt, Passwort: ${initialAdminPassword}`);
    }
    console.log(`itplan läuft auf http://${host}:${port}/`);
  }
}
