/** Help page: Berechtigungskonzept (example from the spec). */
export default {
  id: 'permissions',
  title: 'Berechtigungskonzept',
  what: 'Das Berechtigungskonzept beschreibt, wer mit welchem Konto welche Rechte auf welchen Systemen hat und wer diese Rechte vergibt und prüft.',
  when: ['Sobald mehr als eine Person administriert.', 'Wenn externe Dienstleister Zugriff haben.', 'Wenn personenbezogene Daten verarbeitet werden.'],
  content: ['Rollen und Konten je Rolle', 'Rechteumfang je System', 'Vergabe- und Entzugsprozess', 'Prüfrhythmus', 'Notfallkonten', 'Ablage der Zugangsdaten (nur der Ort im Passwortsafe)'],
  example: '<table><tr><th>Rolle</th><th>Konto</th><th>System</th><th>Rechte</th></tr><tr><td>Domänen-Admin</td><td>adm-mueller</td><td>Active Directory</td><td>Vollzugriff</td></tr><tr><td>Netzwerk-Admin</td><td>netadmin</td><td>SW-CORE-01, SW-ACC-01</td><td>Konfiguration</td></tr><tr><td>Backup-Operator</td><td>svc-backup</td><td>NAS-01</td><td>Sichern und Wiederherstellen</td></tr></table>',
  mistakes: ['Gemeinsam genutzte Admin-Konten.', 'Keine regelmäßige Überprüfung der Rechte.', 'Passwörter im Dokument.'],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "permission": {
      "role": "Domänen-Admin",
      "account": "adm-beispiel",
      "scope": "Vollzugriff",
      "vaultLocation": "Tresor „IT-Admin“ › Domänen-Admin"
    }
  },
  further: ['BSI IT-Grundschutz: ORP.4 Identitäts- und Berechtigungsmanagement', 'DSGVO Art. 32 (Zugriffskontrolle)'],
};
