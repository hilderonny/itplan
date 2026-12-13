/**
 * Collapsible context help shown in forms and lists.
 * Hidden completely when the user switched help off (settings.helpHidden).
 * Props: helpId (id of a page in js/help/), templateStore (optional: the
 * store of the form the panel is shown in). If the help page has sample
 * values for that store (`templates`), a button „Beispiel als Vorlage
 * übernehmen“ is shown; it emits `apply-template` with the values and the
 * form fills its empty fields with them.
 */
import { computed } from 'vue';
import { getHelp } from '../help/index.js';
import { settings, setHelpHidden } from '../settings.js';
import HelpContent from './HelpContent.js';

export default {
  name: 'HelpPanel',
  components: { HelpContent },
  props: { helpId: String, templateStore: String },
  emits: ['apply-template'],
  setup(props) {
    const page = computed(() => getHelp(props.helpId));
    const template = computed(() => (props.templateStore ? page.value?.templates?.[props.templateStore] : null));
    return { page, template, settings, setHelpHidden };
  },
  template: `
    <details v-if="page && !settings.helpHidden" class="help-panel" data-test="help-panel">
      <summary>Hilfe: {{ page.title }}
        <button v-if="template" type="button" class="link-button template-button" @click.prevent.stop="$emit('apply-template', template)"
          title="Leere Felder mit den Werten aus dem Beispiel vorbelegen" data-test="apply-template">Beispiel als Vorlage übernehmen</button>
      </summary>
      <HelpContent :page="page" />
      <p class="help-actions">
        <a :href="'#/help/' + page.id">Im Nachschlagewerk öffnen</a> ·
        <button type="button" class="link-button" @click="setHelpHidden(true)">Hilfe ausblenden</button>
      </p>
    </details>
  `,
};
