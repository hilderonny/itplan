/**
 * Start page of a project: master data summary and the number of
 * records per area, with links into the areas.
 */
import { computed } from 'vue';
import { ENTITIES, AREAS } from '../model/entities.js';
import { PROJECT_STATUS } from '../data/schema.js';
import { formatDate } from '../model/format.js';
import { useProject } from '../model/projectContext.js';
import { link } from '../router.js';
import { settings } from '../settings.js';

export default {
  name: 'ProjectOverview',
  setup() {
    const ctx = useProject();
    const status = computed(() => PROJECT_STATUS.find((s) => s.value === ctx.project.status)?.label ?? '');
    const areas = computed(() => AREAS.map((store) => ({
      store,
      label: ENTITIES[store].labelPlural,
      count: ctx.data[store]?.length ?? 0,
      href: link.list(ctx.projectId, store),
      newHref: link.newItem(ctx.projectId, store),
      newLabel: ENTITIES[store].label,
    })));
    const wizardStep = computed(() => settings.wizardSteps[ctx.projectId]);
    return { ctx, status, areas, formatDate, link, wizardStep };
  },
  template: `
    <section data-test="project-overview">
      <div class="toolbar">
        <h1>{{ ctx.project.name }}</h1>
        <span class="buttons-inline">
          <a class="button primary" :href="link.wizard(ctx.projectId, wizardStep ?? 1)" data-test="start-wizard">{{ wizardStep ? 'Assistent fortsetzen (Schritt ' + wizardStep + ')' : 'Mit dem Assistenten erfassen' }}</a>
          <a class="button" :href="link.projectEdit(ctx.projectId)">Stammdaten bearbeiten</a>
        </span>
      </div>
      <p class="meta">
        {{ status }}<template v-if="ctx.project.startDate || ctx.project.endDate"> ·
        {{ formatDate(ctx.project.startDate) || '…' }} – {{ formatDate(ctx.project.endDate) || '…' }}</template>
      </p>
      <p v-if="ctx.project.description">{{ ctx.project.description }}</p>
      <div class="tiles">
        <div v-for="a in areas" :key="a.store" class="tile">
          <a :href="a.href" class="tile-main"><span class="tile-count">{{ a.count }}</span> {{ a.label }}</a>
          <a :href="a.newHref" class="tile-new">+ {{ a.newLabel }}</a>
        </div>
      </div>
    </section>
  `,
};
