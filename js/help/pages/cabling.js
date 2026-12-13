/** Help page: Verkabelung / Verbindungen. */
export default {
  id: 'cabling',
  title: 'Verkabelung und Verbindungen',
  what: 'Eine Verbindung ist genau ein Kabel zwischen zwei Ports. Aus allen Verbindungen entsteht die Patchliste und die Pfadverfolgung. Unterschieden werden drei Arten: Anschlusskabel (Endgerät ↔ Dose), Verlegekabel (Dose ↔ Patchfeld, fest im Gebäude) und Patchkabel (Patchfeld ↔ Switch oder Gerät ↔ Gerät im Rack).',
  when: ['Immer: Ohne Verbindungen lässt sich im Störungsfall kein Pfad nachvollziehen.'],
  content: [
    'Beide Ports der Verbindung',
    'Art des Kabels, Kategorie, Farbe, Länge',
    'Beschriftung, wie sie am Kabel steht',
    'Bei Lichtwellenleitern (LWL): genutzte Fasern und gemessene Dämpfung in dB; Messprotokoll als Test „Dämpfungsmessung LWL“',
    'Powerline: die beiden Adapter mit einem Kabel der Art „Powerline (Stromnetz)“ zwischen ihren Stromnetz-Ports verbinden',
  ],
  // Benennung und Abkürzungen (übliche Präfixe, Bezug zu Normen)
  naming: [
    "Beschriftung eines Kabels: beide Enden, z. B. „PF-01/12 – D-101A“ oder kurz die Dosen-Kennung „D-101A“; an beiden Kabelenden gleich anbringen.",
    "TIA-606 verlangt eindeutige Kennungen für jede Strecke (Link) und Beschriftung an beiden Enden; die Kennung entspricht dem Patchfeldport, z. B. „1A.B03-A:12“.",
    "Abkürzungen für LWL-Fasertypen: OM3/OM4 (Multimode), OS2 (Singlemode); Stecker LC oder SC.",
  ],
  example: '<table><tr><th>Von</th><th>Nach</th><th>Art</th><th>Kat.</th><th>Farbe</th></tr><tr><td>PC-101 eth0</td><td>D-101 A (Vorderseite)</td><td>Anschlusskabel</td><td>Cat 6</td><td>Grau</td></tr><tr><td>D-101 A (Rückseite)</td><td>PF-01 1 (Rückseite)</td><td>Verlegekabel</td><td>Cat 7</td><td>Weiß</td></tr><tr><td>PF-01 1 (Vorderseite)</td><td>SW-ACC-01 Gi1/0/1</td><td>Patchkabel</td><td>Cat 6a</td><td>Blau</td></tr></table>',
  mistakes: [
    'Ein Port mit zwei Kabeln – das ist physikalisch unmöglich und wird abgelehnt.',
    'Kabelfarben ohne Bedeutung: Ein Farbschema (z. B. Blau = Clients, Gelb = Uplink, Rot = Firewall) erleichtert die Arbeit am Rack.',
  ],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "cable": {
      "kind": "patch",
      "category": "cat6a",
      "color": "blue",
      "lengthM": 1,
      "label": "PF-01/1"
    }
  },
  further: ['TIA-606: Administration Standard (Beschriftung)', 'BSI IT-Grundschutz: INF.12 Verkabelung'],
};
