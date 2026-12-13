/** Help page: Namensschema und Beschriftung (overview of prefixes and norms). */
export default {
  id: 'naming',
  title: 'Namensschema und Beschriftung',
  what: 'Ein einheitliches Namensschema sorgt dafür, dass Dokumentation, Beschriftung vor Ort und Konfiguration zusammenpassen: Wer am Rack „PF-01/12“ liest, findet genau diesen Port in der Dokumentation. Verbindliche Vorgaben für Präfixe wie „PF“ oder „SW“ gibt es nicht – sie sind Hausstandard. Die Beschriftungsnorm TIA-606 (in Europa sinngemäß über ISO/IEC 14763-1 und EN 50174-1 aufgegriffen) empfiehlt dagegen Kennungen, die sich aus dem Ort ableiten. Beide Wege sind gut, wichtig ist, einen davon durchgängig zu verwenden.',
  when: ['Zu Projektbeginn festlegen und im Projekt (z. B. in der Notiz der Stammdaten) festhalten.', 'Bei Erweiterungen bestehender Standorte: vorhandenes Schema übernehmen, auch wenn es nicht ideal ist.'],
  content: [
    'Ein Schema für Racks, Patchfelder, Dosen, Geräte und Kabel festlegen',
    'Fortlaufende Nummern mit führenden Nullen (01, 02 … oder 001), damit Listen richtig sortieren',
    'Beschriftung vor Ort exakt wie in der Dokumentation',
    'Hostnamen nach RFC 1123: a–z, 0–9, Bindestrich, keine Umlaute',
  ],
  naming: [
    'Hausstandard (verbreitet, keine Norm): Rack „RK-01“, Patchfeld „PF-01“ (oder „PF-001“), Dose „D-101“, Switch „SW-01“, Firewall „FW-01“, Server „SRV-01“, Steckdosenleiste „PDU-A“, USV „USV-01“.',
    'TIA-606 (ortsbezogen): Technikraum „1A“ (Etage 1, Raum A) → Rack „1A.B03“ (Reihe B, Platz 03) → Patchfeld „1A.B03-A“ (oberstes Patchfeld) → Port „1A.B03-A:12“; dieselbe Kennung steht auf der Dose und auf beiden Kabelenden.',
    'Gerätetyp-Kürzel siehe Glossar unter „Geräte-Präfixe“.',
  ],
  example: '<table><tr><th>Objekt</th><th>Hausstandard</th><th>TIA-606</th></tr>'
    + '<tr><td>Technikraum</td><td>Serverraum 0.10</td><td>0A</td></tr>'
    + '<tr><td>Rack</td><td>RK-01</td><td>0A.A01</td></tr>'
    + '<tr><td>Patchfeld</td><td>PF-01</td><td>0A.A01-A</td></tr>'
    + '<tr><td>Patchfeldport / Dosenbeschriftung</td><td>PF-01/12</td><td>0A.A01-A:12</td></tr>'
    + '<tr><td>Switch</td><td>SW-ACC-01</td><td>(Hostname nach Hausstandard)</td></tr></table>',
  mistakes: [
    'Mischformen („PF1“, „Patch-01“, „PF-001“) im selben Projekt.',
    'Namen ohne führende Nullen – dann steht „PF-10“ vor „PF-2“.',
    'Beschriftung nur an einem Kabelende.',
  ],
  further: ['TIA-606 (Administration Standard for Telecommunications Infrastructure)', 'ISO/IEC 14763-1, EN 50174-1 (Administration und Dokumentation der Verkabelung)', 'RFC 1123 (Hostnamen), RFC 6762 (.local), RFC 1918 (private Adressen)'],
};
