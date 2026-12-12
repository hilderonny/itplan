/**
 * Page „Suche“ (`#/project/:id/search?q=…`): searches all records of the
 * project (js/model/search.js) and lists the hits grouped by area.
 */
import { ref, computed, watch } from 'vue';
import { searchProject } from '../model/search.js';
import { useProject } from '../model/projectContext.js';
import { route, link } from '../router.js';
import HelpPanel from './HelpPanel.js';

export default {
  name: 'SearchPage',
  components: { HelpPanel },
  setup() {
    const ctx = useProject();
    const term = ref(route.query.q ?? '');
    watch(() => route.query.q, (q) => { term.value = q ?? ''; });
    const results = computed(() => searchProject(ctx.data, term.value));
    const groups = computed(() => {
      const map = new Map();
      for (const r of results.value) {
        if (!map.has(r.group)) map.set(r.group, []);
        map.get(r.group).push(r);
      }
      return [...map.entries()].map(([title, items]) => ({ title, items }));
    });
    return { ctx, term, results, groups, link };
  },
  template: `
    <section data-test="search-page">
      <h1>Suche</h1>
      <HelpPanel help-id="search" />
      <input v-model="term" type="search" class="search wide" placeholder="Suchbegriff, z. B. SRV-01, Seriennummer, Raum oder IP-Adresse" autofocus data-test="search-input">
      <p v-if="term.trim() && !results.length" class="empty">Nichts gefunden.</p>
      <p v-else-if="results.length" class="meta">{{ results.length }} Treffer{{ results.length >= 200 ? ' (die ersten 200)' : '' }}</p>
      <div v-for="g in groups" :key="g.title" class="search-group">
        <h2>{{ g.title }}</h2>
        <ul class="search-results" data-test="search-results">
          <li v-for="r in g.items" :key="r.record.id">
            <span class="search-kind">{{ r.label }}</span>
            <a :href="link.item(ctx.projectId, r.store, r.record.id)">{{ r.title }}</a>
            <small v-if="r.match && r.match.indexOf(r.title) < 0">{{ r.match }}</small>
          </li>
        </ul>
      </div>
    </section>
  `,
};
