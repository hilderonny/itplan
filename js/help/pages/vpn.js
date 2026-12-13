/** Help page: VPN-Verbindungen. */
export default {
  id: 'vpn',
  title: 'VPN-Verbindungen',
  what: 'Eine VPN-Verbindung verbindet Netze verschlüsselt über das Internet: entweder zwei Standorte dauerhaft (Standort-zu-Standort) oder einzelne Geräte von unterwegs bzw. aus dem Homeoffice (Client-VPN). Dokumentiert werden das eigene VPN-Gateway, die Gegenstelle, welche Netze erreichbar sind, das Verfahren und wie sich die Seiten anmelden.',
  when: ['Für jede Außenstelle, jeden Dienstleister-Zugang und jeden Fernzugriff der Mitarbeiter.'],
  content: ['Bezeichnung und Art', 'Eigenes VPN-Gateway (meist die Firewall)', 'Gegenstelle und entfernte Netze (CIDR)', 'Erreichbare eigene Netze, bei Client-VPN das Client-Netz', 'Verfahren und Authentifizierung (Schlüssel nur im Passwortsafe)', 'Ansprechpartner der Gegenstelle, Monitoring-Check, Berechtigungen'],
  // Benennung und Abkürzungen (übliche Präfixe, Bezug zu Normen)
  naming: [
    "Benennung nach Gegenstelle und Art, z. B. „VPN Außenstelle Nord“, „VPN Dienstleister Beispiel“, „Homeoffice-VPN“.",
  ],
  example: '<p><strong>VPN Außenstelle Nord</strong> – Standort-zu-Standort, FW-01 ↔ vpn.nord.example, entfernt 10.20.0.0/16, eigene Netze Server und Clients, IPsec/IKEv2 mit Zertifikaten.<br><strong>Homeoffice-VPN</strong> – Client-VPN auf FW-01, Clients aus 10.10.50.0/24, WireGuard, Zertifikat + MFA.</p>',
  mistakes: ['Überlappende Adressbereiche an beiden Enden – Routing funktioniert dann nicht.', 'Pre-Shared Keys in der Dokumentation statt im Passwortsafe.', 'Keine Überwachung: Ein ausgefallener Tunnel fällt erst den Nutzern auf.'],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "vpn": {
      "name": "VPN Außenstelle Nord",
      "kind": "siteToSite",
      "remoteEndpoint": "vpn.nord.musterfirma.example",
      "remoteNetworks": "10.20.0.0/16",
      "protocol": "ipsec",
      "authentication": "Zertifikate (CA der Musterfirma)"
    }
  },
  further: ['BSI IT-Grundschutz: NET.3.3 VPN', 'RFC 7296 (IKEv2)'],
};
