/**
 * Single input to type and choose ("combobox"): typing filters the
 * options, matching entries appear below the field and are chosen by
 * click or keyboard (↑ ↓ Enter, Esc closes). Used for port fields, where
 * the option list is long.
 *
 * Search: every word typed must occur in the label, so "PF-01 7" finds
 * "Patchfeld PF-01 · 7 (Vorderseite)". Leaving the field without a
 * choice restores the current value. Used with v-model.
 *
 * Props: modelValue (chosen value or null), options [{value, label}],
 * name (input name, also used for data-test), placeholder.
 */
import { ref, computed, watch } from 'vue';

/** Maximum number of suggestions shown at once. */
const LIMIT = 50;

export default {
  name: 'ComboBox',
  props: { modelValue: null, options: Array, name: String, placeholder: String, inputId: String },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const text = ref('');
    const open = ref(false);
    const active = ref(0);

    const selectedLabel = computed(() => (props.options ?? []).find((o) => o.value === props.modelValue)?.label ?? '');
    // Show the label of the chosen entry whenever the value changes from outside.
    watch(selectedLabel, (label) => { text.value = label; }, { immediate: true });

    const matches = computed(() => {
      const typed = text.value.trim().toLowerCase();
      const terms = typed === selectedLabel.value.toLowerCase() ? [] : typed.split(/\s+/).filter(Boolean);
      return (props.options ?? []).filter((o) => terms.every((t) => o.label.toLowerCase().includes(t)));
    });
    const shown = computed(() => matches.value.slice(0, LIMIT));

    function onInput() {
      open.value = true;
      active.value = 0;
    }
    function choose(option) {
      emit('update:modelValue', option.value);
      text.value = option.label;
      open.value = false;
    }
    function clear() {
      emit('update:modelValue', null);
      text.value = '';
      open.value = true;
    }
    function onKey(event) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!open.value) { open.value = true; return; }
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        active.value = Math.max(0, Math.min(shown.value.length - 1, active.value + delta));
      } else if (event.key === 'Enter' && open.value) {
        event.preventDefault(); // do not submit the form while choosing
        if (shown.value[active.value]) choose(shown.value[active.value]);
      } else if (event.key === 'Escape') {
        open.value = false;
        text.value = selectedLabel.value;
      }
    }
    /** Leaving the field: close the list and show the current value again. */
    function onBlur() {
      // delay so that a click on an option is handled first
      setTimeout(() => {
        open.value = false;
        text.value = selectedLabel.value;
      }, 150);
    }

    return { text, open, active, matches, shown, onInput, choose, clear, onKey, onBlur, LIMIT };
  },
  template: `
    <div class="combobox">
      <div class="combobox-input">
        <input :id="inputId" :name="name" type="text" v-model="text" :placeholder="placeholder" autocomplete="off"
          role="combobox" :aria-expanded="open" @input="onInput" @focus="open = true; $event.target.select()" @keydown="onKey" @blur="onBlur"
          :data-test="'combo-' + name">
        <button v-if="modelValue" type="button" class="combobox-clear" @mousedown.prevent="clear" title="Auswahl entfernen">×</button>
      </div>
      <ul v-if="open" class="combobox-list" role="listbox" :data-test="'combo-' + name + '-options'">
        <li v-for="(o, i) in shown" :key="o.value" role="option" :aria-selected="o.value === modelValue"
          :class="{ active: i === active, selected: o.value === modelValue }" @mousedown.prevent="choose(o)" @mouseenter="active = i">{{ o.label }}</li>
        <li v-if="matches.length > LIMIT" class="combobox-more">… {{ matches.length - LIMIT }} weitere – Suche verfeinern</li>
        <li v-if="matches.length === 0" class="combobox-more">Kein passender Eintrag</li>
      </ul>
    </div>
  `,
};
