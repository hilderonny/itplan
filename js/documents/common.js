/**
 * Parts shared by all documents (pure functions, testable in Node):
 *   findingsChapter  – closing chapter with the open findings of one area
 *   assemble         – cover + contents + chapters → { title, chapters, html }
 *   lookups          – byId map and name helper
 *   formatMinutes    – 2880 → "48 h (2 Tage)"
 *   DOCUMENT_LIST / documentVersion – the five documents and their versions
 */
import { esc, chapter, toc, cover, note, formatDate } from './blocks.js';
import { evaluateRules } from '../logic/rules.js';
import { computeProgress, SEVERITIES } from '../logic/progress.js';

/** Map of all records by id plus a name lookup. */
export function lookups(data) {
  const byId = new Map();
  for (const records of Object.values(data)) for (const r of records ?? []) byId.set(r.id, r);
  return { byId, name: (id) => byId.get(id)?.name ?? '' };
}

/**
 * Closing chapter „Offene Befunde“ of a document area (spec: „Ein Vermerk
 * am Dokumentende listet offene Befunde aus der Fortschrittsprüfung“).
 * @param {object} data project data the rules run on
 * @param {object[]} acceptances findingAcceptance records
 * @param {string} area document area id
 * @param {string} number chapter number
 * @param {string} date 'YYYY-MM-DD'
 */
export function findingsChapter(data, acceptances, area, number, date) {
  const progress = computeProgress(evaluateRules(data, { today: date }), acceptances ?? [], []);
  const inArea = progress.findings.filter((f) => f.area === area);
  const open = inArea.filter((f) => !f.accepted).sort((a, b) => SEVERITIES[b.severity].rank - SEVERITIES[a.severity].rank);
  const acceptedCount = inArea.length - open.length;
  return chapter('findings', number, 'Offene Befunde',
    `<p>Ergebnis der Fortschrittsprüfung für diesen Dokumentbereich (Stand ${esc(formatDate(date))}).${acceptedCount ? ` ${acceptedCount} bewusst akzeptierte Befunde sind nicht aufgeführt.` : ''}</p>`
    + note('Offene Befunde', open.map((f) => `${SEVERITIES[f.severity].label}: ${f.text}`)));
}

/** The five documents (id = URL part of the print view, key in project.documentVersions). */
export const DOCUMENT_LIST = [
  { id: 'technical', title: 'Technische Dokumentation' },
  { id: 'operations', title: 'Betriebshandbuch' },
  { id: 'security', title: 'Sicherheit und Notfall' },
  { id: 'organisation', title: 'Organisatorisches' },
  { id: 'acceptance', title: 'Abnahme und Abschluss' },
];

/**
 * Version of one document from the project master data
 * (`project.documentVersions[docId]`). Projects from before stage 7 only
 * have one `documentVersion` for all documents – it is used as fallback.
 */
export function documentVersion(project, docId) {
  return project?.documentVersions?.[docId] || project?.documentVersion || '1.0';
}

/** Builds the complete document: cover, contents and chapters. */
export function assemble({ docId, title, project, scope, options, chapters }) {
  const html = cover({ title, project, scope, version: options.version || documentVersion(project, docId), date: options.date,
    createdBy: options.createdBy, createdAt: options.createdAt })
    + toc(chapters) + chapters.map((c) => c.html).join('\n');
  return { title, chapters, html };
}

/** Minutes as readable duration: 30 → "30 min", 240 → "4 h", 2880 → "48 h (2 Tage)". */
export function formatMinutes(minutes) {
  if (minutes === null || minutes === undefined || minutes === '') return '–';
  const m = Number(minutes);
  if (m < 60) return `${m} min`;
  const h = Math.round((m / 60) * 10) / 10;
  if (m < 1440) return `${String(h).replace('.', ',')} h`;
  const d = Math.round((m / 1440) * 10) / 10;
  return `${String(h).replace('.', ',')} h (${String(d).replace('.', ',')} ${d === 1 ? 'Tag' : 'Tage'})`;
}

/**
 * Services in start order (spec: Startreihenfolge / Wiederanlauf):
 * sorted by startOrder, services without order at the end.
 */
export function servicesInStartOrder(data) {
  return [...(data.service ?? [])].sort((a, b) => (a.startOrder ?? 9999) - (b.startOrder ?? 9999) || String(a.name).localeCompare(String(b.name), 'de'));
}
