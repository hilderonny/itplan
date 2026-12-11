/**
 * Wizard steps (spec „Wizard-Abläufe“, steps 1–5 of stage 2).
 * Each step: title, short German intro, help page, the areas edited in
 * this step (shown as embedded lists) and the check for missing data.
 * Stage 5/6 add steps 6–10 here.
 */
import { checkProject, checkPremises, checkHardware, checkCabling, checkNetworks } from '../logic/wizardChecks.js';

export const WIZARD_STEPS = [
  {
    title: 'Projekt',
    intro: 'Lege die Stammdaten des Projekts fest und erfasse die Standorte.',
    helpId: 'project',
    areas: ['site'],
    check: checkProject,
  },
  {
    title: 'Räumlichkeiten',
    intro: 'Erfasse je Standort die Räume und in den Technikräumen die Racks.',
    helpId: 'sites-rooms',
    areas: ['room', 'rack'],
    check: checkPremises,
  },
  {
    title: 'Hardware',
    intro: 'Erfasse die Geräte im Rack und an den Arbeitsplätzen sowie die Patchfelder. Netzwerkgeräte brauchen ihre Ports.',
    helpId: 'devices',
    areas: ['device', 'patchPanel'],
    check: checkHardware,
  },
  {
    title: 'Verkabelung',
    intro: 'Lege die Dosen an und erfasse die Kabel: Verlegekabel (Dose ↔ Patchfeld), Patchkabel (Patchfeld ↔ Switch) und Anschlusskabel (Endgerät ↔ Dose).',
    helpId: 'cabling',
    areas: ['outlet', 'cable'],
    check: checkCabling,
  },
  {
    title: 'Netze',
    intro: 'Erfasse die Netze mit Adressbereich und VLAN, ordne den Switch-Ports Netze zu und trage die festen IP-Adressen ein.',
    helpId: 'networks',
    areas: ['network', 'ipAddress'],
    check: checkNetworks,
  },
];
