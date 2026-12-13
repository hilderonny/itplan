/** Help page: Racks. */
export default {
  id: 'racks',
  title: 'Racks',
  what: 'Ein Rack (Netzwerk- oder Serverschrank) nimmt Geräte und Patchfelder auf. Die Höhe wird in Höheneinheiten (HE, englisch U) gezählt, eine HE entspricht 44,45 mm. Aus den Positionen der eingebauten Geräte erzeugt die Anwendung die Rackbelegung.',
  when: [
    'Für jeden Schrank, in dem aktive oder passive Netzwerktechnik verbaut ist – auch kleine Wandschränke.',
  ],
  content: [
    'Bezeichnung wie am Schrank beschriftet (z. B. RK-01)',
    'Raum, in dem das Rack steht',
    'Anzahl der Höheneinheiten',
    'Je eingebautem Gerät und Patchfeld: unterste belegte HE und Bauhöhe',
  ],
  example: '<p><strong>RK-01</strong> im Serverraum 0.10, 42 HE: Firewall in HE 41, Core-Switch in HE 38, Patchfelder in HE 37 und 36, Access-Switch in HE 35, Server ab HE 20, USV in HE 1–3.</p>',
  mistakes: [
    'HE-Zählung von oben statt von unten – die Anwendung zählt wie üblich von unten (HE 1 = ganz unten).',
    'Bauhöhe vergessen: Ein 2-HE-Server belegt zwei Einheiten.',
    'Schwere Geräte (USV) oben eingebaut – gehört nach unten.',
  ],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "rack": {
      "name": "RK-01",
      "heightUnits": 42
    }
  },
  further: ['DIN EN 50173 / ISO/IEC 11801: Strukturierte Verkabelung', 'BSI IT-Grundschutz: INF.5 Raum sowie Schrank für technische Infrastruktur'],
};
