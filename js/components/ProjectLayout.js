/**
 * Frame for all pages of one project: loads the project data into the
 * project context (js/model/projectContext.js), shows the area
 * navigation on the left and the current page on the right.
 */
import { ref, computed, watch } from 'vue';
import { ENTITIES, NAV_GROUPS } from '../model/entities.js';
import { createProjectContext, provideProject } from '../model/projectContext.js';
import { route, link, navigate } from '../router.js';
import { setLastProjectId, settings, toggleNavSection } from '../settings.js';
import ProjectOverview from './ProjectOverview.js';
import ProjectForm from './ProjectForm.js';
import EntityList from './EntityList.js';
import EntityForm from './EntityForm.js';
import PathsPage from './PathsPage.js';
import ProgressPage from './ProgressPage.js';
import SearchPage from './SearchPage.js';
import ExportPage from './ExportPage.js';
import { evaluateRules } from '../logic/rules.js';
import { computeProgress } from '../logic/progress.js';

/** Route name → page component inside the frame. */
const PAGES = {
  project: ProjectOverview,
  projectEdit: ProjectForm,
  entityList: EntityList,
  entityItem: EntityForm,
  paths: PathsPage,
  progress: ProgressPage,
  search: SearchPage,
  dataExport: ExportPage,
};

export default {
  name: 'ProjectLayout',
  setup() {
    const ctx = createProjectContext();
    provideProject(ctx);

    watch(() => route.params.id, async (id) => {
      ctx.loaded = false;
      await ctx.load(id);
      if (ctx.project) setLastProjectId(id);
    }, { immediate: true });

    const page = computed(() => PAGES[route.name]);
    const groups = computed(() => NAV_GROUPS.map((g) => ({ title: g.title, areas: g.stores.map((store) => ({
      store,
      label: ENTITIES[store].labelPlural,
      href: link.list(ctx.projectId, store),
      count: ctx.data[store]?.length ?? 0,
      active: route.params.store === store,
    })) })));

    /** Overall traffic light for the navigation. */
    const totalLight = computed(() => (ctx.loaded && ctx.project
      ? computeProgress(evaluateRules(ctx.data), ctx.data.findingAcceptance ?? [], ctx.data.task ?? []).total
      : null));
    /**
     * A section is open unless the user collapsed it; the section of the
     * current page is always shown open so the active entry stays visible.
     */
    function isOpen(title, active) {
      return active || !settings.navCollapsed.includes(title);
    }
    const evaluationActive = computed(() => ['progress', 'paths'].includes(route.name));

    /** Search box in the navigation: opens the search page with the term. */
    const searchTerm = ref('');
    function search() {
      navigate(link.search(ctx.projectId, searchTerm.value.trim()));
      searchTerm.value = '';
    }

    return { ctx, page, groups, route, link, totalLight, isOpen, toggleNavSection, evaluationActive, searchTerm, search };
  },
  template: `
    <div v-if="!ctx.loaded" class="loading">Lade …</div>
    <p v-else-if="!ctx.project">Projekt nicht gefunden. <a href="#/projects">Zur Übersicht</a></p>
    <div v-else class="project-layout">
      <aside class="project-nav" data-test="project-nav">
        <a :href="link.project(ctx.projectId)" class="project-name" :class="{ active: route.name === 'project' }">{{ ctx.project.name }}</a>
        <form class="nav-search" @submit.prevent="search">
          <input v-model="searchTerm" type="search" placeholder="Im Projekt suchen …" data-test="nav-search">
        </form>
        <a :href="link.projectEdit(ctx.projectId)" :class="{ active: route.name === 'projectEdit' }">Stammdaten</a>
        <template v-for="g in groups" :key="g.title">
          <button type="button" class="nav-section" :class="{ open: isOpen(g.title, g.areas.some(a => a.active)) }"
            :aria-expanded="isOpen(g.title, g.areas.some(a => a.active))" @click="toggleNavSection(g.title)" :data-test="'nav-section-' + g.title">{{ g.title }}</button>
          <div v-show="isOpen(g.title, g.areas.some(a => a.active))" class="nav-items">
            <a v-for="a in g.areas" :key="a.store" :href="a.href" :class="{ active: a.active }" :data-test="'nav-' + a.store">
              {{ a.label }} <span class="count">{{ a.count }}</span>
            </a>
          </div>
        </template>
        <button type="button" class="nav-section" :class="{ open: isOpen('Auswertung', evaluationActive) }"
          :aria-expanded="isOpen('Auswertung', evaluationActive)" @click="toggleNavSection('Auswertung')" data-test="nav-section-Auswertung">Auswertung</button>
        <div v-show="isOpen('Auswertung', evaluationActive)" class="nav-items">
          <a :href="link.progress(ctx.projectId)" :class="{ active: route.name === 'progress' }" data-test="nav-progress">
            Fortschritt <span v-if="totalLight" class="count"><span :class="'light light-' + totalLight.light"></span> {{ totalLight.percent ?? '–' }} %</span>
          </a>
          <a :href="link.paths(ctx.projectId)" :class="{ active: route.name === 'paths' }" data-test="nav-paths">Pfade</a>
        </div>
        <button type="button" class="nav-section" :class="{ open: isOpen('Dokumente', route.name === 'dataExport') }"
          :aria-expanded="isOpen('Dokumente', route.name === 'dataExport')" @click="toggleNavSection('Dokumente')" data-test="nav-section-Dokumente">Dokumente</button>
        <div v-show="isOpen('Dokumente', route.name === 'dataExport')" class="nav-items">
          <a :href="link.print(ctx.projectId, 'technical')" data-test="nav-doc-technical">Technische Dokumentation</a>
          <a :href="link.print(ctx.projectId, 'operations')" data-test="nav-doc-operations">Betriebshandbuch</a>
          <a :href="link.print(ctx.projectId, 'security')" data-test="nav-doc-security">Sicherheit und Notfall</a>
          <a :href="link.print(ctx.projectId, 'organisation')" data-test="nav-doc-organisation">Organisatorisches</a>
          <a :href="link.print(ctx.projectId, 'acceptance')" data-test="nav-doc-acceptance">Abnahme und Abschluss</a>
          <a :href="link.dataExport(ctx.projectId)" :class="{ active: route.name === 'dataExport' }" data-test="nav-data-export">Datenexport (CSV, NetBox)</a>
        </div>
      </aside>
      <div class="project-page">
        <component :is="page" :key="route.name" />
      </div>
    </div>
  `,
};
