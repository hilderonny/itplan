/** Help page: Kontakte und Eskalation. */
export default {
  id: 'contacts',
  title: 'Kontakte und Eskalationsliste',
  what: 'Die Kontaktliste enthält alle Personen und Firmen, die der Betrieb erreichen muss: interne Ansprechpartner, Dienstleister, Hersteller-Hotlines, Provider. Die Eskalationsstufe legt fest, wer bei einer Störung in welcher Reihenfolge informiert wird.',
  when: ['Immer – ohne aktuelle Kontakte verzögert sich jede Störung.'],
  content: ['Name, Firma, Rolle', 'Telefon und E-Mail (bei Hotlines auch Kunden- oder Vertragsnummer in der Notiz)', 'Eskalationsstufe für Störungen', 'Vertretung'],
  example: '<table><tr><th>Stufe</th><th>Name</th><th>Rolle</th><th>Telefon</th></tr><tr><td>1</td><td>IT-Hotline Systemhaus</td><td>Störungsannahme</td><td>0123 456-0</td></tr><tr><td>2</td><td>Erika Beispiel</td><td>IT-Leitung</td><td>0123 456-11</td></tr></table>',
  mistakes: ['Private Mobilnummern ohne Einverständnis.', 'Liste wird nach Personalwechseln nicht aktualisiert.'],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "contact": {
      "name": "IT-Hotline",
      "company": "Systemhaus Beispiel GmbH",
      "role": "Störungsannahme",
      "phone": "0123 456-0",
      "email": "hotline@systemhaus.example",
      "escalationLevel": 1
    }
  },
  further: ['BSI IT-Grundschutz: DER.2.1 Behandlung von Sicherheitsvorfällen (Meldewege)'],
};
