/**
 * Glossary (Glossar): short explanations of technical terms, shown in
 * the reference (#/help/glossary) and searched by the full-text search.
 */
export default {
  id: 'glossary',
  title: 'Glossar',
  terms: [
    ['Access Point', 'Gerät, das ein WLAN bereitstellt und an einen Switch-Port angeschlossen ist.'],
    ['Anschlusskabel', 'Kabel zwischen Endgerät und Netzwerkdose.'],
    ['Befund', 'Ergebnis einer Prüfregel, z. B. „Gerät ohne Seriennummer“; Schwere Fehler, Warnung oder Hinweis. Kann mit Begründung akzeptiert werden.'],
    ['Broadcast-Adresse', 'Letzte Adresse eines Netzes; sie erreicht alle Geräte im Netz und ist keinem Gerät zuweisbar.'],
    ['CIDR', 'Schreibweise für Adressbereiche: Netzadresse und Präfixlänge, z. B. 10.10.20.0/24 (256 Adressen).'],
    ['DNS-Name', 'Name, unter dem ein Gerät im Netz erreichbar ist, z. B. srv-01.muster.local.'],
    ['Dose', 'Netzwerkanschluss in der Wand oder im Bodentank, mit einem oder mehreren Anschlüssen (A, B).'],
    ['Fortschritt', 'Erfüllungsgrad je Dokumentbereich aus Prüfregeln und erledigten Aufgaben, dargestellt als Prozentwert und Ampel.'],
    ['Höheneinheit (HE)', 'Maß für die Höhe im Rack: 1 HE = 44,45 mm. Englisch: U (Unit).'],
    ['Patchfeld', 'Leiste im Rack, an der die Gebäudeverkabelung endet; Vorderseite für Patchkabel, Rückseite für Verlegekabel.'],
    ['Patchkabel', 'Kurzes, steckbares Kabel im Rack, z. B. zwischen Patchfeld und Switch.'],
    ['Pfad', 'Vollständige Verbindungskette von einem Port bis zum anderen Ende, z. B. PC → Dose → Patchfeld → Switch.'],
    ['Port', 'Einzelner Anschluss an einem Gerät, Patchfeld oder einer Dose.'],
    ['Rack', 'Normschrank (19 Zoll) für Server, Netzwerkgeräte und Patchfelder.'],
    ['RPO', 'Recovery Point Objective: maximal tolerierter Datenverlust, gemessen als Zeit seit der letzten Sicherung.'],
    ['RTO', 'Recovery Time Objective: maximal tolerierte Ausfallzeit bis zur Wiederherstellung.'],
    ['SLA', 'Service Level Agreement: vereinbarte Dienstgüte, z. B. Verfügbarkeit und Reaktionszeit.'],
    ['Switch', 'Netzwerkgerät, das Geräte im lokalen Netz verbindet; seine Ports legen das Netz (VLAN) fest.'],
    ['Trunk / getaggt', 'Port, über den mehrere VLANs gleichzeitig laufen, gekennzeichnet durch VLAN-Tags (IEEE 802.1Q).'],
    ['USV', 'Unterbrechungsfreie Stromversorgung: überbrückt Stromausfälle und fährt Geräte geordnet herunter.'],
    ['Verlegekabel', 'Fest im Gebäude verlegtes Kabel zwischen Dose und Patchfeld.'],
    ['VLAN', 'Virtuelles LAN: logische Trennung von Netzen auf denselben Switches.'],
  ].map(([term, text]) => ({ term, text })),
};
