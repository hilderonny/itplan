/**
 * Export / import page.
 * Export: all projects as one JSON file (per-project export is on the
 * project list). Import: choose file → summary + conflict question →
 * import. Conflicts are resolved by overwriting after confirmation.
 */
import { ref } from 'vue';
import { exportAll, analyzeImport, runImport, fileName } from '../data/transfer.js';
import { downloadJson } from '../util/download.js';
import { settings, markExported } from '../settings.js';

export default {
  name: 'DataTransfer',
  setup() {
    const analysis = ref(null);
    const error = ref('');
    const done = ref('');
    const fileInput = ref(null);

    async function exportEverything() {
      const file = await exportAll();
      downloadJson(file, fileName(file));
      markExported();
    }

    async function onFile(event) {
      error.value = '';
      done.value = '';
      analysis.value = null;
      const file = event.target.files[0];
      if (!file) return;
      try {
        analysis.value = await analyzeImport(await file.text());
      } catch (e) {
        error.value = e.message;
      }
    }

    async function confirmImport(overwrite) {
      const a = analysis.value;
      try {
        await runImport(a, overwrite);
      } catch (e) {
        error.value = `Import fehlgeschlagen: ${e.message}`;
        return;
      }
      const skipped = overwrite ? 0 : a.conflicts.length;
      done.value = `Import abgeschlossen: ${a.recordCount - skipped} Datensätze übernommen` +
        (skipped ? `, ${skipped} abweichende Datensätze unverändert gelassen.` : '.');
      analysis.value = null;
      fileInput.value.value = '';
    }

    function cancel() {
      analysis.value = null;
      fileInput.value.value = '';
    }

    return { analysis, error, done, fileInput, settings, exportEverything, onFile, confirmImport, cancel };
  },
  template: `
    <section>
      <h1>Export / Import</h1>
      <div class="card">
        <h2>Export</h2>
        <p>Der Export speichert alle Projekte als JSON-Datei – zur Weitergabe, Archivierung oder als zusätzliche
          Sicherung neben der Sicherung des Servers. Einzelne Projekte lassen sich in der
          <a href="#/projects">Projektübersicht</a> exportieren.</p>
        <p class="meta">Letzter Export aus diesem Browser: {{ settings.lastExportAt ? new Date(settings.lastExportAt).toLocaleString('de-DE') : 'noch nie' }}</p>
        <button type="button" class="primary" @click="exportEverything" data-test="export-all">Alle Projekte exportieren</button>
      </div>
      <div class="card">
        <h2>Import</h2>
        <p>Importiert eine Exportdatei dieser Anwendung (ein Projekt oder alle). Bereits vorhandene, unveränderte
          Datensätze werden übersprungen. Bei abweichenden Ständen wirst du gefragt.</p>
        <input type="file" accept=".json,application/json" ref="fileInput" @change="onFile" data-test="import-file">
        <p v-if="error" class="message error" data-test="import-error">{{ error }}</p>
        <p v-if="done" class="message ok" data-test="import-done">{{ done }}</p>
        <div v-if="analysis" class="import-summary" data-test="import-summary">
          <p>Die Datei enthält {{ analysis.recordCount }} Datensätze
            in {{ analysis.projects.length }} Projekt(en): {{ analysis.projects.map(p => p.name).join(', ') }}.</p>
          <template v-if="analysis.conflicts.length">
            <p class="message warn" data-test="import-conflicts">
              {{ analysis.conflicts.length }} Datensätze sind bereits mit einem anderen Stand vorhanden:
            </p>
            <ul class="conflicts">
              <li v-for="c in analysis.conflicts.slice(0, 20)" :key="c.store + c.id">{{ c.label }}</li>
              <li v-if="analysis.conflicts.length > 20">… und {{ analysis.conflicts.length - 20 }} weitere</li>
            </ul>
            <div class="buttons">
              <button type="button" class="danger" @click="confirmImport(true)" data-test="import-overwrite">Vorhandene überschreiben</button>
              <button type="button" @click="confirmImport(false)" data-test="import-keep">Vorhandene behalten</button>
              <button type="button" @click="cancel">Abbrechen</button>
            </div>
          </template>
          <div v-else class="buttons">
            <button type="button" class="primary" @click="confirmImport(true)" data-test="import-confirm">Importieren</button>
            <button type="button" @click="cancel">Abbrechen</button>
          </div>
        </div>
      </div>
    </section>
  `,
};
