/** Help page: Offene Punkte. */
export default {
  id: 'open-items',
  title: 'Offene Punkte',
  what: 'Offene Punkte sind Restarbeiten und bekannte Mängel, die bei der Übergabe noch nicht erledigt sind. Jeder Punkt hat einen Verantwortlichen und ein Fälligkeitsdatum und kann sich auf ein beliebiges Objekt beziehen (Gerät, Dienst, Test …). Sie werden im Übergabeprotokoll aufgeführt.',
  when: ['Wenn bei der Abnahme etwas fehlt oder nicht funktioniert.', 'Für alles, was nach der Übergabe noch nachgeliefert wird (z. B. Beschriftung, fehlende Seriennummer).'],
  content: ['Klare Beschreibung, was zu tun ist', 'Bezug zum betroffenen Objekt', 'Verantwortliche Person (aus den Kontakten)', 'Fälligkeitsdatum', 'Status: offen, in Arbeit, erledigt'],
  example: '<p>„Restore-Zeit Dateiserver auf unter 2 Stunden bringen (zweite NAS-Freigabe nutzen)“ – betrifft Test „Restore Dateiserver“, verantwortlich IT-Hotline, fällig 15.01.2027, in Arbeit.</p>',
  mistakes: ['Punkte ohne Verantwortlichen – sie bleiben liegen (die Anwendung warnt).', 'Erledigte Punkte nicht auf „erledigt“ setzen.'],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "openItem": {
      "description": "Beschriftung der Patchkabel im Rack RK-01 nachholen.",
      "status": "open"
    }
  },
  further: ['ITIL 4: Change Enablement, Service Transition'],
};
