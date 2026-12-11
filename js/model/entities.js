/**
 * UI description of the domain entities: labels, form fields, list
 * columns, parents, child lists and warnings. Generic components
 * (EntityList, EntityForm) are driven entirely by these definitions.
 *
 * Field types:
 *   text, textarea, number, date, checkbox
 *   choice – value from a choice list (`list` = choice list id)
 *   ref    – id of a record in `store` (same project)
 * Optional field properties: required, default, hint (German help text
 * shown below the field), placeholder, min, max, listLabel (short column
 * header in lists).
 *
 * Entity properties:
 *   label / labelPlural  German names
 *   title(record)        display name of a record
 *   parents              [{ field, store }] — first filled one is the parent
 *                        (breadcrumb, list filter, preset for "new")
 *   children             [{ store, field }] — lists shown on the detail page
 *   columns              field keys shown in lists
 *   beforeSave(record)   normalises a record before saving (optional)
 *   warnings(record, ctx) German warnings, never blocking (optional);
 *                        ctx = { data, byId } of the current project
 *
 * To add an entity: add a definition here, add it to AREAS (navigation),
 * check REFERENCES in js/data/schema.js, add a help page (stage 2c).
 */
import { addressWarnings, cidrWarnings, parseIPv4 } from '../logic/ip.js';
import { placementWarnings } from '../logic/rack.js';

export const ENTITIES = {
  site: {
    label: 'Standort',
    labelPlural: 'Standorte',
    title: (r) => r.name,
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true, placeholder: 'z. B. Hauptsitz' },
      { key: 'street', label: 'Straße und Hausnummer', type: 'text' },
      { key: 'zip', label: 'PLZ', type: 'text' },
      { key: 'city', label: 'Ort', type: 'text' },
    ],
    columns: ['name', 'zip', 'city'],
    children: [{ store: 'room', field: 'siteId' }],
  },

  room: {
    label: 'Raum',
    labelPlural: 'Räume',
    title: (r) => r.name,
    parents: [{ field: 'siteId', store: 'site' }],
    fields: [
      { key: 'name', label: 'Bezeichnung', type: 'text', required: true, placeholder: 'z. B. Büro 1.01' },
      { key: 'type', label: 'Typ', type: 'choice', list: 'roomType' },
      { key: 'siteId', label: 'Standort', type: 'ref', store: 'site', required: true },
    ],
    columns: ['name', 'type', 'siteId'],
    children: [
      { store: 'rack', field: 'roomId' },
      { store: 'device', field: 'roomId' },
    ],
  },

  rack: {
    label: 'Rack',
    labelPlural: 'Racks',
    title: (r) => r.name,
    parents: [{ field: 'roomId', store: 'room' }],
    fields: [
      { key: 'name', label: 'Bezeichnung', type: 'text', required: true, placeholder: 'z. B. RK-01' },
      { key: 'roomId', label: 'Raum', type: 'ref', store: 'room', required: true },
      { key: 'heightUnits', label: 'Höheneinheiten (HE)', type: 'number', default: 42, min: 1, max: 60 },
    ],
    columns: ['name', 'roomId', 'heightUnits'],
    children: [{ store: 'device', field: 'rackId' }],
  },

  device: {
    label: 'Gerät',
    labelPlural: 'Geräte',
    title: (r) => r.name,
    parents: [{ field: 'rackId', store: 'rack' }, { field: 'roomId', store: 'room' }],
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true, placeholder: 'z. B. SW-CORE-01', hint: 'Eindeutiger Name oder Hostname, wie er auch am Gerät beschriftet ist.' },
      { key: 'type', label: 'Typ', type: 'choice', list: 'deviceType', required: true },
      { key: 'manufacturer', label: 'Hersteller', type: 'text' },
      { key: 'model', label: 'Modell', type: 'text' },
      { key: 'serialNumber', label: 'Seriennummer', type: 'text' },
      { key: 'firmware', label: 'Firmware / Betriebssystem', type: 'text' },
      { key: 'rackId', label: 'Rack', type: 'ref', store: 'rack', hint: 'Für Geräte im Rack. Der Raum ergibt sich dann aus dem Rack.' },
      { key: 'rackPosition', label: 'HE-Position (unterste belegte HE)', listLabel: 'HE', type: 'number', min: 1, max: 60 },
      { key: 'heightUnits', label: 'Bauhöhe (HE)', type: 'number', default: 1, min: 1, max: 60 },
      { key: 'roomId', label: 'Raum (nur ohne Rack)', listLabel: 'Raum', type: 'ref', store: 'room', hint: 'Für Endgeräte wie PC, Drucker oder Telefon, die nicht im Rack stehen.' },
      { key: 'workplace', label: 'Arbeitsplatz', type: 'text', placeholder: 'z. B. AP 1.01-1', hint: 'Bei Endgeräten: an welchem Arbeitsplatz das Gerät steht.' },
    ],
    columns: ['name', 'type', 'model', 'rackId', 'rackPosition', 'roomId'],
    children: [{ store: 'ipAddress', field: 'deviceId' }],
    beforeSave(record) {
      // The room of a racked device follows from the rack (store each fact once).
      if (record.rackId) record.roomId = null;
      else record.rackPosition = null;
    },
    warnings(record, ctx) {
      const warnings = [];
      if (!record.rackId && !record.roomId) warnings.push('Ohne Rack oder Raum ist nicht erkennbar, wo das Gerät steht.');
      if (record.rackId && record.roomId) warnings.push('Bei Geräten im Rack wird der Raum nicht gespeichert, er ergibt sich aus dem Rack.');
      const rack = ctx.byId.get(record.rackId);
      const others = [...(ctx.data.device ?? []), ...(ctx.data.patchPanel ?? [])].filter((d) => d.rackId === record.rackId);
      warnings.push(...placementWarnings(record, rack, others, (o) => o.name));
      return warnings;
    },
  },

  network: {
    label: 'Netz',
    labelPlural: 'Netze',
    title: (r) => r.name,
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true, placeholder: 'z. B. Clients' },
      { key: 'purpose', label: 'Zweck', type: 'text', placeholder: 'z. B. Arbeitsplatzrechner der Verwaltung' },
      { key: 'addressRange', label: 'Adressbereich (CIDR)', type: 'text', placeholder: '10.0.20.0/24', hint: 'Netzadresse und Präfixlänge, z. B. 192.168.1.0/24.' },
      { key: 'vlan', label: 'VLAN-ID (optional)', type: 'number', min: 1, max: 4094 },
    ],
    columns: ['name', 'addressRange', 'vlan', 'purpose'],
    children: [{ store: 'ipAddress', field: 'networkId' }],
    warnings(record, ctx) {
      const warnings = cidrWarnings(record.addressRange);
      if (record.vlan && (ctx.data.network ?? []).some((n) => n.id !== record.id && n.vlan === record.vlan)) {
        warnings.push(`VLAN ${record.vlan} ist bereits einem anderen Netz zugeordnet.`);
      }
      return warnings;
    },
  },

  ipAddress: {
    label: 'IP-Adresse',
    labelPlural: 'IP-Adressen',
    title: (r) => r.address,
    parents: [{ field: 'networkId', store: 'network' }],
    fields: [
      { key: 'address', label: 'Adresse', type: 'text', required: true, placeholder: '10.0.20.15' },
      { key: 'networkId', label: 'Netz', type: 'ref', store: 'network', required: true },
      { key: 'deviceId', label: 'Gerät', type: 'ref', store: 'device' },
      { key: 'dnsName', label: 'DNS-Name', type: 'text', placeholder: 'z. B. sw-core-01.firma.local' },
    ],
    columns: ['address', 'deviceId', 'dnsName', 'networkId'],
    sortKey: (r) => parseIPv4(r.address) ?? Number.MAX_SAFE_INTEGER,
    warnings(record, ctx) {
      const network = ctx.byId.get(record.networkId);
      const warnings = addressWarnings(record.address, network?.addressRange);
      if (record.address && (ctx.data.ipAddress ?? []).some((a) => a.id !== record.id && a.address === record.address)) {
        warnings.push('Diese Adresse ist im Projekt bereits vergeben.');
      }
      if (!record.deviceId) warnings.push('Die Adresse ist keinem Gerät zugeordnet (z. B. reserviert?). Bitte in der Notiz vermerken.');
      return warnings;
    },
  },
};

/** Areas in the project navigation, in this order. */
export const AREAS = ['site', 'room', 'rack', 'device', 'network', 'ipAddress'];

/** German names of choice lists (fallback if a stored list has no label). */
export const CHOICE_LIST_LABELS = {
  roomType: 'Raumtypen',
  deviceType: 'Gerätetypen',
  portType: 'Porttypen',
  cableKind: 'Kabelarten',
  cableCategory: 'Kabelkategorien',
  cableColor: 'Kabelfarben',
  contractKind: 'Vertragsarten',
};

/** Returns the field definition `key` of entity `store`. */
export function field(store, key) {
  return ENTITIES[store].fields.find((f) => f.key === key);
}

/** Display name of a record of any store (falls back to the id). */
export function titleOf(store, record) {
  if (!record) return '';
  return ENTITIES[store]?.title(record) || record.name || record.id;
}

/** The parent link {field, store, id} of a record, or null. */
export function parentOf(store, record) {
  for (const p of ENTITIES[store]?.parents ?? []) {
    if (record?.[p.field]) return { ...p, id: record[p.field] };
  }
  return null;
}

/** Empty record of a store with defaults, plus presets (e.g. from the URL). */
export function emptyRecord(store, projectId, presets = {}) {
  const record = { projectId, note: '' };
  for (const f of ENTITIES[store].fields) {
    record[f.key] = f.default ?? (f.type === 'checkbox' ? false : f.type === 'ref' || f.type === 'number' ? null : '');
  }
  for (const [key, value] of Object.entries(presets)) {
    if (field(store, key)) record[key] = value;
  }
  return record;
}
