/** Help page: Backup-Konzept. */
export default {
  id: 'backups',
  title: 'Backup-Jobs',
  what: 'Ein Backup-Job beschreibt, was wohin, wie oft und wie lange gesichert wird. Ein Backup ist erst belastbar, wenn die Wiederherstellung regelmäßig getestet wurde – deshalb wird der letzte Restore-Test mit Datum erfasst.',
  when: ['Für jeden Server und jeden Dienst mit Daten, die nicht verloren gehen dürfen.', 'Entbehrlich für Geräte ohne eigene Daten (z. B. Switch – hier genügt eine Sicherung der Konfiguration, die ebenfalls als Backup-Job erfasst werden kann).'],
  content: ['Was wird gesichert (Gerät oder Dienst)', 'Sicherungsziel (NAS, Band, Cloud; möglichst außer Haus)', 'Zeitplan und Aufbewahrung', 'Datum des letzten erfolgreichen Restore-Tests (mindestens jährlich)'],
  example: '<table><tr><th>Sichert</th><th>Ziel</th><th>Zeitplan</th><th>Aufbewahrung</th><th>Restore-Test</th></tr><tr><td>SRV-01</td><td>NAS-01, Kopie in Cloud</td><td>täglich 22:00</td><td>30 Tage, 12 Monate</td><td>15.11.2026</td></tr></table>',
  mistakes: ['Nie getestete Wiederherstellung.', 'Sicherung nur im selben Raum wie der Server – bei Brand oder Ransomware ist beides weg (3-2-1-Regel).', 'Aufbewahrung kürzer als die Zeit, bis ein Fehler bemerkt wird.'],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "backupJob": {
      "target": "NAS-01, Kopie in Cloud-Speicher",
      "schedule": "täglich 22:00",
      "retention": "30 Tage, 12 Monatssicherungen"
    }
  },
  further: ['BSI IT-Grundschutz: CON.3 Datensicherungskonzept', '3-2-1-Regel: 3 Kopien, 2 Medien, 1 außer Haus'],
};
