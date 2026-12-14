/**
 * UI settings kept in localStorage (never domain data — that belongs in
 * the server database via js/data/repository.js).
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
  /** true: help panels in forms and lists are hidden (reference stays available). */
  helpHidden: read('helpHidden', false),
  /** Titles of the collapsed sections of the project navigation. */
  navCollapsed: read('navCollapsed', []),
});

/** Opens or closes a section of the project navigation (kept for all projects). */
export function toggleNavSection(title) {
  const collapsed = new Set(settings.navCollapsed);
  if (collapsed.has(title)) collapsed.delete(title); else collapsed.add(title);
  settings.navCollapsed = [...collapsed];
  write('navCollapsed', settings.navCollapsed);
}

export function setHelpHidden(hidden) {
  settings.helpHidden = hidden;
  write('helpHidden', hidden);
}


export function setLastProjectId(id) {
  settings.lastProjectId = id;
  write('lastProjectId', id);
}

export function markExported() {
  settings.lastExportAt = new Date().toISOString();
  write('lastExportAt', settings.lastExportAt);
}
