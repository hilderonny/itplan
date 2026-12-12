/**
 * Full-text search over all records of a project (spec „Suche“).
 * Pure function (no Vue), testable in Node.
 *
 * Every word typed must occur in the record (title, text fields, note,
 * names of referenced records); case is ignored. Ids and timestamps are
 * not searched.
 */
import { ENTITIES, NAV_GROUPS, titleOf } from './entities.js';

const MAX_RESULTS = 200;

/**
 * @param {object} data project data
 * @param {string} term search text
 * @returns {{store: string, group: string, label: string, record: object, title: string, match: string}[]}
 */
export function searchProject(data, term) {
  const words = String(term ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const byId = new Map();
  for (const records of Object.values(data)) for (const r of records ?? []) byId.set(r.id, r);
  const results = [];
  for (const group of NAV_GROUPS) {
    for (const store of group.stores) {
      const def = ENTITIES[store];
      for (const record of data[store] ?? []) {
        const texts = searchableTexts(store, record, byId);
        const haystack = texts.map((t) => t.value).join(' ').toLowerCase();
        if (!words.every((w) => haystack.includes(w))) continue;
        const hit = texts.find((t) => words.some((w) => t.value.toLowerCase().includes(w)));
        results.push({
          store, group: group.title, label: def.label, record,
          title: titleOf(store, record, byId) || '(ohne Namen)',
          match: hit && hit.label ? `${hit.label}: ${hit.value}` : '',
        });
        if (results.length >= MAX_RESULTS) return results;
      }
    }
  }
  return results;
}

/** [{label, value}] of all searchable values of a record. */
function searchableTexts(store, record, byId) {
  const def = ENTITIES[store];
  const texts = [{ label: '', value: titleOf(store, record, byId) }];
  for (const f of def.fields) {
    let value;
    if (f.type === 'polyRef') value = record.refId ? titleOf(record.refType, byId.get(record.refId), byId) : '';
    else if (f.type === 'ref') value = titleOf(f.store, byId.get(record[f.key]), byId);
    else if (f.type === 'refList') value = (record[f.key] ?? []).map((id) => titleOf(f.store, byId.get(id), byId)).join(', ');
    else if (f.type === 'lines') value = (record[f.key] ?? []).join(' · ');
    else if (f.type === 'select') value = f.options.find((o) => o.value === record[f.key])?.label ?? '';
    else value = record[f.key];
    if (value !== null && value !== undefined && value !== '') texts.push({ label: f.label, value: String(value) });
  }
  if (record.note) texts.push({ label: 'Notiz', value: record.note });
  return texts;
}
