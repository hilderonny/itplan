/**
 * UI settings kept in localStorage (never domain data — that belongs in
 * IndexedDB via js/data/repository.js).
 *
 * The exported `settings` object is reactive, so components update
 * automatically when a value changes. Write via the setter functions.
 */
import { reactive } from 'vue';

const PREFIX = 'itplan.';

function read(key, fallback) {
  try {
    const value = localStorage.getItem(PREFIX + key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  localStorage.setItem(PREFIX + key, JSON.stringify(value));
}

/** Reactive view of all UI settings. */
export const settings = reactive({
  /** Id of the project opened last, or null. */
  lastProjectId: read('lastProjectId', null),
  /** ISO time of the last export (any scope), or null. */
  lastExportAt: read('lastExportAt', null),
  /** true: help panels in forms and wizard are hidden (reference stays available). */
  helpHidden: read('helpHidden', false),
  /** projectId → current wizard step (1–5) while the wizard is in use for that project. */
  wizardSteps: read('wizardSteps', {}),
});

export function setHelpHidden(hidden) {
  settings.helpHidden = hidden;
  write('helpHidden', hidden);
}

/** Remembers the wizard step of a project; null ends the wizard for it. */
export function setWizardStep(projectId, step) {
  const steps = { ...settings.wizardSteps };
  if (step) steps[projectId] = step; else delete steps[projectId];
  settings.wizardSteps = steps;
  write('wizardSteps', steps);
}

export function setLastProjectId(id) {
  settings.lastProjectId = id;
  write('lastProjectId', id);
}

export function markExported() {
  settings.lastExportAt = new Date().toISOString();
  write('lastExportAt', settings.lastExportAt);
}
