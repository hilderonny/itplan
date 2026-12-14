# Testing

## Run
```bash
node tests/unit.mjs
```
```bash
node tests/e2e.mjs
```
- `unit.mjs`: pure logic in Node (`js/logic/*`, `js/data/integrity.js`), the server modules against an in-memory SQLite (records, conflicts, cable rule, cascade delete, choice list upgrade, users/login/roles) incl. path tracing (full path, start at passive port, reverse, broken path, unconnected port, loop), rule catalogue and progress calculation on the example project, documents, help page completeness; fast, run first.
- `e2e.mjs` starts the real server (`startServer` from `server/server.js`) in-process on a free port with a fresh temporary database; `admin` has the password `ADMIN_PASSWORD` from the test, `loginAs(page, name, password)` logs in.
- Uses the globally installed Playwright via `createRequire` (no `npm install`).
- Output: `✔/✘` per check, exit code 1 on failure. Screenshots and the exported test file go to `tests/output/` (git-ignored). On failure: `tests/output/failure.png`.
- Must pass before every push. Look at `tests/output/projects.png`.

## What it covers (stage 1)
0. wrong password refused, API needs a session, admin login
1. start page, empty hint
2. create project (UUID route) · 3. edit + reload persistence
5. export all (format, schemaVersion, choice lists)
6. delete + re-import · 7. import conflict → overwrite · 8. invalid file rejected
9a. site → room (preset parent, breadcrumb) → rack (42 HE table) → device; copy as template; overlap / out-of-rack warnings; delete with confirmation; site with rooms blocked
9b. network + IP address warnings (outside range), IP listed · 9c. choice list entry added and offered in form
9d. bulk device ports, patch panel with 4 connectors, outlet range „D-1 bis D-3“, installation + patch cable via port picker, identical-port cable rejected, derived network on outlet, path view (5 ports, open end), quick search, patch panel delete cascades cables
9. example project imports, screenshots of overview, rack, device, paths, outlet; broken printer path (PF-01 port 7) reported; D-101 in network Clients
9i. stage 5 areas: service from device, monitoring check via suggestion (polyRef preset), breadcrumb with polymorphic parent, dependency chip + start-order warning, runbook lines, contact/contract ending soon + device chip, contact deletion blocked, service delete cascades monitoring and clears dependencies
9g. technical documentation (and operations/security/organisation documents → PDFs in tests/output): chapters, rack SVG, broken path in patch list, PDF via `page.pdf()` (≥ 8 pages) → `tests/output/technische-dokumentation.pdf` (open it to check the layout) · 9h. progress: 5 area cards, findings, accept with reason (required), show accepted, check task, own task, nav light, accepted finding not in document, overview summary; new project gets 10 predefined tasks · 9j. acceptance: failed test → suggestion → open item preset, owner warning, test page lists its open item · project search (serial number, matching field, several words) · technical document contains network diagram · template: fills only empty fields, highlight removed when edited, list fields (runbook steps) · 9k. extensions: powerline device ports coupled, MAC normalised / invalid rejected, WLAN and VPN warnings, VPN suggestion · data export: 22 NetBox files, devices CSV header + row, spreadsheet ZIP · 9m. power: fields only for UPS/PDU, feed warning, only UPS offered as feed, vertical PDU at the rack, hidden fields emptied on type change · 9n. power supplies: add PSUs, assign PDU and socket, outage status, redundancy finding, socket overview on the PDU · 9f. help panel, reference search „VLAN“, hide help
Also: follow-up suggestion after creating a site (9a). · 10. users: create author (short password refused), author sees no user admin (UI and API 403), document cover and page footer name the author · 11. stale save → 409 conflict · logout shows login
plus: no console errors (browser „Failed to load resource“ lines for provoked 4xx answers are ignored), no requests to external hosts.

## Extending
- One numbered block per feature, using `check(condition, message)`.
- Prefer `data-test` selectors; use `visible(page, selector)` for elements that appear after async loading.
- `confirm()` dialogs are auto-accepted.
- Help panels contain example texts: scope text selectors to the area (`[data-test=list-x] table >> text=…`, `[data-test=path-view] >> text=…`), otherwise a hidden help text may match first.
- Hash navigation is asynchronous: after clicking a link wait for the target (e.g. `[data-test=form-room] >> text=anlegen`) before filling fields, otherwise the old page's inputs get filled.
- ComboBox fields: use the `choose(page, name, typed, label)` helper. Don't take a screenshot between typing and pressing Enter in a ComboBox — the screenshot can move focus and close the list.
- `<option>` elements are never "visible"; check them with `count()` after waiting for the form.
- Each test run uses a fresh database and browser context.
