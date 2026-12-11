# CLAUDE.md

IT operations handover tool ("Betriebsübergabe-Tool"): offline PWA that captures all information needed to hand over IT infrastructure projects to operations and renders print-ready documents. Product spec (German, authoritative): `docs/spezifikation.md`.

**Start every session by reading `docs/dev/status.md`.**

## Fixed rules (from spec „Hinweise für die Umsetzung“)
1. Pure browser application: no backend, never send data to external servers.
2. All dependencies live locally in the repo; the app must run fully offline.
3. Domain data is stored only in IndexedDB, accessed only through the central data layer `js/data/repository.js`. UI code never touches `indexedDB` or `db.js`.
4. Every fact is stored exactly once (relations by ID, never copied text). Documents only read data, they never store anything.
5. UI texts and help pages are German. Every new area ships with its help page.
6. Test data: an example project as JSON file for import (`examples/beispielprojekt.json`).

## Further rules
- Vue 3 without build step: plain ES modules; components are JS modules with template strings (no `.vue` files). Vue is vendored at `js/vendor/`.
- Every record has a UUID (`crypto.randomUUID()`), `note`, `createdAt`, `updatedAt`.
- JSON export carries `schemaVersion`; older files are migrated on import (`js/data/migration.js`).
- Import conflict (same id, different `updatedAt`): ask the user, then overwrite — no merging.
- Choice lists (device type, cable type …) are configurable data, not hard-coded in UI.
- Device-specific fields are fixed columns; schema extensions need a migration.
- localStorage only for UI settings (`js/settings.js`).

## GitHub Pages (served at https://hilderonny.github.io/itplan/, auto-deploy from `main`)
- Only relative paths (`./`, `js/…`) — never absolute `/…`.
- Hash routing only (`js/router.js`).
- On every change to an app file: bump `CACHE_VERSION` in `sw.js`; add new files to `FILES` in `sw.js` (the e2e test checks this).

## Language
- German: UI, help pages, `README.md`.
- English: this file, `docs/dev/*`, identifiers, code comments, commit messages.
- Mapping German domain terms ↔ identifiers: `docs/dev/glossary.md`.

## Code style
Simple, readable code for humans. Each module starts with a header comment (purpose, responsibilities, rules); public functions have JSDoc. No clever abstractions.

## Workflow
- Each stage (spec „Ausbaustufen“): plan → implement → browser test.
- Work directly on `main` (pushing deploys to Pages). **Before every push: `node tests/unit.mjs` and `node tests/e2e.mjs` must pass** (headless Chromium, serves the app under a sub-path like Pages). Look at the screenshot in `tests/output/`.
- After each stage/session: update `docs/dev/status.md`, `docs/dev/data-model.md` (if schema changed), extend `examples/build-example.mjs` with data for new areas and regenerate `examples/beispielprojekt.json`.

## Doc map
| Question | File |
|---|---|
| What is done, what is next, decisions taken | `docs/dev/status.md` |
| Folder layout, layers, how to add store/page/route/help | `docs/dev/architecture.md` |
| Entities, fields, relations, export format, migrations | `docs/dev/data-model.md` |
| German term ↔ identifier ↔ UI label | `docs/dev/glossary.md` |
| Running and extending tests | `docs/dev/testing.md` |
