/** Help page: Projekt (structure: see js/help/index.js). */
export default {
  id: 'project',
  title: 'Projekt und Stammdaten',
  what: 'Ein Projekt fasst alles zusammen, was zu einer Übergabe an den Betrieb gehört: Standorte, Technik, Netze, Betriebsabläufe und Abnahme. Die Stammdaten beschreiben das Projekt selbst und erscheinen später auf dem Deckblatt jedes Dokuments.',
  when: [
    'Für jedes IT-Infrastrukturvorhaben, das später von anderen Personen betrieben wird, z. B. Neubau eines Standorts, Umzug, Erneuerung der Netzwerktechnik.',
    'Auch nach der Übergabe: Das Projekt bleibt als lebende Dokumentation erhalten und wird weiter gepflegt.',
    'Entbehrlich für kleine Einzeländerungen an einem bestehenden Projekt – diese werden im vorhandenen Projekt nachgetragen.',
  ],
  content: [
    'Aussagekräftiger Name (Kunde, Standort, Vorhaben)',
    'Kurze Beschreibung: Was wird aufgebaut, was ist das Ziel?',
    'Status und Zeitraum (Beginn, geplantes Ende)',
    'Kopfzeile und Logo für die Dokumente, Versionsnummer je Dokument (bei jeder inhaltlichen Änderung erhöhen)',
  ],
  example: '<p><strong>Name:</strong> Beispielprojekt Musterfirma<br><strong>Beschreibung:</strong> Neuaufbau der IT am Hauptsitz der Musterfirma GmbH mit Serverraum und drei Büros.<br><strong>Status:</strong> Umsetzung · 01.10.2026 – 31.01.2027<br><strong>Kopfzeile:</strong> Musterfirma GmbH</p>',
  mistakes: [
    'Mehrere Standorte eines Vorhabens als getrennte Projekte anlegen – ein Projekt kann mehrere Standorte haben.',
    'Den Status nach der Übergabe nicht auf „Übergeben“ oder „Im Betrieb“ setzen.',
    'Keine regelmäßige Datensicherung per Export.',
  ],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "project": {
      "description": "Neuaufbau der IT am Hauptsitz mit Serverraum und drei Büros.",
      "headerText": "Musterfirma GmbH"
    }
  },
  further: ['ITIL 4: Service Transition / Change Enablement', 'BSI IT-Grundschutz: OPS.1.1.2 Ordnungsgemäße IT-Administration'],
};
