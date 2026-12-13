/**
 * Generic detail page / form for one record
 * (`#/project/:id/item/:store/:itemId`, itemId `new` creates a record;
 * URL query values preset fields, e.g. `?siteId=…`).
 *
 * Shows: breadcrumb of parents, fields, live warnings (never blocking),
 * save / save and create another / delete, child lists, and
 * entity-specific extras (rack occupancy, device copy).
 */
import { ref, computed, watch, nextTick } from 'vue';
import * as repo from '../data/repository.js';
import { ENTITIES, titleOf, parentOf, emptyRecord } from '../model/entities.js';
import { useProject } from '../model/projectContext.js';
import { route, navigate, link } from '../router.js';
import FieldInput from './FieldInput.js';
import EntityList from './EntityList.js';
import RackUnits from './RackUnits.js';
import PortTable from './PortTable.js';
import PowerTable from './PowerTable.js';
import HelpPanel from './HelpPanel.js';
import { choices } from '../model/choices.js';

/** Message and follow-up suggestions to show after navigating to a just-created record. */
let pendingMessage = '';
let pendingSuggestions = [];

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

export default {
  name: 'EntityForm',
  components: { FieldInput, EntityList, RackUnits, PortTable, PowerTable, HelpPanel },
  setup() {
    const ctx = useProject();
    const record = ref(null);
    const message = ref('');
    const suggestions = ref([]);
    const errors = ref([]);
    const deleteInfo = ref(null);
    /** Keys of fields filled by „Beispiel als Vorlage übernehmen“ (highlighted until edited). */
    const templateKeys = ref(new Set());

    const store = computed(() => route.params.store);
    const def = computed(() => ENTITIES[store.value]);
    const isNew = computed(() => route.params.itemId === 'new');
    /** Stores whose records own ports (port table on the detail page). */
    const portOwner = computed(() => ['device', 'patchPanel', 'outlet'].includes(store.value));

    /** Scrolls to a section of this page (suggestions without own link). */
    function scrollTo(anchor) {
      document.querySelector(`[data-anchor="${anchor}"]`)?.scrollIntoView({ behavior: 'smooth' });
    }

    function load() {
      message.value = pendingMessage;
      suggestions.value = pendingSuggestions;
      pendingMessage = '';
      pendingSuggestions = [];
      errors.value = [];
      deleteInfo.value = null;
      templateKeys.value = new Set();
      if (!def.value) { record.value = null; return; }
      if (isNew.value) {
        record.value = emptyRecord(store.value, ctx.projectId, route.query);
      } else {
        const stored = ctx.byId.get(route.params.itemId);
        record.value = stored ? { ...emptyRecord(store.value, ctx.projectId), ...JSON.parse(JSON.stringify(stored)) } : null;
      }
    }
    watch(() => [route.params.store, route.params.itemId, route.query], load, { immediate: true });

    /** Breadcrumb: chain of parents up to the top, e.g. Standort › Raum › Rack. */
    const breadcrumb = computed(() => {
      const chain = [];
      let current = { store: store.value, record: record.value };
      for (let depth = 0; depth < 6; depth += 1) {
        const parent = parentOf(current.store, current.record);
        const parentRecord = parent && ctx.byId.get(parent.id);
        if (!parentRecord) break;
        chain.unshift({ store: parent.store, record: parentRecord });
        current = { store: parent.store, record: parentRecord };
      }
      return chain.map((c) => ({
        label: `${ENTITIES[c.store].label} ${titleOf(c.store, c.record, ctx.byId)}`,
        href: link.item(ctx.projectId, c.store, c.record.id),
      }));
    });

    /**
     * Options for ref fields (records of the target store, labelled with
     * their parent) and port fields (free ports plus the current value).
     */
    function optionsFor(field) {
      if (field.type === 'port') return portOptions(field);
      if (field.type === 'polyRef') {
        // records of several stores; value "store:id"
        return field.stores.flatMap((s) => refOptions(s).map((o) => ({ value: `${s}:${o.value}`, label: `${ENTITIES[s].label} ${o.label}` })))
          .sort((a, b) => collator.compare(a.label, b.label));
      }
      if (field.type === 'refList') return refOptions(field.store).filter((o) => o.value !== record.value?.id);
      if (field.type !== 'ref') return [];
      const options = refOptions(field.store);
      return field.filter ? options.filter((o) => field.filter(ctx.byId.get(o.value))) : options;
    }

    /** Records of a store as options, labelled with their parent. */
    function refOptions(storeName) {
      const field = { store: storeName };
      return (ctx.data[field.store] ?? [])
        .map((r) => {
          const parent = parentOf(field.store, r);
          const parentTitle = parent ? titleOf(parent.store, ctx.byId.get(parent.id), ctx.byId) : '';
          return { value: r.id, label: titleOf(field.store, r, ctx.byId) + (parentTitle ? ` (${parentTitle})` : '') };
        })
        .sort((a, b) => collator.compare(a.label, b.label));
    }

    /** Ports without cable (a port takes only one cable) plus the port currently chosen. */
    function portOptions(field) {
      const cabled = new Set();
      for (const c of ctx.data.cable ?? []) {
        if (c.id === record.value?.id) continue;
        cabled.add(c.portAId);
        cabled.add(c.portBId);
      }
      const current = record.value?.[field.key];
      return (ctx.data.port ?? [])
        .filter((p) => !cabled.has(p.id) || p.id === current)
        .map((p) => ({ value: p.id, label: titleOf('port', p, ctx.byId) }))
        .sort((a, b) => collator.compare(a.label, b.label));
    }

    /**
     * Value of a field for the input. polyRef fields are stored in two
     * record fields (refType, refId) and edited as one value "store:id".
     */
    function fieldValue(f) {
      if (f.type === 'polyRef') return record.value.refType && record.value.refId ? `${record.value.refType}:${record.value.refId}` : null;
      return record.value[f.key];
    }
    function setFieldValue(f, value) {
      if (f.type === 'polyRef') {
        const [type, id] = value ? value.split(':') : [null, null];
        record.value.refType = type;
        record.value.refId = id;
      } else {
        record.value[f.key] = value;
      }
    }

    /**
     * „Beispiel als Vorlage übernehmen“: fills EMPTY fields with the sample
     * values of the help page (never references, never values the user
     * entered). Filled fields are highlighted until they are edited.
     */
    function applyTemplate(values) {
      const filled = new Set();
      for (const f of visibleFields.value) {
        if (!(f.key in values) || ['ref', 'polyRef', 'refList', 'port', 'checkbox'].includes(f.type)) continue;
        const current = fieldValue(f);
        const isEmpty = current === null || current === undefined || current === '' || (Array.isArray(current) && !current.length);
        if (!isEmpty) continue;
        const value = values[f.key];
        if (f.type === 'choice' && !(choices[f.list]?.entries ?? []).some((e) => e.value === value)) continue;
        if (f.type === 'select' && !f.options.some((o) => o.value === value)) continue;
        setFieldValue(f, structuredClone(value));
        filled.add(f.key);
      }
      templateKeys.value = filled;
      message.value = filled.size
        ? `${filled.size} Felder mit Musterwerten aus dem Beispiel vorbelegt (markiert) – bitte an das eigene Projekt anpassen.`
        : 'Alle Felder mit Musterwerten sind bereits ausgefüllt – es wurde nichts überschrieben.';
    }

    /** Fields shown in the form (createOnly fields only when creating). */
    const visibleFields = computed(() => def.value.fields.filter((f) => (!f.createOnly || isNew.value)
      && (!f.visibleWhen || (record.value && f.visibleWhen(record.value)))));

    const warnings = computed(() => (record.value && def.value.warnings ? def.value.warnings(record.value, ctx) : []));

    async function save(another = false) {
      errors.value = visibleFields.value
        .filter((f) => f.required && [null, '', undefined].includes(fieldValue(f)))
        .map((f) => `Bitte „${f.label}“ angeben.`);
      if (errors.value.length) return;
      const data = { ...record.value };
      for (const f of def.value.fields) if (typeof data[f.key] === 'string') data[f.key] = data[f.key].trim();
      // createOnly values are not stored on the record, they go to afterCreate
      const createValues = {};
      for (const f of def.value.fields.filter((x) => x.createOnly)) {
        createValues[f.key] = data[f.key];
        delete data[f.key];
      }
      // fields hidden by visibleWhen are not stored (e.g. UPS capacity on a switch)
      for (const f of def.value.fields.filter((x) => x.visibleWhen && !x.visibleWhen(data))) {
        data[f.key] = f.type === 'number' || f.type === 'ref' ? null : '';
      }
      def.value.beforeSave?.(data);

      let savedRecords;
      try {
        const records = isNew.value && def.value.expand ? def.value.expand(data) : [data];
        savedRecords = records.length > 1 ? await repo.saveMany(store.value, records) : [await repo.save(store.value, data)];
        if (isNew.value && def.value.afterCreate) {
          for (const r of savedRecords) await def.value.afterCreate(r, createValues);
        }
      } catch (e) {
        errors.value = [e.message];
        return;
      }
      await ctx.reload();
      const saved = savedRecords[0];
      if (savedRecords.length > 1) {
        // bulk creation: go to the common parent (or the list)
        const parent = parentOf(store.value, saved);
        pendingMessage = `${savedRecords.length} ${def.value.labelPlural} angelegt.`;
        navigate(parent ? link.item(ctx.projectId, parent.store, parent.id) : link.list(ctx.projectId, store.value));
        return;
      }
      if (another) {
        const parent = parentOf(store.value, saved);
        pendingMessage = `${def.value.label} „${titleOf(store.value, saved, ctx.byId)}“ gespeichert. Nächsten anlegen:`;
        const target = link.newItem(ctx.projectId, store.value, parent ? { [parent.field]: parent.id, ...(parent.typeField ? { [parent.typeField]: parent.store } : {}) } : {});
        // Already on this "new" page: the URL does not change, so reset the form here.
        if (location.hash === target) load(); else navigate(target);
        await nextTick();
        document.querySelector('[data-test^=form-] input:not([type=hidden]), [data-test^=form-] select')?.focus();
      } else if (isNew.value) {
        pendingMessage = 'Gespeichert.';
        pendingSuggestions = (def.value.suggestions?.(saved) ?? []).map((sug) => ({
          text: sug.text,
          href: sug.store ? link.newItem(ctx.projectId, sug.store, sug.preset) : null,
          anchor: sug.anchor ?? null,
        }));
        navigate(link.item(ctx.projectId, store.value, saved.id));
      } else {
        load();
        message.value = 'Gespeichert.';
      }
    }

    /** First click: show what will be deleted (or what blocks it). Second click: delete. */
    async function prepareDelete() {
      const plan = await repo.deletionPlan(store.value, record.value.id);
      deleteInfo.value = {
        blockers: summarize(plan.blockers),
        cascade: summarize(plan.remove.slice(1)),
      };
    }
    async function confirmDelete() {
      const parent = parentOf(store.value, record.value);
      await repo.removeWithDependents(store.value, record.value.id);
      await ctx.reload();
      navigate(parent ? link.item(ctx.projectId, parent.store, parent.id) : link.list(ctx.projectId, store.value));
    }
    /** [{store, record}] → "3 Räume, 1 Rack" style list. */
    function summarize(refs) {
      const counts = {};
      for (const r of refs) counts[r.store] = (counts[r.store] ?? 0) + 1;
      return Object.entries(counts).map(([s, n]) => {
        const d = ENTITIES[s];
        const name = d ? (n === 1 ? d.label : d.labelPlural) : s;
        return `${n} ${name}`;
      });
    }

    async function copyDevice() {
      const copy = await repo.copyDevice(record.value.id);
      await ctx.reload();
      pendingMessage = 'Kopie angelegt. Bitte Name, Seriennummer und Position anpassen.';
      navigate(link.item(ctx.projectId, 'device', copy.id));
    }

    return {
      ctx, record, message, suggestions, scrollTo, errors, warnings, deleteInfo, store, def, isNew, breadcrumb, visibleFields, portOwner,
      optionsFor, fieldValue, setFieldValue, applyTemplate, templateKeys, save, prepareDelete, confirmDelete, copyDevice, titleOf, link,
    };
  },
  template: `
    <section v-if="!def"><p>Unbekannter Bereich.</p></section>
    <section v-else-if="!record"><p>Eintrag nicht gefunden. <a :href="link.list(ctx.projectId, store)">Zur Liste</a></p></section>
    <section v-else>
      <nav class="breadcrumb">
        <a :href="link.list(ctx.projectId, store)">{{ def.labelPlural }}</a>
        <template v-for="b in breadcrumb" :key="b.href"> › <a :href="b.href">{{ b.label }}</a></template>
      </nav>
      <form class="form" @submit.prevent="save(false)" @input="message = ''" :data-test="'form-' + store">
        <h1>{{ isNew ? def.label + ' anlegen' : def.label + ' ' + titleOf(store, record, ctx.byId) }}</h1>
        <p v-if="message" class="message ok" data-test="saved">{{ message }}</p>
        <ul v-if="suggestions.length" class="suggestions" data-test="suggestions">
          <li v-for="s in suggestions" :key="s.text">
            <a v-if="s.href" :href="s.href">{{ s.text }}</a>
            <button v-else type="button" class="link-button suggestion" @click="scrollTo(s.anchor)">{{ s.text }}</button>
          </li>
        </ul>
        <HelpPanel :help-id="def.helpId" :template-store="store" @apply-template="applyTemplate" />
        <label v-for="f in visibleFields" :key="f.key" :class="{ checkbox: f.type === 'checkbox', 'from-template': templateKeys.has(f.key) }"
          @input="templateKeys.delete(f.key)" @change="templateKeys.delete(f.key)">
          {{ f.label }}<span v-if="f.required"> *</span>
          <FieldInput :field="f" :model-value="fieldValue(f)" @update:model-value="setFieldValue(f, $event)" :options="optionsFor(f)" />
          <small v-if="f.hint" class="hint">{{ f.hint }}</small>
        </label>
        <label>Notiz
          <textarea v-model="record.note" name="note" rows="2"></textarea>
        </label>
        <ul v-if="warnings.length" class="warnings" data-test="warnings">
          <li v-for="w in warnings" :key="w">{{ w }}</li>
        </ul>
        <p v-for="e in errors" :key="e" class="message error">{{ e }}</p>
        <div class="buttons">
          <button type="submit" class="primary" data-test="save">Speichern</button>
          <button type="button" @click="save(true)" data-test="save-another">Speichern und weitere anlegen</button>
          <button v-if="store === 'device' && !isNew" type="button" @click="copyDevice" data-test="copy-device" data-anchor="copy">Als Vorlage kopieren</button>
          <button v-if="!isNew" type="button" class="danger" @click="prepareDelete" data-test="delete">Löschen</button>
        </div>
        <div v-if="deleteInfo" class="delete-info" data-test="delete-info">
          <template v-if="deleteInfo.blockers.length">
            <p class="message error" data-test="delete-blocked">Löschen nicht möglich – noch zugeordnet: {{ deleteInfo.blockers.join(', ') }}.
              Bitte diese zuerst löschen oder anders zuordnen.</p>
            <button type="button" @click="deleteInfo = null">OK</button>
          </template>
          <template v-else>
            <p class="message warn">„{{ titleOf(store, record, ctx.byId) }}“ wirklich löschen?
              <span v-if="deleteInfo.cascade.length">Dabei werden mitgelöscht: {{ deleteInfo.cascade.join(', ') }}.</span></p>
            <div class="buttons">
              <button type="button" class="danger" @click="confirmDelete" data-test="delete-confirm">Endgültig löschen</button>
              <button type="button" @click="deleteInfo = null">Abbrechen</button>
            </div>
          </template>
        </div>
        <p v-if="record.updatedAt" class="meta">
          Angelegt: {{ new Date(record.createdAt).toLocaleString('de-DE') }} ·
          Geändert: {{ new Date(record.updatedAt).toLocaleString('de-DE') }}
        </p>
      </form>
      <template v-if="!isNew">
        <RackUnits v-if="store === 'rack'" :rack="record" />
        <PortTable v-if="portOwner" :owner-store="store" :owner="record" data-anchor="ports" />
        <PowerTable v-if="store === 'device'" :device="record" data-anchor="power" />
        <EntityList v-for="c in def.children ?? []" :key="c.store + c.field" embedded
          :store="c.store" :filter-field="c.field" :filter-value="record.id" :filter-type="c.polymorphic ? store : null" />
      </template>
    </section>
  `,
};
