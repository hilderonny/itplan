# Architecture

Browser-only PWA. No build step: the browser loads ES modules directly. Vue 3 is vendored (`js/vendor/vue.esm-browser.prod.js`, resolved via the import map in `index.html`).

## Layers
```
components (UI, German texts)  ──►  js/data/repository.js  ──►  js/data/db.js  ──►  IndexedDB
            │                          js/data/transfer.js (export/import)
            └─► js/settings.js (localStorage, UI settings only)
```
- UI never imports `db.js`. Pure logic (rules, path tracing, documents) gets data via repository functions such as `loadProjectData(projectId)` and returns results without writing.

## Folder layout
| Path | Content |
|---|---|
| `index.html` | shell, import map, loads `js/app.js` |
| `sw.js` | service worker (cache-first, `CACHE_VERSION`, `FILES`) |
| `manifest.webmanifest`, `icons/` | installability |
| `css/app.css` | all styles, incl. print basics |
| `js/app.js` | Vue app, page frame, route → component map, SW registration, persist request |
| `js/router.js` | hash router (`ROUTES`, reactive `route`, `navigate`) |
| `js/settings.js` | reactive localStorage settings |
| `js/data/schema.js` | stores, indexes, versions, default choice lists |
| `js/data/db.js` | open/upgrade DB, `transaction()` helper |
| `js/data/repository.js` | CRUD API for the UI |
| `js/data/transfer.js` | export / import analysis / import |
| `js/data/migration.js` | JSON schema migrations |
| `js/components/` | page and widget components |
| `js/util/` | small helpers (download) |
| `js/help/` | help pages (from stage 2) |
| `examples/` | example project JSON |
| `tests/e2e.mjs` | headless browser test |

## Component pattern
```js
import { ref } from 'vue';
export default {
  name: 'Thing',
  setup() { /* state + functions */ return { … }; },
  template: `<section>…</section>`,
};
```
Use `data-test="…"` attributes for elements the e2e test needs.

## Checklists
**Add a page/route:** add entry to `ROUTES` in `js/router.js` → map route name to component in `PAGES` (`js/app.js`) → add file to `sw.js` `FILES`, bump `CACHE_VERSION` → add nav link if needed → extend e2e test.

**Add a store or index:** `STORES` in `schema.js` → bump `DB_VERSION` (upgrade creates missing stores/indexes) → if export shape changes bump `SCHEMA_VERSION` and add migration → update `data-model.md` and `glossary.md` → add example data.

**Add a field:** add to the form/defaults, document in `data-model.md`; existing records lack it, so read with a fallback (or add a migration that fills it).

**Add a help page (from stage 2):** one module in `js/help/` exporting `{ id, title, html }` following the spec's 6-part structure, German; register it; reference by id from wizard step/form/rule; add to `sw.js`.

## Service worker
Cache-first for all files in `FILES`. A new `CACHE_VERSION` installs a new cache and deletes old ones; `skipWaiting` + `clients.claim` activate it immediately, the user gets the new version on the next load.
