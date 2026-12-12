/**
 * Data model definition (single source of truth for stores and indexes).
 *
 * Every domain entity lives in its own IndexedDB object store. All records
 * share the common fields `id`, `projectId` (except `project`), `note`,
 * `createdAt` and `updatedAt`. Relations are stored as IDs only.
 *
 * Full field documentation: docs/dev/data-model.md
 *
 * When you add a store or index:
 *   1. add it to STORES below,
 *   2. increase DB_VERSION (IndexedDB upgrade),
 *   3. if existing exported JSON changes shape, increase SCHEMA_VERSION
 *      and add a migration in migration.js,
 *   4. update docs/dev/data-model.md.
 */

/** Version of the JSON export format. Increase on incompatible changes. */
export const SCHEMA_VERSION = 1;

/** Version of the IndexedDB database. Increase whenever STORES changes. */
export const DB_VERSION = 1;

/** Name of the IndexedDB database. */
export const DB_NAME = 'itplan';

/**
 * All project-bound stores. `label` is the German UI name.
 * `indexes` lists foreign-key fields that get an IndexedDB index
 * (`projectId` is added automatically).
 */
export const STORES = [
  { name: 'project', label: 'Projekt', indexes: [] },
  { name: 'site', label: 'Standort', indexes: [] },
  { name: 'room', label: 'Raum', indexes: ['siteId'] },
  { name: 'contact', label: 'Kontakt', indexes: [] },
  { name: 'rack', label: 'Rack', indexes: ['roomId'] },
  { name: 'device', label: 'Gerät', indexes: ['rackId', 'roomId'] },
  { name: 'patchPanel', label: 'Patchfeld', indexes: ['rackId'] },
  { name: 'outlet', label: 'Dose', indexes: ['roomId'] },
  { name: 'port', label: 'Port', indexes: ['ownerId'] },
  { name: 'cable', label: 'Verbindung', indexes: ['portAId', 'portBId'] },
  { name: 'network', label: 'Netz', indexes: [] },
  { name: 'ipAddress', label: 'IP-Adresse', indexes: ['networkId', 'deviceId'] },
  { name: 'service', label: 'Dienst', indexes: ['deviceId'] },
  { name: 'backupJob', label: 'Backup-Job', indexes: ['refId'] },
  { name: 'monitoringCheck', label: 'Monitoring-Check', indexes: ['refId'] },
  { name: 'runbook', label: 'Runbook', indexes: ['refId'] },
  { name: 'permission', label: 'Berechtigung', indexes: ['refId'] },
  { name: 'emergencyScenario', label: 'Notfallszenario', indexes: [] },
  { name: 'contract', label: 'Vertrag', indexes: ['contactId'] },
  { name: 'sla', label: 'SLA', indexes: ['serviceId'] },
  { name: 'acceptanceTest', label: 'Test', indexes: ['refId'] },
  { name: 'openItem', label: 'Offener Punkt', indexes: ['refId'] },
  { name: 'task', label: 'Aufgabe', indexes: [] },
  { name: 'findingAcceptance', label: 'Akzeptierter Befund', indexes: ['refId'] },
];

/**
 * Relations between stores and what happens to a record when the record
 * it points to is deleted (used by js/data/integrity.js):
 *   cascade – the referencing record is part of its target and is deleted too
 *   block   – deletion of the target is refused while references exist
 *   clear   – the reference field is emptied
 * `field` may hold one id or (for `many: true`) an array of ids.
 * `when` restricts a polymorphic reference to records with these field
 * values, e.g. { ownerType: 'device' } or { refType: 'site' }.
 */
export const REFERENCES = [
  { store: 'room', field: 'siteId', target: 'site', onDelete: 'block' },
  { store: 'rack', field: 'roomId', target: 'room', onDelete: 'block' },
  { store: 'device', field: 'rackId', target: 'rack', onDelete: 'block' },
  { store: 'device', field: 'roomId', target: 'room', onDelete: 'block' },
  { store: 'patchPanel', field: 'rackId', target: 'rack', onDelete: 'block' },
  { store: 'outlet', field: 'roomId', target: 'room', onDelete: 'block' },
  { store: 'port', field: 'ownerId', target: 'device', when: { ownerType: 'device' }, onDelete: 'cascade' },
  { store: 'port', field: 'ownerId', target: 'patchPanel', when: { ownerType: 'patchPanel' }, onDelete: 'cascade' },
  { store: 'port', field: 'ownerId', target: 'outlet', when: { ownerType: 'outlet' }, onDelete: 'cascade' },
  { store: 'port', field: 'coupledPortId', target: 'port', onDelete: 'clear' },
  { store: 'port', field: 'networkId', target: 'network', onDelete: 'clear' },
  { store: 'port', field: 'taggedNetworkIds', target: 'network', many: true, onDelete: 'clear' },
  { store: 'cable', field: 'portAId', target: 'port', onDelete: 'cascade' },
  { store: 'cable', field: 'portBId', target: 'port', onDelete: 'cascade' },
  { store: 'ipAddress', field: 'networkId', target: 'network', onDelete: 'block' },
  { store: 'ipAddress', field: 'deviceId', target: 'device', onDelete: 'cascade' },
  { store: 'service', field: 'deviceId', target: 'device', onDelete: 'block' },
  { store: 'service', field: 'dependsOnIds', target: 'service', many: true, onDelete: 'clear' },
  { store: 'sla', field: 'serviceId', target: 'service', onDelete: 'cascade' },
  // backup jobs, monitoring checks, runbooks and permissions belong to their device or service
  ...['backupJob', 'monitoringCheck', 'runbook', 'permission'].flatMap((store) => ['device', 'service'].map((target) => (
    { store, field: 'refId', target, when: { refType: target }, onDelete: 'cascade' }))),
  { store: 'emergencyScenario', field: 'serviceIds', target: 'service', many: true, onDelete: 'clear' },
  { store: 'contract', field: 'contactId', target: 'contact', onDelete: 'block' },
  { store: 'contract', field: 'deviceIds', target: 'device', many: true, onDelete: 'clear' },
  { store: 'acceptanceTest', field: 'refId', target: 'device', when: { refType: 'device' }, onDelete: 'cascade' },
  { store: 'acceptanceTest', field: 'refId', target: 'service', when: { refType: 'service' }, onDelete: 'cascade' },
  { store: 'openItem', field: 'responsibleContactId', target: 'contact', onDelete: 'clear' },
  // an open item survives the deletion of the record it refers to (the reference is emptied)
  ...['site', 'room', 'rack', 'device', 'patchPanel', 'outlet', 'cable', 'network', 'ipAddress', 'service', 'backupJob',
    'monitoringCheck', 'runbook', 'permission', 'emergencyScenario', 'contact', 'contract', 'sla', 'acceptanceTest'].map((target) => (
    { store: 'openItem', field: 'refId', target, when: { refType: target }, onDelete: 'clear' })),
  // An accepted finding belongs to the record it is about.
  ...['site', 'room', 'rack', 'device', 'patchPanel', 'outlet', 'port', 'network', 'ipAddress', 'service', 'backupJob',
    'monitoringCheck', 'runbook', 'permission', 'emergencyScenario', 'contact', 'contract', 'sla', 'acceptanceTest', 'openItem'].map((target) => (
    { store: 'findingAcceptance', field: 'refId', target, when: { refType: target }, onDelete: 'cascade' })),
];

/** Global store for configurable choice lists (not bound to a project). */
export const CHOICE_LIST_STORE = 'choiceList';

/** Names of all project-bound stores, in a stable order. */
export const STORE_NAMES = STORES.map((s) => s.name);

/** Status values of a project with German labels. */
export const PROJECT_STATUS = [
  { value: 'planning', label: 'Planung' },
  { value: 'implementation', label: 'Umsetzung' },
  { value: 'handedOver', label: 'Übergeben' },
  { value: 'operation', label: 'Im Betrieb' },
];

/** Results of an acceptance test (fixed: rules and documents rely on them). */
export const TEST_RESULTS = [
  { value: 'passed', label: 'bestanden' },
  { value: 'limited', label: 'mit Einschränkungen' },
  { value: 'failed', label: 'nicht bestanden' },
];

/** Status of an open item (fixed). */
export const OPEN_ITEM_STATUS = [
  { value: 'open', label: 'offen' },
  { value: 'inProgress', label: 'in Arbeit' },
  { value: 'done', label: 'erledigt' },
];

/**
 * Default choice lists, written to the database on first start.
 * `passive: true` marks device types without own network logic.
 */
export const DEFAULT_CHOICE_LISTS = [
  {
    id: 'roomType',
    label: 'Raumtypen',
    entries: [
      { value: 'office', label: 'Büro' },
      { value: 'serverRoom', label: 'Serverraum' },
      { value: 'technicalRoom', label: 'Technikraum' },
      { value: 'other', label: 'Sonstiges' },
    ],
  },
  {
    id: 'deviceType',
    label: 'Gerätetypen',
    entries: [
      { value: 'server', label: 'Server' },
      { value: 'switch', label: 'Switch' },
      { value: 'router', label: 'Router' },
      { value: 'firewall', label: 'Firewall' },
      { value: 'accessPoint', label: 'Access Point' },
      { value: 'storage', label: 'Speichersystem' },
      { value: 'ups', label: 'USV' },
      { value: 'pc', label: 'PC' },
      { value: 'laptop', label: 'Notebook' },
      { value: 'printer', label: 'Drucker' },
      { value: 'phone', label: 'Telefon' },
      { value: 'other', label: 'Sonstiges' },
    ],
  },
  {
    id: 'portType',
    label: 'Porttypen',
    entries: [
      { value: 'rj45', label: 'RJ45' },
      { value: 'sfp', label: 'SFP' },
      { value: 'sfpPlus', label: 'SFP+' },
      { value: 'qsfp', label: 'QSFP' },
      { value: 'console', label: 'Konsole' },
      { value: 'power', label: 'Strom' },
    ],
  },
  {
    id: 'cableKind',
    label: 'Kabelarten',
    entries: [
      { value: 'connection', label: 'Anschlusskabel' },
      { value: 'installation', label: 'Verlegekabel' },
      { value: 'patch', label: 'Patchkabel' },
    ],
  },
  {
    id: 'cableCategory',
    label: 'Kabelkategorien',
    entries: [
      { value: 'cat5e', label: 'Cat 5e' },
      { value: 'cat6', label: 'Cat 6' },
      { value: 'cat6a', label: 'Cat 6a' },
      { value: 'cat7', label: 'Cat 7' },
      { value: 'om3', label: 'LWL OM3' },
      { value: 'om4', label: 'LWL OM4' },
      { value: 'os2', label: 'LWL OS2' },
    ],
  },
  {
    id: 'cableColor',
    label: 'Kabelfarben',
    entries: [
      { value: 'grey', label: 'Grau' },
      { value: 'blue', label: 'Blau' },
      { value: 'green', label: 'Grün' },
      { value: 'yellow', label: 'Gelb' },
      { value: 'red', label: 'Rot' },
      { value: 'black', label: 'Schwarz' },
      { value: 'white', label: 'Weiß' },
      { value: 'orange', label: 'Orange' },
    ],
  },
  {
    id: 'testKind',
    label: 'Testarten',
    entries: [
      { value: 'function', label: 'Funktionstest' },
      { value: 'failover', label: 'Ausfall- / Redundanztest' },
      { value: 'restore', label: 'Wiederherstellungstest' },
      { value: 'load', label: 'Lasttest' },
      { value: 'security', label: 'Sicherheitstest' },
      { value: 'acceptance', label: 'Abnahmetest mit Betrieb' },
    ],
  },
  {
    id: 'contractKind',
    label: 'Vertragsarten',
    entries: [
      { value: 'maintenance', label: 'Wartung' },
      { value: 'license', label: 'Lizenz' },
      { value: 'support', label: 'Support' },
    ],
  },
];
