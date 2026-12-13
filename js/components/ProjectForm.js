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
import { DOCUMENT_LIST } from '../documents/common.js';

/** Version 1.0 for every document (or the given version, e.g. from an older project). */
function defaultVersions(version = '1.0') {
  return Object.fromEntries(DOCUMENT_LIST.map((d) => [d.id, version]));
}

/**
 * Project record → form data. Projects from before stage 7 have one
 * `documentVersion` for all documents; it becomes the start value of
 * every document version (the old field is dropped when saving).
 */
function toForm(record) {
  const versions = { ...defaultVersions(record.documentVersion || '1.0'), ...(record.documentVersions ?? {}) };
  return { ...emptyProject(), ...record, documentVersions: versions };
}

/** Empty project with all fields, so the form is fully reactive. */
function emptyProject() {
  return { name: '', description: '', status: 'planning', startDate: '', endDate: '', logo: '', headerText: '', documentVersions: defaultVersions(), note: '' };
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
      project.value = toForm(record);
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
      const data = { ...project.value, name: project.value.name.trim() };
      delete data.documentVersion; // replaced by documentVersions (stage 7)
      const record = await repo.save('project', data);
      project.value = toForm(record);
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
    return { link, documents: DOCUMENT_LIST, applyTemplate, templateMessage, project, notFound, saved, error, statuses: PROJECT_STATUS, submit, onLogo };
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
          <div class="version-grid">
            <span class="version-title">Versionen der Dokumente</span>
            <label v-for="d in documents" :key="d.id">{{ d.title }}
              <input v-model="project.documentVersions[d.id]" :name="'version-' + d.id" placeholder="z. B. 1.0">
            </label>
          </div>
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
