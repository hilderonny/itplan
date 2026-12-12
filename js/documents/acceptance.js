/**
 * Document „Abnahme und Abschluss“ (spec: Testprotokolle, offene Punkte,
 * Übergabeprotokoll mit Unterschriftsfeldern). Pure function.
 */
import { esc, raw, table, facts, section, chapter, formatDate } from './blocks.js';
import { findingsChapter, assemble, lookups } from './common.js';
import { evaluateRules } from '../logic/rules.js';
import { computeProgress, AREAS, TASK_STATUS } from '../logic/progress.js';
import { TEST_RESULTS, OPEN_ITEM_STATUS } from '../data/schema.js';
import { titleOfRecord } from './titles.js';

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
const LIGHT = { red: 'rot', yellow: 'gelb', green: 'grün', none: '–' };
/** Documents handed over together with this protocol. */
const DOCUMENT_TITLES = ['Technische Dokumentation', 'Betriebshandbuch', 'Sicherheit und Notfall', 'Organisatorisches', 'Abnahme und Abschluss'];

export function buildAcceptanceDocument(data, options = {}) {
  const label = options.label ?? ((list, value) => value ?? '');
  const project = data.project?.[0] ?? { name: '' };
  const { byId, name } = lookups(data);
  const refText = (r) => (r.refId ? titleOfRecord(r.refType, byId.get(r.refId), byId) : '');
  const resultLabel = (v) => TEST_RESULTS.find((x) => x.value === v)?.label ?? v ?? '';
  const statusLabel = (v) => OPEN_ITEM_STATUS.find((x) => x.value === v)?.label ?? v ?? '';
  const chapters = [];

  // 1 Testprotokolle
  const tests = [...(data.acceptanceTest ?? [])].sort((a, b) => String(a.date).localeCompare(String(b.date)) || collator.compare(a.name, b.name));
  const counts = TEST_RESULTS.map((r) => `${tests.filter((t) => t.result === r.value).length} ${r.label}`).join(', ');
  chapters.push(chapter('tests', '1', 'Testprotokolle',
    (tests.length ? `<p>${tests.length} Tests: ${esc(counts)}.</p>` : '')
    + table(['Datum', 'Test', 'Art', 'Bezug', 'Ergebnis', 'Nachweis', 'Bemerkung'], tests.map((t) => [
      formatDate(t.date), t.name, label('testKind', t.kind), refText(t),
      raw(t.result === 'passed' ? esc(resultLabel(t.result)) : `<span class="doc-warn">${esc(resultLabel(t.result))}</span>`),
      t.evidence, t.note,
    ]), { className: 'small', empty: 'Keine Tests dokumentiert.' })));

  // 2 Offene Punkte
  const items = [...(data.openItem ?? [])].sort((a, b) => String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999')));
  const openItems = items.filter((i) => i.status !== 'done');
  const doneItems = items.filter((i) => i.status === 'done');
  const itemRow = (i) => [i.description, refText(i), name(i.responsibleContactId) || raw('<span class="doc-warn">fehlt</span>'),
    raw(i.status !== 'done' && i.dueDate && options.date && i.dueDate < options.date
      ? `<span class="doc-warn">${esc(formatDate(i.dueDate))} (überfällig)</span>` : esc(formatDate(i.dueDate))),
    statusLabel(i.status)];
  chapters.push(chapter('openitems', '2', 'Offene Punkte',
    table(['Beschreibung', 'Betrifft', 'Verantwortlich', 'Fällig', 'Status'], openItems.map(itemRow), { empty: 'Keine offenen Punkte.' })
    + (doneItems.length ? section('Erledigte Punkte', table(['Beschreibung', 'Betrifft', 'Verantwortlich', 'Fällig', 'Status'], doneItems.map(itemRow), { className: 'small' })) : '')));

  // 3 Abschlussaufgaben und Fortschritt
  const progress = computeProgress(evaluateRules(data, { today: options.date }), data.findingAcceptance ?? [], data.task ?? []);
  const taskRows = AREAS.flatMap((a) => (data.task ?? []).filter((t) => t.area === a.id).map((t) => [
    a.label, t.description, TASK_STATUS.find((s) => s.value === t.status)?.label ?? t.status, formatDate(t.doneAt)]));
  chapters.push(chapter('status', '3', 'Abschlussaufgaben und Fortschritt',
    section('Fortschritt je Dokumentbereich', table(['Bereich', 'Fortschritt', 'Ampel', 'Fehler', 'Warnungen', 'Aufgaben'],
      progress.areas.map((a) => [a.label, a.percent === null ? '–' : `${a.percent} %`, LIGHT[a.light], a.errors, a.warnings, a.tasksTotal ? `${a.tasksDone}/${a.tasksTotal}` : '–'])))
    + section('Checkliste', table(['Bereich', 'Aufgabe', 'Status', 'Erledigt am'], taskRows, { className: 'small', empty: 'Keine Aufgaben.' }))));

  // 4 Übergabeprotokoll
  const version = options.version || project.documentVersion || '1.0';
  const signature = (role) => `<div class="doc-sign"><p class="doc-sign-role">${esc(role)}</p>
<div class="doc-sign-line"></div><p>Name</p><div class="doc-sign-line"></div><p>Ort, Datum</p><div class="doc-sign-line"></div><p>Unterschrift</p></div>`;
  chapters.push(chapter('protocol', '4', 'Übergabeprotokoll',
    facts([['Projekt', project.name], ['Auftraggeber', project.headerText], ['Projektzeitraum', `${formatDate(project.startDate) || '…'} – ${formatDate(project.endDate) || '…'}`]])
    + `<p>Die IT-Infrastruktur des oben genannten Projekts wird mit diesem Protokoll an den Betrieb übergeben. Übergeben werden die folgenden Dokumente in der Version ${esc(version)} (Stand ${esc(formatDate(options.date))}):</p>`
    + `<ul>${DOCUMENT_TITLES.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`
    + `<p>Abnahmetests: ${esc(tests.length ? counts : 'keine dokumentiert')}. Offene Punkte bei Übergabe: ${openItems.length}${openItems.length ? ' (siehe Kapitel 2); sie werden von den genannten Verantwortlichen bis zum jeweiligen Fälligkeitsdatum erledigt' : ''}. Gesamtfortschritt: ${progress.total.percent ?? '–'} %.</p>`
    + '<p>Mit der Unterschrift bestätigen beide Seiten die Übergabe im beschriebenen Zustand.</p>'
    + `<div class="doc-signatures">${signature('Übergebend (Projekt)')}${signature('Übernehmend (Betrieb)')}</div>`
    + '<p class="doc-muted">Bemerkungen:</p><div class="doc-sign-line"></div><div class="doc-sign-line"></div>'));

  chapters.push(findingsChapter(data, data.findingAcceptance, 'acceptance', '5', options.date));
  return assemble({ title: 'Abnahme und Abschluss', project, scope: 'Alle Standorte', options, chapters });
}
