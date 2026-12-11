/**
 * Start page of a project: master data summary and the number of
 * records per area, with links into the areas.
 */
import { computed } from 'vue';
import { ENTITIES, NAV_GROUPS } from '../model/entities.js';
import { PROJECT_STATUS } from '../data/schema.js';
import { formatDate } from '../model/format.js';
import { useProject } from '../model/projectContext.js';
import { link } from '../router.js';
import { evaluateRules } from '../logic/rules.js';
import { computeProgress } from '../logic/progress.js';

export default {
  name: 'ProjectOverview',
  setup() {
    const ctx = useProject();
    const status = computed(() => PROJECT_STATUS.find((s) => s.value === ctx.project.status)?.label ?? '');
    const groups = computed(() => NAV_GROUPS.map((g) => ({ title: g.title, areas: g.stores.map((store) => ({
      store,
      label: ENTITIES[store].labelPlural,
      count: ctx.data[store]?.length ?? 0,
      href: link.list(ctx.projectId, store),
      newHref: link.newItem(ctx.projectId, store),
      newLabel: ENTITIES[store].label,
    })) })));
    const progress = computed(() => computeProgress(evaluateRules(ctx.data), ctx.data.findingAcceptance ?? [], ctx.data.task ?? []));
    return { ctx, status, groups, formatDate, link, progress };
  },
  template: `
    <section data-test="project-overview">
      <div class="toolbar">
        <h1>{{ ctx.project.name }}</h1>
        <a class="button" :href="link.projectEdit(ctx.projectId)">Stammdaten bearbeiten</a>
      </div>
      <p class="meta">
        {{ status }}<template v-if="ctx.project.startDate || ctx.project.endDate"> ·
        {{ formatDate(ctx.project.startDate) || '…' }} – {{ formatDate(ctx.project.endDate) || '…' }}</template>
      </p>
      <p v-if="ctx.project.description">{{ ctx.project.description }}</p>
      <a :href="link.progress(ctx.projectId)" class="progress-summary" data-test="overview-progress">
        <span class="progress-summary-total"><span :class="'light light-' + progress.total.light"></span> Fortschritt {{ progress.total.percent ?? '–' }} %</span>
        <span v-for="a in progress.areas" :key="a.id" class="progress-summary-area" :title="a.label">
          <span :class="'light light-' + a.light"></span> {{ a.label }} {{ a.percent === null ? '' : a.percent + ' %' }}
        </span>
      </a>
      <template v-for="g in groups" :key="g.title">
        <h2 class="tiles-title">{{ g.title }}</h2>
        <div class="tiles">
          <div v-for="a in g.areas" :key="a.store" class="tile">
            <a :href="a.href" class="tile-main"><span class="tile-count">{{ a.count }}</span> {{ a.label }}</a>
            <a :href="a.newHref" class="tile-new">+ {{ a.newLabel }}</a>
          </div>
        </div>
      </template>
    </section>
  `,
};
