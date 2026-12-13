/** Help page: Notfallszenarien. */
export default {
  id: 'emergency',
  title: 'Notfallszenarien, RTO und RPO',
  what: 'Ein Notfallszenario beschreibt einen schweren Ausfall (z. B. Brand im Serverraum, Ransomware, Ausfall des Internetanschlusses), welche Dienste betroffen sind und wie der Betrieb wieder aufgenommen wird. RTO (maximale Ausfallzeit) und RPO (maximaler Datenverlust) legen fest, wie schnell und mit welchem Datenstand das geschehen muss.',
  when: ['Für alle Ausfälle, die mehrere Dienste betreffen oder länger als einen Arbeitstag dauern können.'],
  content: ['Bezeichnung und Auslöser (woran erkennt man den Notfall, wer ruft ihn aus)', 'Betroffene Dienste', 'RTO und RPO in Minuten (mit der Geschäftsleitung abgestimmt)', 'Wiederanlaufschritte in Reihenfolge – passend zur Startreihenfolge der Dienste'],
  example: '<p><strong>Ausfall Serverraum</strong> – Auslöser: Brand- oder Wassermelder, alle Server unerreichbar. Betroffen: alle Dienste. RTO 2880 min (2 Tage), RPO 1440 min (1 Tag).<br>1. Notfallteam informieren (Eskalationsliste)<br>2. Ersatzhardware beim Dienstleister abrufen<br>3. Active Directory aus Cloud-Kopie wiederherstellen<br>4. Dateiserver wiederherstellen …</p>',
  mistakes: ['RTO/RPO ohne Abgleich mit dem Backup-Zeitplan: Ein RPO von 1 Stunde ist mit nächtlichen Backups nicht erreichbar.', 'Wiederanlauf nie geübt.'],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "emergencyScenario": {
      "name": "Ausfall Serverraum",
      "trigger": "Brand- oder Wassermelder im Serverraum, alle Server unerreichbar. Ausgerufen durch die IT-Leitung.",
      "rtoMinutes": 2880,
      "rpoMinutes": 1440,
      "recoverySteps": [
        "Notfallteam gemäß Eskalationsliste informieren",
        "Ersatzhardware beim Dienstleister abrufen",
        "Active Directory wiederherstellen",
        "Dateiserver wiederherstellen"
      ]
    }
  },
  further: ['BSI-Standard 200-4 Business Continuity Management', 'BSI IT-Grundschutz: DER.4 Notfallmanagement'],
};
