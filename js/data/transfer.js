/**
 * JSON export and import.
 *
 * Export file format (see docs/dev/data-model.md):
 *   { format: 'itplan', schemaVersion, exportedAt, scope: 'project'|'all',
 *     choiceLists: [...], data: { <storeName>: [records] } }
 *
 * Import is two-step so the UI can ask the user about conflicts:
 *   1. analyzeImport(text) → parses, validates, migrates, finds conflicts
 *   2. runImport(analysis, overwrite) → writes the data
 * A conflict is a record whose id already exists with a different
 * `updatedAt`. Spec decision: on conflict ask, then overwrite (no merge).
 */
import { SCHEMA_VERSION, STORE_NAMES } from './schema.js';
import { migrate } from './migration.js';
import * as repo from './repository.js';

const FORMAT = 'itplan';

/** Builds the export object for one project. */
export async function exportProject(projectId) {
  return buildFile('project', await repo.loadProjectData(projectId));
}

/** Builds the export object for all projects. */
export async function exportAll() {
  return buildFile('all', await repo.loadAllData());
}

async function buildFile(scope, data) {
  return {
    format: FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: repo.now(),
    scope,
    choiceLists: await repo.listChoiceLists(),
    data,
  };
}

/**
 * Parses and checks an export file and compares it with the database.
 * @param {string} text file content
 * @returns {Promise<{file: object, projects: object[], recordCount: number,
 *   conflicts: {store: string, id: string, label: string}[], unchanged: number}>}
 * @throws Error with a German message if the file is invalid
 */
export async function analyzeImport(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.');
  }
  if (file?.format !== FORMAT || typeof file.data !== 'object' || file.data === null) {
    throw new Error('Die Datei ist kein Export dieser Anwendung.');
  }
  file = migrate(file);

  // Keep only known stores and records that have an id.
  const data = {};
  for (const name of STORE_NAMES) {
    data[name] = (Array.isArray(file.data[name]) ? file.data[name] : []).filter((r) => r && typeof r.id === 'string');
  }
  file.data = data;

  const idsByStore = Object.fromEntries(STORE_NAMES.map((n) => [n, data[n].map((r) => r.id)]));
  const existing = await repo.findExisting(idsByStore);
  const conflicts = [];
  let unchanged = 0;
  let recordCount = 0;
  for (const name of STORE_NAMES) {
    for (const record of data[name]) {
      recordCount += 1;
      const old = existing[name]?.get(record.id);
      if (!old) continue;
      if (old.updatedAt === record.updatedAt) unchanged += 1;
      else conflicts.push({ store: name, id: record.id, label: record.name ?? record.description ?? record.id });
    }
  }
  return { file, projects: data.project, recordCount, conflicts, unchanged };
}

/**
 * Writes an analysed import to the database.
 * @param {object} analysis result of analyzeImport
 * @param {boolean} overwrite true: conflicting records are replaced;
 *   false: conflicting records keep the local version
 */
export async function runImport(analysis, overwrite) {
  const skip = new Set(overwrite ? [] : analysis.conflicts.map((c) => `${c.store}:${c.id}`));
  const data = {};
  for (const name of STORE_NAMES) {
    data[name] = analysis.file.data[name].filter((r) => !skip.has(`${name}:${r.id}`));
  }
  await repo.putAll(data);
  // Choice lists: only add lists that do not exist yet (local config wins).
  const localIds = new Set((await repo.listChoiceLists()).map((l) => l.id));
  const newLists = (analysis.file.choiceLists ?? []).filter((l) => l?.id && !localIds.has(l.id));
  if (newLists.length) await repo.putChoiceLists(newLists);
}

/** Suggested file name for an export, e.g. `itplan-projekt-buero-2026-12-10.json`. */
export function fileName(file) {
  const date = file.exportedAt.slice(0, 10);
  if (file.scope === 'all') return `itplan-alle-projekte-${date}.json`;
  const name = (file.data.project[0]?.name ?? 'projekt')
    .toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `itplan-${name || 'projekt'}-${date}.json`;
}
