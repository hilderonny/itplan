/** Help page: Assistent. */
export default {
  id: 'wizard',
  title: 'Assistent',
  what: 'Der Assistent führt Schritt für Schritt durch die Erfassung: Projekt, Räumlichkeiten, Hardware, Verkabelung, Netze. Er zeigt dieselben Daten wie die normalen Listen und speichert jede Eingabe sofort. Je Schritt sieht man, welche Angaben noch fehlen – das blockiert aber nicht.',
  when: ['Beim ersten Erfassen eines Projekts und für Einsteiger. Erfahrene Nutzer können direkt in den Bereichen arbeiten.'],
  content: ['Schritte der Reihe nach durchgehen', 'Hinweise „Fehlende Angaben“ abarbeiten oder bewusst übergehen', 'Jederzeit unterbrechen – der Assistent merkt sich den letzten Schritt'],
  example: '<p>Schritt 3 „Hardware“ meldet „Switch SW-ACC-01 hat keine Ports“ → Gerät öffnen, 48 Ports per Massenerfassung anlegen.</p>',
  mistakes: ['Hinweise ignorieren, ohne sie zu prüfen – viele davon tauchen später als Fehler in der Fortschrittsprüfung auf.'],
  further: [],
};
