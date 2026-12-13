/** Help page: IP-Adressen. */
export default {
  id: 'ip-addresses',
  title: 'IP-Adressen',
  what: 'Die IP-Adressen ordnen Geräte einem Netz zu. Zusammen ergeben sie den IP-Plan der Technischen Dokumentation. Erfasst werden feste Adressen; per DHCP vergebene Adressen von Clients in der Regel nicht.',
  when: ['Für alle Geräte mit fester Adresse: Server, Netzwerkgeräte, Drucker, USV, Gateways.'],
  content: [
    'Adresse und Netz',
    'Gerät, dem die Adresse gehört',
    'DNS-Name',
    'Reservierte Adressen ohne Gerät mit Notiz (z. B. „reserviert für Erweiterung“)',
  ],
  // Benennung und Abkürzungen (übliche Präfixe, Bezug zu Normen)
  naming: [
    "DNS-Namen klein schreiben, nur a–z, 0–9 und Bindestrich (RFC 1123), z. B. „srv-01.musterfirma.internal“.",
    "Keine Domäne „.local“ verwenden – sie ist für Multicast-DNS reserviert (RFC 6762) und führt zu Namensauflösungsproblemen. Besser eine Unterdomäne der eigenen Domain (z. B. „intern.musterfirma.de“) oder die für private Netze reservierte Endung „.internal“.",
    "Häufige Konvention (Hausstandard): Gateway auf .1, Netzwerkgeräte in einem eigenen Management-Netz, Server in einem festen Bereich (z. B. .10–.49), DHCP-Bereich getrennt davon.",
  ],
  example: '<table><tr><th>Adresse</th><th>Gerät</th><th>DNS-Name</th></tr><tr><td>10.10.10.11</td><td>SRV-01</td><td>srv-01.musterfirma.internal</td></tr><tr><td>10.10.99.2</td><td>SW-CORE-01</td><td>sw-core-01.musterfirma.internal</td></tr></table>',
  mistakes: [
    'Adresse liegt nicht im Adressbereich des Netzes (die Anwendung warnt).',
    'Doppelt vergebene Adressen.',
    'Netz- oder Broadcast-Adresse einem Gerät zugewiesen.',
  ],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "ipAddress": {
      "address": "10.10.20.50",
      "dnsName": "dr-102.musterfirma.internal"
    }
  },
  further: ['RFC 1918', 'BSI IT-Grundschutz: NET.1.1 Netzarchitektur und -design'],
};
