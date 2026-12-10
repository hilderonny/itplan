# Status

_Update at the end of every session. Newest information first._

## Stages (spec „Ausbaustufen“)
| # | Stage | State |
|---|---|---|
| 1 | Skeleton: PWA, service worker, IndexedDB layer, project management, JSON export/import | **done** |
| 2 | Inventory and network: sites, rooms, racks, devices, ports, patch panels, outlets, cables, networks, IPs; wizard; help pages | next |
| 3 | First document: technical documentation incl. rack view and patch list | open |
| 4 | Progress: rule catalogue, manual tasks, traffic-light overview | open |
| 5 | Operations, security, organisation: remaining entities, wizard steps, documents | open |
| 6 | Acceptance and polish: tests, open items, handover protocol, network diagram, search | open |

## Stage 1 – delivered
- All 24 project stores + global `choiceList` store created (full schema from day one, see data-model.md), default choice lists seeded.
- Project list / create / edit / delete (cascade), last opened project remembered.
- Export per project and all; import with conflict question (overwrite / keep / cancel); migration hook.
- `navigator.storage.persist()` status in footer; „Letzter Export“ shown on the export page.
- Offline via service worker; installable (manifest, icons).

## Decisions
- Backup reminder banner removed at user's request (2026-12-10); do not reintroduce. Spec's „Erinnerung in der Oberfläche“ is covered only by the last-export date on the export page.
- Work directly on `main` (user's decision); no feature branches/PRs. Still run `node tests/e2e.mjs` before every push.
- Identifiers and JSON keys are English; UI is German (glossary maps them).
- All stores created in DB version 1 so later stages need no IndexedDB upgrade unless indexes change.
- Choice lists are global (not per project); on import only missing lists are added, local lists win.
- Import "keep" option skips conflicting records (in addition to spec's "overwrite").
- Polymorphic references use `refType` + `refId`.

## Next steps (stage 2)
- Project detail page as hub (instead of only the form), sub-navigation per area.
- Generic list/form components driven by field definitions, to avoid one hand-written form per entity.
- Port bulk creation (e.g. 48 ports), outlet ranges „D-101 bis D-124“, front/back port pairs for outlets/patch panels.
- Path tracing (`js/logic/pathTrace.js`, pure function over project data).
- Help system in `js/help/` (one module per page, id-based) + first pages.
- Extend example project to the office/server-room network.

## Open questions
- none
