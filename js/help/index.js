/**
 * Help system: registry of all help pages (static app content, versioned
 * with the app — never stored in the database).
 *
 * Every help page is a module in js/help/pages/ with the structure from
 * the spec („Aufbau einer Hilfeseite“):
 *   { id, title,
 *     what,     // Worum geht es?            (text)
 *     when,     // Wann brauche ich das?      (list of texts)
 *     content,  // Was gehört hinein?         (checklist, list of texts)
 *     naming,   // Benennung und Abkürzungen  (optional list: prefixes, norms)
 *     example,  // Beispiel                   (HTML string, trusted app content)
 *     mistakes, // Häufige Fehler             (list of texts)
 *     further } // Weiterführend: Normen etc. (list of texts)
 * Entities and pages refer to a page by its `id`
 * (`helpId`). To add a page: create the module and add it to CHAPTERS below.
 */
import project from './pages/project.js';
import sitesRooms from './pages/sites-rooms.js';
import racks from './pages/racks.js';
import devices from './pages/devices.js';
import ports from './pages/ports.js';
import patchPanels from './pages/patch-panels.js';
import outlets from './pages/outlets.js';
import cabling from './pages/cabling.js';
import pathTracing from './pages/path-tracing.js';
import networks from './pages/networks.js';
import ipAddresses from './pages/ip-addresses.js';
import choiceLists from './pages/choice-lists.js';
import technicalDocumentation from './pages/technical-documentation.js';
import progress from './pages/progress.js';
import services from './pages/services.js';
import backups from './pages/backups.js';
import monitoring from './pages/monitoring.js';
import runbooks from './pages/runbooks.js';
import permissions from './pages/permissions.js';
import emergency from './pages/emergency.js';
import contacts from './pages/contacts.js';
import contracts from './pages/contracts.js';
import documents from './pages/documents.js';
import acceptanceTests from './pages/acceptance-tests.js';
import openItems from './pages/open-items.js';
import search from './pages/search.js';
import wlan from './pages/wlan.js';
import vpn from './pages/vpn.js';
import dataExport from './pages/data-export.js';
import power from './pages/power.js';
import naming from './pages/naming.js';
import users from './pages/users.js';
import glossary from './glossary.js';

/** Table of contents: chapters with their pages, in reading order. */
export const CHAPTERS = [
  { title: 'Grundlagen', pages: [project, naming, progress, search, choiceLists, users] },
  { title: 'Räumlichkeiten und Hardware', pages: [sitesRooms, racks, devices, ports, power] },
  { title: 'Verkabelung', pages: [patchPanels, outlets, cabling, pathTracing] },
  { title: 'Netze', pages: [networks, ipAddresses, wlan, vpn] },
  { title: 'Betrieb', pages: [services, backups, monitoring, runbooks] },
  { title: 'Sicherheit und Notfall', pages: [permissions, emergency] },
  { title: 'Organisation', pages: [contacts, contracts] },
  { title: 'Abnahme', pages: [acceptanceTests, openItems] },
  { title: 'Dokumente', pages: [technicalDocumentation, documents, dataExport] },
];

/** All structured help pages (without the glossary). */
export const PAGES = CHAPTERS.flatMap((c) => c.pages);

export { glossary as GLOSSARY };

/** Returns the help page with this id (or the glossary), or undefined. */
export function getHelp(id) {
  if (id === glossary.id) return glossary;
  return PAGES.find((p) => p.id === id);
}

/** Plain text of a page, used for the full-text search. */
function pageText(page) {
  const parts = [page.title, page.what, ...(page.when ?? []), ...(page.content ?? []), ...(page.naming ?? []), page.example ?? '',
    ...(page.mistakes ?? []), ...(page.further ?? [])];
  return parts.join(' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}

/**
 * Full-text search over all help pages and glossary terms.
 * @param {string} term
 * @returns {{id: string, title: string, snippet: string}[]}
 */
export function searchHelp(term) {
  const needle = term.trim().toLowerCase();
  if (needle.length < 2) return [];
  const results = [];
  for (const page of PAGES) {
    const text = pageText(page);
    const pos = text.toLowerCase().indexOf(needle);
    if (pos >= 0) results.push({ id: page.id, title: page.title, snippet: snippet(text, pos, needle.length) });
  }
  for (const t of glossary.terms) {
    if (`${t.term} ${t.text}`.toLowerCase().includes(needle)) results.push({ id: glossary.id, title: `Glossar: ${t.term}`, snippet: t.text });
  }
  return results;
}

function snippet(text, pos, length) {
  const start = Math.max(0, pos - 60);
  const end = Math.min(text.length, pos + length + 60);
  return (start > 0 ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
}
