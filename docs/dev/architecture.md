# Architecture

Browser-only PWA. No build step: the browser loads ES modules directly. Vue 3 is vendored (`js/vendor/vue.esm-browser.prod.js`, resolved via the import map in `index.html`).

## Layers
```
components (UI, German texts) ──► js/model/* (entity definitions, project context, formatting)
            │                         │
            ├────────────────────────►├──► js/data/repository.js ──► js/data/db.js ──► IndexedDB
            │                         │       js/data/transfer.js, integrity.js
            ├──► js/logic/* (pure functions: ip, rack, later pathTrace, rules)
            └──► js/settings.js (localStorage, UI settings only)
```
- UI never imports `db.js`. Pure logic gets plain data and returns results without writing.
- `js/logic/*` and `js/data/integrity.js` must not import Vue or touch IndexedDB, so `tests/unit.mjs` can run them in Node.

## Generic entity pattern (stage 2)
- `js/model/entities.js` describes every editable entity: fields (type text/textarea/number/date/checkbox/choice/ref), list columns, `parents` (breadcrumb, filter, preset), `children` (lists on detail page), `beforeSave`, `warnings(record, ctx)`.
- Field properties `visibleWhen(record)` (show/keep a field only for some records, e.g. UPS/PDU power fields; `EntityForm.save` empties hidden ones) and `filter(candidate)` for ref options.
- Field types beyond the basics: `port` (ComboBox of free ports), `polyRef` (one field, stored as refType + refId, options `store:id` over `stores`), `refList` (array of ids, chips + ComboBox), `lines` (array of strings, textarea one per line). `EntityForm.fieldValue/setFieldValue` map polyRef. Child lists of polymorphic children use `children[].polymorphic: true` (filters by refType too and presets refType). Navigation/overview groups: `NAV_GROUPS`.
- „Speichern und weitere anlegen“: on a new record the target URL equals the current one (no hashchange), so `EntityForm.save` calls `load()` itself to empty the form and focuses the first field.
- Project navigation sections (`ProjectLayout`) are collapsible; collapsed section titles are stored in `settings.navCollapsed` (localStorage, for all projects). The section containing the current page is always shown open.
- `EntityList` (page `#/project/:id/list/:store` or embedded with filterField/filterValue) and `EntityForm` (`#/project/:id/item/:store/:itemId|new?field=preset`) render any entity from that description. Entity-specific extras are added in `EntityForm`'s template with `v-if="store === '…'"` (e.g. `RackUnits`, device copy).
- `ProjectLayout` loads all data of the open project into the project context (`js/model/projectContext.js`, provide/inject). Pages read `ctx.data` / `ctx.byId`, write via repository, then `await ctx.reload()`.
- Deleting: `repo.deletionPlan` (preview) and `repo.removeWithDependents`, rules in `REFERENCES` (schema.js) — never `repo.remove` from UI.
- Power supplies: no area of their own; `PowerTable` on the device page (store `powerSupply`, logic `js/logic/power.js`).
- Ports: no area of their own; `PortTable` on device / patch panel / outlet pages (inline edit, bulk create, connector pairs). Passive ports are created as front/back pairs by `repo.createPassivePorts`, device ports by `repo.createDevicePorts`. Port titles: `titleOf('port', port, byId)`.
- Field type `port` (cables) renders `ComboBox` (one field to type and choose; all typed words must occur in the label; ↑ ↓ Enter Esc) offering only uncabled ports; the data layer enforces one cable per port (`assertCablePortsFree` in repository.save).
- Entity hooks used in 2b: `createOnly` fields (e.g. patch panel `portCount`), `expand` (outlet ranges), `afterCreate` (create ports).
- Paths: `js/logic/pathTrace.js` (`buildCablingIndex`, `tracePath`, `reversePath`), drawn by `PathView` (SVG), searched on `PathsPage` (`#/project/:id/paths?port=|object=|q=`).
- Data export (`ExportPage`, `#/project/:id/export`, nav „Dokumente“): `js/export/netbox.js` (`buildNetboxExport`: 22 tables in NetBox import order incl. power, NetBox column names/choice values; patch panels and outlets become devices with rear/front ports; IP assigned to an interface only when unambiguous) and `js/export/tables.js` (German spreadsheet lists); written with `js/logic/csv.js` (`toCsv` dialects netbox/excel) and bundled with `js/logic/zip.js` (stored ZIP). Shared outlet patch list: `js/logic/patchList.js` (also used by the technical document). Add an export: new table in one of the builders + unit test.
- Help: `HelpPanel` (collapsible, hidden via `settings.helpHidden`) in forms and lists, reference `HelpPage`. In forms `HelpPanel` gets `template-store`; its button „Beispiel als Vorlage übernehmen“ emits the page's `templates[store]`, `EntityForm.applyTemplate` fills only empty, non-reference fields (choice/select values are validated) and highlights them (`templateKeys`, CSS `.from-template`) until edited. ProjectForm has the same for master data. Entities may define `suggestions(saved)` shown after creation.
- Progress: rule catalogue `js/logic/rules.js` (`RULES`: id, area, severity, title, helpId, `check(data, ctx) → {checked, findings:[{refType, refId, text}]}`; `evaluateRules(data)`), calculation `js/logic/progress.js` (`AREAS`, `SEVERITIES`, `DEFAULT_TASKS`, `computeProgress(results, acceptances, tasks)`), page `ProgressPage` (`#/project/:id/progress`); overall light also in nav and overview. Accepted findings = `findingAcceptance` records (key ruleId+refType+refId); tasks = `task` records with `area`. Documents list open findings of their area via `computeProgress`.
- Choice lists: reactive cache `js/model/choices.js` (`choiceLabel(list, value)`), editor `ChoiceListEditor`.

## Folder layout
| Path | Content |
|---|---|
| `index.html` | shell, import map, loads `js/app.js` |
| `sw.js` | service worker (cache-first, `CACHE_VERSION`, `FILES`) |
| `manifest.webmanifest`, `icons/` | installability |
| `css/app.css` | all styles, incl. print basics |
| `js/app.js` | Vue app, page frame, route → component map (project routes → `ProjectLayout`), SW registration, persist request, loads choice lists |
| `js/router.js` | hash router (`ROUTES`, reactive `route` with params + query, `navigate`, `link.*` URL builders) |
| `js/settings.js` | reactive localStorage settings |
| `js/data/schema.js` | stores, indexes, versions, default choice lists |
| `js/data/db.js` | open/upgrade DB, `transaction()` helper |
| `js/data/repository.js` | CRUD API for the UI |
| `js/data/transfer.js` | export / import analysis / import |
| `js/data/migration.js` | JSON schema migrations |
| `js/data/integrity.js` | deletion planning from `REFERENCES` (pure) |
| `js/model/` | entity definitions, project context, choice list cache, formatting, `search.js` (project search, pure) |
| `js/logic/` | pure domain logic: `ip`, `rack`, `mac`, `csv` (CSV writing), `zip` (ZIP writer), `patchList` (outlet patch list), `power` (feeds, UPS load, outage status), `bulk` (ranges, port numbers), `pathTrace` (cable path tracing), `rules` (rule catalogue), `progress` (percentages, traffic lights, default tasks) |
| `js/components/` | page and widget components |
| `js/util/` | small helpers (download) |
| `js/export/` | data export builders: `netbox.js`, `tables.js` (pure) |
| `js/documents/` | print documents: `blocks.js` (escaped HTML building blocks), `common.js` (findings chapter, assemble with per-document version, DOCUMENT_LIST, lookups, formatMinutes, start order), `rackSvg.js`, `dependencyGraph.js`, one module per document (`technical.js`, `operations.js`, `security.js`, `organisation.js`, `acceptance.js`), `titles.js` (record names), `networkDiagram.js` — pure functions |
| `js/help/` | help system: `index.js` (registry, `getHelp`, `searchHelp`), `pages/*.js` (one page each), `glossary.js` |
| `examples/` | `build-example.mjs` → `beispielprojekt.json` (stable ids) |
| `tests/unit.mjs` | Node tests for pure logic |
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

**Add an editable entity:** definition in `ENTITIES` + key in `AREAS` (`js/model/entities.js`) → relations in `REFERENCES` (schema.js) incl. delete rule → warnings as pure functions in `js/logic/` with unit tests → example data in `examples/build-example.mjs` → e2e steps → help page.

**Add a store or index:** `STORES` in `schema.js` → bump `DB_VERSION` (upgrade creates missing stores/indexes) → if export shape changes bump `SCHEMA_VERSION` and add migration → update `data-model.md` and `glossary.md` → add example data.

**Add a field:** add to the form/defaults, document in `data-model.md`; existing records lack it, so read with a fallback (or add a migration that fills it).

**Abbreviations:** every abbreviation used in help pages must be explained in `js/help/glossary.js` (unit test checks; example names are on an ignore list in the test).

**Add a help page:** module in `js/help/pages/` exporting `{ id, title, what, when[], content[], naming[] (optional: Benennung und Abkürzungen – common prefixes; always say whether something is a norm or only common practice), example (HTML), templates: { <store>: { field: sample value } }, mistakes[], further[] }` (`templates` = sample values for „Beispiel als Vorlage übernehmen“; required for every editable area, checked by unit test; no references) (spec's 6-part structure, German) → add to a chapter in `CHAPTERS` (`js/help/index.js`) → reference via `helpId` (entity) or `<HelpPanel help-id=…>` → add to `sw.js` → `tests/unit.mjs` checks completeness.

**Add a document:** pure builder in `js/documents/<name>.js` returning `assemble({…})` built only from `blocks.js` + `common.js` (end with `findingsChapter(data, data.findingAcceptance, area, n, options.date)`) (always `esc()` user data; `raw()` only for block output) → register in `DOCUMENTS` in `PrintView.js` (+ helpId, `siteFilter: true` if it supports the site filter) → nav link in `ProjectLayout` → help page → unit test on the example project + e2e/PDF check.

**Add a rule:** date-dependent rules use `ctx.today`; append to `RULES` in `js/logic/rules.js` (new stable id, area, severity, helpId; `checked` = number of objects examined) → unit test (example project + a failing case). Never rename rule ids (accepted findings refer to them). If the rule points to a new kind of record, add a `findingAcceptance` cascade entry in `REFERENCES`.

## Service worker
Install fetches every file with `cache: 'reload'` (bypassing the HTTP cache of GitHub Pages, max-age 600 s); otherwise an update could mix old and new modules (seen 2026-12-13 as „does not provide an export named …“).
Cache-first for all files in `FILES`. A new `CACHE_VERSION` installs a new cache and deletes old ones; `skipWaiting` + `clients.claim` activate it immediately, the user gets the new version on the next load.
