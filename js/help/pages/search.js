/** Help page: Suche. */
export default {
  id: 'search',
  title: 'Suche im Projekt',
  what: 'Die Suche findet jeden Eintrag eines Projekts über seinen Namen, alle Textfelder, die Notiz und die Namen verknüpfter Objekte – z. B. ein Gerät über seine Seriennummer, einen Backup-Job über den Namen des Servers oder einen offenen Punkt über den Verantwortlichen.',
  when: ['Wenn man nicht weiß, in welchem Bereich etwas erfasst ist.', 'Vor Ort: Seriennummer, Beschriftung oder IP-Adresse eingeben und direkt beim Eintrag landen.'],
  content: ['Suchfeld oben in der Projektnavigation, Enter startet die Suche', 'Mehrere Wörter grenzen ein: alle müssen vorkommen (z. B. „dateiserver restore“)', 'Groß- und Kleinschreibung spielt keine Rolle', 'Für Hilfetexte gibt es die eigene Suche im Nachschlagewerk'],
  example: '<p>„SB-R250-11“ → Gerät SRV-01 (Seriennummer: SB-R250-11). „10.10.10“ → alle IP-Adressen im Servernetz.</p>',
  mistakes: ['Ports und Kabel einzeln suchen – dafür ist die Pfadsuche unter „Pfade“ besser geeignet.'],
  further: [],
};
