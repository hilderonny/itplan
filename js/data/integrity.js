/**
 * Referential integrity: decides what deleting a record means
 * (pure function over project data, testable in Node).
 *
 * Rules come from REFERENCES in schema.js:
 *   cascade → referencing records are deleted too (recursively)
 *   block   → deletion is refused, the blockers are reported
 *   clear   → the reference field in the referencing record is emptied
 */
import { REFERENCES } from './schema.js';

/**
 * Plans the deletion of one record.
 * @param {Object<string, object[]>} data project data grouped by store
 * @param {string} store
 * @param {string} id
 * @returns {{remove: {store: string, record: object}[],
 *            clear: {store: string, record: object, field: string}[],
 *            blockers: {store: string, record: object}[]}}
 *   `remove` includes the record itself (first). If `blockers` is not
 *   empty the deletion must not happen.
 */
export function planDeletion(data, store, id) {
  const remove = [];
  const removed = new Set();
  const queue = [{ store, id }];
  while (queue.length) {
    const next = queue.shift();
    const key = `${next.store}:${next.id}`;
    if (removed.has(key)) continue;
    const record = (data[next.store] ?? []).find((r) => r.id === next.id);
    if (!record) continue;
    removed.add(key);
    remove.push({ store: next.store, record });
    for (const ref of referencesTo(data, next.store, next.id, 'cascade')) {
      queue.push({ store: ref.store, id: ref.record.id });
    }
  }

  const blockers = [];
  const clear = [];
  for (const { store: targetStore, record: target } of remove) {
    for (const ref of referencesTo(data, targetStore, target.id, 'block')) {
      if (!removed.has(`${ref.store}:${ref.record.id}`)) blockers.push(ref);
    }
    for (const ref of referencesTo(data, targetStore, target.id, 'clear')) {
      if (!removed.has(`${ref.store}:${ref.record.id}`)) clear.push(ref);
    }
  }
  return { remove, clear, blockers: unique(blockers) };
}

/** All records that point to `targetStore:targetId` with the given rule. */
function referencesTo(data, targetStore, targetId, onDelete) {
  const result = [];
  for (const ref of REFERENCES) {
    if (ref.target !== targetStore || ref.onDelete !== onDelete) continue;
    for (const record of data[ref.store] ?? []) {
      if (ref.when && Object.entries(ref.when).some(([k, v]) => record[k] !== v)) continue;
      const value = record[ref.field];
      const hit = ref.many ? Array.isArray(value) && value.includes(targetId) : value === targetId;
      if (hit) result.push({ store: ref.store, record, field: ref.field, many: !!ref.many });
    }
  }
  return result;
}

function unique(refs) {
  const seen = new Set();
  return refs.filter((r) => {
    const key = `${r.store}:${r.record.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Applies the `clear` part of a plan to copies of the affected records.
 * @returns {{store: string, record: object}[]} records to save
 */
export function clearedRecords(plan, deletedIds) {
  const changed = new Map();
  for (const c of plan.clear) {
    const key = `${c.store}:${c.record.id}`;
    const copy = changed.get(key)?.record ?? { ...c.record };
    if (c.many) copy[c.field] = (copy[c.field] ?? []).filter((v) => !deletedIds.has(v));
    else copy[c.field] = null;
    changed.set(key, { store: c.store, record: copy });
  }
  return [...changed.values()];
}
