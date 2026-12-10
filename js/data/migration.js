/**
 * Migrates imported JSON exports from older schema versions to the
 * current SCHEMA_VERSION.
 *
 * To add a migration when SCHEMA_VERSION goes from N to N+1:
 *   add an entry `N: (file) => { ...change file.data...; return file; }`
 *   to MIGRATIONS. Migrations run in sequence, one version step each.
 */
import { SCHEMA_VERSION } from './schema.js';

/** Map: source version → function that converts a file to version + 1. */
const MIGRATIONS = {
  // Example for the future:
  // 1: (file) => { for (const d of file.data.device ?? []) d.newField = ''; return file; },
};

/**
 * Brings an export file to the current schema version.
 * @param {object} file parsed JSON export
 * @returns {object} migrated file (schemaVersion === SCHEMA_VERSION)
 * @throws if the file is newer than this app or a migration is missing
 */
export function migrate(file) {
  let version = file.schemaVersion;
  if (!Number.isInteger(version) || version < 1) throw new Error('Unbekannte Schema-Version in der Datei.');
  if (version > SCHEMA_VERSION) {
    throw new Error(`Die Datei stammt aus einer neueren Version der Anwendung (Schema ${version}). Bitte Anwendung aktualisieren.`);
  }
  while (version < SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new Error(`Keine Migration von Schema ${version} vorhanden.`);
    file = step(file);
    version += 1;
    file.schemaVersion = version;
  }
  return file;
}
