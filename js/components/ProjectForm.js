/**
 * Create or edit the master data of a project.
 * Route `#/project/new` creates (outside the project frame),
 * `#/project/:id/edit` edits (inside ProjectLayout).
 */
import { ref, watch } from 'vue';
import * as repo from '../data/repository.js';
import { PROJECT_STATUS } from '../data/schema.js';
import { route, navigate, link } from '../router.js';
import { useProject } from '../model/projectContext.js';
import HelpPanel from './HelpPanel.js';
import { setLastProjectId } from '../settings.js';

/** Empty project with all fields, so the form is fully reactive. */
function emptyProject() {
  return { name: '', description: '', status: 'planning', startDate: '', endDate: '', logo: '', headerText: '', documentVersion: '1.0', note: '' };
}

export default {
  name: 'ProjectForm',
  components: { HelpPanel },
  setup() {
    const ctx = useProject(); // undefined when creating a new project
    const project = ref(null);
    const notFound = ref(false);
    const saved = ref(false);
    const error = ref('');
    const templateMessage = ref('');

    async function load() {
      notFound.value = false;
      saved.value = false;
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
      if (isNew) {
        await repo.createDefaultTasks(record.id); // predefined checklist for every new project
        navigate(link.project(record.id));
      }
      else await ctx?.reload();
    }

    /** „Beispiel als Vorlage übernehmen“: fills empty master data fields with sample values. */
    function applyTemplate(values) {
      let count = 0;
      for (const [key, value] of Object.entries(values)) {
        if (project.value[key] === '' || project.value[key] === null || project.value[key] === undefined) {
          project.value[key] = value;
          count += 1;
        }
      }
      error.value = '';
      saved.value = false;
      templateMessage.value = count ? `${count} Felder mit Musterwerten vorbelegt – bitte anpassen.` : 'Die Felder mit Musterwerten sind bereits ausgefüllt.';
    }

    function onLogo(event) {
      const file = event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { project.value.logo = reader.result; };
      reader.readAsDataURL(file);
    }

    watch(() => [route.name, route.params.id], load, { immediate: true });
    return { link, applyTemplate, templateMessage, project, notFound, saved, error, statuses: PROJECT_STATUS, submit, onLogo };
  },
  template: `
    <section>
      <p v-if="notFound">Projekt nicht gefunden. <a href="#/projects">Zur Übersicht</a></p>
      <form v-else-if="project" class="form" @submit.prevent="submit" @input="saved = false" data-test="project-form">
        <h1>{{ project.id ? 'Projekt bearbeiten' : 'Neues Projekt' }}</h1>
        <HelpPanel help-id="project" template-store="project" @apply-template="applyTemplate" />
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
          <label>Dokumentversion <input v-model="project.documentVersion" name="documentVersion" placeholder="z. B. 1.0"></label>
          <label>Logo <input type="file" accept="image/*" @change="onLogo"></label>
          <div v-if="project.logo" class="logo-preview">
            <img :src="project.logo" alt="Logo">
            <button type="button" @click="project.logo = ''">Logo entfernen</button>
          </div>
        </fieldset>
        <label>Notiz
          <textarea v-model="project.note" name="note" rows="2"></textarea>
        </label>
        <p v-if="templateMessage" class="message ok">{{ templateMessage }}</p>
        <p v-if="error" class="message error">{{ error }}</p>
        <p v-if="saved" class="message ok" data-test="saved">Gespeichert.</p>
        <div class="buttons">
          <button type="submit" class="primary">Speichern</button>
          <a class="button" :href="project.id ? link.project(project.id) : '#/projects'">Zurück</a>
        </div>
        <p v-if="project.updatedAt" class="meta">
          Angelegt: {{ new Date(project.createdAt).toLocaleString('de-DE') }} ·
          Geändert: {{ new Date(project.updatedAt).toLocaleString('de-DE') }}
        </p>
      </form>
    </section>
  `,
};
