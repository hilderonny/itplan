/** Help page: Technische Dokumentation (document). */
export default {
  id: 'technical-documentation',
  title: 'Technische Dokumentation',
  what: 'Die Technische Dokumentation beschreibt den Ist-Zustand der Infrastruktur: Standorte und Räume, Rackansichten, Geräteinventar, Netzplan (Grafik mit Firewalls, Switches, Patchfeldern und VLANs) und Netzübersicht, IP-Plan und Patchliste. Sie wird bei jedem Öffnen frisch aus den erfassten Daten erzeugt – es gibt nichts separat zu pflegen. Über den Browser wird sie gedruckt oder als PDF gespeichert.',
  when: [
    'Zur Übergabe an den Betrieb und als Anlage zum Übergabeprotokoll.',
    'Nach Änderungen an der Infrastruktur: neue Version drucken, damit Papier- und PDF-Stände aktuell bleiben.',
    'Für Dienstleister vor Ort (z. B. nur ein Standort über den Standortfilter).',
  ],
  content: [
    'Kopfzeile, Logo und die Versionsnummer dieses Dokuments in den Projekt-Stammdaten pflegen (jedes Dokument hat eine eigene Version)',
    'Vor dem Druck die „Offenen Befunde“ am Ende des Dokuments prüfen',
    'Im Druckdialog „Als PDF speichern“ wählen, die Kopf- und Fußzeilen des Browsers ausschalten',
  ],
  example: '<p>Dokumentversion 1.0 zur Abnahme, danach 1.1 nach dem Tausch eines Switches. Das PDF wird als „Technische Dokumentation Musterfirma v1.1.pdf“ abgelegt.</p>',
  mistakes: [
    'PDF ändern statt der Daten – beim nächsten Erzeugen ist die Änderung verloren.',
    'Versionsnummer nicht erhöhen: Dann ist nicht erkennbar, welcher Ausdruck aktuell ist.',
  ],
  further: ['BSI IT-Grundschutz: OPS.1.1.2 Ordnungsgemäße IT-Administration (Dokumentation)', 'ITIL 4: Service Configuration Management'],
};
