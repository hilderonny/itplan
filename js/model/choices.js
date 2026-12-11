/**
 * Reactive cache of the choice lists (Auswahllisten), loaded once at
 * start and reloaded after changes in the choice list editor.
 */
import { reactive } from 'vue';
import { listChoiceLists } from '../data/repository.js';

/** list id → { id, label, entries: [{value, label}] } */
export const choices = reactive({});

/** (Re)loads all choice lists from the database. */
export async function loadChoices() {
  const lists = await listChoiceLists();
  for (const key of Object.keys(choices)) delete choices[key];
  for (const list of lists) choices[list.id] = list;
}

/** German label of a value in a choice list (falls back to the value). */
export function choiceLabel(listId, value) {
  if (value === null || value === undefined || value === '') return '';
  return choices[listId]?.entries.find((e) => e.value === value)?.label ?? value;
}
