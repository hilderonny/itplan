/**
 * Formatting of field values for display in lists and detail pages.
 */
import { ENTITIES, titleOf } from './entities.js';
import { choiceLabel } from './choices.js';

/** '2026-12-10' → '10.12.2026'; empty → ''. */
export function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

/**
 * Display text of one field of a record.
 * @param {string} store
 * @param {string} key field key
 * @param {object} record
 * @param {Map<string, object>} byId all records of the project by id
 */
export function displayValue(store, key, record, byId) {
  const f = ENTITIES[store].fields.find((x) => x.key === key);
  if (f?.type === 'polyRef') return record.refId ? titleOf(record.refType, byId.get(record.refId), byId) || '(gelöscht)' : '';
  const value = record[key];
  if (!f || value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length)) return '';
  switch (f.type) {
    case 'choice': return choiceLabel(f.list, value);
    case 'select': return f.options.find((o) => o.value === value)?.label ?? value;
    case 'ref': return titleOf(f.store, byId.get(value), byId) || '(gelöscht)';
    case 'port': return titleOf('port', byId.get(value), byId) || '(gelöscht)';
    case 'refList': return value.map((id) => titleOf(f.store, byId.get(id), byId) || '(gelöscht)').join(', ');
    case 'lines': return value.length ? `${value.length} ${value.length === 1 ? 'Eintrag' : 'Einträge'}` : '';
    case 'checkbox': return value ? 'Ja' : 'Nein';
    case 'date': return formatDate(value);
    default: return String(value);
  }
}
