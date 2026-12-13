/** Help page: WLAN. */
export default {
  id: 'wlan',
  title: 'WLANs',
  what: 'Ein WLAN wird über seine SSID (den sichtbaren Namen) beschrieben, das Netz bzw. VLAN, in das die Geräte gelangen, die Verschlüsselung, das Frequenzband und die Access Points, die es ausstrahlen. Damit ein WLAN funktioniert, muss sein VLAN an den Switch-Ports der Access Points anliegen – meist getaggt; die Anwendung prüft das über die Pfadverfolgung.',
  when: ['Für jedes WLAN, das der Betrieb kennen muss – Mitarbeiter, Gäste, Geräte (z. B. Scanner, Telefone).'],
  content: ['SSID und ob sie versteckt ist', 'Netz / VLAN', 'Verschlüsselung (WPA3 oder Enterprise für Mitarbeiter)', 'Frequenzband', 'Ausstrahlende Access Points', 'Ablageort des WLAN-Schlüssels im Passwortsafe (nie den Schlüssel selbst)'],
  // Benennung und Abkürzungen (übliche Präfixe, Bezug zu Normen)
  naming: [
    "SSID höchstens 32 Zeichen (IEEE 802.11); keine Hinweise auf Standort, Gerät oder Sicherheitsstufe, z. B. „Musterfirma“ und „Musterfirma-Gast“.",
  ],
  example: '<table><tr><th>SSID</th><th>Netz</th><th>Verschlüsselung</th><th>Access Points</th></tr><tr><td>Musterfirma</td><td>Clients (VLAN 20)</td><td>WPA3-Enterprise</td><td>AP-201</td></tr><tr><td>Musterfirma-Gast</td><td>Gäste (VLAN 40)</td><td>WPA3-Personal</td><td>AP-201</td></tr></table>',
  mistakes: ['Gäste-WLAN im selben Netz wie die Mitarbeiter.', 'VLAN des WLANs am Switch-Port des Access Points vergessen – das WLAN ist sichtbar, aber ohne Verbindung.', 'WLAN-Schlüssel im Klartext in der Dokumentation.'],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "wlan": {
      "ssid": "Musterfirma-Gast",
      "security": "wpa3Personal",
      "band": "dual",
      "vaultLocation": "Tresor „IT-Admin“ › WLAN Gast"
    }
  },
  further: ['BSI IT-Grundschutz: NET.2.1 WLAN-Betrieb, NET.2.2 WLAN-Nutzung', 'IEEE 802.11, IEEE 802.1X (Enterprise-Anmeldung)'],
};
