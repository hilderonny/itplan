/** Help page: Standorte und Räume. */
export default {
  id: 'sites-rooms',
  title: 'Standorte und Räume',
  what: 'Standorte sind die Gebäude oder Liegenschaften eines Projekts, Räume die Bereiche darin, in denen Technik steht oder Anschlüsse liegen – Büros, Serverräume, Technikräume. Sie sind die Grundlage für jede Ortsangabe: Wo steht ein Gerät, wo liegt eine Dose?',
  when: [
    'Immer, sobald Geräte oder Anschlüsse dokumentiert werden.',
    'Räume ohne IT-Technik (z. B. Lager ohne Anschlüsse) müssen nicht erfasst werden.',
  ],
  content: [
    'Je Standort: Name und vollständige Anschrift (für Dienstleister und Notfälle)',
    'Je Raum: Bezeichnung wie am Türschild, Raumtyp',
    'Serverräume und Technikräume vollständig, Büros mit Netzwerkdosen',
    'In der Notiz: Zugang (Schlüssel, Zutrittskarte), Besonderheiten wie Klimatisierung',
  ],
  // Benennung und Abkürzungen (übliche Präfixe, Bezug zu Normen)
  naming: [
    "Standort: kurzes, eindeutiges Kürzel aus 2–4 Buchstaben, z. B. „HQ“ (Hauptsitz) oder ein Ortskürzel wie „BER“; es kann als Vorsilbe in Gerätenamen dienen (z. B. „HQ-SW-01“).",
    "Raum: genau so wie die Türbeschilderung, meist Gebäude.Etage.Raumnummer, z. B. „B1.0.10“ oder „0.10“.",
    "TIA-606 kennzeichnet Technikräume mit Etage und Raumbuchstabe, z. B. „1A“ (Etage 1, Raum A); auf dieser Kennung bauen Rack- und Patchfeldnamen auf (siehe „Namensschema und Beschriftung“).",
  ],
  example: '<table><tr><th>Standort</th><th>Raum</th><th>Typ</th></tr><tr><td>Hauptsitz</td><td>Serverraum 0.10</td><td>Serverraum</td></tr><tr><td>Hauptsitz</td><td>Büro 1.01</td><td>Büro</td></tr><tr><td>Hauptsitz</td><td>Büro 2.01</td><td>Büro</td></tr></table>',
  mistakes: [
    'Raumbezeichnungen, die vor Ort niemand findet („Raum hinten links“) – die Beschilderung verwenden.',
    'Anschrift fehlt: Der Wartungsdienstleister braucht sie im Störungsfall.',
    'Zugangsregelungen zum Serverraum nicht dokumentiert.',
  ],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "site": {
      "name": "Hauptsitz",
      "street": "Musterstraße 1",
      "zip": "12345",
      "city": "Musterstadt"
    },
    "room": {
      "name": "Büro 1.01",
      "type": "office"
    }
  },
  further: ['BSI IT-Grundschutz: INF.2 Rechenzentrum sowie Serverraum, INF.5 Raum sowie Schrank für technische Infrastruktur'],
};
