/** Help page: CSV-Import von Inventarlisten. */
export default {
  id: 'csv-import',
  title: 'CSV-Import von Inventarlisten',
  what: 'Mit dem CSV-Import übernimmst du vorhandene Gerätelisten – etwa aus Excel, einem Inventarisierungswerkzeug oder vom Lieferanten – in das Projekt, statt jedes Gerät einzeln zu erfassen. Neben den Gerätedaten werden Raum oder Rack mit HE-Position, IP-Adresse (in das passende Netz) und MAC-Adresse übernommen.',
  when: ['Zu Projektbeginn, wenn es schon eine Inventarliste gibt.', 'Nach einer Lieferung: Lieferschein mit Seriennummern einlesen und vorhandene Geräte aktualisieren.'],
  content: [
    'Erste Zeile: Spaltenüberschriften; je Gerät eine Zeile; Trennzeichen Semikolon, Komma oder Tab',
    'Pflicht ist nur der Name; Typ, Hersteller, Modell, Seriennummer, Firmware, Raum, Rack, HE (z. B. „20-21“), Arbeitsplatz, IP, DNS-Name, MAC und Notiz sind optional',
    'Räume, Racks und Netze vorher anlegen – sie werden über ihren Namen bzw. Adressbereich zugeordnet',
    'Vorhandene Geräte werden über Seriennummer oder Namen erkannt und aktualisiert; leere Zellen ändern nichts',
    'Vor dem Import die Vorschau prüfen: Hinweise zeigen unbekannte Typen, fehlende Räume, doppelte IPs',
  ],
  example: '<pre>Name;Typ;Hersteller;Modell;Seriennummer;Rack;HE;IP-Adresse;MAC-Adresse\nSRV-03;Server;Serverbau AG;R350;SB-R350-01;RK-01;10-11;10.10.10.13;00:1A:2B:00:00:13\nPC-104;PC;Rechner KG;Office 5;RK-O5-104;;;;00:1A:2B:10:01:04</pre>',
  mistakes: ['Excel speichert „CSV (Trennzeichen-getrennt)“ in älterer Kodierung – das wird erkannt; Umlaute trotzdem in der Vorschau prüfen.', 'IP-Adressen ohne passendes Netz: erst die Netze mit Adressbereich anlegen.', 'Gleicher Name mehrfach in der Datei – nur die erste Zeile wird übernommen.'],
  further: [],
};
