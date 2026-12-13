/**
 * Page „Datenexport“ (`#/project/:id/export`): exports the project as CSV
 * files for other systems.
 *   - NetBox: one file per object type, in import order (comma separated)
 *   - Tabellen: German lists for Excel (semicolon, UTF-8 with BOM)
 * Single files or all files of a format as ZIP. Builders: js/export/*.js.
 */
import { computed } from 'vue';
import { buildNetboxExport } from '../export/netbox.js';
import { buildTableExport } from '../export/tables.js';
import { toCsv } from '../logic/csv.js';
import { createZip } from '../logic/zip.js';
import { slugify } from '../export/netbox.js';
import { choiceLabel } from '../model/choices.js';
import { useProject } from '../model/projectContext.js';
import HelpPanel from './HelpPanel.js';

/** Offers bytes or text as a download. */
function download(content, fileName, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default {
  name: 'ExportPage',
  components: { HelpPanel },
  setup() {
    const ctx = useProject();
    const formats = computed(() => [
      { id: 'netbox', title: 'NetBox', dialect: 'netbox', tables: buildNetboxExport(ctx.data, { label: choiceLabel }),
        text: 'Eine Datei je NetBox-Objekttyp, in der Reihenfolge des Imports nummeriert (Komma-getrennt, UTF-8). In NetBox jeweils unter „Import“ des Objekttyps einfügen oder hochladen.' },
      { id: 'tables', title: 'Tabellen (Excel)', dialect: 'excel', tables: buildTableExport(ctx.data, { label: choiceLabel }),
        text: 'Listen mit deutschen Spaltennamen für Tabellenkalkulation und andere Inventarsysteme (Semikolon-getrennt, öffnet in Excel mit korrekten Umlauten).' },
    ]);
    const base = computed(() => `${slugify(ctx.project.name)}-${new Date().toISOString().slice(0, 10)}`);

    function downloadOne(format, table) {
      download(toCsv(table.headers, table.rows, format.dialect), table.file, 'text/csv;charset=utf-8');
    }
    function downloadZip(format) {
      const files = format.tables.map((t) => ({ name: t.file, content: toCsv(t.headers, t.rows, format.dialect) }));
      download(createZip(files), `${base.value}-${format.id}.zip`, 'application/zip');
    }
    return { formats, downloadOne, downloadZip };
  },
  template: `
    <section class="export-page" data-test="export-page">
      <h1>Datenexport (CSV)</h1>
      <HelpPanel help-id="data-export" />
      <div v-for="f in formats" :key="f.id" class="card" :data-test="'export-' + f.id">
        <div class="toolbar">
          <h2>{{ f.title }}</h2>
          <button type="button" class="primary" @click="downloadZip(f)" :data-test="'zip-' + f.id">Alle Dateien als ZIP</button>
        </div>
        <p>{{ f.text }}</p>
        <table class="list export-files">
          <thead><tr><th>Datei</th><th>Inhalt</th><th>Zeilen</th><th></th></tr></thead>
          <tbody>
            <tr v-for="t in f.tables" :key="t.file">
              <td class="mono">{{ t.file }}</td>
              <td>{{ t.title }}</td>
              <td>{{ t.rows.length }}</td>
              <td class="actions"><button type="button" class="small" :disabled="!t.rows.length" @click="downloadOne(f, t)" :data-test="'file-' + t.file">Herunterladen</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  `,
};
