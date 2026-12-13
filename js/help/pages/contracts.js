/** Help page: Verträge und SLAs. */
export default {
  id: 'contracts',
  title: 'Verträge und SLAs',
  what: 'Verträge (Wartung, Support, Lizenzen) regeln, wer bei einem Defekt hilft und wie lange Geräte und Software genutzt werden dürfen. SLAs (Service Level Agreements) legen für einen Dienst Verfügbarkeit, Reaktionszeit und Servicezeit fest.',
  when: ['Für jedes Gerät, das im Störungsfall repariert oder getauscht werden muss.', 'Für Software mit befristeten Lizenzen oder Abonnements.', 'SLAs für Dienste, deren Ausfall vertraglich geregelt ist (intern oder mit Dienstleistern).'],
  content: ['Bezeichnung oder Vertragsnummer, Art, Vertragspartner', 'Beginn, Ende, Kündigungsfrist', 'Abgedeckte Geräte', 'Je SLA: Dienst, Verfügbarkeit in %, Reaktionszeit, Servicezeit'],
  // Benennung und Abkürzungen (übliche Präfixe, Bezug zu Normen)
  naming: [
    "Verträge mit der Vertragsnummer des Partners benennen, z. B. „Wartung Netzwerk 2026-114“ – so findet die Hotline den Vertrag sofort.",
  ],
  example: '<table><tr><th>Vertrag</th><th>Art</th><th>Ende</th><th>Geräte</th></tr><tr><td>Wartung Netzwerk 2027-114</td><td>Wartung</td><td>30.09.2029</td><td>FW-01, SW-CORE-01, SW-ACC-01</td></tr></table><p>SLA Dateiserver: 99,5 %, Reaktionszeit 4 Stunden, Mo–Fr 8–18 Uhr.</p>',
  mistakes: ['Vertragsende übersehen – die Anwendung warnt 90 Tage vorher.', 'Geräte nicht dem Vertrag zugeordnet: Im Störungsfall ist unklar, wer zuständig ist.'],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "contract": {
      "name": "Wartung Netzwerk 2026-114",
      "kind": "maintenance",
      "term": "36 Monate, Kündigung 3 Monate zum Ende"
    },
    "sla": {
      "availabilityPercent": 99.5,
      "responseTime": "4 Stunden",
      "serviceTime": "Mo–Fr 8–18 Uhr"
    }
  },
  further: ['ITIL 4: Service Level Management, Supplier Management'],
};
