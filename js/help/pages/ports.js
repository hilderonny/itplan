/** Help page: Ports. */
export default {
  id: 'ports',
  title: 'Ports',
  what: 'Ein Port ist ein Anschluss an einem Gerät, Patchfeld oder einer Dose. Kabel verbinden immer genau zwei Ports. Bei Switches legt der Port zusätzlich fest, in welchem Netz (VLAN) ein angeschlossenes Gerät landet: ungetaggt für das eigentliche Netz, getaggt für Trunks zu anderen Switches, Firewalls oder Access Points.',
  when: [
    'Bei Switches, Firewalls und Routern immer vollständig – sie sind der Endpunkt jeder Pfadverfolgung.',
    'Bei Servern und Endgeräten die tatsächlich genutzten Netzwerkanschlüsse.',
    'Patchfelder und Dosen erzeugen ihre Ports automatisch.',
  ],
  content: [
    'Portname wie am Gerät (z. B. Gi1/0/1, eth0)',
    'Typ und Geschwindigkeit',
    'Netz des Ports (ungetaggt) und getaggte Netze bei Trunks',
    'Vermerk „frei“ für bewusst unbelegte Ports',
    'Unter „Details …“: MAC-Adresse und – bei Powerline-Adaptern und Medienkonvertern – die Durchleitung zum gekoppelten Port',
  ],
  // Benennung und Abkürzungen (übliche Präfixe, Bezug zu Normen)
  naming: [
    "Ports an Geräten so benennen, wie der Hersteller sie in der Oberfläche anzeigt, z. B. „Gi1/0/1“ (GigabitEthernet), „Te1/0/1“ (10-Gigabit), „eth0“, „port1“ – dann passen Dokumentation und Konfiguration zusammen.",
    "Bei der Massenerfassung entsteht der Name aus Präfix und Nummer, z. B. Präfix „Gi1/0/“ + 1 bis 48.",
  ],
  example: '<p>SW-ACC-01: Ports Gi1/0/1 bis Gi1/0/48 per Massenerfassung (Präfix „Gi1/0/“, Start 1, Anzahl 48). Gi1/0/1–11 Netz Clients, Gi1/0/2 Netz VoIP, Gi1/0/9 Management mit getaggt Clients und VoIP (Access Point), Gi1/0/48 Uplink zum Core-Switch.</p>',
  mistakes: [
    'Powerline-Adapter oder Medienkonverter ohne Durchleitung: Der Pfad endet dann am Adapter statt am Switch.',
    'Netz am Switch-Port nicht eingetragen – dann kann die Anwendung das Netz einer Dose nicht ermitteln.',
    'Unbenutzte Ports weder verbunden noch als „frei“ markiert: unklar, ob vergessen oder bewusst leer.',
  ],
  further: ['IEEE 802.1Q (VLAN-Tagging)', 'BSI IT-Grundschutz: NET.1.1 Netzarchitektur und -design'],
};
