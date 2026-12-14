/** Help page: Benutzer und Anmeldung. */
export default {
  id: 'users',
  title: 'Benutzer und Anmeldung',
  what: 'Die Anwendung läuft auf einem Server; alle Daten liegen zentral in dessen Datenbank. Jede Person meldet sich mit eigenem Benutzernamen an. Der vollständige Name des angemeldeten Benutzers steht in jedem erzeugten Dokument (Deckblatt und Fußzeile) zusammen mit Datum und Uhrzeit der Erstellung. Es gibt zwei Rollen: „Administrator“ verwaltet zusätzlich die Benutzer, „Autor“ erfasst Daten und erzeugt Dokumente.',
  when: ['Wenn eine neue Person an der Dokumentation mitarbeitet.', 'Wenn jemand sein Passwort vergessen hat oder ausscheidet.', 'Um das eigene Passwort zu ändern (Menü „Benutzer“).'],
  content: [
    'Benutzername für die Anmeldung (z. B. „mmeier“)',
    'Vollständiger Name – erscheint als Ersteller in den Dokumenten',
    'Rolle: Administrator oder Autor',
    'Passwort mit mindestens 8 Zeichen; bei Änderung durch einen Administrator wird der Benutzer überall abgemeldet',
  ],
  example: '<p>Benutzername <code>mmeier</code>, Name „Maria Meier“, Rolle Autor. Ein Dokument zeigt dann auf dem Deckblatt „Erstellt von: Maria Meier, 14.12.2026 10:32“.</p>',
  mistakes: [
    'Ein gemeinsames Konto für mehrere Personen – dann ist nicht erkennbar, wer ein Dokument erstellt hat.',
    'Den letzten Administrator löschen oder herabstufen wollen – das verhindert die Anwendung.',
    'Die Verbindung ist unverschlüsselt (HTTP): Passwörter nur im internen Netz verwenden und nicht für andere Systeme wiederverwenden.',
  ],
  further: ['Passwort des Administrators vergessen: auf dem Server „node server/server.js reset-password admin NEUESPASSWORT“ ausführen (siehe README).'],
};
