/** Help page: Fortschritt, Prüfregeln und Aufgaben. */
export default {
  id: 'progress',
  title: 'Fortschritt, Prüfregeln und Aufgaben',
  what: 'Der Fortschritt zeigt je Dokumentbereich und für das ganze Projekt, wie weit die Übergabe ist. Er wird aus zwei Quellen berechnet: aus automatischen Prüfregeln über die erfassten Daten (z. B. „Gerät ohne Seriennummer“) und aus manuell abgehakten Aufgaben (z. B. „Übergabeprotokoll unterschrieben“). Daraus entstehen ein Prozentwert und eine Ampel.',
  when: [
    'Laufend während des Projekts, um Lücken früh zu sehen.',
    'Vor dem Druck eines Dokuments und vor der Abnahme: Alle Bereiche sollten grün sein.',
  ],
  content: [
    'Fehler (rot) beheben – sie machen die Dokumentation unbrauchbar, z. B. doppelte IP-Adressen',
    'Warnungen (gelb) beheben oder bewusst mit Begründung akzeptieren',
    'Hinweise prüfen – sie beeinflussen die Ampel nicht',
    'Aufgaben der Checkliste abhaken, eigene Aufgaben ergänzen',
  ],
  example: '<p>Befund „TEL-101: Seriennummer fehlt“ → akzeptiert mit Begründung „Leasing-Telefon, Seriennummer beim Provider“. Der Befund zählt danach als erledigt und erscheint nicht mehr in den Dokumenten.</p><p>Ampel: <strong>Rot</strong> = offener Fehler, <strong>Gelb</strong> = offene Warnung oder unerledigte Aufgabe, <strong>Grün</strong> = alles erledigt.</p>',
  mistakes: [
    'Warnungen pauschal akzeptieren, ohne sie zu prüfen – die Begründung sollte für den Betrieb nachvollziehbar sein.',
    'Aufgaben abhaken, bevor sie wirklich erledigt sind (z. B. Protokoll noch nicht unterschrieben).',
  ],
  further: ['ITIL 4: Service Transition (Übergabekriterien)'],
};
