/**
 * Application entry point.
 *   - creates the Vue app and the page frame (header, navigation, footer)
 *   - maps routes (js/router.js) to page components
 *   - registers the service worker (offline support)
 *   - requests persistent storage so the browser keeps the IndexedDB data
 */
import { createApp, ref, computed, onMounted } from 'vue';
import { route, PROJECT_ROUTES } from './router.js';
import { openDb } from './data/db.js';
import ProjectList from './components/ProjectList.js';
import ProjectForm from './components/ProjectForm.js';
import ProjectLayout from './components/ProjectLayout.js';
import DataTransfer from './components/DataTransfer.js';
import ChoiceListEditor from './components/ChoiceListEditor.js';
import HelpPage from './components/HelpPage.js';
import PrintView from './components/PrintView.js';
import { loadChoices } from './model/choices.js';
import { ensureDefaultChoiceLists } from './data/repository.js';

/** Route name → page component. */
const PAGES = {
  projects: ProjectList,
  projectNew: ProjectForm,
  choiceLists: ChoiceListEditor,
  print: PrintView,
  help: HelpPage,
  helpPage: HelpPage,
  data: DataTransfer,
};
// All project pages share one frame that loads the project data.
for (const name of PROJECT_ROUTES) PAGES[name] = ProjectLayout;

const App = {
  setup() {
    const page = computed(() => PAGES[route.name] ?? ProjectList);
    const persisted = ref(null);

    onMounted(async () => {
      if (navigator.storage?.persist) {
        persisted.value = (await navigator.storage.persisted()) || (await navigator.storage.persist());
      }
    });

    return { page, route, persisted };
  },
  template: `
    <header class="app-header">
      <a href="#/projects" class="brand"><img src="icons/icon.svg" alt="" width="28" height="28"> IT-Betriebsübergabe</a>
      <nav>
        <a href="#/projects" :class="{ active: route.name.startsWith('project') }">Projekte</a>
        <a href="#/lists" :class="{ active: route.name === 'choiceLists' }">Auswahllisten</a>
        <a href="#/data" :class="{ active: route.name === 'data' }">Export / Import</a>
        <a href="#/help" :class="{ active: route.name.startsWith('help') }" data-test="nav-help">Hilfe</a>
      </nav>
    </header>
    <main>
      <component :is="page" />
    </main>
    <footer class="app-footer">
      <span v-if="persisted === true" data-test="persisted">Speicher: dauerhaft</span>
      <span v-else-if="persisted === false" title="Der Browser darf die Daten bei Speicherknappheit löschen. Regelmäßig exportieren!">Speicher: nicht dauerhaft gesichert</span>
      · Alle Daten bleiben lokal in diesem Browser.
    </footer>
  `,
};

// Open (and if needed create/upgrade) the database before rendering.
await openDb();
await ensureDefaultChoiceLists();
await loadChoices();
createApp(App).mount('#app');

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Service Worker nicht registriert:', err));
}
