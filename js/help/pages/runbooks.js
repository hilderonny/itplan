/** Help page: Runbooks. */
export default {
  id: 'runbooks',
  title: 'Runbooks',
  what: 'Ein Runbook ist eine Schritt-für-Schritt-Anleitung für eine wiederkehrende Tätigkeit oder eine bekannte Störung, z. B. „Neustart Dateiserver“ oder „Benutzer anlegen“. Es soll so geschrieben sein, dass auch eine Vertretung die Aufgabe sicher erledigen kann.',
  when: ['Für Tätigkeiten, die selten vorkommen oder Fehler verzeihen nicht (Updates, Neustarts, Wiederherstellung).', 'Für bekannte Störungen mit bekannter Lösung.'],
  content: ['Titel und Anlass', 'Bezug zu Gerät oder Dienst', 'Nummerierte, prüfbare Schritte – inklusive Kontrolle, dass es funktioniert hat'],
  // Benennung und Abkürzungen (übliche Präfixe, Bezug zu Normen)
  naming: [
    "Titel als Tätigkeit + Objekt, z. B. „Neustart Dateiserver“, „Benutzer anlegen“, „Zertifikat erneuern Firewall“.",
  ],
  example: '<p><strong>Neustart Dateiserver (SRV-02)</strong> – Anlass: monatliche Updates<br>1. Nutzer 15 Minuten vorher informieren<br>2. Offene Dateien prüfen<br>3. Updates installieren und neu starten<br>4. Freigaben von einem Client aus testen<br>5. Monitoring auf grün prüfen</p>',
  mistakes: ['Schritte wie „Server prüfen“ ohne Angabe, wie.', 'Zugangsdaten im Runbook – sie gehören in den Passwortsafe.'],
  // Musterwerte für „Beispiel als Vorlage übernehmen“ (je Bereich; nur leere Felder werden vorbelegt)
  templates: {
    "runbook": {
      "title": "Neustart Dateiserver",
      "occasion": "monatliche Updates",
      "steps": [
        "Nutzer 15 Minuten vorher informieren",
        "Offene Dateien prüfen",
        "Updates installieren und neu starten",
        "Freigaben von einem Client aus testen",
        "Monitoring auf grün prüfen"
      ]
    }
  },
  further: ['ITIL 4: Service Operation, Standard Changes'],
};
