# CLAUDE.md

IT operations handover tool ("Betriebsübergabe-Tool"): small client-server web app (Node.js server without packages, SQLite, user login) that captures all information needed to hand over IT infrastructure projects to operations and renders print-ready documents. Product spec (German, authoritative): `docs/spezifikation.md`.

**Start every session by reading `docs/dev/status.md`.**

## Fixed rules (spec „Hinweise für die Umsetzung“, adapted 2026-12-14: client-server instead of offline PWA)
1. Server: Node.js ≥ 22.13 built-ins only (`node:http`, `node:sqlite`, `node:crypto`) — no npm packages, no frameworks. Plain HTTP (no TLS). Never send data to external servers.
2. All browser dependencies live locally in the repo (Vue vendored at `js/vendor/`).
3. Domain data is stored only in the server database. Browser code accesses it only through `js/data/repository.js` (→ `js/data/api.js`); server code only through `server/records.js` (→ `server/database.js`). Data rules are enforced on the server.
4. Every fact is stored exactly once (relations by ID, never copied text). Documents only read data, they never store anything.
5. UI texts and help pages are German. Every new area ships with its help page.
6. Test data: an example project as JSON file for import (`examples/beispielprojekt.json`).

## Further rules
- Vue 3 without build step: plain ES modules; components are JS modules with template strings (no `.vue` files).
- Every record has a UUID, `note`, `createdAt`, `updatedAt` (server sets id if missing and the timestamps). Browser-side ids: `js/util/uuid.js` (`crypto.randomUUID` is unavailable over plain HTTP).
- Saving sends the loaded `updatedAt`; the server refuses stale saves (409). No merging.
- JSON export carries `schemaVersion`; older files are migrated on import (`js/data/migration.js`).
- Import conflict (same id, different `updatedAt`): ask the user, then overwrite — no merging.
- Choice lists (device type, cable type …) are configurable data, not hard-coded in UI.
- Device-specific fields are fixed columns; schema extensions need a migration.
- localStorage only for UI settings (`js/settings.js`).
- Users: roles `admin` (manages users) and `author`. Generated documents show the logged-in user's display name and the creation time (no change history).
- Only relative paths (`./`, `js/…`, `api/…`) — never absolute `/…` (works behind a reverse proxy sub-path). Hash routing only (`js/router.js`).
- No service worker, no GitHub Pages (switched off 2026-12-14).

## Language
- German: UI, help pages, `README.md`.
- English: this file, `docs/dev/*`, identifiers, code comments, commit messages.
- Mapping German domain terms ↔ identifiers: `docs/dev/glossary.md`.

## Code style
Simple, readable code for humans. Each module starts with a header comment (purpose, responsibilities, rules); public functions have JSDoc. No clever abstractions.

## Workflow
- Each stage (spec „Ausbaustufen“): plan → implement → browser test.
- Work directly on `main`. **Before every push: `node tests/unit.mjs` and `node tests/e2e.mjs` must pass** (headless Chromium against the real server with a temporary database). Look at the screenshots in `tests/output/`.
- After each stage/session: update `docs/dev/status.md`, `docs/dev/data-model.md` (if schema changed), extend `examples/build-example.mjs` with data for new areas and regenerate `examples/beispielprojekt.json`.

## Doc map
| Question | File |
|---|---|
| What is done, what is next, decisions taken | `docs/dev/status.md` |
| Folder layout, layers, server API, how to add store/page/route/help | `docs/dev/architecture.md` |
| Entities, fields, relations, export format, migrations | `docs/dev/data-model.md` |
| German term ↔ identifier ↔ UI label | `docs/dev/glossary.md` |
| Running and extending tests | `docs/dev/testing.md` |
