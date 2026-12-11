/**
 * Wizard (`#/project/:id/wizard/:step`): a guided view on the same data
 * as the normal lists. Every change is saved immediately by the forms;
 * the wizard only remembers the current step per project
 * (settings.wizardSteps) so it can be resumed. Missing information is
 * listed but never blocks.
 */
import { computed, watch } from 'vue';
import { WIZARD_STEPS } from '../model/wizard.js';
import { ENTITIES } from '../model/entities.js';
import { useProject } from '../model/projectContext.js';
import { route, navigate, link } from '../router.js';
import { setWizardStep } from '../settings.js';
import { PROJECT_STATUS } from '../data/schema.js';
import { formatDate } from '../model/format.js';
import EntityList from './EntityList.js';
import HelpPanel from './HelpPanel.js';

export default {
  name: 'WizardPage',
  components: { EntityList, HelpPanel },
  setup() {
    const ctx = useProject();
    const stepNumber = computed(() => Math.min(WIZARD_STEPS.length, Math.max(1, Number(route.params.step) || 1)));
    const step = computed(() => WIZARD_STEPS[stepNumber.value - 1]);
    watch(stepNumber, (n) => setWizardStep(ctx.projectId, n), { immediate: true });

    /** Missing information of this step, with links to the records. */
    const findings = computed(() => step.value.check(ctx.data).map((f) => ({
      text: f.text,
      href: f.store === 'project' ? link.projectEdit(ctx.projectId)
        : f.id ? link.item(ctx.projectId, f.store, f.id) : link.newItem(ctx.projectId, f.store),
    })));
    /** Missing items per step for the step bar. */
    const counts = computed(() => WIZARD_STEPS.map((s) => s.check(ctx.data).length));
    const status = computed(() => PROJECT_STATUS.find((s) => s.value === ctx.project.status)?.label ?? '');

    function finish() {
      setWizardStep(ctx.projectId, null);
      navigate(link.project(ctx.projectId));
    }

    return { ctx, WIZARD_STEPS, ENTITIES, stepNumber, step, findings, counts, status, finish, link, formatDate };
  },
  template: `
    <section class="wizard" data-test="wizard">
      <ol class="wizard-steps">
        <li v-for="(s, i) in WIZARD_STEPS" :key="s.title" :class="{ active: i + 1 === stepNumber, done: counts[i] === 0 }">
          <a :href="link.wizard(ctx.projectId, i + 1)">{{ i + 1 }}. {{ s.title }}<span v-if="counts[i]" class="count"> ({{ counts[i] }})</span></a>
        </li>
      </ol>
      <h1>Schritt {{ stepNumber }}: {{ step.title }}</h1>
      <p>{{ step.intro }}</p>
      <HelpPanel :help-id="step.helpId" />

      <div class="card missing" data-test="wizard-missing">
        <h2>Fehlende Angaben</h2>
        <p v-if="findings.length === 0" class="message ok">In diesem Schritt fehlt nichts.</p>
        <ul v-else>
          <li v-for="f in findings" :key="f.text"><a :href="f.href">{{ f.text }}</a></li>
        </ul>
        <p class="meta">Die Hinweise blockieren nicht – du kannst jederzeit weitergehen.</p>
      </div>

      <div v-if="stepNumber === 1" class="card">
        <h2>Stammdaten</h2>
        <p><strong>{{ ctx.project.name }}</strong> · {{ status }} ·
          {{ formatDate(ctx.project.startDate) || '…' }} – {{ formatDate(ctx.project.endDate) || '…' }}</p>
        <a class="button" :href="link.projectEdit(ctx.projectId)">Stammdaten bearbeiten</a>
      </div>

      <EntityList v-for="store in step.areas" :key="store" :store="store" embedded />

      <div class="buttons wizard-nav">
        <a v-if="stepNumber > 1" class="button" :href="link.wizard(ctx.projectId, stepNumber - 1)" data-test="wizard-back">← Zurück</a>
        <a v-if="stepNumber < WIZARD_STEPS.length" class="button primary" :href="link.wizard(ctx.projectId, stepNumber + 1)" data-test="wizard-next">Weiter →</a>
        <button v-else type="button" class="primary" @click="finish" data-test="wizard-finish">Assistent beenden</button>
      </div>
    </section>
  `,
};
