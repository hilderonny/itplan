# Spezifikation Betriebsübergabe-Tool

Dec 10, 2026 · @Ronny

## Ziel und Rahmenbedingungen

Die Anwendung führt durch das Erfassen aller Informationen, die für die Übergabe von IT-Infrastrukturprojekten an den Betrieb nötig sind. Sie erzeugt daraus jederzeit druckfertige Dokumente. Jede Information wird genau einmal erfasst und überall verwendet, wo sie gebraucht wird.

**Rahmenbedingungen**

- Ein einzelner Benutzer, kein Server, keine Anmeldung
- Mehrere Projekte, jedes Projekt mit einem oder mehreren Standorten
- Lebende Dokumentation: Die Daten werden nach der Übergabe weiter gepflegt, ein Export ist jederzeit möglich
- Ausgabe als speziell formatiertes HTML, das über den Browser als PDF gedruckt wird

**Abgedeckte Dokumentbereiche**

1. Technische Dokumentation (Ist-Zustand)
2. Betriebshandbuch
3. Sicherheit und Notfall
4. Organisatorisches
5. Abnahme und Abschluss

## Architektur und Technik

Die Anwendung ist eine reine Browser-Anwendung (PWA) ohne Backend. Sie läuft vollständig offline.

| Baustein | Umsetzung |
| --- | --- |
| Oberfläche | HTML, CSS, JavaScript (ES-Module); Vue.js 3 als lokal abgelegtes ES-Modul, ohne Build-Schritt |
| Datenspeicher | IndexedDB für alle Fachdaten; localStorage nur für UI-Einstellungen (z. B. zuletzt geöffnetes Projekt) |
| Offline | Service Worker cacht alle Dateien; Web-App-Manifest für Installation |
| Datentransfer | Export und Import als JSON-Datei, pro Projekt oder komplett |
| Dokumente | Eigene Druckansicht in HTML mit Druck-CSS; Grafiken als SVG |
| Persistenz | `navigator.storage.persist()` anfordern, damit der Browser die Daten nicht automatisch löscht |

**Grundsätze**

- Keine externen Laufzeitabhängigkeiten aus dem Internet; alle Bibliotheken liegen lokal im Projekt
- Kein Build-Schritt: reine JavaScript-Module, die der Browser direkt lädt; Vue-Komponenten als JS-Module mit Template-Strings, keine .vue-Dateien
- Jeder Datensatz hat eine UUID, damit Importe von anderen Arbeitsplätzen ohne Konflikte zusammengeführt werden können
- Das JSON-Format trägt eine Schema-Version; beim Import werden ältere Versionen migriert
- Regelmäßiger Export als Datensicherung, da Browserspeicher keine Sicherung ersetzt (Erinnerung in der Oberfläche)

## Datenmodell

Das Datenmodell ist das Herzstück. Dokumente speichern keine eigenen Inhalte, sondern lesen nur aus diesen Entitäten. Jede Entität gehört zu genau einem Projekt.

| Bereich | Entität | Wichtige Felder | Beziehungen |
| --- | --- | --- | --- |
| Organisation | Projekt | Name, Beschreibung, Status, Zeitraum | hat Standorte |
| Organisation | Standort | Name, Adresse | hat Räume |
| Organisation | Raum | Bezeichnung, Typ (Büro, Serverraum) | hat Racks, Dosen |
| Organisation | Kontakt | Name, Firma, Rolle, Telefon, E-Mail | zu Verträgen, Geräten |
| Infrastruktur | Rack | Bezeichnung, Höheneinheiten | in Raum, hat Geräte |
| Infrastruktur | Gerät | Typ (Server, Switch, Firewall, USV, PC, Drucker …), Arbeitsplatz bei Endgeräten, Hersteller, Modell, Seriennummer, Firmware, HE-Position | in Rack, hat Ports, Dienste |
| Infrastruktur | Port | Nummer, Typ, Geschwindigkeit, Seite (Front oder Rückseite bei Dose und Patchfeld), gekoppelter Port | an Gerät oder Patchfeld, verbunden mit Port |
| Infrastruktur | Patchfeld | Bezeichnung, Anzahl Ports | in Rack |
| Infrastruktur | Dose | Bezeichnung | in Raum, hat Ports je Anschluss (z. B. A, B) |
| Infrastruktur | Verbindung | Port A, Port B, Art (Anschluss-, Verlege-, Patchkabel), Kategorie, Farbe, Länge, Beschriftung | verbindet zwei Ports |
| Netz | Netz | Name, Zweck, Adressbereich, VLAN (optional) | hat IP-Adressen |
| Netz | IP-Adresse | Adresse, DNS-Name | Netz und Gerät |
| Betrieb | Dienst | Name, Beschreibung, Abhängigkeiten, Startreihenfolge | läuft auf Gerät |
| Betrieb | Backup-Job | Ziel, Zeitplan, Aufbewahrung, letzter Restore-Test | sichert Gerät oder Dienst |
| Betrieb | Monitoring-Check | Was, Schwellwert, Alarmweg | für Gerät oder Dienst |
| Betrieb | Runbook | Titel, Anlass, Schritte | zu Gerät oder Dienst |
| Sicherheit | Berechtigung | Rolle, Konto, Umfang, Ablageort Passwortsafe | zu Gerät oder Dienst |
| Sicherheit | Notfallszenario | Auslöser, RTO, RPO, Wiederanlaufschritte | betrifft Dienste |
| Organisation | Vertrag | Art (Wartung, Lizenz, Support), Laufzeit, Ende | mit Kontakt, deckt Geräte ab |
| Organisation | SLA | Dienst, Verfügbarkeit, Reaktionszeit | zu Dienst |
| Abnahme | Test | Art, Datum, Ergebnis, Nachweis | zu Gerät oder Dienst |
| Abnahme | Offener Punkt | Beschreibung, Verantwortlich, Fälligkeit, Status | zu beliebiger Entität |
| Abnahme | Aufgabe | Beschreibung, Status, erledigt am | manuelle Checkliste |

**Grundsätze**

- Beziehungen werden über IDs gespeichert, nie durch kopierte Texte
- Die Netzzugehörigkeit einer Dose ergibt sich aus der Verbindungskette Dose → Patchfeld → Switch → Netz und wird nicht separat eingetragen
- Typen wie Gerätetyp oder Kabeltyp sind konfigurierbare Auswahllisten
- Jede Entität hat ein Notizfeld und Zeitstempel (angelegt, geändert)

## Pfadverfolgung im Netz

Von jedem Port aus, egal ob an Endgerät, Dose, Patchfeld oder Switch, zeigt die Anwendung den vollständigen Pfad bis zum anderen Ende. Die Richtung lässt sich umkehren.

&#91;embedded content: Pfadansicht · Endgerät bis Switch-Port\]

Jedes Kästchen ist ein Port, jede Linie ein Kabel mit Art, Kategorie, Farbe und Länge. Das Netz ergibt sich aus dem Switch-Port am Ende.

**Voraussetzungen im Datenmodell**

- Jede Verbindung ist ein Kabel zwischen genau zwei Ports, mit Art (Anschluss-, Verlege-, Patchkabel), Kategorie, Farbe, Länge und Beschriftung
- Passive Komponenten (Dose, Patchfeld) haben je Anschluss einen Front- und einen Rückseiten-Port, die intern fest gekoppelt sind
- Endgeräte (PC, Drucker, Telefon) sind Geräte mit Ports und einem Arbeitsplatz

**Ablauf der Verfolgung**

1. Am Startport dem Kabel zum Gegenport folgen
2. Liegt der Gegenport an einer passiven Komponente, zur gekoppelten Seite wechseln und deren Kabel folgen
3. Wiederholen, bis ein aktives Gerät erreicht ist oder kein Kabel mehr folgt

**Darstellung und Bedienung**

- Senkrechte Kette als SVG; Kabelfarbe als Farbpunkt am Kabel
- Jedes Glied ist anklickbar und öffnet das Objekt
- Schnellsuche: Dose, Switch-Port oder Gerätename eingeben und direkt den Pfad sehen
- Unterbrochener Pfad wird markiert, z. B. „Pfad endet an Patchfeld PF-02, Port 12: kein Patchkabel“
- Pfade erscheinen auch in der Patchliste der Technischen Dokumentation
- Prüfregel für den Fortschritt: Pfade, die an einer passiven Komponente enden

## Wizard-Abläufe

Der Wizard ist eine geführte Ansicht auf dieselben Daten wie die normalen Listen und Formulare. Er speichert nach jedem Schritt und kann jederzeit unterbrochen und fortgesetzt werden.

**Abläufe je Bereich**

1. Projekt anlegen: Name, Zeitraum, Standorte
2. Räumlichkeiten: Räume je Standort, Racks je Raum
3. Hardware: Geräte je Rack, Ports und Patchfelder
4. Verkabelung: Dosen, Patchungen, Verbindungen zwischen Ports
5. Netze: Netze, IP-Adressen, Zuordnung zu Geräten
6. Dienste: Dienste je Server, Abhängigkeiten, Startreihenfolge
7. Betrieb: Backup-Jobs, Monitoring-Checks, Runbooks
8. Sicherheit und Notfall: Berechtigungen, Notfallszenarien
9. Organisatorisches: Kontakte, Verträge, SLAs
10. Abnahme: Tests, offene Punkte, Abschlussaufgaben

**Verhalten**

- Jeder Schritt zeigt, welche Angaben fehlen, blockiert aber nicht
- Folgevorschläge nach dem Speichern, z. B. „Server angelegt: Backup-Job anlegen?“ oder „Switch angelegt: Ports erzeugen?“
- Massenerfassung, wo sinnvoll: z. B. 48 Ports auf einmal anlegen oder Dosen als Bereich „D-101 bis D-124“
- Kopieren von Vorlagen: ein vorhandenes Gerät als Muster für weitere gleichartige Geräte
- Direkter Sprung aus dem Fortschrittsbereich zum passenden Wizard-Schritt

## Fortschritt: Regeln und manuelle Aufgaben

Der Fortschritt wird aus zwei Quellen berechnet: aus automatischen Prüfregeln über die Daten und aus manuell abgehakten Aufgaben. Daraus entstehen ein Prozentwert und eine Ampel je Dokumentbereich und für das ganze Projekt.

**Automatische Prüfregeln (Beispiele)**

| Regel | Bereich | Schwere |
| --- | --- | --- |
| Gerät ohne Seriennummer oder ohne Rack-Position | Technische Dokumentation | Warnung |
| Port eines Switches ohne Verbindung und ohne Vermerk „frei“ | Technische Dokumentation | Hinweis |
| Server ohne zugeordneten Backup-Job | Betriebshandbuch | Fehler |
| Backup-Job ohne Restore-Test oder Test älter als 12 Monate | Betriebshandbuch | Fehler |
| Dienst ohne Monitoring-Check | Betriebshandbuch | Warnung |
| Gerät ohne Wartungsvertrag oder Vertrag läuft in 90 Tagen ab | Organisatorisches | Warnung |
| Notfallszenario ohne RTO/RPO | Sicherheit und Notfall | Fehler |
| Offener Punkt ohne Verantwortlichen oder überfällig | Abnahme | Warnung |

**Umsetzung der Regeln**

- Jede Regel ist eine kleine Funktion: Eingabe Projektdaten, Ausgabe Liste von Befunden mit Verweis auf die betroffene Entität
- Regeln sind in einem Katalog registriert und einem Dokumentbereich zugeordnet
- Einzelne Befunde können bewusst als „akzeptiert“ markiert werden, mit Begründung

**Manuelle Aufgaben**

- Vordefinierte Checkliste je Projekt, z. B. „Schulung Betriebspersonal durchgeführt“ oder „Übergabeprotokoll unterschrieben“
- Eigene Aufgaben ergänzbar
- Status: offen, in Arbeit, erledigt; mit Datum

**Anzeige**

- Übersicht mit Ampel je Bereich und Liste aller offenen Befunde und Aufgaben
- Jeder Befund verlinkt auf das betroffene Objekt bzw. den passenden Wizard-Schritt

## Hilfe und Nachschlagewerk

Die Benutzer sind potenziell Einsteiger. Deshalb erklärt die Anwendung zu jedem Bereich, wozu er dient, wann er nötig ist und wie ein guter Inhalt aussieht.

**Zwei Zugänge**

- Kontexthilfe: In jedem Wizard-Schritt und Formular ein ausklappbares Hilfepanel sowie kurze Erläuterungen direkt an einzelnen Feldern
- Nachschlagewerk: eigener Bereich mit allen Hilfeseiten, Inhaltsverzeichnis, Glossar und Volltextsuche

**Aufbau einer Hilfeseite (einheitlich)**

1. Worum geht es? Kurze Erklärung in einfachen Worten
2. Wann brauche ich das? Typische Situationen und Auslöser, auch wann es entbehrlich ist
3. Was gehört hinein? Mindestinhalt als Checkliste
4. Beispiel: ein ausgefülltes Muster aus einem fiktiven Projekt
5. Häufige Fehler
6. Weiterführend: Verweise auf Normen und Standards (z. B. BSI IT-Grundschutz, ITIL)

**Beispiel: Hilfeseite Berechtigungskonzept**

- Worum geht es: wer mit welchem Konto welche Rechte auf welchen Systemen hat und wer diese Rechte vergibt und prüft
- Wann nötig: sobald mehr als eine Person administriert, externe Dienstleister Zugriff haben oder personenbezogene Daten verarbeitet werden
- Was gehört hinein: Rollen, Konten je Rolle, Rechteumfang, Vergabe- und Entzugsprozess, Prüfrhythmus, Notfallkonten, Ablage der Zugangsdaten
- Beispiel: Tabelle mit Rollen wie „Domänen-Admin“, „Netzwerk-Admin“ und „Backup-Operator“, jeweils mit Konten, Systemen und Rechten
- Häufige Fehler: gemeinsam genutzte Admin-Konten, keine regelmäßige Überprüfung, Passwörter im Dokument

**Umsetzung**

- Hilfetexte sind statische Inhalte der Anwendung (JS-Module mit HTML), nicht in IndexedDB; sie werden mit der App versioniert und offline gecacht
- Jede Hilfeseite hat eine ID; Wizard-Schritte, Formulare und Prüfregeln verweisen darauf
- Befunde aus der Fortschrittsprüfung verlinken auf die passende Hilfeseite
- Optional: Beispiel als Vorlage übernehmen, um Felder mit Musterwerten vorzubelegen
- Die Hilfe kann ausgeblendet werden, wenn man sie nicht mehr braucht (Einstellung in localStorage)

## Dokumentgenerierung

Jedes Dokument ist eine eigene Druckansicht in HTML, die beim Öffnen frisch aus den aktuellen Daten erzeugt wird. Der Benutzer druckt sie über den Browser als PDF.

**Dokumente**

| Dokument | Inhalt aus den Daten |
| --- | --- |
| Technische Dokumentation | Standorte, Rack-Ansichten, Geräteinventar, Netzplan, IP-Plan, Patchliste |
| Betriebshandbuch | Dienste, Startreihenfolge, Backup-Konzept, Monitoring, Runbooks |
| Sicherheit und Notfall | Berechtigungskonzept, Notfallszenarien mit RTO/RPO, Wiederanlauf |
| Organisatorisches | Kontakt- und Eskalationsliste, Verträge und Laufzeiten, SLAs |
| Abnahme und Abschluss | Testprotokolle, offene Punkte, Übergabeprotokoll mit Unterschriftsfeldern |

**Druckgestaltung**

- Druck-CSS mit `@page` (A4, Ränder), Seitenumbrüche vor Kapiteln, Tabellenköpfe wiederholen sich auf jeder Seite
- Deckblatt mit Projekt, Standort, Version und Stand-Datum; Inhaltsverzeichnis
- Optional ein Filter pro Dokument, z. B. nur ein Standort
- Ein Vermerk am Dokumentende listet offene Befunde aus der Fortschrittsprüfung

**Grafiken (SVG)**

- Rack-Ansicht: Höheneinheiten mit belegten Geräten, automatisch aus den Positionen
- Netzplan: Switches, Patchfelder und Netze; zunächst einfaches, regelbasiertes Layout, keine freie Zeichenfläche
- Abhängigkeiten der Dienste als einfacher Graph

**Vorlagen**

- Jedes Dokument ist ein JavaScript-Modul, das aus den Daten HTML erzeugt (Template-Literale)
- Wiederverwendbare Bausteine: Tabelle, Kapitel, Deckblatt, Grafik
- Eigenes Logo und Kopfzeile über Projekteinstellungen

## Ausbaustufen

Die Anwendung wird in kleinen, jeweils nutzbaren Stufen gebaut. Jede Stufe endet mit einer lauffähigen Version.

1. **Grundgerüst:** PWA mit Service Worker, IndexedDB-Schicht, Projektverwaltung, JSON-Export und -Import
2. **Inventar und Netz:** Standorte, Räume, Racks, Geräte, Ports, Patchfelder, Dosen, Verbindungen, Netze, IP-Adressen; Wizard für diese Bereiche. Testfall: der bestehende Netzplan für Büros und Serverraum
3. **Erstes Dokument:** Technische Dokumentation inklusive Rack-Ansicht und Patchliste als Druckansicht
4. **Fortschritt:** Regelkatalog, manuelle Aufgaben, Übersicht mit Ampel
5. **Betrieb, Sicherheit, Organisation:** restliche Entitäten, Wizard-Schritte und Dokumente
6. **Abnahme und Feinschliff:** Tests, offene Punkte, Übergabeprotokoll, Netzplan-Grafik, Suche
7. **Standortfilter beim Datenexport:** Export für NetBox und Tabellen wahlweise auf einen Standort beschränken, wie bei der Technischen Dokumentation
8. **Versionsnummern je Dokument:** Jedes der fünf Dokumente erhält eine eigene Versionsnummer (statt einer gemeinsamen Dokumentversion im Projekt); das Übergabeprotokoll nennt die Versionen der übergebenen Dokumente einzeln
9. **Stromversorgung: USVs und Steckdosenleisten:** USVs und Steckdosenleisten im Rack pflegen (Position im Rack, Anzahl Steckplätze). Für jede Steckdosenleiste wird festgelegt, woher sie ihren Strom bezieht: von einer USV (Auswahl der USV), aus dem normalen Netz oder aus dem ausfallsicheren Hausnetz; dazu Stromkreis bzw. Absicherung
10. **Stromversorgung: Netzteile der Rack-Geräte:** Je Gerät ein oder mehrere Netzteile erfassen (z. B. PSU 1 und PSU 2, Leistung) und festlegen, an welcher Steckdosenleiste und welchem Steckplatz jedes Netzteil angeschlossen ist. Prüfregeln (z. B. redundante Netzteile an derselben Steckdosenleiste oder derselben Einspeisung, Gerät ohne Stromanschluss, Auslastung einer USV), Darstellung in Rack-Ansicht und Technischer Dokumentation, Übernahme in den NetBox-Export

Stufen 7 bis 10 sind Erweiterungen nach Abschluss der ursprünglichen Planung.

Ab Stufe 2 entstehen die Hilfeseiten jeweils zusammen mit den Bereichen, die eine Stufe einführt.

## Hinweise für die Umsetzung mit Claude Code

Diese Spezifikation wird als Markdown exportiert und im Projektordner als `docs/spezifikation.md` abgelegt. Die `CLAUDE.md` verweist darauf und hält die festen Regeln fest.

**Inhalt der CLAUDE.md**

- Reine Browser-Anwendung, kein Backend, keine Daten an externe Server
- Alle Abhängigkeiten lokal im Projekt, offline lauffähig
- Fachdaten ausschließlich in IndexedDB über eine zentrale Datenschicht; keine direkten Zugriffe aus der Oberfläche
- Jede Information wird einmal gespeichert; Dokumente lesen nur und speichern nichts
- Oberflächen- und Hilfetexte auf Deutsch; jeder neue Bereich bringt seine Hilfeseite mit
- Testdaten: ein Beispielprojekt als JSON-Datei zum Import

**Vorgehen**

1. Claude Code im Plan-Modus starten und die Spezifikation lesen lassen
2. Zuerst das Datenmodell als Schema (Entitäten, Felder, Beziehungen) ausarbeiten und prüfen lassen, bevor Oberfläche entsteht
3. Je Ausbaustufe ein eigener Plan, eine Umsetzung und ein Test im Browser
4. Nach jeder Stufe einen JSON-Export als Sicherung der Testdaten

**Getroffene Entscheidungen**

- Framework: Vue.js 3 ohne Build-Schritt, nur ES-Module
- Gerätespezifische Felder: feste Spalten; bei Bedarf wird das Schema im Code erweitert (mit Migration für vorhandene Daten)
- Import-Konflikte (gleiche UUID, anderer Stand): nach Rückfrage überschreiben, kein Zusammenführen
