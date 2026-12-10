/**
 * End-to-end test in headless Chromium. Run before every pull request:
 *
 *   node tests/e2e.mjs
 *
 * Starts a static server whose root is the PARENT directory of this repo,
 * so the app is reachable under /<repo-folder>/ — just like GitHub Pages
 * serves it under /itplan/. Exit code 0 = all checks passed.
 * Screenshots are written to tests/output/ (git-ignored).
 *
 * See docs/dev/testing.md for how to extend this test.
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, readdir, mkdir, stat } from 'node:fs/promises';
import { join, dirname, basename, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// Playwright is pre-installed globally; require() finds it from any directory.
const { chromium } = createRequire(import.meta.url)('playwright');

const REPO = dirname(dirname(fileURLToPath(import.meta.url)));
const SERVE_ROOT = dirname(REPO);
const SUB_PATH = `/${basename(REPO)}/`;
const OUTPUT = join(REPO, 'tests', 'output');
const EXAMPLE = join(REPO, 'examples', 'beispielprojekt.json');

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
};

// ---------- tiny test helpers ----------
let failures = 0;
function check(condition, message) {
  console.log(`${condition ? '✔' : '✘'} ${message}`);
  if (!condition) failures += 1;
}

function startServer() {
  const server = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    try {
      const body = await readFile(join(SERVE_ROOT, path));
      res.writeHead(200, { 'Content-Type': MIME[extname(path)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('not found');
    }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/** All files the app needs at runtime (must all be listed in sw.js). */
async function appFiles() {
  const result = ['index.html', 'manifest.webmanifest'];
  for (const dir of ['css', 'js', 'icons']) {
    const walk = async (d) => {
      for (const entry of await readdir(d)) {
        const full = join(d, entry);
        if ((await stat(full)).isDirectory()) await walk(full);
        else if (!full.endsWith('.txt')) result.push(relative(REPO, full)); // .txt = licence files, not needed at runtime
      }
    };
    await walk(join(REPO, dir));
  }
  return result;
}

/** Waits up to 5 s for a selector; true if it became visible. */
async function visible(page, selector) {
  return page.waitForSelector(selector, { timeout: 5000 }).then(() => true, () => false);
}

/** Imports a JSON file via the import page; returns the summary text. */
async function importFile(page, filePath) {
  await page.goto(`${baseUrl}#/data`);
  await page.setInputFiles('[data-test=import-file]', filePath);
  await page.waitForSelector('[data-test=import-summary], [data-test=import-error]');
  return page.locator('[data-test=import-summary]').innerText();
}

// ---------- test run ----------
const server = await startServer();
const baseUrl = `http://127.0.0.1:${server.address().port}${SUB_PATH}`;
await mkdir(OUTPUT, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ acceptDownloads: true });
const page = await context.newPage();

const consoleErrors = [];
const foreignRequests = [];
page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
page.on('pageerror', (err) => consoleErrors.push(err.message));
context.on('request', (req) => { if (!req.url().startsWith('http://127.0.0.1') && !req.url().startsWith('blob:') && !req.url().startsWith('data:')) foreignRequests.push(req.url()); });
page.on('dialog', (dialog) => dialog.accept());

try {
  // 0. Service worker lists every app file
  const swSource = await readFile(join(REPO, 'sw.js'), 'utf8');
  const missing = (await appFiles()).filter((f) => !swSource.includes(`'${f}'`));
  check(missing.length === 0, `sw.js lists all app files${missing.length ? ` (missing: ${missing.join(', ')})` : ''}`);

  // 1. Start page loads under the sub-path
  await page.goto(baseUrl);
  await page.waitForSelector('text=Projekte');
  check(await page.locator('.empty').isVisible(), 'empty start page shows hint');

  // 2. Create a project
  await page.click('[data-test=new-project]');
  await page.fill('input[name=name]', 'Testprojekt');
  await page.fill('textarea[name=description]', 'Erstellt vom E2E-Test');
  await page.fill('input[name=startDate]', '2026-01-01');
  await page.click('button[type=submit]');
  await page.waitForSelector('[data-test=saved]');
  check(/#\/project\/[0-9a-f-]{36}$/.test(page.url()), 'new project gets a UUID route');
  const projectUrl = page.url();

  // 3. Edit and reload → persisted
  await page.selectOption('select[name=status]', 'operation');
  await page.click('button[type=submit]');
  await page.waitForSelector('[data-test=saved]');
  await page.reload();
  await page.waitForSelector('[data-test=project-form]');
  check(await page.inputValue('input[name=name]') === 'Testprojekt', 'project persisted after reload');
  check(await page.inputValue('select[name=status]') === 'operation', 'edited status persisted');

  // 4. Backup reminder visible because nothing was exported yet
  check(await page.locator('[data-test=backup-reminder]').isVisible(), 'backup reminder shown before first export');

  // 5. Export all → valid file, reminder disappears
  await page.goto(`${baseUrl}#/data`);
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-test=export-all]')]);
  const exportPath = join(OUTPUT, download.suggestedFilename());
  await download.saveAs(exportPath);
  const exported = JSON.parse(await readFile(exportPath, 'utf8'));
  check(exported.format === 'itplan' && exported.schemaVersion === 1 && exported.scope === 'all', 'export has format, schemaVersion, scope');
  check(exported.data.project.length === 1 && exported.data.project[0].name === 'Testprojekt', 'export contains the project');
  check(exported.choiceLists.length > 0, 'export contains choice lists');
  await page.waitForSelector('[data-test=backup-reminder]', { state: 'detached' });
  check(true, 'backup reminder hidden after export');

  // 6. Delete project, re-import → restored
  await page.goto(`${baseUrl}#/projects`);
  await page.click('button.danger');
  await page.waitForSelector('.empty');
  check(true, 'project deleted');
  const summary = await importFile(page, exportPath);
  check(summary.includes('Testprojekt'), 'import summary names the project');
  await page.click('[data-test=import-confirm]');
  await page.waitForSelector('[data-test=import-done]');
  await page.goto(`${baseUrl}#/projects`);
  check(await visible(page, '[data-test=project-table] >> text=Testprojekt'), 'project restored by import');

  // 7. Conflict: change locally, import old file → ask, overwrite
  await page.goto(projectUrl);
  await page.fill('input[name=name]', 'Testprojekt geändert');
  await page.click('button[type=submit]');
  await page.waitForSelector('[data-test=saved]');
  await importFile(page, exportPath);
  check(await page.locator('[data-test=import-conflicts]').isVisible(), 'conflict detected and shown');
  await page.click('[data-test=import-overwrite]');
  await page.waitForSelector('[data-test=import-done]');
  await page.goto(projectUrl);
  await page.waitForSelector('[data-test=project-form]');
  check(await page.inputValue('input[name=name]') === 'Testprojekt', 'overwrite restored imported state');

  // 8. Invalid file is rejected with a message
  await page.goto(`${baseUrl}#/data`);
  await page.setInputFiles('[data-test=import-file]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"foo":1}') });
  check(await page.locator('[data-test=import-error]').isVisible(), 'invalid file rejected');

  // 9. Example project imports
  await importFile(page, EXAMPLE);
  await page.click('[data-test=import-confirm]');
  await page.waitForSelector('[data-test=import-done]');
  await page.goto(`${baseUrl}#/projects`);
  check(await visible(page, 'text=Beispielprojekt Bürostandort'), 'example project imported');
  await page.screenshot({ path: join(OUTPUT, 'projects.png'), fullPage: true });

  // 10. Offline: service worker serves the app
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // ensure page is controlled by the SW
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('[data-test=project-table]');
  check(await page.locator('text=Beispielprojekt Bürostandort').isVisible(), 'app works offline');
  await context.setOffline(false);

  check(consoleErrors.length === 0, `no console errors${consoleErrors.length ? `: ${consoleErrors.join(' | ')}` : ''}`);
  check(foreignRequests.length === 0, `no requests to external hosts${foreignRequests.length ? `: ${foreignRequests.join(', ')}` : ''}`);
} catch (err) {
  failures += 1;
  console.error('✘ test aborted:', err);
  await page.screenshot({ path: join(OUTPUT, 'failure.png'), fullPage: true }).catch(() => {});
} finally {
  await browser.close();
  server.close();
}

console.log(failures ? `\n${failures} check(s) failed.` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
