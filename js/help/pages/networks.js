/** Help page: Netze. */
export default {
  id: 'networks',
  title: 'Netze und VLANs',
  what: 'Ein Netz ist ein logischer Bereich mit eigenem Adressbereich, z. B. für Server, Clients, Telefone oder die Verwaltung der Netzwerkgeräte. Meist entspricht jedes Netz einem VLAN. Die Trennung in Netze ist eine wichtige Sicherheitsmaßnahme.',
  when: ['Immer, wenn Geräte IP-Adressen haben – auch bei nur einem Netz.'],
  content: [
    'Name und Zweck',
    'Adressbereich in CIDR-Schreibweise (z. B. 10.10.20.0/24)',
    'VLAN-ID, falls vorhanden',
    'In der Notiz: Gateway, DHCP-Bereich, DNS-Server',
  ],
  // Benennung und Abkürzungen (übliche Präfixe, Bezug zu Normen)
  naming: [
    "Netznamen nach Zweck, nicht nach Ort: „Server“, „Clients“, „VoIP“, „Gäste“, „Management“.",
    "Bewährtes VLAN-Schema (Hausstandard): 10 Server, 20 Clients, 30 VoIP, 40 Gäste, 99 Management; das dritte Byte des Adressbereichs gleich der VLAN-ID wählen (VLAN 20 → 10.10.20.0/24) – das erleichtert die Fehlersuche.",
    "Private Adressbereiche nach RFC 1918: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16.",
  ],
  example: '<table><tr><th>Netz</th><th>Adressbereich</th><th>VLAN</th><th>Zweck</th></tr><tr><td>Server</td><td>10.10.10.0/24</td><td>10</td><td>Server und Speicher</td></tr><tr><td>Clients</td><td>10.10.20.0/24</td><td>20</td><td>Arbeitsplätze, Drucker</td></tr><tr><td>Management</td><td>10.10.99.0/24</td><td>99</td><td>Verwaltung der Netzwerkgeräte</td></tr></table>',
  mistakes: [
    'Alle Geräte in einem einzigen Netz – Server, Clients und Verwaltung sollten getrennt sein.',
    'Adressbereich mit gesetzten Hostbits (10.10.20.5/24 statt 10.10.20.0/24).',
    'Gleiche VLAN-ID für verschiedene Netze.',
  ],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "network": {
      "name": "Clients",
      "purpose": "Arbeitsplatzrechner und Drucker",
      "addressRange": "10.10.20.0/24",
      "vlan": 20
    }
  },
  further: ['RFC 1918: Private Adressbereiche', 'IEEE 802.1Q (VLAN)', 'BSI IT-Grundschutz: NET.1.1 Netzarchitektur und -design'],
};
