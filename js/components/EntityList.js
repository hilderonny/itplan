/**
 * Generic list of one entity type (driven by js/model/entities.js).
 *
 * Two uses:
 *   - as page `#/project/:id/list/:store` (optional filter from the URL
 *     query, e.g. `?siteId=…`)
 *   - embedded on a detail page with props `store`, `filterField`,
 *     `filterValue` (e.g. all rooms of one site)
 */
import { ref, computed } from 'vue';
import { ENTITIES, titleOf, parentOf } from '../model/entities.js';
import { displayValue } from '../model/format.js';
import { useProject } from '../model/projectContext.js';
import { route, link } from '../router.js';
import HelpPanel from './HelpPanel.js';

/** Natural German sort ("PC-2" before "PC-10"). */
const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

export default {
  name: 'EntityList',
  components: { HelpPanel },
  props: { store: String, filterField: String, filterValue: String, filterType: String, embedded: Boolean },
  setup(props) {
    const ctx = useProject();
    const search = ref('');

    const storeName = computed(() => props.store ?? route.params.store);
    const def = computed(() => ENTITIES[storeName.value]);

    /** Active filter: from props (embedded) or from the URL query. */
    const filter = computed(() => {
      if (props.filterField) return { field: props.filterField, value: props.filterValue, type: props.filterType };
      for (const p of def.value?.parents ?? []) {
        if (route.query[p.field]) return { field: p.field, value: route.query[p.field], store: p.store ?? route.query[p.typeField] };
      }
      return null;
    });
    const filterTitle = computed(() => {
      if (!filter.value?.store) return '';
      return titleOf(filter.value.store, ctx.byId.get(filter.value.value), ctx.byId);
    });

    const columns = computed(() => (def.value?.columns ?? []).filter((c) => c !== filter.value?.field));

    const rows = computed(() => {
      if (!def.value) return [];
      let records = ctx.data[storeName.value] ?? [];
      if (filter.value) records = records.filter((r) => r[filter.value.field] === filter.value.value && (!filter.value.type || r.refType === filter.value.type));
      const term = search.value.trim().toLowerCase();
      if (term) {
        records = records.filter((r) => columns.value.some((c) =>
          displayValue(storeName.value, c, r, ctx.byId).toLowerCase().includes(term)));
      }
      const sortKey = def.value.sortKey;
      return [...records].sort((a, b) => (sortKey
        ? sortKey(a) - sortKey(b)
        : collator.compare(titleOf(storeName.value, a, ctx.byId), titleOf(storeName.value, b, ctx.byId))));
    });

    const newLink = computed(() => {
      const query = filter.value ? { [filter.value.field]: filter.value.value, ...(filter.value.type ? { refType: filter.value.type } : {}) } : {};
      return link.newItem(ctx.projectId, storeName.value, query);
    });

    function label(key) {
      const f = def.value.fields.find((x) => x.key === key);
      return f?.listLabel ?? f?.label ?? key;
    }
    function cell(record, key) {
      return displayValue(storeName.value, key, record, ctx.byId);
    }
    /** Link target for ref columns (so the user can jump to the parent). */
    function cellLink(record, key) {
      const f = def.value.fields.find((x) => x.key === key);
      if (f?.type !== 'ref' || !record[key] || !ctx.byId.has(record[key])) return null;
      return link.item(ctx.projectId, f.store, record[key]);
    }

    return { ctx, def, storeName, search, filter, filterTitle, columns, rows, newLink, label, cell, cellLink, link, parentOf };
  },
  template: `
    <section v-if="!def"><p>Unbekannter Bereich.</p></section>
    <section v-else :class="{ embedded }" :data-test="'list-' + storeName">
      <div class="toolbar">
        <component :is="embedded ? 'h2' : 'h1'">{{ def.labelPlural }}</component>
        <span class="buttons-inline">
          <a v-if="storeName === 'device' && !embedded" class="button" :href="'#/project/' + ctx.projectId + '/import'" data-test="device-csv-import">CSV-Import</a>
          <a class="button primary" :href="newLink" :data-test="'new-' + storeName">{{ def.label }} anlegen</a>
        </span>
      </div>
      <HelpPanel v-if="!embedded" :help-id="def.helpId" />
      <p v-if="filter && !embedded && filter.store" class="filter-info">
        Gefiltert nach {{ filterTitle }} ·
        <a :href="link.list(ctx.projectId, storeName)">Filter aufheben</a>
      </p>
      <input v-if="!embedded" v-model="search" type="search" class="search" placeholder="Suchen …" data-test="list-search">
      <p v-if="rows.length === 0" class="empty">Noch keine Einträge.</p>
      <table v-else class="list">
        <thead><tr><th v-for="c in columns" :key="c">{{ label(c) }}</th></tr></thead>
        <tbody>
          <tr v-for="r in rows" :key="r.id">
            <td v-for="(c, i) in columns" :key="c">
              <a v-if="i === 0" :href="link.item(ctx.projectId, storeName, r.id)">{{ cell(r, c) || '(ohne Namen)' }}</a>
              <a v-else-if="cellLink(r, c)" :href="cellLink(r, c)" class="ref">{{ cell(r, c) }}</a>
              <template v-else>{{ cell(r, c) }}</template>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  `,
};
