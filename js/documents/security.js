/**
 * Document „Sicherheit und Notfall“ (spec: Berechtigungskonzept,
 * Notfallszenarien mit RTO/RPO, Wiederanlauf). Pure function.
 */
import { esc, raw, table, facts, section, chapter } from './blocks.js';
import { findingsChapter, assemble, lookups, formatMinutes, servicesInStartOrder } from './common.js';
import { outageStatus } from '../logic/power.js';

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

export function buildSecurityDocument(data, options = {}) {
  const project = data.project?.[0] ?? { name: '' };
  const { byId, name } = lookups(data);
  const system = (r) => {
    const target = byId.get(r.refId);
    return target ? (r.refType === 'service' ? `${target.name} (${name(target.deviceId)})` : target.name) : '';
  };
  const chapters = [];

  // 1 Berechtigungskonzept
  const permissions = [...(data.permission ?? [])].sort((a, b) => collator.compare(a.role, b.role) || collator.compare(system(a), system(b)));
  chapters.push(chapter('permissions', '1', 'Berechtigungskonzept',
    '<p>Wer mit welchem Konto welche Rechte auf welchen Systemen hat. Zugangsdaten stehen ausschließlich im Passwortsafe; hier ist nur der Ablageort genannt.</p>'
    + table(['Rolle', 'Konto', 'System', 'Umfang', 'Ablage im Passwortsafe'],
      permissions.map((p) => [p.role, p.account, system(p), p.scope, p.vaultLocation]), { empty: 'Keine Berechtigungen erfasst.' })));

  // 2 Notfallszenarien
  const scenarios = [...(data.emergencyScenario ?? [])].sort((a, b) => collator.compare(a.name, b.name));
  chapters.push(chapter('emergency', '2', 'Notfallszenarien', scenarios.map((e, i) => section(e.name,
    facts([
      ['Auslöser', e.trigger],
      ['Betroffene Dienste', (e.serviceIds ?? []).map(name).filter(Boolean).join(', ')],
      ['RTO (max. Ausfallzeit)', formatMinutes(e.rtoMinutes)],
      ['RPO (max. Datenverlust)', formatMinutes(e.rpoMinutes)],
    ])
    + ((e.recoverySteps ?? []).length ? `<h4>Wiederanlauf</h4><ol class="doc-steps">${e.recoverySteps.map((st) => `<li>${esc(st)}</li>`).join('')}</ol>` : ''),
    { pageBreak: i > 0 })).join('') || '<p class="doc-empty">Keine Notfallszenarien erfasst.</p>'));

  // 3 Notfallkontakte
  const contacts = [...(data.contact ?? [])].filter((c) => c.escalationLevel).sort((a, b) => a.escalationLevel - b.escalationLevel || collator.compare(a.name, b.name));
  chapters.push(chapter('contacts', '3', 'Notfallkontakte', table(['Stufe', 'Name', 'Firma', 'Rolle', 'Telefon', 'E-Mail'],
    contacts.map((c) => [c.escalationLevel, c.name, c.company, c.role, c.phone, c.email]), { empty: 'Keine Kontakte mit Eskalationsstufe erfasst.' })));

  // 4 Wiederanlaufreihenfolge
  chapters.push(chapter('startup', '4', 'Wiederanlaufreihenfolge der Dienste', table(['Nr.', 'Dienst', 'Gerät', 'Voraussetzung'],
    servicesInStartOrder(data).map((s) => [s.startOrder ?? '–', s.name, name(s.deviceId), (s.dependsOnIds ?? []).map(name).filter(Boolean).join(', ')]),
    { empty: 'Keine Dienste erfasst.' })));

  // 5 Verhalten bei Stromausfall (from the feeds of the power supplies, stage 9)
  const important = ['server', 'storage', 'switch', 'router', 'firewall', 'ups', 'accessPoint'];
  const statusCell = (device) => {
    const o = outageStatus(device, data, byId);
    return raw(o.status === 'fails' || o.status === 'unknown' ? `<span class="doc-warn">${esc(o.label)}</span>` : esc(o.label));
  };
  const outageDevices = (data.device ?? []).filter((d) => important.includes(d.type) && d.type !== 'ups').sort((a, b) => collator.compare(a.name, b.name));
  chapters.push(chapter('outage', '5', 'Verhalten bei Stromausfall',
    '<p>Abgeleitet aus den Netzteilen der Geräte und der Einspeisung ihrer Steckdosenleisten. Läuft ein Gerät über eine USV, gilt die Überbrückungszeit der USV bei Volllast; danach fällt es aus, wenn kein ausfallsicheres Hausnetz zur Verfügung steht.</p>'
    + section('Dienste', table(['Dienst', 'Gerät', 'Bei Stromausfall'],
      servicesInStartOrder(data).map((s) => [s.name, name(s.deviceId), byId.get(s.deviceId) ? statusCell(byId.get(s.deviceId)) : '']), { empty: 'Keine Dienste erfasst.' }))
    + section('Zentrale Geräte', table(['Gerät', 'Bei Stromausfall'], outageDevices.map((d) => [d.name, statusCell(d)]), { empty: 'Keine Geräte erfasst.' }))));

  chapters.push(findingsChapter(data, data.findingAcceptance, 'security', '6', options.date));
  return assemble({ docId: 'security', title: 'Sicherheit und Notfall', project, scope: 'Alle Standorte', options, chapters });
}
