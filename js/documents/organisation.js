/**
 * Document „Organisatorisches“ (spec: Kontakt- und Eskalationsliste,
 * Verträge und Laufzeiten, SLAs). Pure function.
 */
import { esc, raw, table, section, chapter, formatDate } from './blocks.js';
import { findingsChapter, assemble, lookups } from './common.js';
import { daysBetween } from '../logic/rules.js';

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

export function buildOrganisationDocument(data, options = {}) {
  const label = options.label ?? ((list, value) => value ?? '');
  const project = data.project?.[0] ?? { name: '' };
  const { name } = lookups(data);
  const chapters = [];

  // 1 Kontakte und Eskalation
  const contacts = [...(data.contact ?? [])];
  const escalation = contacts.filter((c) => c.escalationLevel).sort((a, b) => a.escalationLevel - b.escalationLevel || collator.compare(a.name, b.name));
  chapters.push(chapter('contacts', '1', 'Kontakt- und Eskalationsliste',
    section('Eskalation bei Störungen', table(['Stufe', 'Name', 'Firma', 'Rolle', 'Telefon', 'E-Mail'],
      escalation.map((c) => [c.escalationLevel, c.name, c.company, c.role, c.phone, c.email]), { empty: 'Keine Eskalationsstufen festgelegt.' }))
    + section('Alle Kontakte', table(['Name', 'Firma', 'Rolle', 'Telefon', 'E-Mail', 'Notiz'],
      contacts.sort((a, b) => collator.compare(a.name, b.name)).map((c) => [c.name, c.company, c.role, c.phone, c.email, c.note]), { empty: 'Keine Kontakte erfasst.' }))));

  // 2 Verträge
  const contracts = [...(data.contract ?? [])].sort((a, b) => String(a.endDate || '9999').localeCompare(String(b.endDate || '9999')));
  chapters.push(chapter('contracts', '2', 'Verträge und Laufzeiten', table(['Vertrag', 'Art', 'Partner', 'Beginn', 'Ende', 'Laufzeit / Kündigung', 'Geräte'],
    contracts.map((c) => {
      const days = c.endDate && options.date ? daysBetween(options.date, c.endDate) : null;
      const end = days !== null && days <= 90
        ? raw(`<span class="doc-warn">${esc(formatDate(c.endDate))} (${days < 0 ? 'abgelaufen' : `in ${days} Tagen`})</span>`) : formatDate(c.endDate);
      return [c.name, label('contractKind', c.kind), name(c.contactId), formatDate(c.startDate), end, c.term, (c.deviceIds ?? []).map(name).filter(Boolean).join(', ')];
    }), { className: 'small', empty: 'Keine Verträge erfasst.' })));

  // 3 SLAs
  const slas = [...(data.sla ?? [])].sort((a, b) => collator.compare(name(a.serviceId), name(b.serviceId)));
  chapters.push(chapter('slas', '3', 'Service Level Agreements', table(['Dienst', 'Verfügbarkeit', 'Reaktionszeit', 'Servicezeit'],
    slas.map((s) => [name(s.serviceId), s.availabilityPercent !== null && s.availabilityPercent !== undefined ? `${String(s.availabilityPercent).replace('.', ',')} %` : '', s.responseTime, s.serviceTime]),
    { empty: 'Keine SLAs erfasst.' })));

  chapters.push(findingsChapter(data, data.findingAcceptance, 'organisation', '4', options.date));
  return assemble({ docId: 'organisation', title: 'Organisatorisches', project, scope: 'Alle Standorte', options, chapters });
}
