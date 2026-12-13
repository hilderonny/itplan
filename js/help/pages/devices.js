/** Help page: Geräte. */
export default {
  id: 'devices',
  title: 'Geräte',
  what: 'Geräte sind alle aktiven Komponenten: Server, Switches, Firewalls, Router, Access Points, Speichersysteme, USV sowie Endgeräte wie PCs, Drucker und Telefone. Das Geräteinventar ist die Grundlage für Wartungsverträge, Backups, Monitoring und den Netzplan.',
  when: [
    'Für jede Komponente, die der Betrieb kennen, warten oder austauschen muss.',
    'Endgeräte dann, wenn sie fest an Dosen angeschlossen sind oder besondere Bedeutung haben (Drucker, Telefone, Access Points). Bei vielen gleichartigen PCs reicht oft ein Vertreter je Arbeitsplatztyp.',
  ],
  content: [
    'Eindeutiger Name / Hostname, wie am Gerät beschriftet',
    'Typ, Hersteller, Modell, Seriennummer, Firmware-Stand',
    'Ort: Rack mit HE-Position oder – bei Endgeräten – Raum und Arbeitsplatz',
    'Ports (bei Netzwerkgeräten vollständig) und IP-Adressen',
    'Bei USVs und Steckdosenleisten zusätzlich Leistung bzw. Steckplätze und die Einspeisung (siehe „Stromversorgung“)',
  ],
  example: '<table><tr><th>Name</th><th>Typ</th><th>Modell</th><th>Seriennr.</th><th>Ort</th></tr><tr><td>SW-CORE-01</td><td>Switch</td><td>CS 24X</td><td>CS24-1001</td><td>RK-01, HE 38</td></tr><tr><td>PC-101</td><td>PC</td><td>Office 5</td><td>RK-O5-101</td><td>Büro 1.01, AP 1.01-1</td></tr></table>',
  mistakes: [
    'Seriennummer fehlt – ohne sie kein Garantie- oder Wartungsfall.',
    'Gerätenamen ohne System (z. B. „Switch neu“). Ein Namensschema wie TYP-ORT-NR hilft.',
    'Gleichartige Geräte einzeln abtippen: besser „Als Vorlage kopieren“ nutzen.',
  ],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "device": {
      "name": "SW-CORE-01",
      "type": "switch",
      "manufacturer": "Beispiel Networks",
      "model": "CS 24X",
      "serialNumber": "CS24-1001",
      "firmware": "10.2",
      "heightUnits": 1
    }
  },
  further: ['ITIL 4: Service Configuration Management (CMDB)', 'BSI IT-Grundschutz: OPS.1.1.2 Ordnungsgemäße IT-Administration'],
};
