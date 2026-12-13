# itplan – IT-Betriebsübergabe

Werkzeug für die Übergabe von IT-Infrastrukturprojekten an den Betrieb. Die Anwendung führt durch das Erfassen aller nötigen Informationen (Standorte, Hardware, Verkabelung, Netze, Dienste, Betrieb, Sicherheit, Verträge, Abnahme) und erzeugt daraus druckfertige Dokumente. Jede Information wird genau einmal erfasst und überall verwendet, wo sie gebraucht wird.

**Anwendung öffnen:** https://hilderonny.github.io/itplan/

## Eigenschaften

- Läuft vollständig im Browser, ohne Server und ohne Anmeldung
- Funktioniert offline und lässt sich als App installieren
- Alle Daten bleiben lokal im Browser (IndexedDB) – es werden keine Daten an fremde Server gesendet
- Export und Import als JSON-Datei, pro Projekt oder komplett

## Datensicherung

Der Browserspeicher ersetzt keine Datensicherung. Exportiere deine Daten regelmäßig über **Export / Import** und bewahre die Datei sicher auf. Das Datum des letzten Exports steht unter **Export / Import**.

## Ausprobieren

Unter `examples/beispielprojekt.json` liegt ein fiktives Beispielprojekt, das über **Export / Import** eingelesen werden kann.

## Stand

Ausbaustufe 1 (Grundgerüst: Projektverwaltung, Export/Import, Offline-Betrieb) ist umgesetzt. Ausbaustufe 2 ist ebenfalls fertig: Standorte, Räume, Racks, Geräte, Ports, Patchfelder, Dosen, Verbindungen, Netze, IP-Adressen, Pfadverfolgung, Hilfe zu jedem Bereich mit Nachschlagewerk sowie die Pflege der Auswahllisten. Ausbaustufe 3 liefert die Technische Dokumentation als Druckansicht (Rackansichten, Geräteinventar, Netze, IP-Plan, Patchliste), die über den Browser als PDF gespeichert werden kann. Ausbaustufe 6 ergänzt Abnahmetests, offene Punkte, das Dokument „Abnahme und Abschluss“ mit Übergabeprotokoll, einen grafischen Netzplan und eine Suche im Projekt – damit sind alle Ausbaustufen der Spezifikation umgesetzt. Ergänzt wurden außerdem WLANs, VPN-Verbindungen, MAC-Adressen, Powerline-Adapter und Medienkonverter (Pfadverfolgung läuft hindurch) sowie LWL-Angaben (Fasern, Dämpfung). Über „Beispiel als Vorlage übernehmen“ in der Hilfe eines Formulars lassen sich leere Felder mit Musterwerten vorbelegen. USVs und Steckdosenleisten werden mit ihrer Einspeisung (USV, normales Netz, ausfallsicheres Hausnetz) gepflegt, die Netzteile der Rack-Geräte mit ihrem Steckplatz; daraus ergeben sich Redundanz- und Auslastungsprüfungen und das Verhalten bei Stromausfall. Die Inventar- und Netzdaten lassen sich als CSV für NetBox (Importformat) und als Tabellen für Excel exportieren. Ausbaustufe 5 ergänzt Betrieb (Dienste, Backups, Monitoring, Runbooks), Sicherheit (Berechtigungen, Notfallszenarien) und Organisation (Kontakte, Verträge, SLAs) samt Prüfregeln und den Dokumenten Betriebshandbuch, Sicherheit und Notfall sowie Organisatorisches. Ausbaustufe 4 ergänzt den Fortschritt: automatische Prüfregeln, eine Checkliste mit Aufgaben und eine Ampel je Dokumentbereich. Die weiteren Stufen sind in der [Spezifikation](docs/spezifikation.md) beschrieben.

## Entwicklung

Reines HTML, CSS und JavaScript (ES-Module, Vue 3) ohne Build-Schritt. Zum lokalen Starten genügt ein beliebiger statischer Webserver, z. B.:

```bash
python3 -m http.server
```

Hinweise für die Weiterentwicklung stehen in `CLAUDE.md` und `docs/dev/`.

## Lizenz

[0BSD](LICENSE). Enthält Vue.js (MIT-Lizenz, © Yuxi (Evan) You und Vue-Mitwirkende) unter `js/vendor/`.
