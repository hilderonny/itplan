/** Help page: Datenexport (CSV, NetBox). */
export default {
  id: 'data-export',
  title: 'Datenexport für NetBox und Tabellen',
  what: 'Der Datenexport überträgt die erfassten Inventar- und Netzdaten in andere Systeme. Für NetBox entsteht je Objekttyp eine CSV-Datei im Importformat von NetBox (Standorte, Räume, Racks, Hersteller, Rollen, Gerätetypen, Geräte, Schnittstellen, Patchfeld- und Dosenports, VLANs, Netze, IP-Adressen, Kabel, WLANs, VPN-Tunnel, Kontakte und die Stromversorgung: Stromverteilungen, Einspeisungen, Netzteile, Steckplätze und Stromkabel). Für Tabellenkalkulationen gibt es Listen mit deutschen Spaltennamen. Der Export ist keine Datensicherung – dafür gibt es den JSON-Export unter „Export / Import“.',
  when: ['Wenn der Betrieb die Dokumentation in NetBox oder einem anderen DCIM-/IPAM-System weiterführt.', 'Für Bestelllisten, Abgleich mit der Buchhaltung oder Inventur.'],
  content: [
    'NetBox: Dateien in der Nummernreihenfolge importieren (01-sites bis 22-power-cables) – spätere Dateien verweisen über Namen auf frühere Objekte',
    'Patchfelder und Dosen werden in NetBox als Geräte mit Vorder- und Rückseitenports angelegt (Rolle „Patchfeld“ bzw. „Netzwerkdose“, Hersteller „Generisch“)',
    'Geräte ohne Hersteller oder Modell erhalten „Unbekannt“ bzw. „… (Modell unbekannt)“ – vorher ergänzen, wenn NetBox saubere Gerätetypen haben soll',
    'IP-Adressen werden einer Schnittstelle nur zugeordnet, wenn eindeutig ist, welche (Port im selben Netz oder einziger Port); sonst steht das Gerät in der Beschreibung',
    'Stromversorgung: normales und ausfallsicheres Hausnetz werden je Standort zu einer Stromverteilung (Power panel) mit einer Einspeisung (Power feed) je Steckdosenleiste bzw. USV; Netzteile werden zu Power ports, Steckplätze und USV-Ausgänge zu Power outlets. Spannung 230 V einphasig wird angenommen – in NetBox bei Bedarf anpassen',
    'Spaltennamen und Auswahlwerte entsprechen NetBox 3.6 und 4.x; bei abweichender Version einzelne Spalten in NetBox beim Import zuordnen oder entfernen',
  ],
  example: '<p>NetBox: <em>Organization › Sites › Import</em> → Inhalt von <code>01-sites.csv</code> einfügen → Absenden. Danach <code>02-locations.csv</code> unter <em>Locations › Import</em> usw.</p>',
  mistakes: [
    'Dateien in falscher Reihenfolge importieren – NetBox meldet dann, dass z. B. der Standort eines Racks nicht existiert.',
    'Gleiche Namen in verschiedenen Projekten in dieselbe NetBox importieren – Gerätenamen müssen je Standort eindeutig sein.',
    'Tabellen-Export in NetBox verwenden – er hat deutsche Spaltennamen und ist für Tabellenkalkulationen gedacht.',
  ],
  further: ['NetBox-Dokumentation: Bulk Import (CSV)'],
};
