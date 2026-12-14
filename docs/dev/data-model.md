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
| project | name, description, status (`planning`/`implementation`/`handedOver`/`operation`), startDate, endDate, logo (data URL), headerText, documentVersions `{ technical, operations, security, organisation, acceptance }` (printed on the covers; legacy `documentVersion` of older projects is read as fallback by `documentVersion()` in js/documents/common.js and dropped when the master data are saved) | – |
| site | name, street, zip, city | – |
| room | name, type ⟨roomType⟩ | siteId |
| contact | name, company, role, phone, email, escalationLevel (1 = first contact in incidents, empty = none) | – |
| rack | name, heightUnits | roomId |
| device | name, type ⟨deviceType⟩, workplace, manufacturer, model, serialNumber, firmware, rackPosition (lowest HU), heightUnits; power (only type `ups`/`pdu`, see `visibleWhen`): capacityVA, capacityW, runtimeMinutes (UPS), socketCount (PDU), feedType (`ups`/`mains`/`safeMains`, `POWER_FEEDS`), feedUpsId, circuit | rackId (racked) or roomId (end device) |
| patchPanel | name, portCount, rackPosition, heightUnits | rackId |
| outlet | name | roomId |
| port | number, macAddress (device ports, normalised AA:BB:…), connector (outlet/patch panel connector label, 2b), type ⟨portType⟩, speed, side (`front`/`back`/null), markedFree | ownerType (`device`/`patchPanel`/`outlet`) + ownerId, coupledPortId, networkId (switch port, untagged), taggedNetworkIds[] |
| cable | kind ⟨cableKind⟩, category ⟨cableCategory⟩, color ⟨cableColor⟩, lengthM, label, fibers (LWL), attenuationDb (LWL) | portAId, portBId |
| network | name, purpose, addressRange (CIDR), vlan (optional number) | – |
| ipAddress | address, dnsName | networkId, deviceId |
| wlan | ssid, security ⟨wlanSecurity⟩, band ⟨wlanBand⟩, hidden, vaultLocation | networkId, accessPointIds[] |
| vpn | name, kind ⟨vpnKind⟩, remoteEndpoint, remoteNetworks (CIDR text), protocol ⟨vpnProtocol⟩, authentication | deviceId (gateway), localNetworkIds[], clientNetworkId, contactId |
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
| powerSupply | name (PSU 1), wattage (W, nominal), socket (text, usually the number) | deviceId, pduId (device of type pdu) |
| choiceList (global) | `id` = list name, entries[{value, label, passive?}] | no projectId |

Indexes: `projectId` on all project-bound stores, plus FK indexes listed in `STORES` in `schema.js`.

## Delete rules (`REFERENCES` in schema.js, applied by `js/data/integrity.js`)
| Reference | On delete of target |
|---|---|
| wlan.networkId, vpn.deviceId | block |
| wlan.accessPointIds, vpn.localNetworkIds/clientNetworkId/contactId | clear |
| monitoringCheck/permission.refId (vpn) | cascade |
| room.siteId, rack.roomId, device.rackId/roomId, patchPanel.rackId, outlet.roomId, ipAddress.networkId, service.deviceId, contract.contactId | block |
| powerSupply.deviceId | cascade |
| powerSupply.pduId | clear |
| sla.serviceId; backupJob/monitoringCheck/runbook/permission/acceptanceTest.refId (device or service) | cascade |
| openItem.refId (any store), openItem.responsibleContactId | clear |
| service.dependsOnIds, emergencyScenario.serviceIds, contract.deviceIds | clear |
| port.ownerId (device/patchPanel/outlet), cable.portAId/portBId, ipAddress.deviceId | cascade |
| port.coupledPortId, port.networkId, port.taggedNetworkIds, device.feedUpsId | clear |
| findingAcceptance.refId (matched by refType) | cascade |

Add every new relation there (stage 5 entities too).

## Modelling rules
- **Pass-through devices** (powerline adapter, media converter): two device ports coupled via `coupledPortId` (set in the port details, `repo.setPortCoupling`). Path tracing continues through them (`passesThrough` in pathTrace.js, items carry `transit: true`); documents/diagram ignore transit ports as end points.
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

## Choice list defaults
`CHOICE_DEFAULTS_VERSION` (schema.js); entries with `since: n` are added once to lists whose `defaultsVersion` is lower (`records.ensureDefaultChoiceLists()` at server start). New lists are added completely. Version 3 added device type pdu (Steckdosenleiste). Version 2 added: device types powerline/mediaConverter, port types LC/SC/Stromnetz, cable kind powerline, test kind attenuation, lists wlanSecurity, wlanBand, vpnKind, vpnProtocol.

## Versions and migrations
- Server storage (`server/database.js`): table `record` (store, id, projectId, data JSON) holds every store, so new stores need no table change. Tables `user` (id, name, displayName, role admin|author, passwordHash scrypt, timestamps) and `session` (token, userId, createdAt; 30 days) are server-only and never exported.
- `SCHEMA_VERSION` (JSON): bump when exported data shape changes; add `MIGRATIONS[oldVersion]` in `js/data/migration.js` converting a file one step. Also migrate the records in the server database (planned approach: run the same step function over all records at server start and store the version in a small `meta` table) — implement when the first migration is needed.
