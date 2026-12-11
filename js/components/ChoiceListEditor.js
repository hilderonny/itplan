/**
 * Page `#/lists`: maintain the choice lists (Auswahllisten) such as
 * device types or room types. Lists are global (all projects).
 *
 * Rules: labels can be changed at any time (records store the value,
 * not the label). New entries get a value derived from the label.
 * Entries that are used by any record cannot be deleted.
 */
import { ref, computed } from 'vue';
import * as repo from '../data/repository.js';
import { ENTITIES, CHOICE_LIST_LABELS } from '../model/entities.js';
import { choices, loadChoices } from '../model/choices.js';
import HelpPanel from './HelpPanel.js';

/** Makes a value key from a label: "Access Point" → "accessPoint". */
function toValue(label) {
  const words = label.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .split(/[^a-z0-9]+/).filter(Boolean);
  return words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w)).join('') || 'eintrag';
}

export default {
  name: 'ChoiceListEditor',
  components: { HelpPanel },
  setup() {
    const selectedId = ref('deviceType');
    const newLabel = ref('');
    const message = ref('');
    const usage = ref({});

    const lists = computed(() => Object.values(choices)
      .map((l) => ({ ...l, title: l.label ?? CHOICE_LIST_LABELS[l.id] ?? l.id }))
      .sort((a, b) => a.title.localeCompare(b.title, 'de')));
    const selected = computed(() => choices[selectedId.value]);

    /** Counts how often each value of each list is used (all projects). */
    async function countUsage() {
      const data = await repo.loadAllData();
      const counts = {};
      for (const [store, def] of Object.entries(ENTITIES)) {
        for (const f of def.fields.filter((x) => x.type === 'choice')) {
          for (const r of data[store] ?? []) {
            if (!r[f.key]) continue;
            const key = `${f.list}:${r[f.key]}`;
            counts[key] = (counts[key] ?? 0) + 1;
          }
        }
      }
      usage.value = counts;
    }
    countUsage();

    async function store(list) {
      await repo.saveChoiceList(list);
      await loadChoices();
      await countUsage();
    }

    async function add() {
      const label = newLabel.value.trim();
      if (!label) return;
      const list = JSON.parse(JSON.stringify(selected.value));
      let value = toValue(label);
      while (list.entries.some((e) => e.value === value)) value += '2';
      list.entries.push({ value, label });
      await store(list);
      newLabel.value = '';
      message.value = `„${label}“ hinzugefügt.`;
    }

    async function rename(index, label) {
      const list = JSON.parse(JSON.stringify(selected.value));
      if (!label.trim()) return;
      list.entries[index].label = label.trim();
      await store(list);
      message.value = 'Gespeichert.';
    }

    async function removeEntry(index) {
      const list = JSON.parse(JSON.stringify(selected.value));
      list.entries.splice(index, 1);
      await store(list);
      message.value = 'Eintrag entfernt.';
    }

    async function move(index, delta) {
      const list = JSON.parse(JSON.stringify(selected.value));
      const [entry] = list.entries.splice(index, 1);
      list.entries.splice(index + delta, 0, entry);
      await store(list);
    }

    return { lists, selectedId, selected, newLabel, message, usage, add, rename, removeEntry, move };
  },
  template: `
    <section data-test="choice-lists">
      <h1>Auswahllisten</h1>
      <p>Hier legst du fest, welche Werte in Auswahlfeldern angeboten werden, z. B. Gerätetypen oder Kabelfarben.
        Die Listen gelten für alle Projekte. Umbenennen ist jederzeit möglich; verwendete Einträge können nicht gelöscht werden.</p>
      <HelpPanel help-id="choice-lists" />
      <label class="inline">Liste
        <select v-model="selectedId" @change="message = ''" data-test="choice-list-select">
          <option v-for="l in lists" :key="l.id" :value="l.id">{{ l.title }}</option>
        </select>
      </label>
      <p v-if="message" class="message ok">{{ message }}</p>
      <table v-if="selected" class="list">
        <thead><tr><th>Bezeichnung</th><th>Verwendet</th><th></th></tr></thead>
        <tbody>
          <tr v-for="(e, i) in selected.entries" :key="e.value">
            <td><input :value="e.label" @change="rename(i, $event.target.value)" class="inline-input"></td>
            <td>{{ usage[selectedId + ':' + e.value] ?? 0 }}×</td>
            <td class="actions">
              <button type="button" :disabled="i === 0" @click="move(i, -1)" title="Nach oben">↑</button>
              <button type="button" :disabled="i === selected.entries.length - 1" @click="move(i, 1)" title="Nach unten">↓</button>
              <button type="button" class="danger" :disabled="(usage[selectedId + ':' + e.value] ?? 0) > 0" @click="removeEntry(i)">Entfernen</button>
            </td>
          </tr>
        </tbody>
      </table>
      <form class="add-row" @submit.prevent="add">
        <input v-model="newLabel" placeholder="Neuer Eintrag" data-test="choice-new">
        <button type="submit" class="primary">Hinzufügen</button>
      </form>
    </section>
  `,
};
