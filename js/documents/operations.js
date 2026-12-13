/**
 * Document „Betriebshandbuch“ (spec: Dienste, Startreihenfolge,
 * Backup-Konzept, Monitoring, Runbooks). Pure function, stores nothing.
 */
import { esc, raw, table, facts, section, chapter, formatDate } from './blocks.js';
import { findingsChapter, assemble, lookups, servicesInStartOrder } from './common.js';
import { dependencyGraphSvg } from './dependencyGraph.js';
import { daysBetween } from '../logic/rules.js';
import { outageStatus } from '../logic/power.js';

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

/**
 * @param {object} data project data
 * @param {{version?: string, date?: string, label?: Function}} [options]
 */
export function buildOperationsManual(data, options = {}) {
  const project = data.project?.[0] ?? { name: '' };
  const { byId, name } = lookups(data);
  const subject = (r) => {
    const target = byId.get(r.refId);
    if (!target) return '';
    return r.refType === 'service' ? `${target.name} (${name(target.deviceId)})` : target.name;
  };
  const services = servicesInStartOrder(data);
  const chapters = [];

  // 1 Dienste
  chapters.push(chapter('services', '1', 'Dienste', table(['Dienst', 'Gerät', 'Beschreibung', 'Hängt ab von', 'SLA'],
    [...services].sort((a, b) => collator.compare(a.name, b.name)).map((s) => {
      const sla = (data.sla ?? []).find((x) => x.serviceId === s.id);
      return [s.name, name(s.deviceId), s.description, (s.dependsOnIds ?? []).map(name).filter(Boolean).join(', '),
        sla ? [sla.availabilityPercent ? `${String(sla.availabilityPercent).replace('.', ',')} %` : '', sla.responseTime].filter(Boolean).join(', ') : ''];
    }), { empty: 'Keine Dienste erfasst.' })
    + (services.length ? section('Abhängigkeiten', `<p class="doc-muted">Pfeile zeigen auf die Dienste, die zuerst laufen müssen.</p><div class="doc-graph">${dependencyGraphSvg(services, (s) => name(s.deviceId))}</div>`) : '')));

  // 2 Startreihenfolge
  chapters.push(chapter('startup', '2', 'Startreihenfolge und Wiederanlauf',
    '<p>Nach einem Komplettausfall werden die Dienste in dieser Reihenfolge gestartet und geprüft. Die letzte Spalte zeigt, ob der Dienst einen Stromausfall übersteht (aus Netzteilen und Einspeisung).</p>'
    + table(['Nr.', 'Dienst', 'Gerät', 'Voraussetzung', 'Bei Stromausfall'], services.map((s) => [s.startOrder ?? '–', s.name, name(s.deviceId),
      (s.dependsOnIds ?? []).map(name).filter(Boolean).join(', '), byId.get(s.deviceId) ? outageStatus(byId.get(s.deviceId), data, byId).label : '']), { empty: 'Keine Dienste erfasst.' })));

  // 3 Backup-Konzept
  const backups = [...(data.backupJob ?? [])].sort((a, b) => collator.compare(subject(a), subject(b)));
  chapters.push(chapter('backup', '3', 'Backup-Konzept', table(['Sichert', 'Ziel', 'Zeitplan', 'Aufbewahrung', 'Letzter Restore-Test'],
    backups.map((b) => {
      const old = !b.lastRestoreTest || (options.date && daysBetween(b.lastRestoreTest, options.date) > 365);
      return [subject(b), b.target, b.schedule, b.retention,
        raw(old ? `<span class="doc-warn">${esc(b.lastRestoreTest ? `${formatDate(b.lastRestoreTest)} (älter als 12 Monate)` : 'nicht getestet')}</span>` : esc(formatDate(b.lastRestoreTest)))];
    }), { empty: 'Keine Backup-Jobs erfasst.' })));

  // 4 Monitoring
  const checks = [...(data.monitoringCheck ?? [])].sort((a, b) => collator.compare(subject(a), subject(b)));
  chapters.push(chapter('monitoring', '4', 'Monitoring', table(['Für', 'Prüfung', 'Schwellwert', 'Alarmweg'],
    checks.map((m) => [subject(m), m.subject, m.threshold, m.alertPath]), { empty: 'Keine Monitoring-Checks erfasst.' })));

  // 5 Runbooks
  const runbooks = [...(data.runbook ?? [])].sort((a, b) => collator.compare(a.title, b.title));
  chapters.push(chapter('runbooks', '5', 'Runbooks', runbooks.map((r) => section(r.title,
    facts([['Anlass', r.occasion], ['Bezug', subject(r)]])
    + ((r.steps ?? []).length ? `<ol class="doc-steps">${r.steps.map((st) => `<li>${esc(st)}</li>`).join('')}</ol>` : '<p class="doc-empty">Keine Schritte.</p>')))
    .join('') || '<p class="doc-empty">Keine Runbooks erfasst.</p>'));

  chapters.push(findingsChapter(data, data.findingAcceptance, 'operations', '6', options.date));
  return assemble({ docId: 'operations', title: 'Betriebshandbuch', project, scope: 'Alle Standorte', options, chapters });
}
