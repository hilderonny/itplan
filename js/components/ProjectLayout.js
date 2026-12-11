/**
 * Frame for all pages of one project: loads the project data into the
 * project context (js/model/projectContext.js), shows the area
 * navigation on the left and the current page on the right.
 */
import { computed, watch } from 'vue';
import { ENTITIES, NAV_GROUPS } from '../model/entities.js';
import { createProjectContext, provideProject } from '../model/projectContext.js';
import { route, link } from '../router.js';
import { setLastProjectId } from '../settings.js';
import ProjectOverview from './ProjectOverview.js';
import ProjectForm from './ProjectForm.js';
import EntityList from './EntityList.js';
import EntityForm from './EntityForm.js';
import PathsPage from './PathsPage.js';
import ProgressPage from './ProgressPage.js';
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
    return { ctx, page, groups, route, link, totalLight };
  },
  template: `
    <div v-if="!ctx.loaded" class="loading">Lade …</div>
    <p v-else-if="!ctx.project">Projekt nicht gefunden. <a href="#/projects">Zur Übersicht</a></p>
    <div v-else class="project-layout">
      <aside class="project-nav" data-test="project-nav">
        <a :href="link.project(ctx.projectId)" class="project-name" :class="{ active: route.name === 'project' }">{{ ctx.project.name }}</a>
        <a :href="link.projectEdit(ctx.projectId)" :class="{ active: route.name === 'projectEdit' }">Stammdaten</a>
        <template v-for="g in groups" :key="g.title">
          <h3>{{ g.title }}</h3>
          <a v-for="a in g.areas" :key="a.store" :href="a.href" :class="{ active: a.active }" :data-test="'nav-' + a.store">
            {{ a.label }} <span class="count">{{ a.count }}</span>
          </a>
        </template>
        <h3>Auswertung</h3>
        <a :href="link.progress(ctx.projectId)" :class="{ active: route.name === 'progress' }" data-test="nav-progress">
          Fortschritt <span v-if="totalLight" class="count"><span :class="'light light-' + totalLight.light"></span> {{ totalLight.percent ?? '–' }} %</span>
        </a>
        <a :href="link.paths(ctx.projectId)" :class="{ active: route.name === 'paths' }" data-test="nav-paths">Pfade</a>
        <h3>Dokumente</h3>
        <a :href="link.print(ctx.projectId, 'technical')" data-test="nav-doc-technical">Technische Dokumentation</a>
        <a :href="link.print(ctx.projectId, 'operations')" data-test="nav-doc-operations">Betriebshandbuch</a>
        <a :href="link.print(ctx.projectId, 'security')" data-test="nav-doc-security">Sicherheit und Notfall</a>
        <a :href="link.print(ctx.projectId, 'organisation')" data-test="nav-doc-organisation">Organisatorisches</a>
      </aside>
      <div class="project-page">
        <component :is="page" :key="route.name" />
      </div>
    </div>
  `,
};
