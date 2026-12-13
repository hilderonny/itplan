/** Help page: Patchfelder. */
export default {
  id: 'patch-panels',
  title: 'Patchfelder',
  what: 'Ein Patchfeld ist der Übergabepunkt zwischen fest verlegter Gebäudeverkabelung und den aktiven Geräten im Rack. Auf der Rückseite enden die Verlegekabel von den Dosen, auf der Vorderseite werden kurze Patchkabel zum Switch gesteckt. Jeder Port hat daher eine Vorder- und eine Rückseite, die fest miteinander verbunden sind.',
  when: ['Für jedes Patchfeld im Rack, auch für LWL-Spleißboxen.'],
  content: [
    'Bezeichnung wie am Patchfeld beschriftet',
    'Rack und HE-Position',
    'Anzahl Ports (erzeugt die Anschlüsse automatisch)',
    'Verlegekabel auf der Rückseite, Patchkabel auf der Vorderseite',
  ],
  // Benennung und Abkürzungen (übliche Präfixe, Bezug zu Normen)
  naming: [
    "Üblich (Hausstandard, keine Norm): „PF-01“ oder „PF-001“, fortlaufend je Rack oder Standort; bei mehreren Racks mit Rack-Bezug, z. B. „RK-01-PF-01“.",
    "TIA-606: Patchfeld = Rack-Kennung + Position im Rack (Buchstabe von oben), z. B. „1A.B03-A“; ein Port darauf „1A.B03-A:12“. Diese Kennung steht dann auch auf der zugehörigen Dose.",
    "Die Ports eines Patchfelds werden durchnummeriert (1, 2, 3 …), wie auf dem Patchfeld aufgedruckt.",
  ],
  example: '<p><strong>PF-01</strong> in RK-01, HE 37, 24 Ports: Rückseite 1–8 zu den Dosen D-101 bis D-104 (Etage 1), Vorderseite 1, 2, 3 und 5 gepatcht auf SW-ACC-01.</p>',
  mistakes: [
    'Nur die Patchkabel dokumentieren, nicht die Verlegekabel – dann bricht der Pfad am Patchfeld ab.',
    'Beschriftung am Patchfeld und in der Dokumentation weichen voneinander ab.',
  ],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "patchPanel": {
      "name": "PF-01",
      "heightUnits": 1,
      "portCount": 24
    }
  },
  further: ['DIN EN 50173 / ISO/IEC 11801: Strukturierte Verkabelung', 'TIA-606: Administration Standard (Beschriftung)', 'BSI IT-Grundschutz: INF.12 Verkabelung'],
};
