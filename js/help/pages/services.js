/** Help page: Dienste. */
export default {
  id: 'services',
  title: 'Dienste und Startreihenfolge',
  what: 'Ein Dienst ist eine Funktion, die ein Gerät für die Nutzer erbringt, z. B. Anmeldung (Active Directory), Dateiablage, E-Mail, Telefonanlage. Für den Betrieb ist wichtig, wo ein Dienst läuft, wovon er abhängt und in welcher Reihenfolge die Dienste nach einem Komplettausfall gestartet werden.',
  when: ['Für jeden Dienst, den der Betrieb überwachen, sichern oder wiederherstellen muss.', 'Infrastrukturdienste wie DNS, DHCP oder Lizenzserver nicht vergessen – andere Dienste hängen von ihnen ab.'],
  content: ['Name und kurze Beschreibung', 'Gerät, auf dem der Dienst läuft', 'Abhängigkeiten zu anderen Diensten', 'Startreihenfolge (1 = zuerst)', 'Monitoring-Check, Backup-Job und ggf. SLA'],
  // Benennung und Abkürzungen (übliche Präfixe, Bezug zu Normen)
  naming: [
    "Dienste nach ihrer Funktion benennen, nicht nach dem Server („Dateiserver“, „Warenwirtschaft“) – der Server kann sich ändern, die Funktion bleibt.",
  ],
  example: '<table><tr><th>Start</th><th>Dienst</th><th>Gerät</th><th>Hängt ab von</th></tr><tr><td>1</td><td>Active Directory / DNS</td><td>SRV-01</td><td>–</td></tr><tr><td>2</td><td>Dateiserver</td><td>SRV-02</td><td>Active Directory / DNS</td></tr><tr><td>3</td><td>Warenwirtschaft</td><td>SRV-02</td><td>Active Directory, Datenbank</td></tr></table>',
  mistakes: ['Abhängigkeiten nur im Kopf: Beim Wiederanlauf startet dann z. B. die Anwendung vor der Datenbank.', 'Dienste ohne Überwachung – Ausfälle bemerkt erst der Nutzer.'],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "service": {
      "name": "Dateiserver",
      "description": "Abteilungslaufwerke und Benutzerprofile.",
      "startOrder": 3
    }
  },
  further: ['ITIL 4: Service Configuration Management', 'BSI IT-Grundschutz: DER.4 Notfallmanagement, OPS.1.1.2 Ordnungsgemäße IT-Administration'],
};
