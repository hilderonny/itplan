/** Help page: Stromversorgung (USV, Steckdosenleisten). */
export default {
  id: 'power',
  title: 'Stromversorgung: USVs, Steckdosenleisten und Netzteile',
  what: 'Die Stromversorgung im Rack besteht aus USVs (unterbrechungsfreie Stromversorgung) und Steckdosenleisten (PDUs). Für jede Steckdosenleiste wird festgelegt, woher sie ihren Strom bezieht: über eine USV, aus dem normalen Netz oder aus dem ausfallsicheren Hausnetz (z. B. mit Notstromaggregat). An jedem Rack-Gerät werden seine Netzteile (PSU) erfasst und jeweils einer Steckdosenleiste und einem Steckplatz zugeordnet. Nur so lässt sich beurteilen, welche Geräte einen Stromausfall überstehen und ob redundante Netzteile wirklich an getrennten Einspeisungen hängen.',
  when: ['Für jedes Rack mit Servern, Speichersystemen oder zentraler Netzwerktechnik.', 'Auch kleine Wandschränke: Wenigstens die Einspeisung der Steckdosenleiste dokumentieren.'],
  content: [
    'USV als Gerät vom Typ „USV“ im Rack: Leistung (VA und W), Überbrückungszeit, Einspeisung und Stromkreis',
    'Steckdosenleiste als Gerät vom Typ „Steckdosenleiste“: Rack, HE-Position (senkrecht montiert: ohne Position), Anzahl Steckplätze',
    'Einspeisung jeder Steckdosenleiste: USV (welche), normales Netz oder ausfallsicheres Hausnetz',
    'Stromkreis bzw. Sicherung in der Unterverteilung, damit im Störfall der richtige Automat gefunden wird',
    'Für redundante Netzteile zwei Steckdosenleisten mit unterschiedlicher Einspeisung (A- und B-Seite)',
    'Je Gerät die Netzteile (PSU 1, PSU 2 …) mit Nennleistung in Watt, Steckdosenleiste und Steckplatz – auf der Geräteseite unter „Netzteile“',
    'Auf der Seite einer Steckdosenleiste ist zu sehen, welcher Steckplatz von welchem Netzteil belegt ist; bei einer USV die angeschlossene Leistung',
  ],
  // Benennung und Abkürzungen (übliche Präfixe, Bezug zu Normen)
  naming: [
    "Steckdosenleisten nach Rack-Seite bzw. Einspeisung benennen, z. B. „PDU-A“ (A-Seite, über USV) und „PDU-B“ (B-Seite, ausfallsicheres Hausnetz); USVs „USV-01“ (oder „UPS-01“).",
    "Stromkreis so angeben, wie er in der Unterverteilung beschriftet ist, z. B. „UV-EG F7“ (Unterverteilung Erdgeschoss, Sicherung F7).",
  ],
  example: '<table><tr><th>Steckdosenleiste</th><th>Montage</th><th>Einspeisung</th><th>Stromkreis</th></tr><tr><td>PDU-A</td><td>RK-01, senkrecht links</td><td>USV USV-01</td><td>–</td></tr><tr><td>PDU-B</td><td>RK-01, senkrecht rechts</td><td>Ausfallsicheres Hausnetz</td><td>UV-EG F7 (16 A, NEA)</td></tr></table>',
  // Musterwerte für „Beispiel als Vorlage übernehmen“
  templates: {
    device: { name: 'PDU-A', type: 'pdu', manufacturer: 'Strom & Co', model: 'PDU 12x C13', socketCount: 12, feedType: 'ups' },
  },
  mistakes: [
    'Beide Netzteile eines Servers an derselben Steckdosenleiste oder an zwei Leisten mit derselben Einspeisung – die Redundanz wirkt dann nicht (die Prüfregel meldet das).',
    'USV über 80 % ausgelastet – die Überbrückungszeit sinkt stark, Reserven für Erweiterungen fehlen. Die Auslastung wird aus den Nennleistungen der Netzteile berechnet; der tatsächliche Verbrauch ist meist geringer.',
    'Steckdosenleiste hinter der USV an eine zweite USV oder einen Mehrfachstecker kaskadiert.',
    'USV-Leistung nur in VA betrachtet – entscheidend ist die Wirkleistung in Watt.',
  ],
  further: ['BSI IT-Grundschutz: INF.2 Rechenzentrum sowie Serverraum (Stromversorgung)', 'DIN EN 50600-2-2 (Stromversorgung in Rechenzentren)'],
};
