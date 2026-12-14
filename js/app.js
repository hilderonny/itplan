/**
 * Application entry point.
 *   - creates the Vue app and the page frame (header, navigation, footer)
 *   - maps routes (js/router.js) to page components
 *   - shows the login form while nobody is logged in (js/data/session.js)
 */
import { createApp, computed, watch, ref } from 'vue';
import { route, PROJECT_ROUTES } from './router.js';
import { session, checkSession, logout, isAdmin } from './data/session.js';
import LoginPage from './components/LoginPage.js';
import UserAdmin from './components/UserAdmin.js';
import ProjectList from './components/ProjectList.js';
import ProjectForm from './components/ProjectForm.js';
import ProjectLayout from './components/ProjectLayout.js';
import DataTransfer from './components/DataTransfer.js';
import ChoiceListEditor from './components/ChoiceListEditor.js';
import HelpPage from './components/HelpPage.js';
import PrintView from './components/PrintView.js';
import { loadChoices } from './model/choices.js';

/** Route name → page component. */
const PAGES = {
  projects: ProjectList,
  projectNew: ProjectForm,
  choiceLists: ChoiceListEditor,
  print: PrintView,
  help: HelpPage,
  helpPage: HelpPage,
  data: DataTransfer,
  users: UserAdmin,
};
// All project pages share one frame that loads the project data.
for (const name of PROJECT_ROUTES) PAGES[name] = ProjectLayout;

const App = {
  setup() {
    const page = computed(() => PAGES[route.name] ?? ProjectList);
    // choice lists are loaded after every login, before the pages render
    const ready = ref(false);
    watch(() => session.user?.id, async (id) => {
      ready.value = false;
      if (id) {
        await loadChoices();
        ready.value = true;
      }
    }, { immediate: true });
    return { page, route, session, ready, logout, isAdmin };
  },
  components: { LoginPage },
  template: `
    <template v-if="!session.checked"></template>
    <template v-else-if="!session.user">
      <header class="app-header"><span class="brand"><img src="icons/icon.svg" alt="" width="28" height="28"> IT-Betriebsübergabe</span></header>
      <main><LoginPage /></main>
    </template>
    <template v-else-if="ready">
    <header class="app-header">
      <a href="#/projects" class="brand"><img src="icons/icon.svg" alt="" width="28" height="28"> IT-Betriebsübergabe</a>
      <nav>
        <a href="#/projects" :class="{ active: route.name.startsWith('project') }">Projekte</a>
        <a href="#/lists" :class="{ active: route.name === 'choiceLists' }">Auswahllisten</a>
        <a href="#/data" :class="{ active: route.name === 'data' }">Export / Import</a>
        <a href="#/help" :class="{ active: route.name.startsWith('help') }" data-test="nav-help">Hilfe</a>
        <a href="#/users" :class="{ active: route.name === 'users' }" data-test="nav-users">Benutzer</a>
      </nav>
      <span class="app-user" data-test="current-user">{{ session.user.displayName }}
        <button type="button" class="link" @click="logout" data-test="logout">Abmelden</button>
      </span>
    </header>
    <main>
      <component :is="page" />
    </main>
    <footer class="app-footer">Alle Daten liegen auf dem itplan-Server Ihrer Organisation.</footer>
    </template>
  `,
};

// An expired session (401) shows the login form; the failed call needs no further report.
window.addEventListener('unhandledrejection', (event) => {
  if (event.reason?.status === 401) event.preventDefault();
});

const app = createApp(App);
app.config.errorHandler = (err) => {
  if (err?.status !== 401) console.error(err);
};
app.mount('#app');
checkSession();
