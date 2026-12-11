/**
 * Collapsible context help shown in forms, lists and wizard steps.
 * Hidden completely when the user switched help off (settings.helpHidden).
 * Props: helpId (id of a page in js/help/).
 */
import { computed } from 'vue';
import { getHelp } from '../help/index.js';
import { settings, setHelpHidden } from '../settings.js';
import HelpContent from './HelpContent.js';

export default {
  name: 'HelpPanel',
  components: { HelpContent },
  props: { helpId: String },
  setup(props) {
    const page = computed(() => getHelp(props.helpId));
    return { page, settings, setHelpHidden };
  },
  template: `
    <details v-if="page && !settings.helpHidden" class="help-panel" data-test="help-panel">
      <summary>Hilfe: {{ page.title }}</summary>
      <HelpContent :page="page" />
      <p class="help-actions">
        <a :href="'#/help/' + page.id">Im Nachschlagewerk öffnen</a> ·
        <button type="button" class="link-button" @click="setHelpHidden(true)">Hilfe ausblenden</button>
      </p>
    </details>
  `,
};
