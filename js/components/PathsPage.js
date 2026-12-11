/**
 * Page „Pfade“ (`#/project/:id/paths`): quick search for an outlet,
 * patch panel, device or port and the traced paths through it.
 *
 * URL query: `?port=<portId>` shows one path, `?object=<id>` all paths
 * of a device / patch panel / outlet, `?q=` keeps the search text.
 */
import { ref, computed, watch } from 'vue';
import { buildCablingIndex, tracePath, portLabel } from '../logic/pathTrace.js';
import { useProject } from '../model/projectContext.js';
import { route, navigate, link } from '../router.js';
import PathView from './PathView.js';
import HelpPanel from './HelpPanel.js';

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
const OWNER_LABEL = { device: 'Gerät', patchPanel: 'Patchfeld', outlet: 'Dose' };
const RESULT_LIMIT = 30;

export default {
  name: 'PathsPage',
  components: { PathView, HelpPanel },
  setup() {
    const ctx = useProject();
    const search = ref(route.query.q ?? '');
    watch(() => route.query.q, (q) => { if (q !== undefined) search.value = q; });

    const index = computed(() => buildCablingIndex(ctx.data));

    /** Search results: objects by name, ports by "<owner> <port>". */
    const results = computed(() => {
      const term = search.value.trim().toLowerCase();
      if (!term) return [];
      const found = [];
      for (const [id, owner] of index.value.owners) {
        if ((owner.record.name ?? '').toLowerCase().includes(term)) {
          found.push({ key: id, label: `${OWNER_LABEL[owner.store]} ${owner.record.name}`, href: link.paths(ctx.projectId, { object: id, q: search.value }) });
        }
      }
      for (const port of index.value.ports.values()) {
        const owner = index.value.owners.get(port.ownerId);
        const text = `${owner?.record.name ?? ''} ${port.number || port.connector || ''}`.toLowerCase();
        if (term.includes(' ') && text.includes(term)) {
          found.push({ key: port.id, label: `${owner?.record.name} · ${portLabel(port)}`, href: link.paths(ctx.projectId, { port: port.id, q: search.value }) });
        }
      }
      return found.sort((a, b) => collator.compare(a.label, b.label)).slice(0, RESULT_LIMIT);
    });

    /** Paths to show for the current selection. */
    const selection = computed(() => {
      if (route.query.port) {
        const path = tracePath(index.value, route.query.port);
        const port = index.value.ports.get(route.query.port);
        const owner = port && index.value.owners.get(port.ownerId);
        return path ? { title: `${OWNER_LABEL[owner?.store] ?? ''} ${owner?.record.name ?? ''} · ${portLabel(port)}`, paths: [{ key: port.id, label: '', path }], unconnected: [] } : null;
      }
      if (route.query.object) {
        const owner = index.value.owners.get(route.query.object);
        if (!owner) return null;
        const ports = [...index.value.ports.values()].filter((p) => p.ownerId === owner.record.id);
        if (owner.store === 'device') {
          const sorted = ports.sort((a, b) => collator.compare(a.number ?? '', b.number ?? ''));
          return {
            title: `${OWNER_LABEL.device} ${owner.record.name}`,
            paths: sorted.filter((p) => index.value.cableByPort.has(p.id))
              .map((p) => ({ key: p.id, label: `Port ${portLabel(p)}`, path: tracePath(index.value, p.id) })),
            unconnected: sorted.filter((p) => !index.value.cableByPort.has(p.id)).map((p) => portLabel(p)),
          };
        }
        // passive: one path per connector (front port)
        const fronts = ports.filter((p) => p.side !== 'back').sort((a, b) => collator.compare(a.connector ?? '', b.connector ?? ''));
        return {
          title: `${OWNER_LABEL[owner.store]} ${owner.record.name}`,
          paths: fronts.map((p) => ({ key: p.id, label: `Anschluss ${p.connector}`, path: tracePath(index.value, p.id) })),
          unconnected: [],
        };
      }
      return null;
    });

    function submit() {
      if (results.value.length === 1) navigate(results.value[0].href);
    }

    return { search, results, selection, submit };
  },
  template: `
    <section data-test="paths-page">
      <h1>Pfade</h1>
      <p class="meta">Dose, Patchfeld oder Gerät suchen; für einen einzelnen Port Gerät und Port eingeben, z. B. „SW-ACC-01 Gi1/0/12“.</p>
      <HelpPanel help-id="path-tracing" />
      <form @submit.prevent="submit">
        <input v-model="search" type="search" class="search" placeholder="z. B. D-101 oder SW-ACC-01 Gi1/0/1" data-test="path-search" autofocus>
      </form>
      <ul v-if="results.length" class="result-list" data-test="path-results">
        <li v-for="r in results" :key="r.key"><a :href="r.href">{{ r.label }}</a></li>
      </ul>
      <p v-else-if="search.trim()" class="empty">Nichts gefunden.</p>
      <template v-if="selection">
        <h2>{{ selection.title }}</h2>
        <p v-if="selection.paths.length === 0" class="empty">Keine verbundenen Ports.</p>
        <div class="paths">
          <div v-for="p in selection.paths" :key="p.key" class="path-block">
            <h3 v-if="p.label">{{ p.label }}</h3>
            <PathView :path="p.path" />
          </div>
        </div>
        <p v-if="selection.unconnected.length" class="meta">Nicht verbunden: {{ selection.unconnected.join(', ') }}</p>
      </template>
    </section>
  `,
};
