# Testing

## Run
```bash
node tests/unit.mjs
```
```bash
node tests/e2e.mjs
```
- `unit.mjs`: pure logic in Node (`js/logic/*`, `js/data/integrity.js`), fast, run first.
- Starts its own static server with the repo's **parent** directory as root, so the app runs under `/itplan/` like on GitHub Pages (catches absolute paths).
- Uses the globally installed Playwright via `createRequire` (no `npm install`).
- Output: `✔/✘` per check, exit code 1 on failure. Screenshots and the exported test file go to `tests/output/` (git-ignored). On failure: `tests/output/failure.png`.
- Must pass before every PR. Look at `tests/output/projects.png`.

## What it covers (stage 1)
0. every app file under `css/ js/ icons/` is listed in `sw.js`
1. start page under sub-path, empty hint
2. create project (UUID route) · 3. edit + reload persistence
5. export all (format, schemaVersion, choice lists)
6. delete + re-import · 7. import conflict → overwrite · 8. invalid file rejected
9a. site → room (preset parent, breadcrumb) → rack (42 HE table) → device; copy as template; overlap / out-of-rack warnings; delete with confirmation; site with rooms blocked
9b. network + IP address warnings (outside range), IP listed · 9c. choice list entry added and offered in form
9. example project imports, screenshots of overview, rack, device · 10. offline reload via service worker
plus: no console errors, no requests to external hosts.

## Extending
- One numbered block per feature, using `check(condition, message)`.
- Prefer `data-test` selectors; use `visible(page, selector)` for elements that appear after async loading.
- `confirm()` dialogs are auto-accepted.
- Hash navigation is asynchronous: after clicking a link wait for the target (e.g. `[data-test=form-room] >> text=anlegen`) before filling fields, otherwise the old page's inputs get filled.
- `<option>` elements are never "visible"; check them with `count()` after waiting for the form.
- Each test run uses a fresh browser context (empty IndexedDB).
