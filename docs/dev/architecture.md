# Architecture

Small client-server application. Browser: no build step, ES modules loaded directly, Vue 3 vendored (`js/vendor/vue.esm-browser.prod.js`, import map in `index.html`). Server: `server/` on Node.js ≥ 22.13 with built-ins only (`node:http`, `node:sqlite`, `node:crypto`); no npm packages.

## Layers
```
components (UI, German texts) ──► js/model/* (entity definitions, project context, formatting)
            │                         │
            ├────────────────────────►├──► js/data/repository.js ──► js/data/api.js ──HTTP──► server/server.js
            │                         │       js/data/transfer.js, session.js            ├► server/records.js (rules, uses js/data/integrity.js + schema.js)
            │                         │                                                  ├► server/auth.js (users, sessions)
            │                         │                                                  └► server/database.js ──► SQLite file
            ├──► js/logic/* (pure functions: ip, rack, later pathTrace, rules)
            └──► js/settings.js (localStorage, UI settings only)
```
- UI never calls `fetch` for domain data; only `repository.js`, `session.js` and `UserAdmin` (user API) use `api.js`. Pure logic gets plain data and returns results without writing.
- `js/logic/*`, `js/data/integrity.js` and `js/data/schema.js` must not import Vue or browser APIs: the server and `tests/unit.mjs` import them in Node.
- The server enforces the data rules (ids, timestamps, projectId, cable rule, deletion plan, edit conflicts); `node:sqlite` is synchronous, so each request runs atomically; multi-record writes use `inTransaction`.
- Ids created in the browser use `js/util/uuid.js` (`crypto.randomUUID` is missing on plain HTTP).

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
| `server/server.js` | HTTP server: static files (`index.html`, `css/`, `js/`, `icons/` only), API routing, config via env, CLI `reset-password` |
| `server/records.js` | domain operations and rules (save with conflict check, cable rule, deletion, import, choice list defaults) |
| `server/auth.js` | password hashing (scrypt), sessions (HttpOnly cookie), users and roles |
| `server/database.js` | SQLite tables `record`, `choiceList`, `user`, `session` |
| `package.json` | `npm start` / `npm test` only, no dependencies |
| `icons/` | app icon |
| `css/app.css` | all styles, incl. print basics |
| `js/app.js` | Vue app, page frame, login gate, route → component map (project routes → `ProjectLayout`), loads choice lists after login |
| `js/router.js` | hash router (`ROUTES`, reactive `route` with params + query, `navigate`, `link.*` URL builders) |
| `js/settings.js` | reactive localStorage settings |
| `js/data/schema.js` | stores, indexes, versions, default choice lists |
| `js/data/api.js` | `fetch` wrapper (relative `api/…`, German errors, 401 handler) |
| `js/data/session.js` | reactive logged-in user, login/logout |
| `js/data/repository.js` | CRUD API for the UI (calls the server) |
| `js/data/transfer.js` | export / import analysis / import |
| `js/data/migration.js` | JSON schema migrations |
| `js/data/integrity.js` | deletion planning from `REFERENCES` (pure) |
| `js/model/` | entity definitions, project context, choice list cache, formatting, `search.js` (project search, pure) |
| `js/logic/` | pure domain logic: `ip`, `rack`, `mac`, `csv` (CSV writing), `zip` (ZIP writer), `patchList` (outlet patch list), `power` (feeds, UPS load, outage status), `bulk` (ranges, port numbers), `pathTrace` (cable path tracing), `rules` (rule catalogue), `progress` (percentages, traffic lights, default tasks) |
| `js/components/` | page and widget components |
| `js/util/` | small helpers (download, uuid) |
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
**Add a page/route:** add entry to `ROUTES` in `js/router.js` → map route name to component in `PAGES` (`js/app.js`) → add nav link if needed → extend e2e test.

**Add an editable entity:** definition in `ENTITIES` + key in `AREAS` (`js/model/entities.js`) → relations in `REFERENCES` (schema.js) incl. delete rule → warnings as pure functions in `js/logic/` with unit tests → example data in `examples/build-example.mjs` → e2e steps → help page.

**Add a store:** `STORES` in `schema.js` (no server change needed) → if export shape changes bump `SCHEMA_VERSION` and add migration → update `data-model.md` and `glossary.md` → add example data.

**Add a field:** add to the form/defaults, document in `data-model.md`; existing records lack it, so read with a fallback (or add a migration that fills it).

**Abbreviations:** every abbreviation used in help pages must be explained in `js/help/glossary.js` (unit test checks; example names are on an ignore list in the test).

**Add a help page:** module in `js/help/pages/` exporting `{ id, title, what, when[], content[], naming[] (optional: Benennung und Abkürzungen – common prefixes; always say whether something is a norm or only common practice), example (HTML), templates: { <store>: { field: sample value } }, mistakes[], further[] }` (`templates` = sample values for „Beispiel als Vorlage übernehmen“; required for every editable area, checked by unit test; no references) (spec's 6-part structure, German) → add to a chapter in `CHAPTERS` (`js/help/index.js`) → reference via `helpId` (entity) or `<HelpPanel help-id=…>` → `tests/unit.mjs` checks completeness.

**Add a document:** pure builder in `js/documents/<name>.js` returning `assemble({…})` built only from `blocks.js` + `common.js` (end with `findingsChapter(data, data.findingAcceptance, area, n, options.date)`) (always `esc()` user data; `raw()` only for block output) → register in `DOCUMENTS` in `PrintView.js` (+ helpId, `siteFilter: true` if it supports the site filter) → nav link in `ProjectLayout` → help page → unit test on the example project + e2e/PDF check.

**Add a rule:** date-dependent rules use `ctx.today`; append to `RULES` in `js/logic/rules.js` (new stable id, area, severity, helpId; `checked` = number of objects examined) → unit test (example project + a failing case). Never rename rule ids (accepted findings refer to them). If the rule points to a new kind of record, add a `findingAcceptance` cascade entry in `REFERENCES`.

## Server API
All under `api/` (relative). Every route except `login`/`logout` needs a session; write requests must send `Content-Type: application/json` (CSRF guard together with the `SameSite=Strict` cookie). Errors: `{ error: '<German message>' }` with status 400/401/403/404/409.
| Route | Purpose |
|---|---|
| `POST login`, `POST logout`, `GET me`, `POST password` | session, own password |
| `GET/POST users`, `DELETE users/:id` | user administration (admin only) |
| `GET records/:store[?projectId=]`, `GET records/:store/:id` | read |
| `POST records/:store` (array) | create/update in one transaction; a record whose `updatedAt` differs from the stored one → 409 |
| `DELETE records/:store/:id`, `GET deletion-plan/:store/:id` | delete with dependents / preview |
| `GET projects/:id`, `DELETE projects/:id`, `GET data` | project data, delete project, all data |
| `POST import`, `POST find-existing` | import (records as given), conflict analysis |
| `GET/PUT choice-lists` | choice lists |

## Document author
`PrintView` passes `createdBy` (display name of the logged-in user) and `createdAt` (time of opening, renewed when clicking print) to the document builders; `blocks.cover` shows „Erstellt von“, the `@bottom-left` page margin box repeats it on every page except the cover.
