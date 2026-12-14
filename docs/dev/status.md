# Status

_Update at the end of every session. Newest information first._

## Client-server conversion (2026-12-14, user request) – done
- Offline PWA replaced by a small client-server app: `server/` (Node.js ≥ 22.13 built-ins only, `node:sqlite`, plain HTTP), see architecture.md „Server API“. Service worker, manifest, `db.js`, storage-persist footer and GitHub Pages deployment removed (user switches Pages off).
- `js/data/repository.js` keeps its function names but calls the API; rules (ids/timestamps, cable rule, deletion with dependents, choice list defaults) moved to `server/records.js`, which imports the shared pure modules `schema.js` and `integrity.js`.
- Edit conflicts: stale `updatedAt` on save → 409 with German message (no merging).
- Users: roles `admin`/`author`; `admin` created on first start (password from `ITPLAN_ADMIN_PASSWORD` or random, printed to the log); page `#/users` (own password for everyone, user administration for admins); CLI `node server/server.js reset-password <user> <pw>`. Help page `users`.
- Documents: cover „Erstellt von <Name>, <Datum Uhrzeit>“ and the same in the page footer (from the logged-in user; time renewed when printing). No change history (user decision).
- Export/import unchanged (JSON format, schemaVersion 1); existing export files of the PWA can be imported into the server.
- Installation (systemd, backup, password reset) in README.
- Next ideas (not requested): read-only role, per-project rights, HTTPS via reverse proxy.

## Stages (spec „Ausbaustufen“)
| # | Stage | State |
|---|---|---|
| 1 | Skeleton: PWA, service worker, IndexedDB layer, project management, JSON export/import | **done** |
| 2 | Inventory and network: sites, rooms, racks, devices, ports, patch panels, outlets, cables, networks, IPs; help pages (wizard removed) | **done** |
| 3 | First document: technical documentation incl. rack view and patch list | **done** |
| 4 | Progress: rule catalogue, manual tasks, traffic-light overview | **done** |
| 5 | Operations, security, organisation: remaining entities, help pages, documents | **done** |
| 6 | Acceptance and polish: tests, open items, handover protocol, network diagram, search | **done** |
| 7 | Version number per document (instead of project-wide `documentVersion`) | **done** |
| 8 | Power: UPS and power strips (PDU) in racks, feed source of each PDU | **done** |
| 9 | Power: power supplies of rack devices and their PDU socket, rules, documents, NetBox export | **done** |

## Stage 2 plan (sub-steps, each tested and pushed to main)
- **2a – done:** generic entity model (`js/model/entities.js`) + `EntityList`/`EntityForm`; project frame with area navigation and overview; sites, rooms, racks (height-unit table), devices (copy as template), networks, IP addresses with warnings (CIDR, duplicate IP/VLAN, rack overlap/out of range); deletion rules (`REFERENCES` in schema.js, `js/data/integrity.js`); choice list editor `#/lists`; example project builder; `tests/unit.mjs`.
- **2b – done:** ports in device form + bulk creation (e.g. 48 ports, prefix), switch port `networkId`/`taggedNetworkIds`, `markedFree`; patch panels (auto front/back port pairs, `portCount`); outlets (single or range „D-101 bis D-124“, connectors „A,B“ → port pairs); cables with port picker (free ports only, one cable per port enforced in repository); `js/logic/pathTrace.js` + `PathView` SVG + „Pfade“ page with quick search; derived network on outlet detail; extend example builder with full cabling incl. one deliberately broken path; unit tests for pathTrace/bulk.
  Delivered as planned; extras: port table on device/patch panel/outlet detail pages (`PortTable`), path orientation end device → switch, delete preview counts cascaded cables. Example now has 214 ports, 34 cables; printer DR-102 at D-104 A is the deliberately broken path (PF-01 port 7 not patched).
- **2c – done:** wizard steps 1–5 (`#/project/:id/wizard/:step`, missing-info list, follow-up suggestions, last step per project in localStorage); help system `js/help/` (6-part pages, HelpPanel via `helpId`, field `hint`s exist already), reference `#/help` with TOC, glossary, full-text search, hide-help setting; help pages for all stage-2 areas; final example → send `examples/beispielprojekt.json` to the user.
  Delivered: `js/help/` (13 pages + glossary, registry with full-text search), `HelpPanel`/`HelpContent`/`HelpPage` (`#/help`, `#/help/:id`), follow-up `suggestions` per entity. The wizard was built and then removed at the user's request (see Decisions); its checks became the rule catalogue in stage 4. Example file sent to user. „Beispiel als Vorlage übernehmen“ was added later (see below).

## Stage 1 – delivered
- All 24 project stores + global `choiceList` store created (full schema from day one, see data-model.md), default choice lists seeded.
- Project list / create / edit / delete (cascade), last opened project remembered.
- Export per project and all; import with conflict question (overwrite / keep / cancel); migration hook.
- `navigator.storage.persist()` status in footer; „Letzter Export“ shown on the export page.
- Offline via service worker; installable (manifest, icons).

## Decisions
- **No wizard** (user decision 2026-12-11, deviates from spec „Wizard-Abläufe“): help panels plus live warnings in forms are sufficient. Do not reintroduce wizard steps in stages 5/6; spec mentions of „Wizard-Schritt“ links (e.g. from findings) link to the affected record or area list instead. Follow-up suggestions after creating a record stay.
- Stage 2 schema additions (additive, SCHEMA_VERSION stays 1): `device.name`; `port.connector`, `port.networkId`, `port.taggedNetworkIds` (2b). A racked device stores no `roomId` (derived from rack, enforced in `beforeSave`).
- Delete rules: owned parts cascade (device → ports → cables, IPs), parents with children block, optional references are cleared. Defined once in `REFERENCES` (schema.js).
- Example project is generated by `examples/build-example.mjs` with stable ids (re-import updates instead of duplicating). Edit the script, not the JSON.
- User wants the final stage-2 test case delivered as export file to import as a real reference project.
- Backup reminder banner removed at user's request (2026-12-10); do not reintroduce. Spec's „Erinnerung in der Oberfläche“ is covered only by the last-export date on the export page.
- Work directly on `main` (user's decision, confirmed 2026-12-14); no feature branches/PRs. Still run `node tests/e2e.mjs` before every push.
- Client-server instead of offline PWA (user decision 2026-12-14): Node.js without packages, admin + author roles, author/time only on generated documents, GitHub Pages switched off.
- Identifiers and JSON keys are English; UI is German (glossary maps them).
- All stores created in DB version 1 so later stages need no IndexedDB upgrade unless indexes change.
- Choice lists are global (not per project); on import only missing lists are added, local lists win.
- Import "keep" option skips conflicting records (in addition to spec's "overwrite").
- Polymorphic references use `refType` + `refId`.

## Stage 3 – delivered
- Print view `#/print/:id/:doc` (`PrintView`, outside the project frame; nav section „Dokumente“). Documents registered in `DOCUMENTS` there.
- `js/documents/blocks.js` (esc, table, facts, section, chapter, toc, cover, note), `rackSvg.js`, `technical.js` (`buildTechnicalDocument`, `scopeToSite`, `compactRanges`) — pure, unit-tested.
- Chapters: 1 Projekt und Standorte, 2 Rackansichten (SVG + table, conflicts red), 3 Geräteinventar, 4 Netze (table; graphical network plan is stage 6), 5 IP-Plan, 6 Patchliste (outlet connectors traced end device → patch panel → switch port + network; per patch panel used ports + compact list of free ports; direct connections), 7 Offene Befunde (since stage 4: rule results of area technical).
- Print CSS: A4, chapters on new pages, repeating table heads, running header (project header text · document title) and „Seite x von y“ via `@page` margin boxes (Chromium 131+, injected at runtime), none on the cover. Site filter shown when the project has >1 site.
- New project field `documentVersion` (Stammdaten, default 1.0). Help page `technical-documentation`.

## Stage 4 – delivered
- Rule catalogue `js/logic/rules.js` (15 rules, all area `technical` so far: project period, site address, room type, serial number, location/HE, rack overlap, network device without ports, switch port neither cabled nor „frei“, cabled switch port without network, outlet without installation cable, end-device path ending at passive component, unconnected end device, network range, IP valid/in range/unique, device without IP). Replaces the former `completeness.js`.
- `js/logic/progress.js`: percentage per area = (objects without open finding + done tasks) / (objects + tasks); project total = average of rated areas; light red (open error) / yellow (open warning or unfinished task) / green / none.
- Accept finding with mandatory reason (`findingAcceptance`, cascade-deleted with its record incl. ports); manual tasks (`task.area`, predefined checklist of 10 tasks created for every new project, button for existing projects, own tasks, status + done date).
- `ProgressPage` (`#/project/:id/progress`, nav „Fortschritt“ with light + %), summary on the project overview, chapter 7 of the technical document = open findings of area technical (accepted ones omitted, count mentioned). Help page `progress`. Example: tasks (2 done, 1 own in progress) and accepted finding TEL-101 serial.

## Stage 5 progress
- **5a – done:** entities service, backupJob, monitoringCheck, runbook, permission, emergencyScenario, contact, contract, sla with UI (entities.js, grouped `NAV_GROUPS`), new field types `polyRef` (refType/refId, ComboBox over devices + services), `refList` (chips + ComboBox), `lines` (one entry per line → array); polymorphic child lists (`children[].polymorphic`); delete rules in REFERENCES; 8 help pages; follow-up suggestions (device → service/backup, service → monitoring/backup). New fields: contact.escalationLevel, contract.name, sla.serviceTime, emergencyScenario.name.
- **5b – done:** 13 new rules (operations: server-backup, backup-restore-test, service-monitoring, service-start-order, runbook-steps; security: emergency-exists, emergency-rto-rpo, emergency-steps, admin-permission; organisation: device-contract, escalation-contact, contact-reachable, contract-partner). `evaluateRules(data, { today })` — pass a fixed date in tests. Example: 4 services, 4 backup jobs (Dateiserver restore test too old → red), 5 monitoring checks (DHCP missing), 2 runbooks, 6 permissions, 2 emergency scenarios, 4 contacts, 3 contracts (server contract ends 2027-01-31 → warnings near that date; USV without contract), 2 SLAs.
- **5c – done:** documents Betriebshandbuch (services, SVG dependency graph, start order, backup concept with old restore tests marked, monitoring, runbooks), Sicherheit und Notfall (permission concept, emergency scenarios with RTO/RPO as hours/days, emergency contacts, restart order), Organisatorisches (escalation list, all contacts, contracts with ending-soon marks, SLAs); each ends with open findings of its area. Shared code in `js/documents/common.js`. Help page `documents`.

## Stage 6 progress
- **6a – done:** entities acceptanceTest (name, kind ⟨testKind⟩, ref device/service, date, result `select` passed/limited/failed, evidence) and openItem (description, ref polyRef over many stores, responsibleContactId, dueDate, status `select`); new field type `select` (fixed options, `TEST_RESULTS`/`OPEN_ITEM_STATUS` in schema.js); choice list `testKind` added to existing DBs by `repo.ensureDefaultChoiceLists()` at start; rules open-item-owner (spec), tests-exist, failed-test-open-item, service-tested; nav group „Abnahme“; help pages acceptance-tests, open-items; example: 6 tests (1 limited, 1 failed), 4 open items.
- **6b – done:** document „Abnahme und Abschluss“ (`js/documents/acceptance.js`): test protocols, open/done items (overdue and missing owner marked), progress per area + checklist, handover protocol (handed-over documents with version, summary, two signature blocks, remarks), open findings. `js/documents/titles.js` = record names for documents (no UI dependency).
- **6c – done:** network diagram (`js/documents/networkDiagram.js`: `networkTopology` rows firewall/router → core switches (linked to row 1) → other switches → patch panels; links traced through patch panels with port labels, switch↔patch panel with port counts; VLANs per device) in chapter 4 of the technical document; project search (`js/model/search.js` pure, `SearchPage` `#/project/:id/search?q=`, search box in the project navigation; all words must match title, text fields, note, referenced names). Help page `search`.

**All six stages of the spec are implemented.** Deviations: no wizard (user decision), backup reminder banner removed (user decision). „Beispiel als Vorlage übernehmen“ (optional) added later (2026-12-13).

## Extensions after stage 6 (user request 2026-12-13)
- Pass-through devices (powerline adapter, media converter) via coupled device ports; MAC address per device port (normalised, searchable, in inventory); entity `wlan` (SSID, network, security, band, APs) and `vpn` (site-to-site / client, gateway, remote endpoint and networks, protocol, authentication) with help pages, document sections (technical doc chapter 4) and rules (wlan-access-point incl. VLAN present at AP switch port, wlan-security, vpn-monitoring, fiber-attenuation); cable fields `fibers`, `attenuationDb`; choice-list defaults versioning. DB_VERSION 2.
- Example: Gäste and VPN-Clients networks, 2 WLANs, 2 VPNs (Homeoffice without monitoring → warning), MACs, powerline path D-202 B → PL-01 → PL-02 → DR-205 in Lager 2.05, uplink with fibre values.

- **„Beispiel als Vorlage übernehmen“ (2026-12-13):** sample values in every help page (`templates`), button in the help panel of forms; fills empty fields only, highlights them.

- **CSV import (2026-12-13) built and removed again** at the user's request (they need export, not import). Do not reintroduce without asking.
- **Data export (2026-12-13):** NetBox CSV (17 files in import order, ZIP) and German spreadsheet lists (devices, IPs, networks, ports, patch list, cables); help page `data-export`. Assumes NetBox 3.6/4.x column names (`role` not `device_role`; `mac_address` on interfaces may need adjusting for NetBox ≥ 4.2).

## Stages 7–9 (requested 2026-12-13) – design notes
- **7 Version per document – done:** `project.documentVersions` (five keys, ids = `DOCUMENT_LIST` in js/documents/common.js), edited in Stammdaten; `assemble({ docId })` prints the document's own version; handover protocol lists all versions in a table. No SCHEMA_VERSION change: older projects/exports with `documentVersion` are read via fallback and converted when the master data are saved. Example: versions 1.2 / 1.0 / 1.0 / 1.1 / 0.9.
- **8 UPS and power strips – done:** device type `pdu` (choice defaults v3); device fields with `visibleWhen` (new generic field property; hidden fields are emptied on save) and ref `filter` (feedUpsId offers only UPS devices); vertical PDUs = no rackPosition (rack page/SVG list them as „senkrecht“, no location finding); rules power-feed (warning), ups-data (hint); technical document chapter 7 „Stromversorgung“ (findings now chapter 8); help page `power`; example PDU-A (USV-01) and PDU-B (safe mains), USV-01 3000 VA / 2700 W / 15 min. NetBox export of power objects: stage 9.
- **9a – done:** store `powerSupply` (DB_VERSION 3), `PowerTable` on the device page (PSUs with wattage, PDU, socket, derived feed, outage status; on PDU pages a socket overview; on UPS pages the connected load), `js/logic/power.js` (feedOfPdu, suppliesOf, upsLoads, outageStatus), rules device-power (only racks with PDUs), psu-redundancy, pdu-socket (error), ups-load (> 80 %), technical document: PSU table + UPS load column, help page and glossary (PSU). Example: 11 PSUs, SRV-02 both on PDU-A (redundancy warning), USV-01 load 1900 W / 70 %.
- **9b – done:** `outageStatus` (both / ups / safeMains / fails / unknown) in the security document (new chapter 5 „Verhalten bei Stromausfall“: services and central devices; findings now chapter 6) and as a column of the start-order table in the operations manual; NetBox export files 18–22 (power panels per site and feed type, power feeds per PDU/UPS on building supply, power ports = PSUs + inlets, power outlets = PDU sockets + UPS outputs, power cables incl. feed ends via `side_x_site`; 230 V single-phase assumed).

**All planned stages (1–9) are done.**
- **9 Power supplies (original notes):** new store `powerSupply` (device's PSU): `deviceId`, `name` (PSU 1), `wattage`, `pduId` (ref device of type pdu), `socket` (number/label). Edited in a table on the device page (like PortTable). Delete rules: device → cascade; pdu → clear `pduId`. Rules: device in rack without PSU assignment (warning); two PSUs of one device on the same PDU or on PDUs with the same feed (warning — no redundancy); PDU socket used twice (error); sum of PSU wattage behind a UPS vs. UPS capacity (warning above 80 %). Documents: technical doc chapter „Stromversorgung“ (PDUs with feed, PSU table), rack view marks PDUs; operations/security docs: which services survive a mains outage (device behind UPS / safe mains). NetBox export: power panels/feeds (`dcim.powerpanel`, `dcim.powerfeed`), power ports (PSUs), power outlets (PDU sockets), power cables. Example project: 2 PDUs (A from USV-01, B from safe mains), servers with 2 PSUs on A and B.

- **Naming hints (2026-12-13):** optional help section `naming` („Benennung und Abkürzungen“) on 14 pages + overview page `naming` (Hausstandard vs. TIA-606 location-based identifiers; no norm prescribes prefixes like PF/SW); glossary „Geräte-Präfixe“ etc.; example DNS domain changed from `.muster.local` to `.musterfirma.internal` (`.local` is reserved for mDNS, RFC 6762).

## Possible next steps (not requested yet)
- Site filter for the data export: was planned as a stage, removed 2026-12-13 — the user is reconsidering it and may come back to it. Do not implement without asking. (Idea: reuse `scopeToSite` for both export builders.)
- Export: further NetBox objects (contracts as journal entries).
- Network diagram: optional servers row, manual node order.

## Old next steps (stage 3, done)
- Print view route (outside project frame, e.g. `#/print/:projectId/technical`), print CSS (`@page` A4, page breaks, repeating table heads), cover page, TOC, optional site filter.
- Reusable document building blocks in `js/documents/` (chapter, table, cover, graphic); documents only read `loadProjectData`.
- SVG rack view from `js/logic/rack.js`; patch list from `pathTrace` (one row per outlet connector / switch port); inventory, IP plan, network list; closing note with open findings.

## Old next steps (stage 2, done)
- Project detail page as hub (instead of only the form), sub-navigation per area.
- Generic list/form components driven by field definitions, to avoid one hand-written form per entity.
- Port bulk creation (e.g. 48 ports), outlet ranges „D-101 bis D-124“, front/back port pairs for outlets/patch panels.
- Path tracing (`js/logic/pathTrace.js`, pure function over project data).
- Help system in `js/help/` (one module per page, id-based) + first pages.
- Extend example project to the office/server-room network.

## Open questions
- none
