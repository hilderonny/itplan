/** Help page: Monitoring. */
export default {
  id: 'monitoring',
  title: 'Monitoring-Checks',
  what: 'Ein Monitoring-Check beschreibt, was an einem Gerät oder Dienst automatisch überwacht wird, ab wann alarmiert wird und wer die Meldung bekommt. So erkennt der Betrieb Störungen, bevor Nutzer sie melden.',
  when: ['Für jeden Dienst und jedes wichtige Gerät (Server, Switch, Firewall, USV, Speicher).'],
  content: ['Was wird geprüft (Erreichbarkeit, Dienststatus, Speicherplatz, Temperatur, Batteriezustand …)', 'Schwellwerte für Warnung und kritischen Zustand', 'Alarmweg: an wen, auf welchem Kanal, zu welchen Zeiten'],
  example: '<table><tr><th>Für</th><th>Prüfung</th><th>Schwellwert</th><th>Alarmweg</th></tr><tr><td>Dateiserver</td><td>freier Speicher Datenlaufwerk</td><td>Warnung &lt; 20 %, kritisch &lt; 10 %</td><td>E-Mail an IT, SMS an Bereitschaft</td></tr><tr><td>USV-01</td><td>Netzbetrieb / Batterie</td><td>bei Batteriebetrieb sofort</td><td>SMS an Bereitschaft</td></tr></table>',
  mistakes: ['Alarme gehen an ein Postfach, das niemand liest.', 'Zu viele unwichtige Warnungen – wichtige Meldungen gehen unter.'],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "monitoringCheck": {
      "subject": "freier Speicher Datenlaufwerk",
      "threshold": "Warnung < 20 %, kritisch < 10 %",
      "alertPath": "E-Mail an IT, SMS an Bereitschaft"
    }
  },
  further: ['BSI IT-Grundschutz: OPS.1.1.1 Allgemeiner IT-Betrieb (Überwachung)'],
};
