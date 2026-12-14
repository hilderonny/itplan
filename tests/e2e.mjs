/**
 * End-to-end test in headless Chromium. Run before every push:
 *
 *   node tests/e2e.mjs
 *
 * Starts the real itplan server (server/server.js) in this process with a
 * fresh temporary SQLite database and logs in as `admin`.
 * Exit code 0 = all checks passed.
 * Screenshots are written to tests/output/ (git-ignored).
 *
 * See docs/dev/testing.md for how to extend this test.
 */
import { createRequire } from 'node:module';
import { readFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server/server.js';

// Playwright is pre-installed globally; require() finds it from any directory.
const { chromium } = createRequire(import.meta.url)('playwright');

const REPO = dirname(dirname(fileURLToPath(import.meta.url)));
const OUTPUT = join(REPO, 'tests', 'output');
const EXAMPLE = join(REPO, 'examples', 'beispielprojekt.json');
const ADMIN_PASSWORD = 'e2e-admin-passwort';

// ---------- tiny test helpers ----------
let failures = 0;
function check(condition, message) {
  console.log(`${condition ? '✔' : '✘'} ${message}`);
  if (!condition) failures += 1;
}

/** Fills the login form and waits for the app frame. */
async function loginAs(page, name, password) {
  await page.waitForSelector('[data-test=login-form]');
  await page.fill('input[name=username]', name);
  await page.fill('input[name=password]', password);
  await page.click('[data-test=login-form] button[type=submit]');
  await page.waitForSelector('[data-test=current-user]');
}

/** Waits up to 5 s for a selector; true if it became visible. */
async function visible(page, selector) {
  return page.waitForSelector(selector, { timeout: 5000 }).then(() => true, () => false);
}

/** Types into a ComboBox field and clicks the suggestion with the exact label. */
async function choose(page, name, typed, label) {
  await page.fill(`[data-test=combo-${name}]`, typed);
  await page.locator(`[data-test=combo-${name}-options] li`, { hasText: label }).first().click();
  await page.waitForFunction(([n, l]) => document.querySelector(`[data-test=combo-${n}]`).value === l, [name, label]);
}

/** Imports a JSON file via the import page; returns the summary text. */
async function importFile(page, filePath) {
  await page.goto(`${baseUrl}#/data`);
  await page.setInputFiles('[data-test=import-file]', filePath);
  await page.waitForSelector('[data-test=import-summary], [data-test=import-error]');
  return page.locator('[data-test=import-summary]').innerText();
}

// ---------- test run ----------
const tempDir = await mkdtemp(join(tmpdir(), 'itplan-e2e-'));
const { server } = await startServer({ port: 0, host: '127.0.0.1', dbPath: join(tempDir, 'test.db'), adminPassword: ADMIN_PASSWORD });
const baseUrl = `http://127.0.0.1:${server.address().port}/`;
await mkdir(OUTPUT, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ acceptDownloads: true });
const page = await context.newPage();

const consoleErrors = [];
const foreignRequests = [];
// failed API calls (401/400/409) are logged by the browser; the tests provoke some on purpose
page.on('console', (msg) => { if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource')) consoleErrors.push(msg.text()); });
page.on('pageerror', (err) => consoleErrors.push(err.message));
context.on('request', (req) => { if (!req.url().startsWith('http://127.0.0.1') && !req.url().startsWith('blob:') && !req.url().startsWith('data:')) foreignRequests.push(req.url()); });
page.on('dialog', (dialog) => dialog.accept());

try {
  // 0. Login: wrong password refused, admin logs in
  await page.goto(baseUrl);
  await page.waitForSelector('[data-test=login-form]');
  await page.fill('input[name=username]', 'admin');
  await page.fill('input[name=password]', 'falsch');
  await page.click('[data-test=login-form] button[type=submit]');
  check(await visible(page, '[data-test=login-error] >> text=Benutzername oder Passwort falsch'), 'wrong password refused');
  check((await page.request.get(`${baseUrl}api/records/project`)).status() === 401, 'API needs a session');
  await loginAs(page, 'admin', ADMIN_PASSWORD);
  check(await visible(page, '[data-test=current-user] >> text=Administrator'), 'admin logged in, name in header');

  // 1. Start page
  await page.waitForSelector('text=Projekte');
  check(await page.locator('.empty').isVisible(), 'empty start page shows hint');

  // 2. Create a project
  await page.click('[data-test=new-project]');
  await page.fill('input[name=name]', 'Testprojekt');
  await page.fill('textarea[name=description]', 'Erstellt vom E2E-Test');
  await page.fill('input[name=startDate]', '2026-01-01');
  await page.click('button[type=submit]');
  await page.waitForSelector('[data-test=project-overview]');
  check(/#\/project\/[0-9a-f-]{36}$/.test(page.url()), 'new project opens its overview (UUID route)');
  const projectUrl = page.url() + '/edit';
  await page.goto(projectUrl);
  await page.waitForSelector('[data-test=project-form]');

  // 3. Edit and reload → persisted
  await page.selectOption('select[name=status]', 'operation');
  await page.click('button[type=submit]');
  await page.waitForSelector('[data-test=saved]');
  await page.reload();
  await page.waitForSelector('[data-test=project-form]');
  check(await page.inputValue('input[name=name]') === 'Testprojekt', 'project persisted after reload');
  check(await page.inputValue('select[name=status]') === 'operation', 'edited status persisted');

  // 5. Export all → valid file
  await page.goto(`${baseUrl}#/data`);
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-test=export-all]')]);
  const exportPath = join(OUTPUT, download.suggestedFilename());
  await download.saveAs(exportPath);
  const exported = JSON.parse(await readFile(exportPath, 'utf8'));
  check(exported.format === 'itplan' && exported.schemaVersion === 1 && exported.scope === 'all', 'export has format, schemaVersion, scope');
  check(exported.data.project.length === 1 && exported.data.project[0].name === 'Testprojekt', 'export contains the project');
  check(exported.choiceLists.length > 0, 'export contains choice lists');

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

  // new projects get the predefined checklist
  await page.goto(projectUrl.replace(/\/edit$/, '/progress'));
  await page.waitForSelector('[data-test=progress-page]');
  check(await page.locator('[data-test=task]').count() === 10, 'new project has 10 predefined tasks');

  // version per document (stage 7)
  await page.goto(projectUrl);
  await page.waitForSelector('[data-test=project-form]');
  check(await page.inputValue('input[name=version-security]') === '1.0', 'document versions default to 1.0');
  await page.fill('input[name=version-technical]', '2.3');
  await page.click('button[type=submit]');
  await page.waitForSelector('[data-test=saved]');
  await page.goto(projectUrl.replace(/\/edit$/, ''));
  await page.click('[data-test=nav-doc-technical]');
  await page.waitForSelector('[data-test=document]');
  check(await visible(page, '[data-test=document] .doc-cover >> text=2.3'), 'technical document shows its own version');
  await page.click('text=← Zurück zum Projekt');
  await page.click('[data-test=nav-doc-acceptance]');
  await page.waitForSelector('[data-test=document]');
  const protocolText = await page.locator('[data-test=document]').innerText();
  check(/Technische Dokumentation\s+2\.3/.test(protocolText) && /Betriebshandbuch\s+1\.0/.test(protocolText), 'handover protocol lists each document version');
  await page.click('text=← Zurück zum Projekt');

  // 9a. Inventory: site → room → rack → device chain (stage 2a)
  const overviewUrl = projectUrl.replace(/\/edit$/, '');
  await page.goto(overviewUrl);
  await page.click('[data-test=nav-site]');
  await page.click('[data-test=new-site]');
  await page.waitForSelector('[data-test=form-site] >> text=anlegen');
  await page.fill('input[name=name]', 'Zentrale');
  await page.fill('input[name=city]', 'Teststadt');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  check(await visible(page, '[data-test=suggestions] >> text=Räume anlegen?'), 'follow-up suggestion after creating a site');
  // „Speichern und weitere anlegen“ on a new record empties the form
  await page.click('[data-test=nav-site]');
  await page.click('[data-test=new-site]');
  await page.waitForSelector('[data-test=form-site] >> text=anlegen');
  for (const name of ['Außenstelle 1', 'Außenstelle 2']) {
    await page.fill('input[name=name]', name);
    await page.fill('input[name=city]', 'Teststadt');
    await page.click('[data-test=save-another]');
    await page.waitForSelector(`[data-test=saved] >> text=Standort „${name}“ gespeichert`);
    check(await page.inputValue('input[name=name]') === '' && await page.inputValue('input[name=city]') === '', `form emptied after saving ${name}`);
  }
  check(await page.evaluate(() => document.activeElement?.name) === 'name', 'cursor in first field after save and new');
  await page.click('[data-test=nav-site]');
  await page.waitForSelector('[data-test=list-site] table.list >> text=Außenstelle 2');
  const siteRows = await page.locator('[data-test=list-site] table.list tbody tr').allInnerTexts();
  check(siteRows.length === 3, `both sites stored once (${siteRows.map((r) => r.split('\t')[0]).join(', ')})`);
  for (const name of ['Außenstelle 1', 'Außenstelle 2']) {
    await page.click(`[data-test=list-site] table.list >> text=${name}`);
    await page.click('[data-test=delete]');
    await page.click('[data-test=delete-confirm]');
    await page.waitForSelector('[data-test=list-site]');
  }
  await page.click('[data-test=list-site] table.list >> text=Zentrale');
  await page.waitForSelector('[data-test=form-site]');
  // create a room from the site's detail page (preset siteId)
  await page.click('[data-test=new-room]');
  await page.waitForSelector('[data-test=form-room] >> text=anlegen');
  await page.fill('input[name=name]', 'Serverraum');
  check(await page.locator('select[name=siteId] option:checked').innerText() === 'Zentrale', 'new room preset with parent site');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  check((await page.locator('.breadcrumb').innerText()).includes('Standort Zentrale'), 'breadcrumb shows parent');
  await page.click('[data-test=new-rack]');
  await page.waitForSelector('[data-test=form-rack] >> text=anlegen');
  await page.fill('input[name=name]', 'RK-T1');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=rack-units]');
  check(await page.locator('[data-test=rack-units] tr').count() === 42, 'rack shows 42 height units');
  await page.click('[data-test=new-device]');
  await page.waitForSelector('[data-test=form-device] >> text=anlegen');
  await page.fill('input[name=name]', 'SW-T1');
  await page.selectOption('select[name=type]', 'switch');
  await page.fill('input[name=rackPosition]', '40');
  await page.fill('input[name=heightUnits]', '2');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  // copy as template → overlap warning on the copy once positioned
  await page.click('[data-test=copy-device]');
  await page.waitForSelector('text=Kopie angelegt');
  check(await page.inputValue('input[name=name]') === 'SW-T1 (Kopie)', 'device copied as template');
  await page.fill('input[name=rackPosition]', '41');
  check(await visible(page, '[data-test=warnings] >> text=Überschneidung mit SW-T1'), 'overlap warning in rack');
  await page.fill('input[name=rackPosition]', '42');
  check(await visible(page, '[data-test=warnings] >> text=nur 42 Höheneinheiten'), 'out-of-rack warning');
  // delete the copy (no dependents)
  await page.click('[data-test=delete]');
  await page.click('[data-test=delete-confirm]');
  await page.waitForSelector('[data-test=rack-units]');
  check(await page.locator('[data-test=list-device] tbody tr').count() === 1, 'copy deleted, back on rack page');
  // site with rooms cannot be deleted
  await page.click('.breadcrumb >> text=Standort Zentrale');
  await page.click('[data-test=delete]');
  check(await visible(page, '[data-test=delete-blocked]'), 'deleting a site with rooms is blocked');

  // 9b. Network + IP warnings
  await page.click('[data-test=nav-network]');
  await page.click('[data-test=new-network]');
  await page.waitForSelector('[data-test=form-network] >> text=anlegen');
  await page.fill('input[name=name]', 'Clients');
  await page.fill('input[name=addressRange]', '10.0.20.0/24');
  await page.fill('input[name=vlan]', '20');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  await page.click('[data-test=new-ipAddress]');
  await page.waitForSelector('[data-test=form-ipAddress] >> text=anlegen');
  await page.fill('input[name=address]', '10.0.21.5');
  check(await visible(page, '[data-test=warnings] >> text=nicht im Adressbereich'), 'IP outside network warns');
  await page.fill('input[name=address]', '10.0.20.5');
  await page.selectOption('select[name=deviceId]', { label: 'SW-T1 (RK-T1)' });
  check(!(await page.locator('[data-test=warnings]').isVisible()), 'valid IP has no warnings');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  await page.click('[data-test=nav-ipAddress]');
  check(await visible(page, '[data-test=list-ipAddress] table.list >> text=10.0.20.5'), 'IP address listed');

  // 9c. Choice lists: add a device type, use it in the form
  await page.goto(`${baseUrl}#/lists`);
  await page.fill('[data-test=choice-new]', 'Videokonferenzsystem');
  await page.click('.add-row button');
  await page.waitForSelector('text=„Videokonferenzsystem“ hinzugefügt.');
  await page.goto(overviewUrl + '/item/device/new');
  await page.waitForSelector('[data-test=form-device] >> text=anlegen');
  check(await page.locator('select[name=type] option', { hasText: 'Videokonferenzsystem' }).count() === 1, 'new choice entry offered in form');

  // 9d. Cabling (stage 2b): device ports, patch panel, outlet range, cables, path
  await page.goto(overviewUrl);
  await page.click('[data-test=nav-device]');
  await page.click('[data-test=list-device] table.list >> text=SW-T1');
  await page.waitForSelector('[data-test=bulk-ports]');
  await page.fill('[data-test=bulk-ports] input[name=prefix]', 'p');
  await page.fill('[data-test=bulk-ports] input[name=count]', '4');
  await page.selectOption('[data-test=bulk-ports] select[name=networkId]', { label: 'Clients' });
  await page.click('[data-test=bulk-ports] button[type=submit]');
  await page.waitForSelector('[data-test=port-p4]');
  check(await page.locator('[data-test=port-table] tbody tr').count() === 4, 'bulk created 4 device ports');

  await page.click('[data-test=nav-patchPanel]');
  await page.click('[data-test=new-patchPanel]');
  await page.waitForSelector('[data-test=form-patchPanel] >> text=anlegen');
  await page.fill('input[name=name]', 'PF-T1');
  await page.selectOption('select[name=rackId]', { label: 'RK-T1 (Serverraum)' });
  await page.fill('input[name=rackPosition]', '30');
  await page.fill('input[name=portCount]', '4');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=connector-4]');
  check(await page.locator('[data-test=port-table] tbody tr').count() === 4, 'patch panel created with 4 connectors');

  await page.click('[data-test=nav-outlet]');
  await page.click('[data-test=new-outlet]');
  await page.waitForSelector('[data-test=form-outlet] >> text=anlegen');
  await page.fill('input[name=name]', 'D-1 bis D-3');
  await page.selectOption('select[name=roomId]', { label: 'Serverraum (Zentrale)' });
  await page.click('[data-test=save]');
  check(await visible(page, 'text=3 Dosen angelegt.'), 'outlet range creates 3 outlets');
  await page.click('[data-test=list-outlet] table.list >> text=D-1');
  await page.waitForSelector('[data-test=connector-A]');

  // installation cable: outlet back ↔ patch panel back
  await page.click('[data-test=cable-back-A]');
  await page.waitForSelector('[data-test=form-cable] >> text=anlegen');
  await choose(page, 'portBId', 'PF-T1 1 rück', 'Patchfeld PF-T1 · 1 (Rückseite)');
  await page.selectOption('select[name=kind]', 'installation');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  // patch cable: patch panel front ↔ switch port p1
  await page.click('[data-test=nav-cable]');
  await page.click('[data-test=new-cable]');
  await page.waitForSelector('[data-test=form-cable] >> text=anlegen');
  await choose(page, 'portAId', 'PF-T1 1 vorder', 'Patchfeld PF-T1 · 1 (Vorderseite)');
  await choose(page, 'portBId', 'SW-T1 p1', 'SW-T1 · p1');
  await page.selectOption('select[name=kind]', 'patch');
  await page.selectOption('select[name=color]', 'blue');
  await page.fill('input[name=lengthM]', '1');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  // same port on both ends is rejected by the data layer
  await page.click('[data-test=nav-cable]');
  await page.click('[data-test=new-cable]');
  await page.waitForSelector('[data-test=form-cable] >> text=anlegen');
  await choose(page, 'portAId', 'SW-T1 p2', 'SW-T1 · p2');
  await choose(page, 'portBId', 'SW-T1 p2', 'SW-T1 · p2');
  await page.selectOption('select[name=kind]', 'patch');
  await page.click('[data-test=save]');
  check(await visible(page, 'text=nicht zweimal am selben Port'), 'cable with identical ports rejected');
  // keyboard: type, Enter takes the first suggestion
  await page.fill('[data-test=combo-portAId]', 'SW-T1 p3');
  await page.waitForSelector('[data-test=combo-portAId-options] li.active');
  await page.press('[data-test=combo-portAId]', 'Enter');
  check(await page.inputValue('[data-test=combo-portAId]') === 'SW-T1 · p3', 'combobox: Enter chooses the suggestion');
  // leaving the field with an unfinished text restores the chosen value
  await page.fill('[data-test=combo-portAId]', 'xyz');
  check(await visible(page, '[data-test=combo-portAId-options] >> text=Kein passender Eintrag'), 'combobox: no match message');
  await page.fill('[data-test=combo-portAId]', 'SW-T1');
  await page.screenshot({ path: join(OUTPUT, 'combobox.png') });
  await page.click('h1');
  await page.waitForFunction(() => document.querySelector('[data-test=combo-portAId]').value === 'SW-T1 · p3');
  check(true, 'combobox: leaving the field restores the chosen value');

  // outlet shows derived network, path view shows the chain and the open end
  await page.click('[data-test=nav-outlet]');
  await page.click('[data-test=list-outlet] table.list >> text=D-1');
  check(await visible(page, '[data-test=connector-A] .badge >> text=Clients (VLAN 20)'), 'outlet shows network derived from switch port');
  await page.click('[data-test=path-A]');
  await page.waitForSelector('[data-test=path-view]');
  check(await page.locator('[data-test=path-view] .path-port').count() === 5, 'path shows 5 ports (D-1 front/back, PF front/back, switch)');
  check(await visible(page, '[data-test=path-view] >> text=kein Kabel'), 'open end of the path is marked');
  // quick search
  await page.click('[data-test=nav-paths]');
  await page.fill('[data-test=path-search]', 'D-2');
  check(await visible(page, '[data-test=path-results] >> text=Dose D-2'), 'quick search finds an outlet');
  // deleting the patch panel removes its ports and cables (cascade)
  await page.click('[data-test=nav-patchPanel]');
  await page.click('[data-test=list-patchPanel] table.list >> text=PF-T1');
  await page.click('[data-test=delete]');
  check((await page.locator('[data-test=delete-info]').innerText()).includes('2 Verbindungen'), 'delete preview lists cascaded cables');
  await page.click('[data-test=delete-confirm]');
  await page.waitForSelector('[data-test=rack-units]'); // back on the rack page
  await page.click('[data-test=nav-cable]');
  check(await visible(page, '[data-test=list-cable] >> text=Noch keine Einträge'), 'cables removed with patch panel');

  // 9i. Operations, security, organisation (stage 5): services, polymorphic refs, ref lists, lines
  await page.click('[data-test=nav-device]');
  await page.click('[data-test=list-device] table.list >> text=SW-T1');
  await page.click('[data-test=new-service]');
  await page.waitForSelector('[data-test=form-service] >> text=anlegen');
  check(await page.locator('select[name=deviceId] option:checked').innerText() === 'SW-T1 (RK-T1)', 'service preset with device');
  await page.fill('input[name=name]', 'DNS');
  await page.fill('input[name=startOrder]', '1');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=suggestions]');
  // follow-up suggestion: monitoring check for this service (polymorphic preset)
  await page.click('[data-test=suggestions] >> text=Monitoring-Check anlegen?');
  await page.waitForSelector('[data-test=form-monitoringCheck] >> text=anlegen');
  check(await page.inputValue('[data-test=combo-ref]') === 'Dienst DNS (SW-T1)', 'monitoring check preset with service');
  await page.fill('input[name=subject]', 'Namensauflösung');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  check((await page.locator('.breadcrumb').innerText()).includes('Dienst DNS'), 'breadcrumb shows polymorphic parent');
  // second service depending on the first
  await page.click('[data-test=nav-service]');
  await page.click('[data-test=new-service]');
  await page.waitForSelector('[data-test=form-service] >> text=anlegen');
  await page.fill('input[name=name]', 'Dateiablage');
  await page.selectOption('select[name=deviceId]', { label: 'SW-T1 (RK-T1)' });
  await page.fill('input[name=startOrder]', '1');
  await choose(page, 'dependsOnIds', 'DNS', 'DNS (SW-T1)').catch(async () => {
    await page.fill('[data-test=combo-dependsOnIds]', 'DNS');
    await page.locator('[data-test=combo-dependsOnIds-options] li', { hasText: 'DNS' }).first().click();
  });
  check(await visible(page, '[data-test=reflist-dependsOnIds] .chip >> text=DNS'), 'dependency added as chip');
  check(await visible(page, '[data-test=warnings] >> text=startet laut Startreihenfolge nicht vor'), 'start order warning');
  await page.fill('input[name=startOrder]', '2');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  // runbook with steps (lines)
  await page.click('[data-test=new-runbook]');
  await page.waitForSelector('[data-test=form-runbook] >> text=anlegen');
  await page.fill('input[name=title]', 'Neustart');
  await page.fill('textarea[name=steps]', 'Nutzer informieren\n\nNeu starten\nTesten');
  await page.locator('textarea[name=steps]').blur();
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  check(await page.inputValue('textarea[name=steps]') === 'Nutzer informieren\nNeu starten\nTesten', 'runbook steps stored as lines');
  // contact + contract covering the device, ending soon → warning
  await page.click('[data-test=nav-contact]');
  await page.click('[data-test=new-contact]');
  await page.waitForSelector('[data-test=form-contact] >> text=anlegen');
  await page.fill('input[name=name]', 'Systemhaus');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  await page.click('[data-test=new-contract]');
  await page.waitForSelector('[data-test=form-contract] >> text=anlegen');
  await page.fill('input[name=name]', 'Wartung 1');
  await page.selectOption('select[name=kind]', 'maintenance');
  const soon = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  await page.fill('input[name=endDate]', soon);
  check(await visible(page, '[data-test=warnings] >> text=Der Vertrag endet in'), 'contract ending soon warns');
  await page.fill('[data-test=combo-deviceIds]', 'SW-T1');
  await page.locator('[data-test=combo-deviceIds-options] li', { hasText: 'SW-T1' }).first().click();
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  check(await visible(page, '[data-test=reflist-deviceIds] .chip >> text=SW-T1'), 'contract covers device');
  // contact with contract cannot be deleted
  await page.click('.breadcrumb >> text=Kontakt Systemhaus');
  await page.click('[data-test=delete]');
  check(await visible(page, '[data-test=delete-blocked]'), 'contact with contract is blocked');
  // deleting a service cascades its monitoring check
  await page.click('[data-test=nav-service]');
  await page.click('[data-test=list-service] table.list a:text-is("DNS")');
  await page.click('[data-test=delete]');
  check((await page.locator('[data-test=delete-info]').innerText()).includes('1 Monitoring-Check'), 'service delete cascades monitoring check');
  await page.click('[data-test=delete-confirm]');
  await page.waitForSelector('[data-test=list-service]');
  await page.click('[data-test=nav-service]');
  await page.click('[data-test=list-service] table.list >> text=Dateiablage');
  await page.waitForSelector('[data-test=form-service]');
  check(await page.locator('[data-test=reflist-dependsOnIds] .chip').count() === 0, 'dependency to deleted service cleared');

  // 9j. Acceptance (stage 6): failed test → suggestion → open item with preset reference
  await page.click('[data-test=nav-acceptanceTest]');
  await page.click('[data-test=new-acceptanceTest]');
  await page.waitForSelector('[data-test=form-acceptanceTest] >> text=anlegen');
  await page.fill('input[name=name]', 'Failover Test');
  await choose(page, 'ref', 'SW-T1', 'Gerät SW-T1 (RK-T1)');
  await page.fill('input[name=date]', '2026-12-10');
  await page.selectOption('select[name=result]', 'failed');
  check(await visible(page, '[data-test=warnings] >> text=offenen Punkt anlegen'), 'failed test asks for a note');
  await page.click('[data-test=save]');
  await page.click('[data-test=suggestions] >> text=offenen Punkt anlegen?');
  await page.waitForSelector('[data-test=form-openItem] >> text=anlegen');
  const presetRef = await page.inputValue('[data-test=combo-ref]');
  check(presetRef.startsWith('Test Failover Test'), `open item preset with the test (${presetRef})`);
  await page.fill('textarea[name=description]', 'Failover nachbessern');
  check(await visible(page, '[data-test=warnings] >> text=Ohne Verantwortlichen'), 'open item without responsible warns');
  await page.selectOption('select[name=responsibleContactId]', { label: 'Systemhaus' });
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  await page.click('.breadcrumb >> text=Test Failover Test');
  check(await visible(page, '[data-test=list-openItem] table.list >> text=Failover nachbessern'), 'test page lists its open item');

  // „Beispiel als Vorlage übernehmen“ fills empty fields only and highlights them
  await page.goto(overviewUrl + '/item/network/new');
  await page.waitForSelector('[data-test=form-network] >> text=anlegen');
  await page.fill('input[name=name]', 'Drucker');
  await page.click('[data-test=apply-template]');
  check(await page.inputValue('input[name=name]') === 'Drucker', 'template does not overwrite entered values');
  check(await page.inputValue('input[name=addressRange]') === '10.10.20.0/24' && await page.inputValue('input[name=vlan]') === '20', 'template fills empty fields');
  check(await page.locator('label.from-template').count() === 3, 'filled fields are highlighted');
  check(await visible(page, '[data-test=saved] >> text=3 Felder mit Musterwerten'), 'template message');
  await page.fill('input[name=vlan]', '25');
  check(await page.locator('label.from-template').count() === 2, 'highlight removed after editing');
  await page.goto(overviewUrl + '/item/runbook/new');
  await page.waitForSelector('[data-test=form-runbook] >> text=anlegen');
  await page.click('[data-test=apply-template]');
  check((await page.inputValue('textarea[name=steps]')).split('\n').length === 5, 'template fills list fields (runbook steps)');

  // 9k. Extensions: choice-list upgrade, powerline pass-through, MAC, WLAN, VPN
  await page.goto(overviewUrl + '/item/device/new');
  await page.waitForSelector('[data-test=form-device] >> text=anlegen');
  check(await page.locator('select[name=type] option', { hasText: 'Powerline-Adapter' }).count() === 1, 'choice list offers Powerline-Adapter');
  await page.fill('input[name=name]', 'PL-T1');
  await page.selectOption('select[name=type]', 'powerline');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=bulk-ports]');
  await page.fill('[data-test=bulk-ports] input[name=prefix]', 'P');
  await page.fill('[data-test=bulk-ports] input[name=count]', '2');
  await page.click('[data-test=bulk-ports] button[type=submit]');
  await page.waitForSelector('[data-test=port-P2]');
  await page.click('[data-test=port-details-P1]');
  await page.selectOption('[data-test=port-couple-P1]', { label: 'P2' });
  await page.waitForSelector('[data-test=port-P2] >> text=⇄ P1');
  check(true, 'ports coupled for pass-through (both sides)');
  await page.fill('[data-test=port-mac-P1]', 'aa-bb-cc-dd-ee-ff');
  await page.locator('[data-test=port-mac-P1]').blur();
  await page.waitForSelector('[data-test=port-P1] >> text=AA:BB:CC:DD:EE:FF');
  check(true, 'MAC address normalised');
  if (!(await page.locator('[data-test=port-mac-P1]').isVisible())) await page.click('[data-test=port-details-P1]');
  await page.fill('[data-test=port-mac-P1]', '12345');
  await page.locator('[data-test=port-mac-P1]').blur();
  check(await visible(page, '[data-test=port-error] >> text=keine gültige MAC-Adresse'), 'invalid MAC rejected');
  // WLAN and VPN forms
  await page.click('[data-test=nav-wlan]');
  await page.click('[data-test=new-wlan]');
  await page.waitForSelector('[data-test=form-wlan] >> text=anlegen');
  await page.fill('input[name=ssid]', 'Test-WLAN');
  await page.selectOption('select[name=networkId]', { label: 'Clients' });
  await page.selectOption('select[name=security]', 'wpa2Personal');
  check(await visible(page, '[data-test=warnings] >> text=Kein Access Point'), 'WLAN without access point warns');
  check(await visible(page, '[data-test=warnings] >> text=schwach'), 'weak WLAN encryption warns');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  await page.click('[data-test=nav-vpn]');
  await page.click('[data-test=new-vpn]');
  await page.waitForSelector('[data-test=form-vpn] >> text=anlegen');
  await page.fill('input[name=name]', 'Test-VPN');
  await page.selectOption('select[name=kind]', 'siteToSite');
  await page.selectOption('select[name=deviceId]', { label: 'SW-T1 (RK-T1)' });
  await page.fill('input[name=remoteNetworks]', '10.20.0.0/16, 10.21.0.5/33');
  check(await visible(page, '[data-test=warnings] >> text=10.21.0.5/33'), 'invalid remote network warns');
  check(await visible(page, '[data-test=warnings] >> text=Gegenstelle angeben'), 'site-to-site without endpoint warns');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=suggestions] >> text=Monitoring-Check anlegen?');
  check(true, 'VPN saved with monitoring suggestion');

  // 9m. Power (stage 8): UPS and power strip with feed, fields only for these types
  await page.goto(overviewUrl + '/item/device/new');
  await page.waitForSelector('[data-test=form-device] >> text=anlegen');
  check(await page.locator('input[name=capacityW]').count() === 0, 'power fields hidden for other device types');
  await page.fill('input[name=name]', 'UPS-T1');
  await page.selectOption('select[name=type]', 'ups');
  check(await page.locator('input[name=capacityW]').count() === 1, 'UPS fields shown for type USV');
  await page.fill('input[name=capacityW]', '1500');
  await page.selectOption('select[name=feedType]', 'mains');
  await page.selectOption('select[name=rackId]', { label: 'RK-T1 (Serverraum)' });
  await page.fill('input[name=rackPosition]', '1');
  await page.fill('input[name=heightUnits]', '2');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  await page.goto(overviewUrl + '/item/device/new');
  await page.waitForSelector('[data-test=form-device] >> text=anlegen');
  await page.fill('input[name=name]', 'PDU-T1');
  await page.selectOption('select[name=type]', 'pdu');
  await page.selectOption('select[name=rackId]', { label: 'RK-T1 (Serverraum)' });
  await page.fill('input[name=socketCount]', '8');
  check(await visible(page, '[data-test=warnings] >> text=Einspeisung festlegen'), 'power strip without feed warns');
  await page.selectOption('select[name=feedType]', 'ups');
  const upsOptions = await page.locator('select[name=feedUpsId] option').allInnerTexts();
  check(upsOptions.some((o) => o.startsWith('UPS-T1')) && !upsOptions.some((o) => o.startsWith('SW-T1')), 'only UPS devices offered as feed');
  await page.selectOption('select[name=feedUpsId]', { label: 'UPS-T1 (RK-T1)' });
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  await page.click('.breadcrumb >> text=Rack RK-T1');
  check(await visible(page, '[data-test=rack-vertical] >> text=PDU-T1'), 'vertical power strip listed at the rack');
  // changing the type removes the power fields from the stored record
  await page.click('[data-test=list-device] table.list >> text=UPS-T1');
  await page.selectOption('select[name=type]', 'server');
  await page.click('[data-test=save]');
  await page.waitForSelector('[data-test=saved]');
  await page.selectOption('select[name=type]', 'ups');
  check(await page.inputValue('input[name=capacityW]') === '', 'hidden power fields are not kept when the type changes');

  // 9n. Power supplies (stage 9): PSUs of SW-T1 on PDU-T1, socket overview, outage status
  await page.goto(overviewUrl);
  await page.click('[data-test=nav-device]');
  await page.click('[data-test=list-device] table.list a:text-is("SW-T1")');
  await page.waitForSelector('[data-test=power-table]');
  check(await visible(page, '[data-test=outage] >> text=unbekannt'), 'device without power supplies: outage status unknown');
  await page.click('[data-test=add-psu]');
  await page.waitForSelector('[data-test="psu-PSU 1"]');
  await page.click('[data-test=add-psu]');
  await page.waitForSelector('[data-test="psu-PSU 2"]');
  await page.selectOption('[data-test="psu-pdu-PSU 1"]', { label: 'PDU-T1 – USV UPS-T1' });
  await page.waitForSelector('[data-test="psu-PSU 1"] td:text-is("USV UPS-T1")');
  await page.fill('[data-test="psu-socket-PSU 1"]', '3');
  await page.locator('[data-test="psu-socket-PSU 1"]').blur();
  await page.selectOption('[data-test="psu-pdu-PSU 2"]', { label: 'PDU-T1 – USV UPS-T1' });
  await page.waitForSelector('[data-test="psu-PSU 2"] td:text-is("USV UPS-T1")');
  check(await visible(page, '[data-test=outage] >> text=läuft weiter über USV UPS-T1'), 'outage status from the power strip feed');
  await page.click('[data-test=nav-progress]');
  check(await visible(page, '[data-test=finding-psu-redundancy] >> text=SW-T1: alle Netzteile an derselben Steckdosenleiste PDU-T1'), 'redundancy finding for two PSUs on one strip');
  await page.click('[data-test=nav-device]');
  await page.click('[data-test=list-device] table.list a:text-is("PDU-T1")');
  await page.waitForSelector('[data-test=power-table]');
  check(await visible(page, '[data-test=socket-3] >> text=SW-T1 · PSU 1'), 'power strip shows which supply uses which socket');
  check(await page.locator('[data-test=power-table] table.sockets tbody tr').count() === 9, 'power strip lists 8 sockets plus unnumbered');

  // 9. Example project imports
  await importFile(page, EXAMPLE);
  await page.click('[data-test=import-confirm]');
  await page.waitForSelector('[data-test=import-done]');
  await page.goto(`${baseUrl}#/projects`);
  check(await visible(page, 'text=Beispielprojekt Musterfirma'), 'example project imported');
  await page.screenshot({ path: join(OUTPUT, 'projects.png'), fullPage: true });
  await page.click('text=Beispielprojekt Musterfirma');
  await page.waitForSelector('[data-test=project-overview]');
  await page.screenshot({ path: join(OUTPUT, 'overview.png'), fullPage: true });
  await page.click('[data-test=nav-rack]');
  await page.click('[data-test=list-rack] table.list >> text=RK-01');
  await page.waitForSelector('[data-test=rack-units]');
  await page.screenshot({ path: join(OUTPUT, 'rack.png'), fullPage: true });
  await page.click('[data-test=list-device] table.list >> text=SW-CORE-01');
  await page.waitForSelector('[data-test=port-table]');
  await page.screenshot({ path: join(OUTPUT, 'device.png'), fullPage: true });
  // example: printer path is deliberately broken at PF-01 port 7, PC-101 reaches the switch
  await page.click('[data-test=nav-paths]');
  await page.fill('[data-test=path-search]', 'D-104');
  await page.click('[data-test=path-results] >> text=Dose D-104');
  check(await visible(page, '[data-test=path-view] >> text=Patchfeld PF-01, Port 7 (Vorderseite): kein Kabel'), 'example: broken printer path reported');
  await page.fill('[data-test=path-search]', 'D-101');
  await page.click('[data-test=path-results] >> text=Dose D-101');
  await page.waitForSelector('[data-test=path-view]');
  check(await visible(page, '[data-test=path-view] >> text=Clients (VLAN 20)'), 'example: D-101 A is in network Clients');
  await page.screenshot({ path: join(OUTPUT, 'paths.png'), fullPage: true });
  await page.click('[data-test=nav-outlet]');
  await page.click('[data-test=list-outlet] table.list >> text=D-101');
  await page.waitForSelector('[data-test=port-table]');
  await page.screenshot({ path: join(OUTPUT, 'outlet.png'), fullPage: true });

  // 9g. Technical documentation (stage 3): print view and PDF
  await page.goto(`${baseUrl}#/projects`);
  await page.click('text=Beispielprojekt Musterfirma');
  await page.click('[data-test=nav-doc-technical]');
  await page.waitForSelector('[data-test=document]');
  for (const title of ['1 Projekt und Standorte', '2 Rackansichten', '3 Geräteinventar', '5 IP-Plan', '6 Patchliste', '7 Stromversorgung', '8 Offene Befunde']) {
    check(await page.locator('[data-test=document] h2', { hasText: title }).count() === 1, `document chapter „${title}“`);
  }
  check(await page.locator('[data-test=document] svg.rack-svg').count() === 1, 'document contains rack view');
  check(await page.locator('[data-test=document] svg.net-svg').count() === 1, 'document contains network diagram');
  check(await visible(page, '[data-test=document] >> text=Patchfeld PF-01, Port 7 (Vorderseite): kein Kabel'), 'patch list marks broken path');
  check(await visible(page, '[data-test=document] h3 >> text=WLANs') && await visible(page, '[data-test=document] h3 >> text=VPN-Verbindungen'), 'document lists WLANs and VPNs');
  await page.screenshot({ path: join(OUTPUT, 'document.png') });
  await page.emulateMedia({ media: 'print' });
  const pdf = await page.pdf({ path: join(OUTPUT, 'technische-dokumentation.pdf'), format: 'A4' });
  const pageCount = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  check(pageCount >= 8, `PDF has ${pageCount} pages`);
  await page.emulateMedia({ media: 'screen' });
  // further documents (stage 5)
  for (const [doc, title, needle] of [
    ['operations', 'Betriebshandbuch', 'Startreihenfolge und Wiederanlauf'],
    ['security', 'Sicherheit und Notfall', 'Verhalten bei Stromausfall'],
    ['organisation', 'Organisatorisches', 'Kontakt- und Eskalationsliste'],
    ['acceptance', 'Abnahme und Abschluss', 'Übergabeprotokoll'],
  ]) {
    await page.click('text=← Zurück zum Projekt');
    await page.click(`[data-test=nav-doc-${doc}]`);
    await page.waitForSelector('[data-test=document] h1');
    check((await page.locator('[data-test=document] h1').innerText()) === title && await visible(page, `[data-test=document] h2 >> text=${needle}`), `document ${title}`);
    if (doc === 'operations') check(await page.locator('[data-test=document] svg.dep-svg').count() === 1, 'operations manual has dependency graph');
    await page.emulateMedia({ media: 'print' });
    await page.pdf({ path: join(OUTPUT, `${doc}.pdf`), format: 'A4' });
    await page.emulateMedia({ media: 'screen' });
  }
  await page.click('text=← Zurück zum Projekt');
  await page.waitForSelector('[data-test=project-overview]');

  // collapsible navigation sections, state kept in localStorage
  await page.click('[data-test="nav-section-Betrieb"]');
  check(!(await page.locator('[data-test=nav-service]').isVisible()), 'navigation section collapses');
  await page.reload();
  await page.waitForSelector('[data-test=project-nav]');
  check(!(await page.locator('[data-test=nav-service]').isVisible()), 'collapsed state survives reload');
  await page.click('[data-test="nav-section-Betrieb"]');
  check(await page.locator('[data-test=nav-service]').isVisible(), 'navigation section expands again');
  await page.click('[data-test=nav-contact]');
  await page.waitForSelector('[data-test=list-contact]');
  await page.click('[data-test=nav-section-Organisation]');
  check(await page.locator('[data-test=nav-contact]').isVisible(), 'section of the current page stays visible');
  await page.click('[data-test=nav-device]');
  await page.waitForSelector('[data-test=list-device]');
  check(!(await page.locator('[data-test=nav-contact]').isVisible()), 'collapsed section hides after leaving it');
  await page.click('[data-test=nav-section-Organisation]');
  check(await page.locator('[data-test=nav-contact]').isVisible(), 'all sections open again');

  // project search (stage 6)
  await page.fill('[data-test=nav-search]', 'SB-R250-11');
  await page.press('[data-test=nav-search]', 'Enter');
  await page.waitForSelector('[data-test=search-page]');
  check(await visible(page, '[data-test=search-results] >> text=SRV-01'), 'search finds device by serial number');
  check(await visible(page, '[data-test=search-results] >> text=Seriennummer: SB-R250-11'), 'search shows the matching field');
  await page.fill('[data-test=search-input]', 'dateiserver restore');
  check(await visible(page, '[data-test=search-results] >> text=Restore Dateiserver'), 'search with several words');
  await page.screenshot({ path: join(OUTPUT, 'search.png'), fullPage: true });

  // 9h. Progress (stage 4): traffic lights, accept a finding, tasks
  await page.click('[data-test=nav-progress]');
  await page.waitForSelector('[data-test=progress-page]');
  check(await page.locator('.area-card').count() === 5, 'progress shows 5 document areas');
  check((await page.locator('[data-test=area-technical]').innerText()).includes('3 Warn.'), 'technical area: 3 open warnings (serial, printer path, PSU redundancy)');
  check(await visible(page, '[data-test=finding-path-ends-passive] >> text=Pfad von DR-102 endet'), 'broken path listed as finding');
  await page.screenshot({ path: join(OUTPUT, 'progress.png'), fullPage: true });
  const serialFinding = page.locator('[data-test=finding-device-serial]', { hasText: 'SRV-02' });
  await serialFinding.locator('[data-test=accept]').click();
  await page.click('[data-test=accept-save]');
  check(await visible(page, 'text=Bitte eine Begründung angeben.'), 'accepting requires a reason');
  await page.fill('[data-test=accept-reason]', 'Seriennummer wird beim Hersteller nachgefragt');
  await page.click('[data-test=accept-save]');
  await page.waitForFunction(() => document.querySelector('[data-test=area-technical]').innerText.includes('2 Warn.'));
  check(true, 'accepted finding no longer counts');
  await page.check('[data-test=show-accepted]');
  check(await visible(page, 'text=Akzeptiert: Seriennummer wird beim Hersteller nachgefragt'), 'accepted finding shown with reason');
  // tasks
  const before = await page.locator('[data-test=area-acceptance]').innerText();
  await page.locator('[data-test=task]', { hasText: 'Übergabeprotokoll unterschrieben' }).locator('input[type=checkbox]').check();
  await page.waitForFunction((b) => document.querySelector('[data-test=area-acceptance]').innerText !== b, before);
  check((await page.locator('[data-test=area-acceptance]').innerText()).includes('Aufgaben 1/3'), 'checking a task updates the area');
  await page.fill('[data-test=task-new]', 'Abschlussgespräch geführt');
  await page.click('.add-row button');
  check(await visible(page, '[data-test=task] input[value="Abschlussgespräch geführt"]'), 'own task added');
  check(await visible(page, '[data-test=nav-progress] .light'), 'navigation shows traffic light');
  await page.click('[data-test=nav-doc-technical]');
  await page.waitForSelector('[data-test=document]');
  check(!(await page.locator('[data-test=document]').innerText()).includes('SRV-02: Seriennummer fehlt.'), 'accepted finding not in document');
  await page.click('text=← Zurück zum Projekt');
  await page.waitForSelector('[data-test=overview-progress]');
  check(await visible(page, '[data-test=overview-progress] >> text=Fortschritt'), 'overview shows progress summary');

  // data export (CSV for NetBox and spreadsheets)
  await page.click('[data-test=nav-data-export]');
  await page.waitForSelector('[data-test=export-page]');
  check(await page.locator('[data-test=export-netbox] tbody tr').count() === 22, 'NetBox export lists 22 files');
  const [devicesCsv] = await Promise.all([page.waitForEvent('download'), page.click('[data-test="file-07-devices.csv"]')]);
  const devicesText = await readFile(await devicesCsv.path(), 'utf8');
  check(devicesText.startsWith('name,role,manufacturer,device_type,site,location,rack,position,face,status,serial'), 'NetBox devices CSV header');
  check(devicesText.includes('SRV-01,Server,Serverbau AG,R250,Hauptsitz,Serverraum 0.10,RK-01,20,front,active,SB-R250-11'), 'NetBox device row with resolved labels');
  const [zip] = await Promise.all([page.waitForEvent('download'), page.click('[data-test=zip-tables]')]);
  const zipBytes = await readFile(await zip.path());
  check(zipBytes.subarray(0, 2).toString() === 'PK' && zipBytes.includes(Buffer.from('patchliste.csv')), `spreadsheet ZIP download (${zip.suggestedFilename()})`);
  await page.screenshot({ path: join(OUTPUT, 'export.png'), fullPage: true });

  // 9f. Help: context panel, reference, full-text search, hide help
  await page.click('[data-test=nav-device]');
  check(await visible(page, '[data-test=help-panel] >> text=Hilfe: Geräte'), 'context help panel on device list');
  await page.click('[data-test=nav-help]');
  await page.fill('[data-test=help-search]', 'VLAN');
  await page.click('[data-test=help-results] >> text=Netze und VLANs');
  check(await visible(page, '[data-test=help-page] >> text=Wann brauche ich das?'), 'help page opened from full-text search');
  await page.screenshot({ path: join(OUTPUT, 'help.png'), fullPage: true });
  await page.goto(`${baseUrl}#/help/patch-panels`);
  check(await visible(page, '[data-test=help-page] h3 >> text=Benennung und Abkürzungen'), 'help page shows naming section');
  await page.click('text=Überblick: Namensschema und Beschriftung');
  check(await visible(page, '[data-test=help-page] h1 >> text=Namensschema und Beschriftung'), 'naming overview page');
  await page.goto(`${baseUrl}#/help`);
  await page.uncheck('[data-test=help-toggle]');
  await page.goto(`${baseUrl}#/projects`);
  await page.click('text=Beispielprojekt Musterfirma');
  await page.click('[data-test=nav-device]');
  await page.waitForSelector('[data-test=list-device] table');
  check(await page.locator('[data-test=help-panel]').count() === 0, 'help can be hidden');
  await page.goto(`${baseUrl}#/help`);
  await page.check('[data-test=help-toggle]');

  // 10. Users: create an author, author sees no user table, document names the author
  await page.goto(`${baseUrl}#/users`);
  await page.waitForSelector('[data-test=user-table]');
  await page.fill('[data-test=user-form] input[name=name]', 'mmeier');
  await page.fill('[data-test=user-form] input[name=displayName]', 'Maria Meier');
  await page.fill('[data-test=user-form] input[name=password]', 'kurz');
  await page.click('[data-test=user-form] button[type=submit]');
  check(await visible(page, '[data-test=user-error] >> text=mindestens 8 Zeichen'), 'short password refused');
  await page.fill('[data-test=user-form] input[name=password]', 'autor-passwort');
  await page.click('[data-test=user-form] button[type=submit]');
  check(await visible(page, '[data-test=user-mmeier]'), 'author created');
  await page.click('[data-test=logout]');
  await loginAs(page, 'mmeier', 'autor-passwort');
  await page.goto(`${baseUrl}#/users`);
  await page.waitForSelector('[data-test=own-password]');
  check(await page.locator('[data-test=user-table]').count() === 0, 'author does not see the user administration');
  check((await page.request.get(`${baseUrl}api/users`)).status() === 403, 'API refuses user list for authors');
  await page.goto(`${baseUrl}#/projects`);
  await page.click('text=Beispielprojekt Musterfirma');
  await page.waitForSelector('[data-test=project-overview]');
  const exampleId = page.url().split('/').pop();
  await page.goto(`${baseUrl}#/print/${exampleId}/technical`);
  await page.waitForSelector('[data-test=document] .doc-cover');
  check(await visible(page, '.doc-cover >> text=Maria Meier'), 'document cover names the logged-in author');
  check(/@bottom-left \{ content: "Erstellt von Maria Meier, \d\d\.\d\d\.\d{4} \d\d:\d\d"/.test(await page.locator('#print-page-style').textContent()), 'page footer names author and time');
  await page.screenshot({ path: join(OUTPUT, 'document-author.png') });

  // 11. Edit conflict: saving a stale record is refused
  const stale = await page.evaluate(async (id) => {
    const res = await fetch(`api/records/project/${id}`, { headers: { 'Content-Type': 'application/json' } });
    return res.json();
  }, exampleId);
  const post = (body) => page.evaluate(async (b) => (await fetch('api/records/project', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).status, body);
  check(await post([stale]) === 200, 'save with current updatedAt accepted');
  check(await post([stale]) === 409, 'save with outdated updatedAt refused (conflict)');

  await page.click('[data-test=logout]').catch(() => {});
  await page.goto(`${baseUrl}#/projects`);
  check(await visible(page, '[data-test=login-form]'), 'logout shows the login form');

  check(consoleErrors.length === 0, `no console errors${consoleErrors.length ? `: ${consoleErrors.join(' | ')}` : ''}`);
  check(foreignRequests.length === 0, `no requests to external hosts${foreignRequests.length ? `: ${foreignRequests.join(', ')}` : ''}`);
} catch (err) {
  failures += 1;
  console.error('✘ test aborted:', err);
  await page.screenshot({ path: join(OUTPUT, 'failure.png'), fullPage: true }).catch(() => {});
} finally {
  await browser.close();
  server.close();
  await rm(tempDir, { recursive: true, force: true });
}

console.log(failures ? `\n${failures} check(s) failed.` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
