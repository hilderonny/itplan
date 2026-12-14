# itplan – IT-Betriebsübergabe

Werkzeug für die Übergabe von IT-Infrastrukturprojekten an den Betrieb. Die Anwendung führt durch das Erfassen aller nötigen Informationen (Standorte, Hardware, Verkabelung, Netze, Dienste, Betrieb, Sicherheit, Verträge, Abnahme) und erzeugt daraus druckfertige Dokumente. Jede Information wird genau einmal erfasst und überall verwendet, wo sie gebraucht wird.

## Eigenschaften

- Schlanke Client-Server-Anwendung: Node.js-Server ohne zusätzliche Pakete, Daten zentral in einer SQLite-Datei
- Anmeldung mit Benutzerkonten (Rollen Administrator und Autor); erzeugte Dokumente nennen Ersteller sowie Datum und Uhrzeit
- Es werden keine Daten an fremde Server gesendet; alle Bibliotheken liegen im Repository
- Export und Import als JSON-Datei, pro Projekt oder komplett

## Installation unter Linux

Voraussetzung: **Node.js 22.13 oder neuer** (enthält SQLite). Weitere Pakete werden nicht benötigt.

```bash
git clone https://github.com/hilderonny/itplan.git /opt/itplan
```

```bash
cd /opt/itplan && npm start
```

Beim ersten Start wird der Benutzer `admin` angelegt und sein Passwort im Log ausgegeben (oder vorher über `ITPLAN_ADMIN_PASSWORD` festgelegt). Die Anwendung ist dann unter `http://<server>:8080/` erreichbar. Nach der Anmeldung unter **Benutzer** das Passwort ändern und Konten für alle Verfasser anlegen.

Einstellungen über Umgebungsvariablen:

| Variable | Bedeutung | Standard |
|---|---|---|
| `ITPLAN_PORT` | Port | `8080` |
| `ITPLAN_HOST` | Adresse, auf der der Server lauscht | `0.0.0.0` |
| `ITPLAN_DB` | Pfad der Datenbankdatei | `data/itplan.db` im Programmverzeichnis |
| `ITPLAN_ADMIN_PASSWORD` | Passwort des Benutzers `admin` beim allerersten Start | zufällig |

### Als Dienst (systemd)

Datei `/etc/systemd/system/itplan.service`:

```ini
[Unit]
Description=itplan IT-Betriebsübergabe
After=network.target

[Service]
User=itplan
WorkingDirectory=/opt/itplan
ExecStart=/usr/bin/node --disable-warning=ExperimentalWarning server/server.js
Environment=ITPLAN_PORT=8080
Environment=ITPLAN_DB=/var/lib/itplan/itplan.db
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo useradd --system itplan && sudo mkdir -p /var/lib/itplan && sudo chown itplan /var/lib/itplan
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now itplan
```

Das Startpasswort steht dann in `journalctl -u itplan`.

### Passwort vergessen

```bash
sudo -u itplan ITPLAN_DB=/var/lib/itplan/itplan.db node server/server.js reset-password admin NEUESPASSWORT
```

### Aktualisieren

```bash
cd /opt/itplan && git pull && sudo systemctl restart itplan
```

### Sicherheit und Datensicherung

- Die Verbindung ist unverschlüsselt (HTTP). Nur im internen Netz betreiben. Für HTTPS kann ein Reverse Proxy (z. B. nginx) vorgeschaltet werden; die Anwendung funktioniert auch unter einem Unterpfad.
- Datensicherung: die Datenbankdatei sichern (am besten bei gestopptem Dienst oder mit `sqlite3 itplan.db ".backup sicherung.db"`). Zusätzlich lassen sich alle Projekte unter **Export / Import** als JSON-Datei sichern.

## Ausprobieren

Unter `examples/beispielprojekt.json` liegt ein fiktives Beispielprojekt, das über **Export / Import** eingelesen werden kann.

## Stand

Alle Ausbaustufen der [Spezifikation](docs/spezifikation.md) sind umgesetzt: Standorte, Räume, Racks, Geräte, Ports, Patchfelder, Dosen, Verkabelung mit Pfadverfolgung, Netze, IP-Adressen, WLAN, VPN, Stromversorgung, Betrieb, Sicherheit, Organisation, Abnahme, Fortschritt mit Prüfregeln, Suche, druckfertige Dokumente sowie Datenexport für NetBox und Tabellen. Seit Dezember 2026 läuft die Anwendung als Client-Server-Anwendung mit Benutzerverwaltung statt offline im Browser.

## Entwicklung

Reines HTML, CSS und JavaScript (ES-Module, Vue 3) ohne Build-Schritt; der Server nutzt nur eingebaute Node.js-Module. Lokal starten mit `npm start`, testen mit `npm test`.

Hinweise für die Weiterentwicklung stehen in `CLAUDE.md` und `docs/dev/`.

## Lizenz

[0BSD](LICENSE). Enthält Vue.js (MIT-Lizenz, © Yuxi (Evan) You und Vue-Mitwirkende) unter `js/vendor/`.
