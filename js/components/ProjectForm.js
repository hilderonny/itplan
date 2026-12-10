/**
 * Create or edit a project (master data only in stage 1).
 * Route `#/project/new` creates, `#/project/:id` edits.
 */
import { ref, watch } from 'vue';
import * as repo from '../data/repository.js';
import { PROJECT_STATUS } from '../data/schema.js';
import { route, navigate } from '../router.js';
import { setLastProjectId } from '../settings.js';

/** Empty project with all fields, so the form is fully reactive. */
function emptyProject() {
  return { name: '', description: '', status: 'planning', startDate: '', endDate: '', logo: '', headerText: '', note: '' };
}

export default {
  name: 'ProjectForm',
  setup() {
    const project = ref(null);
    const notFound = ref(false);
    const saved = ref(false);
    const error = ref('');

    async function load() {
      notFound.value = false;
      // Keep the "saved" message when we only switched from #/project/new
      // to the route of the project that was just created.
      if (project.value?.id !== route.params.id) saved.value = false;
      if (route.name === 'projectNew') {
        project.value = emptyProject();
        return;
      }
      const record = await repo.get('project', route.params.id);
      if (!record) { notFound.value = true; return; }
      project.value = { ...emptyProject(), ...record };
      setLastProjectId(record.id);
    }

    async function submit() {
      error.value = '';
      if (!project.value.name.trim()) { error.value = 'Bitte einen Namen eingeben.'; return; }
      if (project.value.startDate && project.value.endDate && project.value.endDate < project.value.startDate) {
        error.value = 'Das Ende liegt vor dem Beginn.';
        return;
      }
      const isNew = !project.value.id;
      const record = await repo.save('project', { ...project.value, name: project.value.name.trim() });
      project.value = { ...emptyProject(), ...record };
      setLastProjectId(record.id);
      saved.value = true;
      if (isNew) navigate('#/project/' + record.id);
    }

    function onLogo(event) {
      const file = event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { project.value.logo = reader.result; };
      reader.readAsDataURL(file);
    }

    watch(() => [route.name, route.params.id], load, { immediate: true });
    return { project, notFound, saved, error, statuses: PROJECT_STATUS, submit, onLogo };
  },
  template: `
    <section>
      <p v-if="notFound">Projekt nicht gefunden. <a href="#/projects">Zur Übersicht</a></p>
      <form v-else-if="project" class="form" @submit.prevent="submit" @input="saved = false" data-test="project-form">
        <h1>{{ project.id ? 'Projekt bearbeiten' : 'Neues Projekt' }}</h1>
        <label>Name *
          <input v-model="project.name" name="name" required autofocus>
        </label>
        <label>Beschreibung
          <textarea v-model="project.description" name="description" rows="3"></textarea>
        </label>
        <label>Status
          <select v-model="project.status" name="status">
            <option v-for="s in statuses" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
        </label>
        <div class="row">
          <label>Beginn <input type="date" v-model="project.startDate" name="startDate"></label>
          <label>Ende <input type="date" v-model="project.endDate" name="endDate"></label>
        </div>
        <fieldset>
          <legend>Dokumente</legend>
          <label>Kopfzeile <input v-model="project.headerText" name="headerText" placeholder="z. B. Firmenname"></label>
          <label>Logo <input type="file" accept="image/*" @change="onLogo"></label>
          <div v-if="project.logo" class="logo-preview">
            <img :src="project.logo" alt="Logo">
            <button type="button" @click="project.logo = ''">Logo entfernen</button>
          </div>
        </fieldset>
        <label>Notiz
          <textarea v-model="project.note" name="note" rows="2"></textarea>
        </label>
        <p v-if="error" class="message error">{{ error }}</p>
        <p v-if="saved" class="message ok" data-test="saved">Gespeichert.</p>
        <div class="buttons">
          <button type="submit" class="primary">Speichern</button>
          <a class="button" href="#/projects">Zur Übersicht</a>
        </div>
        <p v-if="project.updatedAt" class="meta">
          Angelegt: {{ new Date(project.createdAt).toLocaleString('de-DE') }} ·
          Geändert: {{ new Date(project.updatedAt).toLocaleString('de-DE') }}
        </p>
      </form>
    </section>
  `,
};
