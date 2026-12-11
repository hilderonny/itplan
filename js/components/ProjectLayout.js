/**
 * Frame for all pages of one project: loads the project data into the
 * project context (js/model/projectContext.js), shows the area
 * navigation on the left and the current page on the right.
 */
import { computed, watch } from 'vue';
import { ENTITIES, AREAS } from '../model/entities.js';
import { createProjectContext, provideProject } from '../model/projectContext.js';
import { route, link } from '../router.js';
import { setLastProjectId } from '../settings.js';
import ProjectOverview from './ProjectOverview.js';
import ProjectForm from './ProjectForm.js';
import EntityList from './EntityList.js';
import EntityForm from './EntityForm.js';
import PathsPage from './PathsPage.js';
import WizardPage from './WizardPage.js';
import { settings } from '../settings.js';

/** Route name → page component inside the frame. */
const PAGES = {
  project: ProjectOverview,
  projectEdit: ProjectForm,
  entityList: EntityList,
  entityItem: EntityForm,
  paths: PathsPage,
  wizard: WizardPage,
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
    const areas = computed(() => AREAS.map((store) => ({
      store,
      label: ENTITIES[store].labelPlural,
      href: link.list(ctx.projectId, store),
      count: ctx.data[store]?.length ?? 0,
      active: route.params.store === store,
    })));

    /** Wizard link: resume the remembered step or start at step 1. */
    const wizardStep = computed(() => settings.wizardSteps[ctx.projectId] ?? 1);
    return { ctx, page, areas, route, link, wizardStep };
  },
  template: `
    <div v-if="!ctx.loaded" class="loading">Lade …</div>
    <p v-else-if="!ctx.project">Projekt nicht gefunden. <a href="#/projects">Zur Übersicht</a></p>
    <div v-else class="project-layout">
      <aside class="project-nav" data-test="project-nav">
        <a :href="link.project(ctx.projectId)" class="project-name" :class="{ active: route.name === 'project' }">{{ ctx.project.name }}</a>
        <a :href="link.projectEdit(ctx.projectId)" :class="{ active: route.name === 'projectEdit' }">Stammdaten</a>
        <a :href="link.wizard(ctx.projectId, wizardStep)" :class="{ active: route.name === 'wizard' }" data-test="nav-wizard">Assistent</a>
        <h3>Inventar und Netz</h3>
        <a v-for="a in areas" :key="a.store" :href="a.href" :class="{ active: a.active }" :data-test="'nav-' + a.store">
          {{ a.label }} <span class="count">{{ a.count }}</span>
        </a>
        <h3>Auswertung</h3>
        <a :href="link.paths(ctx.projectId)" :class="{ active: route.name === 'paths' }" data-test="nav-paths">Pfade</a>
      </aside>
      <div class="project-page">
        <component :is="page" :key="route.name" />
      </div>
    </div>
  `,
};
