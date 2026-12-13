/** Help page: Abnahmetests. */
export default {
  id: 'acceptance-tests',
  title: 'Abnahmetests',
  what: 'Abnahmetests belegen, dass die Infrastruktur wie geplant funktioniert: Dienste sind erreichbar, Redundanzen greifen, Sicherungen lassen sich wiederherstellen. Jeder Test wird mit Datum, Ergebnis und Nachweis dokumentiert und erscheint im Dokument „Abnahme und Abschluss“.',
  when: ['Vor der Übergabe an den Betrieb, möglichst gemeinsam mit dem Betrieb.', 'Nach größeren Änderungen erneut (z. B. Tausch des Core-Switches).'],
  content: ['Bezeichnung und Art des Tests', 'Getestetes Gerät oder getesteter Dienst', 'Datum und Ergebnis (bestanden, mit Einschränkungen, nicht bestanden)', 'Nachweis (Protokoll, Screenshot, Messwerte) und bei Problemen eine Notiz', 'Bei Problemen: offener Punkt mit Verantwortlichem und Fälligkeit'],
  // Benennung und Abkürzungen (übliche Präfixe, Bezug zu Normen)
  naming: [
    "Tests nach Prüfung + Objekt benennen, z. B. „Failover Internetanschluss“, „Restore Dateiserver“; Nachweisdateien fortlaufend, z. B. „Test-01.pdf“.",
  ],
  example: '<table><tr><th>Test</th><th>Bezug</th><th>Datum</th><th>Ergebnis</th></tr><tr><td>Failover Internetanschluss</td><td>FW-01</td><td>05.12.2026</td><td>bestanden</td></tr><tr><td>Restore Dateiserver</td><td>Dateiserver</td><td>08.12.2026</td><td>mit Einschränkungen – Dauer 5 h statt 2 h</td></tr></table>',
  mistakes: ['Nur „funktioniert“ notieren, ohne was genau geprüft wurde.', 'Fehlgeschlagene Tests nicht weiterverfolgen – dafür gibt es offene Punkte.'],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "acceptanceTest": {
      "name": "Failover Internetanschluss",
      "kind": "failover",
      "result": "passed",
      "evidence": "Protokoll Test-01.pdf"
    }
  },
  further: ['ITIL 4: Service Validation and Testing', 'BSI IT-Grundschutz: OPS.1.1.6 Software-Tests und -Freigaben'],
};
