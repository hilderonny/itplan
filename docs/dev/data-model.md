# Data model

Source of truth in code: `js/data/schema.js`. Spec: `docs/spezifikation.md` § Datenmodell.

## Common fields (every record)
| Field | Type | Notes |
|---|---|---|
| `id` | string (UUID v4) | key; set by `repository.save` |
| `projectId` | string | every store except `project` and `choiceList`; indexed |
| `note` | string | free text |
| `createdAt`, `updatedAt` | ISO string | set by `repository.save`; `updatedAt` drives import conflict detection |

Relations are IDs only. Polymorphic reference: `refType` (store name, e.g. `device`, `service`) + `refId`.
Dates without time (`startDate`, `dueDate` …) are `YYYY-MM-DD` strings. ⟨name⟩ = value from choice list `name`.

## Stores
| Store | Fields | Relations |
|---|---|---|
| project | name, description, status (`planning`/`implementation`/`handedOver`/`operation`), startDate, endDate, logo (data URL), headerText, documentVersion (printed on document covers) | – |
| site | name, street, zip, city | – |
| room | name, type ⟨roomType⟩ | siteId |
| contact | name, company, role, phone, email, escalationLevel (1 = first contact in incidents, empty = none) | – |
| rack | name, heightUnits | roomId |
| device | name, type ⟨deviceType⟩, workplace, manufacturer, model, serialNumber, firmware, rackPosition (lowest HU), heightUnits | rackId (racked) or roomId (end device) |
| patchPanel | name, portCount, rackPosition, heightUnits | rackId |
| outlet | name | roomId |
| port | number, connector (outlet/patch panel connector label, 2b), type ⟨portType⟩, speed, side (`front`/`back`/null), markedFree | ownerType (`device`/`patchPanel`/`outlet`) + ownerId, coupledPortId, networkId (switch port, untagged), taggedNetworkIds[] |
| cable | kind ⟨cableKind⟩, category ⟨cableCategory⟩, color ⟨cableColor⟩, lengthM, label | portAId, portBId |
| network | name, purpose, addressRange (CIDR), vlan (optional number) | – |
| ipAddress | address, dnsName | networkId, deviceId |
| service | name, description, startOrder | deviceId, dependsOnIds[] |
| backupJob | target, schedule, retention, lastRestoreTest (date) | refType/refId (`device` or `service`) |
| monitoringCheck | subject (what is checked), threshold, alertPath | refType/refId (`device` or `service`) |
| runbook | title, occasion, steps[] | refType/refId (`device` or `service`, optional) |
| permission | role, account, scope, vaultLocation (never a password) | refType/refId (`device` or `service`) |
| emergencyScenario | name, trigger, rtoMinutes, rpoMinutes, recoverySteps[] | serviceIds[] |
| contract | name (title / contract number), kind ⟨contractKind⟩, startDate, endDate, term | contactId, deviceIds[] |
| sla | availabilityPercent, responseTime, serviceTime | serviceId |
| acceptanceTest | name, kind ⟨testKind⟩, date, result (`passed`/`limited`/`failed`, `TEST_RESULTS`), evidence | refType/refId (`device` or `service`) |
| openItem | description, dueDate, status (`open`/`inProgress`/`done`, `OPEN_ITEM_STATUS`) | responsibleContactId, refType/refId (many stores) |
| task | area (`technical`/`operations`/`security`/`organisation`/`acceptance`), description, status (`open`/`inProgress`/`done`), doneAt, predefined (bool) | – |
| findingAcceptance | ruleId (stable id from `js/logic/rules.js`), reason | refType/refId (record the finding is about; `port` possible) |
| choiceList (global) | `id` = list name, entries[{value, label, passive?}] | no projectId |

Indexes: `projectId` on all project-bound stores, plus FK indexes listed in `STORES` in `schema.js`.

## Delete rules (`REFERENCES` in schema.js, applied by `js/data/integrity.js`)
| Reference | On delete of target |
|---|---|
| room.siteId, rack.roomId, device.rackId/roomId, patchPanel.rackId, outlet.roomId, ipAddress.networkId, service.deviceId, contract.contactId | block |
| sla.serviceId; backupJob/monitoringCheck/runbook/permission/acceptanceTest.refId (device or service) | cascade |
| openItem.refId (any store), openItem.responsibleContactId | clear |
| service.dependsOnIds, emergencyScenario.serviceIds, contract.deviceIds | clear |
| port.ownerId (device/patchPanel/outlet), cable.portAId/portBId, ipAddress.deviceId | cascade |
| port.coupledPortId, port.networkId, port.taggedNetworkIds | clear |
| findingAcceptance.refId (matched by refType) | cascade |

Add every new relation there (stage 5 entities too).

## Modelling rules
- Outlets and patch panels get one **front/back port pair per connector**; both ports reference each other via `coupledPortId`. Path tracing jumps over this coupling.
- A racked device stores `rackId` + `rackPosition`, never `roomId` (derived from the rack); an end device stores `roomId`.
- Each cable connects exactly two ports (`portAId`, `portBId`); a port has at most one cable (enforced in `repository.save`).
- Patch panel `portCount` is only a creation input (createOnly), not stored: the number of connectors is derived from its ports.
- Device ports: `number` = port name (e.g. `Gi1/0/1`), `connector`/`side` empty. Passive ports: `connector` = connector label, `side` = front/back, `number` empty.
- **Derived, never stored:** network of an outlet (path outlet → patch panel → switch port → network), progress/findings, documents.
- Values of choice lists are stored (`value`), labels resolved at display time.

## JSON export format
```json
{
  "format": "itplan",
  "schemaVersion": 1,
  "exportedAt": "2026-12-10T12:00:00.000Z",
  "scope": "project | all",
  "choiceLists": [ { "id": "deviceType", "entries": [ … ] } ],
  "data": { "project": [ … ], "site": [ … ], "…": [ … ] }
}
```
Import (`js/data/transfer.js`): validate `format` → `migrate()` → drop unknown stores and records without id → compare ids with DB: same `updatedAt` = unchanged, different = conflict → user chooses overwrite / keep / cancel. Records are written as-is (timestamps kept). Choice lists: only missing lists are added.

## Versions and migrations
- `DB_VERSION` (IndexedDB): bump when stores/indexes change; `db.js` upgrade creates missing ones.
- `SCHEMA_VERSION` (JSON): bump when exported data shape changes; add `MIGRATIONS[oldVersion]` in `js/data/migration.js` converting a file one step. Also migrate existing IndexedDB records (planned approach: run the same step function over `loadAllData()` once in `db.js` upgrade or on app start, then record the version) — implement when the first migration is needed.
