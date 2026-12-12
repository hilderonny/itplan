/**
 * One form field, rendered according to its definition from
 * js/model/entities.js. Used with v-model.
 *
 * Props: field (definition), modelValue, options (for ref, port, polyRef
 * and refList fields: [{value, label}]), inputId.
 * Port and polyRef fields use ComboBox (type to search and choose).
 * refList: list of chosen records as chips plus a ComboBox to add more.
 * lines: textarea, one entry per line, value is an array of strings.
 * select: fixed options from the definition (`options: [{value, label}]`),
 *   for values the program relies on (e.g. status); configurable values
 *   use `choice` lists instead.
 */
import { computed } from 'vue';
import { choices } from '../model/choices.js';
import ComboBox from './ComboBox.js';

export default {
  name: 'FieldInput',
  components: { ComboBox },
  props: { field: Object, modelValue: null, options: Array, inputId: String },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const value = computed({
      get: () => props.modelValue,
      set: (v) => emit('update:modelValue', v),
    });
    const choiceEntries = computed(() => choices[props.field.list]?.entries ?? []);
    /** Number inputs: empty → null, otherwise a number. */
    function onNumber(event) {
      const text = event.target.value;
      emit('update:modelValue', text === '' ? null : Number(text));
    }
    /** refList: chosen ids and the options still available. */
    const chosen = computed(() => (props.modelValue ?? []).map((id) => (props.options ?? []).find((o) => o.value === id) ?? { value: id, label: '(gelöscht)' }));
    const remaining = computed(() => (props.options ?? []).filter((o) => !(props.modelValue ?? []).includes(o.value)));
    function addItem(id) {
      if (id) emit('update:modelValue', [...(props.modelValue ?? []), id]);
    }
    function removeItem(id) {
      emit('update:modelValue', (props.modelValue ?? []).filter((x) => x !== id));
    }
    /** lines: array ↔ text with one entry per line. */
    const linesText = computed(() => (props.modelValue ?? []).join('\n'));
    function onLines(event) {
      emit('update:modelValue', event.target.value.split('\n').map((l) => l.trim()).filter(Boolean));
    }
    return { value, choiceEntries, onNumber, chosen, remaining, addItem, removeItem, linesText, onLines };
  },
  template: `
    <textarea v-if="field.type === 'textarea'" :id="inputId" :name="field.key" v-model="value" rows="3"></textarea>
    <input v-else-if="field.type === 'number'" :id="inputId" :name="field.key" type="number"
      :value="modelValue ?? ''" @input="onNumber" :min="field.min" :max="field.max">
    <input v-else-if="field.type === 'date'" :id="inputId" :name="field.key" type="date" v-model="value">
    <input v-else-if="field.type === 'checkbox'" :id="inputId" :name="field.key" type="checkbox" v-model="value">
    <select v-else-if="field.type === 'select'" :id="inputId" :name="field.key" v-model="value">
      <option v-for="o in field.options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
    <select v-else-if="field.type === 'choice'" :id="inputId" :name="field.key" v-model="value">
      <option :value="''">– bitte wählen –</option>
      <option v-for="e in choiceEntries" :key="e.value" :value="e.value">{{ e.label }}</option>
      <option v-if="value && !choiceEntries.some(e => e.value === value)" :value="value">{{ value }}</option>
    </select>
    <select v-else-if="field.type === 'ref'" :id="inputId" :name="field.key" v-model="value">
      <option :value="null">– keine Angabe –</option>
      <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
    <ComboBox v-else-if="field.type === 'port'" :input-id="inputId" :name="field.key" v-model="value" :options="options"
      placeholder="Tippen zum Suchen, z. B. PF-01 7 oder D-101" />
    <ComboBox v-else-if="field.type === 'polyRef'" :input-id="inputId" :name="field.key" v-model="value" :options="options"
      :placeholder="field.placeholder ?? 'Tippen zum Suchen'" />
    <div v-else-if="field.type === 'refList'" class="ref-list" :data-test="'reflist-' + field.key">
      <span v-for="c in chosen" :key="c.value" class="chip">{{ c.label }}
        <button type="button" @click="removeItem(c.value)" title="Entfernen">×</button></span>
      <ComboBox :name="field.key" :model-value="null" @update:model-value="addItem" :options="remaining"
        :placeholder="field.placeholder ?? 'Hinzufügen …'" />
    </div>
    <textarea v-else-if="field.type === 'lines'" :id="inputId" :name="field.key" :value="linesText" @change="onLines" rows="5"
      :placeholder="field.placeholder ?? 'Ein Eintrag pro Zeile'"></textarea>
    <input v-else :id="inputId" :name="field.key" type="text" v-model="value" :placeholder="field.placeholder">
  `,
};
