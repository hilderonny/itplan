/**
 * Page „Fortschritt“ (`#/project/:id/progress`): traffic light and
 * percentage per document area, open findings of the rule catalogue
 * (each links to the affected record and its help page, can be accepted
 * with a reason) and the manual checklist (tasks).
 *
 * Calculation: js/logic/rules.js + js/logic/progress.js (pure).
 */
import { ref, computed } from 'vue';
import * as repo from '../data/repository.js';
import { evaluateRules } from '../logic/rules.js';
import { computeProgress, AREAS, SEVERITIES, TASK_STATUS, DEFAULT_TASKS } from '../logic/progress.js';
import { formatDate } from '../model/format.js';
import { useProject } from '../model/projectContext.js';
import { link } from '../router.js';
import HelpPanel from './HelpPanel.js';

const today = () => new Date().toISOString().slice(0, 10);
/** Predefined tasks keep the order of the default checklist. */
const order = (task) => {
  const i = DEFAULT_TASKS.findIndex((d) => d.description === task.description);
  return i < 0 ? 999 : i;
};

export default {
  name: 'ProgressPage',
  components: { HelpPanel },
  setup() {
    const ctx = useProject();
    const areaFilter = ref('');
    const showAccepted = ref(false);
    const accepting = ref(null); // finding key being accepted
    const reason = ref('');
    const newTask = ref({ description: '', area: 'acceptance' });
    const error = ref('');

    const progress = computed(() => computeProgress(evaluateRules(ctx.data), ctx.data.findingAcceptance ?? [], ctx.data.task ?? []));

    const findingGroups = computed(() => AREAS
      .filter((a) => !areaFilter.value || a.id === areaFilter.value)
      .map((a) => ({
        ...a,
        findings: progress.value.findings
          .filter((f) => f.area === a.id && (showAccepted.value || !f.accepted))
          .sort((x, y) => SEVERITIES[y.severity].rank - SEVERITIES[x.severity].rank),
      }))
      .filter((g) => g.findings.length));

    const taskGroups = computed(() => AREAS
      .filter((a) => !areaFilter.value || a.id === areaFilter.value)
      .map((a) => ({ ...a, tasks: (ctx.data.task ?? []).filter((t) => t.area === a.id)
        .sort((x, y) => Number(y.predefined) - Number(x.predefined) || order(x) - order(y) || (x.createdAt ?? '').localeCompare(y.createdAt ?? '')) }))
      .filter((g) => g.tasks.length));
    const hasPredefined = computed(() => (ctx.data.task ?? []).some((t) => t.predefined));

    function keyOf(f) {
      return `${f.rule.id}|${f.refType}|${f.refId}|${f.text}`;
    }
    function recordLink(f) {
      if (f.refType === 'project') return link.projectEdit(ctx.projectId);
      if (f.refType === 'port') {
        const port = ctx.byId.get(f.refId);
        return port ? link.item(ctx.projectId, port.ownerType, port.ownerId) : '#';
      }
      return link.item(ctx.projectId, f.refType, f.refId);
    }

    async function run(action) {
      error.value = '';
      try {
        await action();
        await ctx.reload();
      } catch (e) {
        error.value = e.message;
      }
    }
    function startAccept(f) {
      accepting.value = keyOf(f);
      reason.value = '';
    }
    function accept(f) {
      if (!reason.value.trim()) { error.value = 'Bitte eine Begründung angeben.'; return; }
      return run(async () => {
        await repo.save('findingAcceptance', { projectId: ctx.projectId, ruleId: f.rule.id, refType: f.refType, refId: f.refId, reason: reason.value.trim() });
        accepting.value = null;
      });
    }
    function unaccept(f) {
      return run(() => repo.removeWithDependents('findingAcceptance', f.acceptance.id));
    }

    function setStatus(task, status) {
      const doneAt = status === 'done' ? (task.doneAt || today()) : '';
      return run(() => repo.save('task', { ...task, status, doneAt }));
    }
    function updateTask(task, changes) {
      return run(() => repo.save('task', { ...task, ...changes }));
    }
    function removeTask(task) {
      if (!confirm(`Aufgabe „${task.description}“ löschen?`)) return;
      return run(() => repo.removeWithDependents('task', task.id));
    }
    function addTask() {
      const description = newTask.value.description.trim();
      if (!description) { error.value = 'Bitte die Aufgabe beschreiben.'; return; }
      return run(async () => {
        await repo.save('task', { projectId: ctx.projectId, area: newTask.value.area, description, status: 'open', doneAt: '', predefined: false });
        newTask.value.description = '';
      });
    }
    function addDefaults() {
      return run(() => repo.createDefaultTasks(ctx.projectId));
    }

    return {
      AREAS, SEVERITIES, TASK_STATUS, progress, areaFilter, showAccepted, accepting, reason, newTask, error,
      findingGroups, taskGroups, hasPredefined, keyOf, recordLink, startAccept, accept, unaccept,
      setStatus, updateTask, removeTask, addTask, addDefaults, formatDate,
    };
  },
  template: `
    <section class="progress-page" data-test="progress-page">
      <div class="toolbar">
        <h1>Fortschritt</h1>
        <span class="progress-total" data-test="progress-total">
          <span :class="'light light-' + progress.total.light"></span>
          Gesamt {{ progress.total.percent ?? '–' }} %
        </span>
      </div>
      <HelpPanel help-id="progress" />
      <p v-if="error" class="message error">{{ error }}</p>

      <div class="area-cards">
        <button v-for="a in progress.areas" :key="a.id" type="button" class="area-card" :class="{ selected: areaFilter === a.id }"
          @click="areaFilter = areaFilter === a.id ? '' : a.id" :data-test="'area-' + a.id">
          <span class="area-head"><span :class="'light light-' + a.light"></span> {{ a.label }}</span>
          <span class="area-percent">{{ a.percent === null ? 'keine Prüfpunkte' : a.percent + ' %' }}</span>
          <span class="bar"><span :style="{ width: (a.percent ?? 0) + '%' }" :class="'bar-' + a.light"></span></span>
          <span class="area-counts">
            <span v-if="a.errors" class="sev-error">{{ a.errors }} Fehler</span>
            <span v-if="a.warnings" class="sev-warning">{{ a.warnings }} Warn.</span>
            <span v-if="a.hints" class="sev-hint">{{ a.hints }} Hinw.</span>
            <span v-if="a.tasksTotal">Aufgaben {{ a.tasksDone }}/{{ a.tasksTotal }}</span>
          </span>
        </button>
      </div>
      <p v-if="areaFilter" class="filter-info">Gefiltert auf einen Bereich · <button type="button" class="link-button" @click="areaFilter = ''">alle anzeigen</button></p>

      <h2>Befunde</h2>
      <label class="checkbox-line small"><input type="checkbox" v-model="showAccepted" data-test="show-accepted"> akzeptierte Befunde anzeigen</label>
      <p v-if="findingGroups.length === 0" class="message ok">Keine offenen Befunde.</p>
      <div v-for="g in findingGroups" :key="g.id" class="finding-group">
        <h3>{{ g.label }}</h3>
        <ul class="findings">
          <li v-for="f in g.findings" :key="keyOf(f)" :class="{ accepted: f.accepted }" :data-test="'finding-' + f.rule.id">
            <span :class="'sev sev-' + f.severity">{{ SEVERITIES[f.severity].label }}</span>
            <a :href="recordLink(f)">{{ f.text }}</a>
            <a :href="'#/help/' + f.rule.helpId" class="help-link" title="Hilfe">?</a>
            <template v-if="f.accepted">
              <span class="acceptance">Akzeptiert: {{ f.acceptance.reason }}</span>
              <button type="button" class="link-button" @click="unaccept(f)">Aufheben</button>
            </template>
            <button v-else-if="accepting !== keyOf(f)" type="button" class="link-button" @click="startAccept(f)" data-test="accept">Akzeptieren …</button>
            <form v-else class="accept-form" @submit.prevent="accept(f)">
              <input v-model="reason" placeholder="Begründung, z. B. Leihgerät ohne Seriennummer" data-test="accept-reason" autofocus>
              <button type="submit" class="small primary" data-test="accept-save">Akzeptieren</button>
              <button type="button" class="small" @click="accepting = null">Abbrechen</button>
            </form>
          </li>
        </ul>
      </div>

      <h2>Aufgaben</h2>
      <p v-if="!hasPredefined"><button type="button" @click="addDefaults" data-test="add-default-tasks">Vordefinierte Checkliste übernehmen</button></p>
      <div v-for="g in taskGroups" :key="g.id" class="task-group">
        <h3>{{ g.label }}</h3>
        <table class="list tasks">
          <colgroup><col class="c-check"><col><col class="c-status"><col class="c-date"><col class="c-actions"></colgroup>
          <tbody>
            <tr v-for="t in g.tasks" :key="t.id" :class="'task-' + t.status" :data-test="'task'">
              <td class="task-check"><input type="checkbox" :checked="t.status === 'done'" @change="setStatus(t, $event.target.checked ? 'done' : 'open')" title="Erledigt"></td>
              <td>
                <span v-if="t.predefined">{{ t.description }}</span>
                <input v-else class="inline-input wide" :value="t.description" @change="updateTask(t, { description: $event.target.value.trim() })">
              </td>
              <td>
                <select class="inline-input" :value="t.status" @change="setStatus(t, $event.target.value)">
                  <option v-for="s in TASK_STATUS" :key="s.value" :value="s.value">{{ s.label }}</option>
                </select>
              </td>
              <td><input v-if="t.status === 'done'" type="date" class="inline-input" :value="t.doneAt" @change="updateTask(t, { doneAt: $event.target.value })" title="Erledigt am"></td>
              <td class="actions"><button v-if="!t.predefined" type="button" class="danger small" @click="removeTask(t)" title="Aufgabe löschen">×</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <form class="add-row" @submit.prevent="addTask">
        <input v-model="newTask.description" placeholder="Eigene Aufgabe, z. B. Dokumentation an Kunden versendet" data-test="task-new">
        <select v-model="newTask.area"><option v-for="a in AREAS" :key="a.id" :value="a.id">{{ a.label }}</option></select>
        <button type="submit">Hinzufügen</button>
      </form>
    </section>
  `,
};
