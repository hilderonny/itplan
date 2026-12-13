/** Help page: Dosen. */
export default {
  id: 'outlets',
  title: 'Netzwerkdosen',
  what: 'Netzwerkdosen sind die Anschlüsse in Büros und anderen Räumen. Eine Dose hat meist einen oder zwei Anschlüsse (A, B). Wie beim Patchfeld hat jeder Anschluss eine Vorderseite (für das Anschlusskabel zum Endgerät) und eine Rückseite (für das Verlegekabel zum Patchfeld). Das Netz einer Dose wird nicht eingetragen, sondern über die Verbindungskette bis zum Switch ermittelt.',
  when: ['Für jede Dose, die an ein Patchfeld angeschlossen ist – auch wenn sie noch nicht genutzt wird.'],
  content: [
    'Bezeichnung wie auf der Dose (Massenerfassung: „D-101 bis D-124“)',
    'Raum',
    'Anschlüsse (z. B. „A, B“)',
    'Verlegekabel zum Patchfeld; Anschlusskabel zum Endgerät, falls bekannt',
  ],
  example: '<p>Büro 1.01: D-101 mit A (PC-101) und B (TEL-101), D-102 mit A (PC-102). Rückseiten auf PF-01 Port 1–4.</p>',
  mistakes: [
    'Netz direkt an der Dose notieren – das veraltet beim nächsten Umpatchen. Die Anwendung leitet es aus dem Pfad ab.',
    'Dosen ohne Verlegekabel: dann ist nicht nachvollziehbar, auf welchem Patchfeldport sie liegen.',
  ],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "outlet": {
      "name": "D-101 bis D-104",
      "connectors": "A, B"
    }
  },
  further: ['DIN EN 50173 / ISO/IEC 11801', 'BSI IT-Grundschutz: INF.12 Verkabelung'],
};
