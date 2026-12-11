/**
 * Start page: list of all projects with actions
 * (open, export, delete) and a button to create a new project.
 */
import { ref, onMounted } from 'vue';
import * as repo from '../data/repository.js';
import { exportProject, fileName } from '../data/transfer.js';
import { PROJECT_STATUS } from '../data/schema.js';
import { downloadJson } from '../util/download.js';
import { settings, setLastProjectId, markExported } from '../settings.js';

export default {
  name: 'ProjectList',
  setup() {
    const projects = ref([]);
    const loading = ref(true);

    async function load() {
      const all = await repo.list('project');
      projects.value = all.sort((a, b) => a.name.localeCompare(b.name, 'de'));
      loading.value = false;
    }

    function statusLabel(value) {
      return PROJECT_STATUS.find((s) => s.value === value)?.label ?? value;
    }

    /** '2026-12-10' → '10.12.2026'; empty → '…' */
    function formatDate(iso) {
      if (!iso) return '…';
      const [y, m, d] = iso.split('-');
      return `${d}.${m}.${y}`;
    }

    async function exportOne(project) {
      const file = await exportProject(project.id);
      downloadJson(file, fileName(file));
      markExported();
    }

    async function removeOne(project) {
      const ok = confirm(`Projekt „${project.name}“ mit allen zugehörigen Daten löschen?\n\nTipp: Vorher exportieren.`);
      if (!ok) return;
      await repo.removeProject(project.id);
      if (settings.lastProjectId === project.id) setLastProjectId(null);
      await load();
    }

    onMounted(load);
    return { projects, loading, settings, statusLabel, formatDate, exportOne, removeOne };
  },
  template: `
    <section>
      <div class="toolbar">
        <h1>Projekte</h1>
        <a class="button primary" href="#/project/new" data-test="new-project">Neues Projekt</a>
      </div>
      <p v-if="loading">Lade …</p>
      <p v-else-if="projects.length === 0" class="empty">
        Noch keine Projekte vorhanden. Lege ein neues Projekt an oder importiere eine Datei unter
        <a href="#/data">Export / Import</a>.
      </p>
      <table v-else class="list" data-test="project-table">
        <thead>
          <tr><th>Name</th><th>Status</th><th>Zeitraum</th><th></th></tr>
        </thead>
        <tbody>
          <tr v-for="p in projects" :key="p.id" :class="{ current: p.id === settings.lastProjectId }">
            <td><a :href="'#/project/' + p.id" data-test="open-project">{{ p.name }}</a></td>
            <td>{{ statusLabel(p.status) }}</td>
            <td>{{ formatDate(p.startDate) }} – {{ formatDate(p.endDate) }}</td>
            <td class="actions">
              <button type="button" @click="exportOne(p)">Exportieren</button>
              <button type="button" class="danger" @click="removeOne(p)">Löschen</button>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  `,
};
