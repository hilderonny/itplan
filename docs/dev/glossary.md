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
| Aufgabe | `task` | |
| Akzeptierter Befund | `findingAcceptance` | |
| Auswahlliste | `choiceList` | global |
| Notiz / angelegt / geändert | `note` / `createdAt` / `updatedAt` | |
| Bezug (Gerät oder Dienst …) | `refType` + `refId` | |
| Befund | finding | result of a progress rule (stage 4) |
| Pfadverfolgung | path tracing | derived, never stored |
