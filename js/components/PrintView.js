/**
 * Print view of a document (`#/print/:id/:doc`, outside the project
 * frame). Generates the document freshly from the current data each
 * time it is opened; the user prints it via the browser (→ PDF).
 * Toolbar (hidden in print): site filter, print button, back link.
 *
 * Documents are pure functions in js/documents/ that return escaped
 * HTML; it is inserted with v-html.
 *
 * Running header and page numbers use CSS @page margin boxes (Chromium
 * 131+; other browsers simply omit them). The header text comes from the
 * project, so the rule is written into a <style> element at runtime.
 *
 * Author: the cover page and the footer of every page name the logged-in
 * user and the time the document was generated (updated when printing).
 */

import { ref, computed, watch, watchEffect, onUnmounted, nextTick } from 'vue';
import { loadProjectData } from '../data/repository.js';
import { session } from '../data/session.js';
import { formatDateTime } from '../documents/blocks.js';
import { choiceLabel } from '../model/choices.js';
import { route, link } from '../router.js';
import { buildTechnicalDocument } from '../documents/technical.js';
import { buildOperationsManual } from '../documents/operations.js';
import { buildSecurityDocument } from '../documents/security.js';
import { buildOrganisationDocument } from '../documents/organisation.js';
import { buildAcceptanceDocument } from '../documents/acceptance.js';

/** Quotes a text for use as CSS string (content: "…"). */
function cssString(text) {
  return `"${String(text).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, ' ')}"`;
}

/** Document id (URL) → builder. Stage 5/6 add more documents here. */
export const DOCUMENTS = {
  technical: { title: 'Technische Dokumentation', helpId: 'technical-documentation', build: buildTechnicalDocument, siteFilter: true },
  operations: { title: 'Betriebshandbuch', helpId: 'documents', build: buildOperationsManual },
  security: { title: 'Sicherheit und Notfall', helpId: 'documents', build: buildSecurityDocument },
  organisation: { title: 'Organisatorisches', helpId: 'documents', build: buildOrganisationDocument },
  acceptance: { title: 'Abnahme und Abschluss', helpId: 'documents', build: buildAcceptanceDocument },
};

export default {
  name: 'PrintView',
  setup() {
    const data = ref(null);
    const siteId = ref('');
    const today = new Date().toISOString().slice(0, 10);
    const createdAt = ref(new Date());
    const createdBy = computed(() => session.user?.displayName ?? '');

    watch(() => route.params.id, async (id) => {
      data.value = await loadProjectData(id);
      createdAt.value = new Date();
      siteId.value = '';
    }, { immediate: true });

    const docDef = computed(() => DOCUMENTS[route.params.doc]);
    const sites = computed(() => [...(data.value?.site ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'de')));
    const doc = computed(() => {
      if (!data.value?.project?.length || !docDef.value) return null;
      return docDef.value.build(data.value, {
        siteId: siteId.value || null, date: today, label: choiceLabel, createdBy: createdBy.value, createdAt: createdAt.value,
      });
    });
    const header = computed(() => [data.value?.project?.[0]?.headerText, docDef.value?.title].filter(Boolean).join(' · '));
    // Browser tab / PDF file name
    watch(doc, (d) => { if (d) document.title = `${d.title} – ${data.value.project[0].name}`; });

    // @page rules with the running header; removed when leaving the page
    const style = document.createElement('style');
    style.id = 'print-page-style';
    document.head.appendChild(style);
    watchEffect(() => {
      const footer = `Erstellt von ${createdBy.value}, ${formatDateTime(createdAt.value)}`;
      style.textContent = `@page { @top-left { content: ${cssString(header.value)}; } @bottom-left { content: ${cssString(footer)}; font-size: 8pt; color: #555; } }`
        + ' @page :first { @top-left { content: none; } @bottom-left { content: none; } }';
    });
    onUnmounted(() => style.remove());

    async function print() {
      createdAt.value = new Date(); // time of the PDF, not of opening the page
      await nextTick();
      window.print();
    }

    return { data, siteId, sites, doc, docDef, header, today, print, route, link };
  },
  unmounted() {
    document.title = 'IT-Betriebsübergabe';
  },
  template: `
    <div class="print-view" data-test="print-view">
      <div class="print-toolbar no-print">
        <a :href="link.project(route.params.id)">← Zurück zum Projekt</a>
        <label v-if="docDef?.siteFilter && sites.length > 1">Standort
          <select v-model="siteId" data-test="print-site">
            <option value="">Alle Standorte</option>
            <option v-for="s in sites" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </label>
        <button type="button" class="primary" @click="print" data-test="print">Drucken / als PDF speichern</button>
        <span class="meta">Tipp: Im Druckdialog „Als PDF speichern“ wählen und „Kopf- und Fußzeilen“ ausschalten.</span>
        <a v-if="docDef?.helpId" :href="'#/help/' + docDef.helpId">Hilfe</a>
      </div>
      <p v-if="!docDef">Unbekanntes Dokument.</p>
      <p v-else-if="data && !data.project.length">Projekt nicht gefunden.</p>
      <template v-else-if="doc">
        <article class="document" v-html="doc.html" data-test="document"></article>
      </template>
    </div>
  `,
};
