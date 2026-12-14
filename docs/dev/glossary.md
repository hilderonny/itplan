# Glossary: German domain term ↔ identifier

| German (spec / UI) | Store / identifier | Notes |
|---|---|---|
| Projekt | `project` | status: Planung `planning`, Umsetzung `implementation`, Übergeben `handedOver`, Im Betrieb `operation` |
| Standort | `site` | |
| Raum | `room` | Typ → choice list `roomType` |
| Kontakt | `contact` | |
| Rack | `rack` | Höheneinheiten = `heightUnits` |
| Gerät | `device` | Name = `name`; Typ → `deviceType`; Arbeitsplatz = `workplace`; HE-Position = `rackPosition` |
| Port | `port` | Anschluss (A, B, 12) = `connector`; Netz des Switch-Ports = `networkId` / `taggedNetworkIds`; Seite front/back = `side`; gekoppelter Port = `coupledPortId`; Vermerk „frei“ = `markedFree` |
| Patchfeld | `patchPanel` | |
| Dose | `outlet` | |
| Verbindung / Kabel | `cable` | Art = `kind` (Anschluss- `connection`, Verlege- `installation`, Patchkabel `patch`) |
| WLAN / SSID | `wlan` / `ssid` | Verschlüsselung `security`, Band `band`, Access Points `accessPointIds` |
| VPN-Verbindung | `vpn` | Gegenstelle `remoteEndpoint`, entfernte Netze `remoteNetworks`, Verfahren `protocol` |
| Durchleitung (Powerline, Medienkonverter) | device port `coupledPortId` | path item `transit` |
| MAC-Adresse | `port.macAddress` | |
| Fasern / Dämpfung (LWL) | `cable.fibers` / `cable.attenuationDb` | |
| USV | device type `ups` | Leistung `capacityVA`/`capacityW`, Überbrückungszeit `runtimeMinutes` |
| Steckdosenleiste (PDU) | device type `pdu` | Steckplätze `socketCount`; senkrecht = ohne `rackPosition` |
| Einspeisung | `feedType` (`ups`/`mains`/`safeMains`), `feedUpsId` | Normales Netz / Ausfallsicheres Hausnetz |
| Stromkreis / Absicherung | `circuit` | |
| Netz | `network` | Adressbereich = `addressRange` |
| IP-Adresse | `ipAddress` | |
| Dienst | `service` | Startreihenfolge = `startOrder`; Abhängigkeiten = `dependsOnIds` |
| Backup-Job | `backupJob` | Ziel = `target`; Aufbewahrung = `retention` |
| Monitoring-Check | `monitoringCheck` | Was = `subject`; Alarmweg = `alertPath` |
| Runbook | `runbook` | Anlass = `occasion` |
| Berechtigung | `permission` | Ablageort Passwortsafe = `vaultLocation` |
| Notfallszenario | `emergencyScenario` | Auslöser = `trigger`; Wiederanlaufschritte = `recoverySteps` |
| Vertrag | `contract` | Art → `contractKind` |
| SLA | `sla` | |
| Test (Abnahme) | `acceptanceTest` | |
| Offener Punkt | `openItem` | |
| Aufgabe | `task` | Dokumentbereich = `area` |
| Akzeptierter Befund | `findingAcceptance` | key: ruleId + refType + refId; Begründung = `reason` |
| Auswahlliste | `choiceList` | global |
| Notiz / angelegt / geändert | `note` / `createdAt` / `updatedAt` | |
| Bezug (Gerät oder Dienst …) | `refType` + `refId` | |
| Befund | finding | result of a rule in `js/logic/rules.js`; Schwere: Fehler `error`, Warnung `warning`, Hinweis `hint` |
| Dokumentbereich | area | `technical`, `operations`, `security`, `organisation`, `acceptance` (`AREAS` in progress.js) |
| Fortschritt / Ampel | progress / light | `computeProgress`; light red/yellow/green/none |
| Pfadverfolgung | path tracing | derived, never stored |
| Benutzer | server table `user` | Benutzername `name`, vollständiger Name `displayName`, Rolle `role` |
| Rolle Administrator / Autor | `admin` / `author` | |
| Anmeldung / Sitzung | `login` / `session` | |
| Erstellt von (Dokument) | `createdBy` / `createdAt` (document options) | not stored |
