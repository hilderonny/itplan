/**
 * Page „CSV-Import“ (`#/project/:id/import`): imports a device inventory
 * list (e.g. an Excel export) in three steps:
 *   1. choose a file or paste text (separator and encoding are detected)
 *   2. assign the columns to device fields (guessed from the headers)
 *   3. check the preview (new / update / skip / error with notes), import
 * Planning is done by js/logic/inventoryImport.js, writing by
 * repo.importDevicePlan.
 */
import { ref, computed, watch } from 'vue';
import * as repo from '../data/repository.js';
import { parseCsv, decodeBytes, toCsvLine } from '../logic/csv.js';
import { DEVICE_TARGETS, TEMPLATE_HEADERS, guessMapping, planDeviceImport } from '../logic/inventoryImport.js';
import { choices, choiceLabel } from '../model/choices.js';
import { useProject } from '../model/projectContext.js';
import { link } from '../router.js';
import HelpPanel from './HelpPanel.js';

const STATUS = { create: 'neu', update: 'aktualisieren', skip: 'übersprungen', error: 'Fehler' };
const PREVIEW_LIMIT = 300;

export default {
  name: 'CsvImportPage',
  components: { HelpPanel },
  setup() {
    const ctx = useProject();
    const text = ref('');
    const fileName = ref('');
    const parsed = ref(null);
    const mapping = ref([]);
    const updateExisting = ref(true);
    const result = ref(null);
    const error = ref('');
    const fileInput = ref(null);

    async function onFile(event) {
      const file = event.target.files[0];
      if (!file) return;
      fileName.value = file.name;
      text.value = decodeBytes(await file.arrayBuffer());
    }

    watch(text, (value) => {
      error.value = '';
      if (!value.trim()) { parsed.value = null; return; } // also after a finished import: keep its result shown
      result.value = null;
      const p = parseCsv(value);
      if (!p.headers.length || !p.rows.length) { error.value = 'Die Datei enthält keine Datenzeilen (erste Zeile = Spaltenüberschriften).'; parsed.value = null; return; }
      parsed.value = p;
      mapping.value = guessMapping(p.headers);
    });

    const missingName = computed(() => parsed.value && !mapping.value.includes('name'));
    const plan = computed(() => (parsed.value && !missingName.value
      ? planDeviceImport(parsed.value.rows, mapping.value, ctx.data, { deviceTypes: choices.deviceType?.entries ?? [], updateExisting: updateExisting.value })
      : null));

    function setTarget(column, key) {
      // a target can be used by one column only
      mapping.value = mapping.value.map((k, i) => (i === column ? key : (key && k === key ? '' : k)));
    }
    function example(column) {
      return parsed.value.rows.find((r) => r[column])?.[column] ?? '';
    }
    function location(row) {
      const d = row.device ?? row.existing;
      if (!d) return '';
      if (d.rackId) return `${ctx.byId.get(d.rackId)?.name ?? ''}${d.rackPosition ? ` / HE ${d.rackPosition}` : ''}`;
      return ctx.byId.get(d.roomId)?.name ?? '';
    }

    async function runImport() {
      error.value = '';
      try {
        const summary = { ...plan.value.summary }; // before reloading: the plan is recomputed from the new data
        const counts = await repo.importDevicePlan(plan.value);
        await ctx.reload();
        result.value = { ...counts, summary };
        text.value = '';
        fileName.value = '';
        if (fileInput.value) fileInput.value.value = '';
      } catch (e) {
        error.value = `Import fehlgeschlagen: ${e.message}`;
      }
    }

    function downloadTemplate() {
      const sample = ['SRV-03', 'Server', 'Serverbau AG', 'R350', 'SB-R350-01', 'Hypervisor 8.0', '', 'RK-01', '10-11', '', '10.10.10.13', 'srv-03.firma.local', '00:1A:2B:00:00:13', 'Ersatz für SRV-01'];
      const csv = `﻿${toCsvLine(TEMPLATE_HEADERS)}\r\n${toCsvLine(sample)}\r\n`;
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'inventar-vorlage.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    return {
      ctx, text, fileName, parsed, mapping, updateExisting, result, error, fileInput, plan, missingName,
      DEVICE_TARGETS, STATUS, PREVIEW_LIMIT, onFile, setTarget, example, location, runImport, downloadTemplate, choiceLabel, link,
    };
  },
  template: `
    <section class="csv-import" data-test="csv-import">
      <h1>CSV-Import: Geräteinventar</h1>
      <HelpPanel help-id="csv-import" />
      <p v-if="result" class="message ok" data-test="import-result">
        Import abgeschlossen: {{ result.summary.create }} Geräte neu, {{ result.summary.update }} aktualisiert,
        {{ result.ipAddresses }} IP-Adressen und {{ result.ports }} MAC-Adressen übernommen.
        <a :href="link.list(ctx.projectId, 'device')">Zu den Geräten</a>
      </p>

      <div class="card">
        <h2>1. Datei wählen</h2>
        <p>Eine CSV-Datei mit einer Zeile je Gerät, erste Zeile mit Spaltenüberschriften (z. B. Export aus Excel oder einem Inventarisierungswerkzeug).
          <button type="button" class="link-button" @click="downloadTemplate" data-test="csv-template">Vorlage herunterladen</button></p>
        <input type="file" accept=".csv,.txt,text/csv" ref="fileInput" @change="onFile" data-test="csv-file">
        <details class="paste">
          <summary>oder Text einfügen</summary>
          <textarea v-model="text" rows="6" placeholder="Name;Typ;Seriennummer&#10;SRV-03;Server;SB-123" data-test="csv-text"></textarea>
        </details>
        <p v-if="error" class="message error">{{ error }}</p>
      </div>

      <div v-if="parsed" class="card">
        <h2>2. Spalten zuordnen</h2>
        <p class="meta">{{ parsed.rows.length }} Zeilen{{ fileName ? ' aus ' + fileName : '' }}, Trennzeichen „{{ parsed.delimiter === '\\t' ? 'Tab' : parsed.delimiter }}“.
          Die Zuordnung wurde aus den Überschriften geraten – bitte prüfen.</p>
        <table class="list mapping">
          <thead><tr><th>Spalte in der Datei</th><th>Beispielwert</th><th>Übernehmen als</th></tr></thead>
          <tbody>
            <tr v-for="(h, i) in parsed.headers" :key="i">
              <td>{{ h || '(ohne Überschrift)' }}</td>
              <td class="muted">{{ example(i) }}</td>
              <td>
                <select :value="mapping[i]" @change="setTarget(i, $event.target.value)" :data-test="'map-' + i">
                  <option value="">– nicht übernehmen –</option>
                  <option v-for="t in DEVICE_TARGETS" :key="t.key" :value="t.key">{{ t.label }}</option>
                </select>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="missingName" class="message error">Bitte eine Spalte als „Name / Hostname“ zuordnen.</p>
        <label class="checkbox-line"><input type="checkbox" v-model="updateExisting" data-test="csv-update">
          Vorhandene Geräte (gleiche Seriennummer oder gleicher Name) aktualisieren – sonst überspringen. Leere Zellen ändern nichts.</label>
      </div>

      <div v-if="plan" class="card">
        <h2>3. Vorschau und Import</h2>
        <p data-test="csv-summary" class="csv-summary">
          <span class="badge">{{ plan.summary.create }} neu</span>
          <span class="badge">{{ plan.summary.update }} aktualisieren</span>
          <span class="badge">{{ plan.summary.skip }} übersprungen</span>
          <span class="badge sev-error">{{ plan.summary.error }} Fehler</span>
        </p>
        <table class="list preview">
          <thead><tr><th>Zeile</th><th>Status</th><th>Name</th><th>Typ</th><th>Standort</th><th>IP</th><th>MAC</th><th>Hinweise</th></tr></thead>
          <tbody>
            <tr v-for="r in plan.rows.slice(0, PREVIEW_LIMIT)" :key="r.line" :class="'row-' + r.status">
              <td>{{ r.line }}</td>
              <td>{{ STATUS[r.status] }}</td>
              <td>{{ r.name }}</td>
              <td>{{ r.device ? choiceLabel('deviceType', r.device.type) : '' }}</td>
              <td>{{ location(r) }}</td>
              <td>{{ (r.ipAddresses ?? []).map(a => a.address).join(', ') }}</td>
              <td class="mono">{{ (r.ports ?? []).map(p => p.macAddress).join(', ') }}</td>
              <td><span v-for="m in r.messages" :key="m" class="import-note">{{ m }}</span></td>
            </tr>
          </tbody>
        </table>
        <p v-if="plan.rows.length > PREVIEW_LIMIT" class="meta">Vorschau zeigt die ersten {{ PREVIEW_LIMIT }} Zeilen.</p>
        <div class="buttons">
          <button type="button" class="primary" :disabled="!plan.summary.create && !plan.summary.update" @click="runImport" data-test="csv-run">
            {{ plan.summary.create + plan.summary.update }} Geräte importieren
          </button>
        </div>
      </div>
    </section>
  `,
};
