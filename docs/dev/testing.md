# Testing

## Run
```bash
node tests/e2e.mjs
```
- Starts its own static server with the repo's **parent** directory as root, so the app runs under `/itplan/` like on GitHub Pages (catches absolute paths).
- Uses the globally installed Playwright via `createRequire` (no `npm install`).
- Output: `✔/✘` per check, exit code 1 on failure. Screenshots and the exported test file go to `tests/output/` (git-ignored). On failure: `tests/output/failure.png`.
- Must pass before every PR. Look at `tests/output/projects.png`.

## What it covers (stage 1)
0. every app file under `css/ js/ icons/` is listed in `sw.js`
1. start page under sub-path, empty hint
2. create project (UUID route) · 3. edit + reload persistence
4. backup reminder before export · 5. export all (format, schemaVersion, choice lists), reminder disappears
6. delete + re-import · 7. import conflict → overwrite · 8. invalid file rejected
9. example project imports · 10. offline reload via service worker
plus: no console errors, no requests to external hosts.

## Extending
- One numbered block per feature, using `check(condition, message)`.
- Prefer `data-test` selectors; use `visible(page, selector)` for elements that appear after async loading.
- `confirm()` dialogs are auto-accepted.
- Each test run uses a fresh browser context (empty IndexedDB).
