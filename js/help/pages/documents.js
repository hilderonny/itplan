/** Help page: Betriebshandbuch, Sicherheit und Notfall, Organisatorisches. */
export default {
  id: 'documents',
  title: 'Betriebshandbuch, Sicherheit, Organisatorisches, Abnahme',
  what: 'Neben der Technischen Dokumentation erzeugt die Anwendung drei weitere Dokumente für die Übergabe: das Betriebshandbuch (Dienste, Abhängigkeiten, Startreihenfolge, Backup-Konzept, Monitoring, Runbooks), „Sicherheit und Notfall“ (Berechtigungskonzept, Notfallszenarien mit RTO/RPO, Notfallkontakte, Wiederanlauf) „Organisatorisches“ (Kontakt- und Eskalationsliste, Verträge und Laufzeiten, SLAs) und „Abnahme und Abschluss“ (Testprotokolle, offene Punkte, Abschlussaufgaben und Übergabeprotokoll mit Unterschriftsfeldern). Alle werden bei jedem Öffnen frisch aus den Daten erzeugt.',
  when: [
    'Zur Übergabe an den Betrieb, zusammen mit der Technischen Dokumentation.',
    '„Sicherheit und Notfall“ zusätzlich ausgedruckt an einem Ort aufbewahren, der auch bei einem Ausfall der IT erreichbar ist.',
  ],
  content: [
    'Vor dem Druck die offenen Befunde am Ende jedes Dokuments prüfen',
    'Die Version des jeweiligen Dokuments in den Projekt-Stammdaten erhöhen, wenn sich sein Inhalt geändert hat – jedes Dokument hat eine eigene Versionsnummer; das Übergabeprotokoll listet alle Versionen auf',
    'Das Sicherheitsdokument enthält Kontonamen, aber nie Passwörter – trotzdem vertraulich behandeln',
  ],
  example: '<p>Betriebshandbuch Kapitel 2: „1. Active Directory / DNS (SRV-01) – 2. DHCP (SRV-01), Voraussetzung Active Directory – 3. Dateiserver (SRV-02) …“ – genau die Reihenfolge für den Wiederanlauf nach einem Stromausfall.</p>',
  mistakes: [
    'Notfalldokument nur digital auf dem ausgefallenen Server ablegen.',
    'Verträge und Kontakte nach der Übergabe nicht mehr pflegen – die Dokumente veralten dann.',
  ],
  further: ['BSI-Standard 200-4 Business Continuity Management', 'ITIL 4: Service Transition'],
};
