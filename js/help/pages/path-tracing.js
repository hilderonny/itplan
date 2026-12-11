/** Help page: Pfadverfolgung. */
export default {
  id: 'path-tracing',
  title: 'Pfadverfolgung',
  what: 'Die Pfadverfolgung zeigt von jedem Port aus den vollständigen Weg bis zum anderen Ende: vom PC über Dose und Patchfeld bis zum Switch-Port. Aus dem Switch-Port am Ende ergibt sich das Netz. Jedes Kästchen ist ein Port, jede Linie ein Kabel mit Art, Kategorie, Farbe und Länge.',
  when: [
    'Bei Störungen: „An welchem Switch-Port hängt Dose D-104?“',
    'Bei Umbauten: Welche Arbeitsplätze sind von einem Switch-Port betroffen?',
    'Zur Kontrolle der Dokumentation: Wo bricht ein Pfad ab?',
  ],
  content: [
    'Wird automatisch aus Ports und Verbindungen berechnet – nichts zusätzlich eintragen',
    'Ein unterbrochener Pfad wird rot markiert und nennt die Stelle, z. B. „Patchfeld PF-01, Port 7 (Vorderseite): kein Kabel“',
  ],
  example: '<p>Suche „D-101“: Anschluss A führt von PC-101 über D-101 und PF-01 Port 1 zu SW-ACC-01 Gi1/0/1 – Netz Clients (VLAN 20).</p>',
  mistakes: [
    'Pfad endet am Patchfeld: Das Patchkabel zum Switch fehlt in der Dokumentation (oder tatsächlich).',
    'Kein Netz ermittelt: Am Switch-Port ist kein Netz eingetragen.',
  ],
  further: ['TIA-606: Administration Standard'],
};
