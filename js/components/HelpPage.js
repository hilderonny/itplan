/**
 * Reference („Nachschlagewerk“): `#/help` shows the table of contents,
 * full-text search and the switch for context help; `#/help/:pageId`
 * shows one page (or the glossary).
 */
import { ref, computed } from 'vue';
import { CHAPTERS, GLOSSARY, getHelp, searchHelp } from '../help/index.js';
import { settings, setHelpHidden } from '../settings.js';
import { route } from '../router.js';
import HelpContent from './HelpContent.js';

export default {
  name: 'HelpPage',
  components: { HelpContent },
  setup() {
    const search = ref('');
    const page = computed(() => (route.params.pageId ? getHelp(route.params.pageId) : null));
    const results = computed(() => searchHelp(search.value));
    return { CHAPTERS, GLOSSARY, route, page, search, results, settings, setHelpHidden };
  },
  template: `
    <section class="help-page" data-test="help-page">
      <nav class="breadcrumb"><a href="#/help">Nachschlagewerk</a><template v-if="page"> › {{ page.title }}</template></nav>

      <template v-if="route.params.pageId && !page"><p>Hilfeseite nicht gefunden.</p></template>

      <template v-else-if="page && page.terms">
        <h1>{{ page.title }}</h1>
        <dl class="glossary">
          <template v-for="t in page.terms" :key="t.term"><dt>{{ t.term }}</dt><dd>{{ t.text }}</dd></template>
        </dl>
      </template>

      <template v-else-if="page">
        <h1>{{ page.title }}</h1>
        <HelpContent :page="page" />
      </template>

      <template v-else>
        <h1>Nachschlagewerk</h1>
        <p>Erklärungen zu allen Bereichen: wozu sie dienen, wann sie nötig sind und wie ein guter Inhalt aussieht.</p>
        <input v-model="search" type="search" class="search" placeholder="Volltextsuche, z. B. VLAN" data-test="help-search">
        <ul v-if="search.trim().length >= 2" class="search-results" data-test="help-results">
          <li v-for="r in results" :key="r.title"><a :href="'#/help/' + r.id">{{ r.title }}</a><br><small>{{ r.snippet }}</small></li>
          <li v-if="results.length === 0" class="empty">Nichts gefunden.</li>
        </ul>
        <div class="toc">
          <div v-for="c in CHAPTERS" :key="c.title">
            <h2>{{ c.title }}</h2>
            <ul><li v-for="p in c.pages" :key="p.id"><a :href="'#/help/' + p.id">{{ p.title }}</a></li></ul>
          </div>
          <div><h2>Begriffe</h2><ul><li><a :href="'#/help/' + GLOSSARY.id">{{ GLOSSARY.title }}</a></li></ul></div>
        </div>
        <label class="checkbox-line">
          <input type="checkbox" :checked="!settings.helpHidden" @change="setHelpHidden(!$event.target.checked)" data-test="help-toggle">
          Hilfe in Formularen und im Assistenten anzeigen
        </label>
      </template>
    </section>
  `,
};
