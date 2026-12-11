/**
 * One form field, rendered according to its definition from
 * js/model/entities.js. Used with v-model.
 *
 * Props: field (definition), modelValue, options (for ref and port
 * fields: [{value, label}]), inputId.
 * Port fields use ComboBox (type to search and choose in one field).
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
    return { value, choiceEntries, onNumber };
  },
  template: `
    <textarea v-if="field.type === 'textarea'" :id="inputId" :name="field.key" v-model="value" rows="3"></textarea>
    <input v-else-if="field.type === 'number'" :id="inputId" :name="field.key" type="number"
      :value="modelValue ?? ''" @input="onNumber" :min="field.min" :max="field.max">
    <input v-else-if="field.type === 'date'" :id="inputId" :name="field.key" type="date" v-model="value">
    <input v-else-if="field.type === 'checkbox'" :id="inputId" :name="field.key" type="checkbox" v-model="value">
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
    <input v-else :id="inputId" :name="field.key" type="text" v-model="value" :placeholder="field.placeholder">
  `,
};
