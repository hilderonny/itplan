/**
 * UI description of the domain entities: labels, form fields, list
 * columns, parents, child lists and warnings. Generic components
 * (EntityList, EntityForm) are driven entirely by these definitions.
 *
 * Field types:
 *   text, textarea, number, date, checkbox
 *   choice – value from a choice list (`list` = choice list id)
 *   ref    – id of a record in `store` (same project)
 *   port   – id of a port; rendered as searchable port picker (cables)
 *   polyRef – reference to a record of one of `stores` (e.g. device or
 *            service); stored in the record fields refType + refId
 *   refList – array of ids of records in `store` (e.g. covered devices)
 *   lines  – array of texts, edited as one line per entry (e.g. steps)
 *   select – fixed `options: [{value, label}]` (status values the program relies on)
 * More field properties: visibleWhen(record) – field is only shown (and
 * kept when saving) if this returns true; filter(candidate) – for ref
 * fields: which records are offered.
 * Optional field properties: required, default, hint (German help text
 * shown below the field), placeholder, min, max, listLabel (short column
 * header in lists), createOnly (only asked when creating; not stored on the
 * record, passed to afterCreate instead).
 *
 * Entity properties:
 *   label / labelPlural  German names
 *   title(record, byId)  display name of a record (byId: all project records)
 *   parents              [{ field, store }] — first filled one is the parent;
 *                        polymorphic: [{ field: 'refId', typeField: 'refType' }]
 *                        (breadcrumb, list filter, preset for "new")
 *   children             [{ store, field }] — lists shown on the detail page
 *   columns              field keys shown in lists
 *   beforeSave(record)   normalises a record before saving (optional)
 *   expand(record)       new records only: one input → several records
 *                        (e.g. outlet range „D-101 bis D-124“) (optional)
 *   afterCreate(saved, createValues)  runs once per created record, e.g. to
 *                        create ports (optional)
 *   helpId               id of the help page (js/help/)
 *   suggestions(saved)   follow-up suggestions after creating a record:
 *                        [{ text, query: {store, preset} | anchor }] (optional)
 *   warnings(record, ctx) German warnings, never blocking (optional);
 *                        ctx = { data, byId } of the current project
 *
 * To add an entity: add a definition here, add it to AREAS (navigation),
 * check REFERENCES in js/data/schema.js, add a help page (stage 2c).
 */
import { addressWarnings, cidrWarnings, parseIPv4 } from '../logic/ip.js';
import { placementWarnings } from '../logic/rack.js';
import { expandRange, parseConnectors } from '../logic/bulk.js';
import { portLabel } from '../logic/pathTrace.js';
import { createPassivePorts } from '../data/repository.js';
import { TEST_RESULTS, OPEN_ITEM_STATUS, POWER_FEEDS } from '../data/schema.js';

/** Device type groups for the power fields (stage 8). */
const isUps = (r) => r?.type === 'ups';
const isPdu = (r) => r?.type === 'pdu';
const isPowerDevice = (r) => isUps(r) || isPdu(r);

/** Warnings for anything placed in a rack (devices and patch panels). */
function rackWarnings(record, ctx) {
  const rack = ctx.byId.get(record.rackId);
  const others = [...(ctx.data.device ?? []), ...(ctx.data.patchPanel ?? [])].filter((d) => d.rackId === record.rackId);
  return placementWarnings(record, rack, others, (o) => o.name);
}

export const ENTITIES = {
  site: {
    helpId: 'sites-rooms',
    label: 'Standort',
    labelPlural: 'Standorte',
    title: (r) => r.name,
    suggestions: (r) => [{ text: 'Standort angelegt: Räume anlegen?', store: 'room', preset: { siteId: r.id } }],
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true, placeholder: 'z. B. Hauptsitz' },
      { key: 'street', label: 'Straße und Hausnummer', type: 'text' },
      { key: 'zip', label: 'PLZ', type: 'text' },
      { key: 'city', label: 'Ort', type: 'text' },
    ],
    columns: ['name', 'zip', 'city'],
    children: [{ store: 'room', field: 'siteId' }],
  },

  room: {
    helpId: 'sites-rooms',
    label: 'Raum',
    labelPlural: 'Räume',
    title: (r) => r.name,
    parents: [{ field: 'siteId', store: 'site' }],
    suggestions: (r) => (r.type === 'serverRoom' || r.type === 'technicalRoom'
      ? [{ text: 'Technikraum angelegt: Rack anlegen?', store: 'rack', preset: { roomId: r.id } }]
      : [{ text: 'Raum angelegt: Dosen anlegen?', store: 'outlet', preset: { roomId: r.id } },
        { text: 'Endgeräte in diesem Raum erfassen?', store: 'device', preset: { roomId: r.id } }]),
    fields: [
      { key: 'name', label: 'Bezeichnung', type: 'text', required: true, placeholder: 'z. B. Büro 1.01' },
      { key: 'type', label: 'Typ', type: 'choice', list: 'roomType' },
      { key: 'siteId', label: 'Standort', type: 'ref', store: 'site', required: true },
    ],
    columns: ['name', 'type', 'siteId'],
    children: [
      { store: 'rack', field: 'roomId' },
      { store: 'outlet', field: 'roomId' },
      { store: 'device', field: 'roomId' },
    ],
  },

  rack: {
    helpId: 'racks',
    label: 'Rack',
    labelPlural: 'Racks',
    title: (r) => r.name,
    parents: [{ field: 'roomId', store: 'room' }],
    suggestions: (r) => [
      { text: 'Rack angelegt: Geräte einbauen?', store: 'device', preset: { rackId: r.id } },
      { text: 'Patchfeld einbauen?', store: 'patchPanel', preset: { rackId: r.id } },
    ],
    fields: [
      { key: 'name', label: 'Bezeichnung', type: 'text', required: true, placeholder: 'z. B. RK-01' },
      { key: 'roomId', label: 'Raum', type: 'ref', store: 'room', required: true },
      { key: 'heightUnits', label: 'Höheneinheiten (HE)', type: 'number', default: 42, min: 1, max: 60 },
    ],
    columns: ['name', 'roomId', 'heightUnits'],
    children: [{ store: 'device', field: 'rackId' }, { store: 'patchPanel', field: 'rackId' }],
  },

  device: {
    helpId: 'devices',
    label: 'Gerät',
    labelPlural: 'Geräte',
    title: (r) => r.name,
    parents: [{ field: 'rackId', store: 'rack' }, { field: 'roomId', store: 'room' }],
    suggestions: (r) => [
      ...(['switch', 'router', 'firewall', 'server', 'storage'].includes(r.type) ? [{ text: 'Gerät angelegt: Ports erzeugen? (unten unter „Mehrere Ports anlegen“)', anchor: 'ports' }] : []),
      { text: 'IP-Adresse zuweisen?', store: 'ipAddress', preset: { deviceId: r.id } },
      ...(['server', 'storage'].includes(r.type) ? [
        { text: 'Dienste auf diesem Gerät erfassen?', store: 'service', preset: { deviceId: r.id } },
        { text: 'Backup-Job anlegen?', store: 'backupJob', preset: { refType: 'device', refId: r.id } },
      ] : []),
      ...(r.rackId && !['pdu', 'ups'].includes(r.type) ? [{ text: 'Netzteile erfassen und Steckdosenleisten zuordnen? (unten unter „Netzteile“)', anchor: 'power' }] : []),
      { text: 'Weiteres gleichartiges Gerät? „Als Vorlage kopieren“ nutzen.', anchor: 'copy' },
    ],
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true, placeholder: 'z. B. SW-CORE-01', hint: 'Eindeutiger Name oder Hostname, wie er auch am Gerät beschriftet ist.' },
      { key: 'type', label: 'Typ', type: 'choice', list: 'deviceType', required: true },
      { key: 'manufacturer', label: 'Hersteller', type: 'text' },
      { key: 'model', label: 'Modell', type: 'text' },
      { key: 'serialNumber', label: 'Seriennummer', type: 'text' },
      { key: 'firmware', label: 'Firmware / Betriebssystem', type: 'text' },
      { key: 'rackId', label: 'Rack', type: 'ref', store: 'rack', hint: 'Für Geräte im Rack. Der Raum ergibt sich dann aus dem Rack.' },
      { key: 'rackPosition', label: 'HE-Position (unterste belegte HE)', listLabel: 'HE', type: 'number', min: 1, max: 60,
        hint: 'Senkrecht montierte Steckdosenleisten (0 HE) ohne Position eintragen.' },
      { key: 'heightUnits', label: 'Bauhöhe (HE)', type: 'number', default: 1, min: 1, max: 60 },
      { key: 'roomId', label: 'Raum (nur ohne Rack)', listLabel: 'Raum', type: 'ref', store: 'room', hint: 'Für Endgeräte wie PC, Drucker oder Telefon, die nicht im Rack stehen.' },
      { key: 'workplace', label: 'Arbeitsplatz', type: 'text', placeholder: 'z. B. AP 1.01-1', hint: 'Bei Endgeräten: an welchem Arbeitsplatz das Gerät steht.' },
      // ----- power (only for UPS and power strips, stage 8) -----
      { key: 'capacityVA', label: 'USV: Leistung (VA)', type: 'number', min: 0, visibleWhen: isUps, placeholder: 'z. B. 3000' },
      { key: 'capacityW', label: 'USV: Wirkleistung (W)', type: 'number', min: 0, visibleWhen: isUps, placeholder: 'z. B. 2700',
        hint: 'Maßgeblich für die Auslastung: Summe der angeschlossenen Netzteile darf diesen Wert nicht überschreiten.' },
      { key: 'runtimeMinutes', label: 'USV: Überbrückungszeit bei Volllast (Minuten)', type: 'number', min: 0, visibleWhen: isUps },
      { key: 'socketCount', label: 'Anzahl Steckplätze', type: 'number', min: 1, max: 96, visibleWhen: isPdu },
      { key: 'feedType', label: 'Einspeisung (Strom kommt von)', listLabel: 'Einspeisung', type: 'select', options: [{ value: '', label: '– bitte wählen –' }, ...POWER_FEEDS],
        default: '', visibleWhen: isPowerDevice,
        hint: 'USV: Strom über eine USV · Normales Netz: ungesicherte Steckdose · Ausfallsicheres Hausnetz: z. B. über Notstromaggregat (NEA) oder zentrale USV des Gebäudes.' },
      { key: 'feedUpsId', label: 'Versorgende USV', type: 'ref', store: 'device', filter: (d) => d.type === 'ups',
        visibleWhen: (r) => isPowerDevice(r) && r.feedType === 'ups' },
      { key: 'circuit', label: 'Stromkreis / Absicherung', type: 'text', placeholder: 'z. B. UV-EG F7 (16 A)', visibleWhen: isPowerDevice },
    ],
    columns: ['name', 'type', 'model', 'rackId', 'rackPosition', 'roomId'],
    children: [
      { store: 'ipAddress', field: 'deviceId' },
      { store: 'service', field: 'deviceId' },
      { store: 'vpn', field: 'deviceId' },
      { store: 'backupJob', field: 'refId', polymorphic: true },
      { store: 'monitoringCheck', field: 'refId', polymorphic: true },
      { store: 'permission', field: 'refId', polymorphic: true },
      { store: 'acceptanceTest', field: 'refId', polymorphic: true },
      { store: 'openItem', field: 'refId', polymorphic: true },
    ],
    beforeSave(record) {
      // The room of a racked device follows from the rack (store each fact once).
      if (record.rackId) record.roomId = null;
      else record.rackPosition = null;
    },
    warnings(record, ctx) {
      const warnings = [];
      if (isPowerDevice(record)) {
        if (!record.feedType) warnings.push('Bitte die Einspeisung festlegen: USV, normales Netz oder ausfallsicheres Hausnetz.');
        if (record.feedType === 'ups' && !record.feedUpsId) warnings.push('Bitte die versorgende USV auswählen.');
        if (record.feedType === 'ups' && record.feedUpsId === record.id) warnings.push('Eine USV kann sich nicht selbst versorgen.');
      }
      if (!record.rackId && !record.roomId) warnings.push('Ohne Rack oder Raum ist nicht erkennbar, wo das Gerät steht.');
      if (record.rackId && record.roomId) warnings.push('Bei Geräten im Rack wird der Raum nicht gespeichert, er ergibt sich aus dem Rack.');
      warnings.push(...rackWarnings(record, ctx));
      return warnings;
    },
  },

  patchPanel: {
    helpId: 'patch-panels',
    label: 'Patchfeld',
    labelPlural: 'Patchfelder',
    title: (r) => r.name,
    parents: [{ field: 'rackId', store: 'rack' }],
    suggestions: () => [{ text: 'Patchfeld angelegt: Dosen über Verlegekabel anschließen? (unten „+ Kabel“ an der Rückseite)', anchor: 'ports' }],
    fields: [
      { key: 'name', label: 'Bezeichnung', type: 'text', required: true, placeholder: 'z. B. PF-01' },
      { key: 'rackId', label: 'Rack', type: 'ref', store: 'rack', required: true },
      { key: 'rackPosition', label: 'HE-Position', listLabel: 'HE', type: 'number', min: 1, max: 60 },
      { key: 'heightUnits', label: 'Bauhöhe (HE)', type: 'number', default: 1, min: 1, max: 60 },
      { key: 'portCount', label: 'Anzahl Ports', type: 'number', default: 24, min: 1, max: 96, createOnly: true,
        hint: 'Für jeden Port werden Vorder- und Rückseite angelegt. Später können Anschlüsse ergänzt oder gelöscht werden.' },
      { key: 'portType', label: 'Porttyp', type: 'choice', list: 'portType', default: 'rj45', createOnly: true },
    ],
    columns: ['name', 'rackId', 'rackPosition'],
    warnings: rackWarnings,
    async afterCreate(saved, values) {
      const count = Math.max(1, Math.min(96, Number(values.portCount) || 24));
      const connectors = Array.from({ length: count }, (_, i) => String(i + 1));
      await createPassivePorts('patchPanel', saved, connectors, values.portType || 'rj45');
    },
  },

  outlet: {
    helpId: 'outlets',
    label: 'Dose',
    labelPlural: 'Dosen',
    title: (r) => r.name,
    parents: [{ field: 'roomId', store: 'room' }],
    suggestions: () => [{ text: 'Dose angelegt: Verlegekabel zum Patchfeld anlegen? (unten „+ Kabel“ an der Rückseite)', anchor: 'ports' }],
    fields: [
      { key: 'name', label: 'Bezeichnung', type: 'text', required: true, placeholder: 'z. B. D-101',
        hint: 'Mehrere Dosen auf einmal: Bereich angeben, z. B. „D-101 bis D-124“.' },
      { key: 'roomId', label: 'Raum', type: 'ref', store: 'room', required: true },
      { key: 'connectors', label: 'Anschlüsse', type: 'text', default: 'A', createOnly: true,
        hint: 'Bezeichnungen der Anschlüsse je Dose, durch Komma getrennt, z. B. „A, B“.' },
    ],
    columns: ['name', 'roomId'],
    expand: (record) => expandRange(record.name).map((name) => ({ ...record, name })),
    async afterCreate(saved, values) {
      await createPassivePorts('outlet', saved, parseConnectors(values.connectors));
    },
  },

  cable: {
    helpId: 'cabling',
    label: 'Verbindung',
    labelPlural: 'Verbindungen',
    title: (r, byId) => r.label || `${titleOf('port', byId?.get(r.portAId), byId)} ↔ ${titleOf('port', byId?.get(r.portBId), byId)}`,
    fields: [
      { key: 'portAId', label: 'Port A', listLabel: 'Von', type: 'port', required: true },
      { key: 'portBId', label: 'Port B', listLabel: 'Nach', type: 'port', required: true },
      { key: 'kind', label: 'Art', type: 'choice', list: 'cableKind', required: true,
        hint: 'Anschlusskabel: Endgerät ↔ Dose. Verlegekabel: Dose ↔ Patchfeld (fest verlegt). Patchkabel: Patchfeld ↔ Switch.' },
      { key: 'category', label: 'Kategorie', type: 'choice', list: 'cableCategory' },
      { key: 'color', label: 'Farbe', type: 'choice', list: 'cableColor' },
      { key: 'lengthM', label: 'Länge (m)', type: 'number', min: 0 },
      { key: 'label', label: 'Beschriftung', type: 'text', placeholder: 'Aufschrift am Kabel' },
      { key: 'fibers', label: 'LWL: Fasern', type: 'text', placeholder: 'z. B. Faser 1/2 von 12',
        hint: 'Nur bei Lichtwellenleitern: welche Fasern des Kabels genutzt werden.' },
      { key: 'attenuationDb', label: 'LWL: gemessene Dämpfung (dB)', listLabel: 'Dämpfung', type: 'number', min: 0, max: 60,
        hint: 'Ergebnis der Dämpfungsmessung der Strecke, z. B. 1.8. Das Messprotokoll als Test unter „Abnahme“ ablegen.' },
    ],
    columns: ['portAId', 'portBId', 'kind', 'category', 'color', 'lengthM', 'label'],
    warnings(record, ctx) {
      const a = ctx.byId.get(record.portAId);
      const b = ctx.byId.get(record.portBId);
      const warnings = [];
      if (a && b && a.ownerId === b.ownerId) warnings.push('Beide Ports gehören zum selben Objekt.');
      if (record.attenuationDb !== null && record.attenuationDb !== undefined && record.attenuationDb > 3) {
        warnings.push('Die Dämpfung ist für eine Gebäudestrecke ungewöhnlich hoch – Spleiße und Stecker prüfen.');
      }
      return warnings;
    },
  },

  wlan: {
    helpId: 'wlan',
    label: 'WLAN',
    labelPlural: 'WLANs',
    title: (r) => r.ssid,
    parents: [{ field: 'networkId', store: 'network' }],
    fields: [
      { key: 'ssid', label: 'SSID (Name des WLANs)', listLabel: 'SSID', type: 'text', required: true, placeholder: 'z. B. Musterfirma, Musterfirma-Gast' },
      { key: 'networkId', label: 'Netz / VLAN', listLabel: 'Netz', type: 'ref', store: 'network', required: true,
        hint: 'In dieses Netz gelangen die WLAN-Geräte. Das VLAN muss an den Switch-Ports der Access Points anliegen.' },
      { key: 'security', label: 'Verschlüsselung', type: 'choice', list: 'wlanSecurity' },
      { key: 'band', label: 'Frequenzband', type: 'choice', list: 'wlanBand' },
      { key: 'accessPointIds', label: 'Ausstrahlende Access Points', listLabel: 'Access Points', type: 'refList', store: 'device' },
      { key: 'hidden', label: 'SSID versteckt', type: 'checkbox' },
      { key: 'vaultLocation', label: 'Ablage des WLAN-Schlüssels', listLabel: 'Schlüssel', type: 'text',
        hint: 'Nur den Ablageort im Passwortsafe angeben, niemals den Schlüssel selbst.' },
    ],
    columns: ['ssid', 'networkId', 'security', 'band', 'accessPointIds'],
    warnings(record, ctx) {
      const warnings = [];
      if (!(record.accessPointIds ?? []).length) warnings.push('Kein Access Point strahlt dieses WLAN aus.');
      if (['wpa2Personal', 'open'].includes(record.security)) warnings.push('Diese Verschlüsselung gilt als schwach – für Mitarbeiter-WLANs WPA3 oder Enterprise verwenden.');
      if ((ctx.data.wlan ?? []).some((w) => w.id !== record.id && w.ssid === record.ssid)) warnings.push('Diese SSID ist bereits erfasst.');
      return warnings;
    },
  },

  vpn: {
    helpId: 'vpn',
    label: 'VPN-Verbindung',
    labelPlural: 'VPN-Verbindungen',
    title: (r) => r.name,
    parents: [{ field: 'deviceId', store: 'device' }],
    fields: [
      { key: 'name', label: 'Bezeichnung', type: 'text', required: true, placeholder: 'z. B. VPN Außenstelle Nord, Homeoffice-VPN' },
      { key: 'kind', label: 'Art', type: 'choice', list: 'vpnKind', required: true },
      { key: 'deviceId', label: 'VPN-Gateway (eigenes Gerät)', listLabel: 'Gateway', type: 'ref', store: 'device', required: true },
      { key: 'remoteEndpoint', label: 'Gegenstelle', type: 'text', placeholder: 'z. B. vpn.aussenstelle.example oder 203.0.113.10',
        hint: 'Adresse des VPN-Gateways auf der anderen Seite (bei Client-VPN leer lassen).' },
      { key: 'remoteNetworks', label: 'Entfernte Netze (CIDR)', listLabel: 'Entfernte Netze', type: 'text', placeholder: 'z. B. 10.20.0.0/16, 10.21.5.0/24' },
      { key: 'localNetworkIds', label: 'Erreichbare eigene Netze', listLabel: 'Eigene Netze', type: 'refList', store: 'network' },
      { key: 'clientNetworkId', label: 'Netz für VPN-Clients', type: 'ref', store: 'network', hint: 'Nur bei Client-VPN: Adressbereich, aus dem die Clients ihre Adresse erhalten.' },
      { key: 'protocol', label: 'Verfahren', type: 'choice', list: 'vpnProtocol' },
      { key: 'authentication', label: 'Authentifizierung', type: 'text', placeholder: 'z. B. Zertifikat + MFA, Pre-Shared Key (im Passwortsafe)' },
      { key: 'contactId', label: 'Ansprechpartner Gegenstelle', type: 'ref', store: 'contact' },
    ],
    columns: ['name', 'kind', 'deviceId', 'remoteEndpoint', 'protocol'],
    children: [
      { store: 'monitoringCheck', field: 'refId', polymorphic: true },
      { store: 'permission', field: 'refId', polymorphic: true },
      { store: 'openItem', field: 'refId', polymorphic: true },
    ],
    suggestions: (r) => [{ text: 'VPN angelegt: Monitoring-Check anlegen?', store: 'monitoringCheck', preset: { refType: 'vpn', refId: r.id } }],
    warnings(record) {
      const warnings = [];
      for (const range of String(record.remoteNetworks ?? '').split(/[,;\s]+/).filter(Boolean)) {
        if (cidrWarnings(range).length) warnings.push(`„${range}“ ist kein gültiger Adressbereich (z. B. 10.20.0.0/16).`);
      }
      if (record.kind === 'siteToSite' && !record.remoteEndpoint) warnings.push('Bei Standort-VPN die Gegenstelle angeben.');
      if (/(psk|passw|schlüssel)\s*[:=]/i.test(`${record.authentication} ${record.note}`)) warnings.push('Hier scheint ein Schlüssel zu stehen – Schlüssel gehören nur in den Passwortsafe.');
      return warnings;
    },
  },

  // ---------- Operations (Betrieb) ----------
  service: {
    helpId: 'services',
    label: 'Dienst',
    labelPlural: 'Dienste',
    title: (r) => r.name,
    parents: [{ field: 'deviceId', store: 'device' }],
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true, placeholder: 'z. B. Active Directory, Dateiserver, Telefonanlage' },
      { key: 'deviceId', label: 'Läuft auf Gerät', type: 'ref', store: 'device', required: true },
      { key: 'description', label: 'Beschreibung', type: 'textarea' },
      { key: 'startOrder', label: 'Startreihenfolge', listLabel: 'Start', type: 'number', min: 1, max: 999,
        hint: 'Position beim Wiederanlauf nach einem Komplettausfall: 1 startet zuerst.' },
      { key: 'dependsOnIds', label: 'Hängt ab von', type: 'refList', store: 'service',
        hint: 'Dienste, die laufen müssen, bevor dieser Dienst funktioniert (z. B. DNS, Datenbank).' },
    ],
    columns: ['name', 'deviceId', 'startOrder', 'dependsOnIds'],
    sortKey: (r) => r.startOrder ?? 9999,
    children: [
      { store: 'backupJob', field: 'refId', polymorphic: true },
      { store: 'monitoringCheck', field: 'refId', polymorphic: true },
      { store: 'runbook', field: 'refId', polymorphic: true },
      { store: 'sla', field: 'serviceId' },
      { store: 'permission', field: 'refId', polymorphic: true },
      { store: 'acceptanceTest', field: 'refId', polymorphic: true },
      { store: 'openItem', field: 'refId', polymorphic: true },
    ],
    suggestions: (r) => [
      { text: 'Dienst angelegt: Monitoring-Check anlegen?', store: 'monitoringCheck', preset: { refType: 'service', refId: r.id } },
      { text: 'Backup-Job für diesen Dienst anlegen?', store: 'backupJob', preset: { refType: 'service', refId: r.id } },
    ],
    warnings(record, ctx) {
      const warnings = [];
      for (const id of record.dependsOnIds ?? []) {
        const dep = ctx.byId.get(id);
        if (dep?.startOrder && record.startOrder && dep.startOrder >= record.startOrder) {
          warnings.push(`${dep.name} startet laut Startreihenfolge nicht vor diesem Dienst.`);
        }
      }
      return warnings;
    },
  },

  backupJob: {
    helpId: 'backups',
    label: 'Backup-Job',
    labelPlural: 'Backup-Jobs',
    title: (r, byId) => `Backup ${titleOf(r.refType, byId?.get(r.refId), byId) || ''}`.trim(),
    parents: [{ field: 'refId', typeField: 'refType' }],
    fields: [
      { key: 'ref', label: 'Sichert', listLabel: 'Sichert', type: 'polyRef', stores: ['device', 'service'], required: true },
      { key: 'target', label: 'Sicherungsziel', type: 'text', placeholder: 'z. B. NAS-01, Bandlaufwerk, Cloud-Speicher' },
      { key: 'schedule', label: 'Zeitplan', type: 'text', placeholder: 'z. B. täglich 22:00, Vollsicherung sonntags' },
      { key: 'retention', label: 'Aufbewahrung', type: 'text', placeholder: 'z. B. 30 Tage, 12 Monatssicherungen' },
      { key: 'lastRestoreTest', label: 'Letzter Restore-Test', type: 'date',
        hint: 'Datum der letzten erfolgreichen Probe-Wiederherstellung. Ohne Test ist ein Backup nicht belastbar.' },
    ],
    columns: ['ref', 'target', 'schedule', 'retention', 'lastRestoreTest'],
  },

  monitoringCheck: {
    helpId: 'monitoring',
    label: 'Monitoring-Check',
    labelPlural: 'Monitoring-Checks',
    title: (r) => r.subject,
    parents: [{ field: 'refId', typeField: 'refType' }],
    fields: [
      { key: 'ref', label: 'Für', listLabel: 'Für', type: 'polyRef', stores: ['device', 'service', 'vpn'], required: true },
      { key: 'subject', label: 'Was wird überwacht?', listLabel: 'Prüfung', type: 'text', required: true, placeholder: 'z. B. Erreichbarkeit (Ping), freier Speicher C:' },
      { key: 'threshold', label: 'Schwellwert', type: 'text', placeholder: 'z. B. Warnung < 20 %, kritisch < 10 %' },
      { key: 'alertPath', label: 'Alarmweg', type: 'text', placeholder: 'z. B. E-Mail an it@…, SMS an Bereitschaft' },
    ],
    columns: ['subject', 'ref', 'threshold', 'alertPath'],
  },

  runbook: {
    helpId: 'runbooks',
    label: 'Runbook',
    labelPlural: 'Runbooks',
    title: (r) => r.title,
    parents: [{ field: 'refId', typeField: 'refType' }],
    fields: [
      { key: 'title', label: 'Titel', type: 'text', required: true, placeholder: 'z. B. Neustart Dateiserver' },
      { key: 'ref', label: 'Zu', listLabel: 'Zu', type: 'polyRef', stores: ['device', 'service'] },
      { key: 'occasion', label: 'Anlass', type: 'text', placeholder: 'z. B. monatliche Updates, Störung „Netzlaufwerk nicht erreichbar“' },
      { key: 'steps', label: 'Schritte', type: 'lines', placeholder: 'Ein Schritt pro Zeile' },
    ],
    columns: ['title', 'ref', 'occasion', 'steps'],
  },

  // ---------- Security (Sicherheit und Notfall) ----------
  permission: {
    helpId: 'permissions',
    label: 'Berechtigung',
    labelPlural: 'Berechtigungen',
    title: (r) => [r.role, r.account].filter(Boolean).join(' – '),
    parents: [{ field: 'refId', typeField: 'refType' }],
    fields: [
      { key: 'role', label: 'Rolle', type: 'text', required: true, placeholder: 'z. B. Domänen-Admin, Netzwerk-Admin' },
      { key: 'account', label: 'Konto', type: 'text', placeholder: 'z. B. adm-mueller, admin (lokal)' },
      { key: 'ref', label: 'System', listLabel: 'System', type: 'polyRef', stores: ['device', 'service', 'vpn'] },
      { key: 'scope', label: 'Umfang der Rechte', type: 'text', placeholder: 'z. B. Vollzugriff, nur Lesen, Benutzerverwaltung' },
      { key: 'vaultLocation', label: 'Ablageort im Passwortsafe', listLabel: 'Passwortsafe', type: 'text',
        hint: 'Nur den Ablageort angeben (z. B. Tresor „IT-Admin“ › Server), niemals das Passwort selbst.' },
    ],
    columns: ['role', 'account', 'ref', 'scope', 'vaultLocation'],
    warnings(record) {
      return /passw(or)?t\s*[:=]/i.test(`${record.vaultLocation} ${record.note}`) ? ['Hier scheint ein Passwort zu stehen – Passwörter gehören nur in den Passwortsafe.'] : [];
    },
  },

  emergencyScenario: {
    helpId: 'emergency',
    label: 'Notfallszenario',
    labelPlural: 'Notfallszenarien',
    title: (r) => r.name,
    fields: [
      { key: 'name', label: 'Bezeichnung', type: 'text', required: true, placeholder: 'z. B. Ausfall Serverraum, Ransomware-Befall' },
      { key: 'trigger', label: 'Auslöser', type: 'textarea', placeholder: 'Woran erkennt man den Notfall, wer ruft ihn aus?' },
      { key: 'serviceIds', label: 'Betroffene Dienste', type: 'refList', store: 'service' },
      { key: 'rtoMinutes', label: 'RTO – max. Ausfallzeit (Minuten)', listLabel: 'RTO (min)', type: 'number', min: 0,
        hint: 'Recovery Time Objective: Zeit bis die Dienste wieder laufen müssen, z. B. 240 = 4 Stunden.' },
      { key: 'rpoMinutes', label: 'RPO – max. Datenverlust (Minuten)', listLabel: 'RPO (min)', type: 'number', min: 0,
        hint: 'Recovery Point Objective: maximal tolerierter Datenverlust seit der letzten Sicherung, z. B. 1440 = 1 Tag.' },
      { key: 'recoverySteps', label: 'Wiederanlaufschritte', type: 'lines', placeholder: 'Ein Schritt pro Zeile' },
    ],
    columns: ['name', 'serviceIds', 'rtoMinutes', 'rpoMinutes'],
    warnings(record, ctx) {
      const warnings = [];
      if (record.rtoMinutes === null || record.rpoMinutes === null) warnings.push('Ohne RTO und RPO ist das Szenario nicht bewertbar.');
      // RPO below the backup interval is only a hint: backups are documented as text
      if (record.rpoMinutes !== null && record.rpoMinutes < 60 && (ctx.data.backupJob ?? []).length) {
        warnings.push('Ein RPO unter einer Stunde erfordert mehr als nächtliche Backups (z. B. Replikation).');
      }
      return warnings;
    },
  },

  // ---------- Organisation ----------
  contact: {
    helpId: 'contacts',
    label: 'Kontakt',
    labelPlural: 'Kontakte',
    title: (r) => r.name,
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'company', label: 'Firma', type: 'text' },
      { key: 'role', label: 'Rolle', type: 'text', placeholder: 'z. B. IT-Leitung, Wartungsdienstleister, Hotline' },
      { key: 'phone', label: 'Telefon', type: 'text' },
      { key: 'email', label: 'E-Mail', type: 'text' },
      { key: 'escalationLevel', label: 'Eskalationsstufe', listLabel: 'Stufe', type: 'number', min: 1, max: 9,
        hint: '1 = erster Ansprechpartner bei Störungen, 2 = nächste Stufe usw. Leer = keine Eskalation.' },
    ],
    columns: ['name', 'company', 'role', 'phone', 'escalationLevel'],
    children: [{ store: 'contract', field: 'contactId' }, { store: 'openItem', field: 'responsibleContactId' }],
    warnings(record) {
      return record.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(record.email) ? ['Die E-Mail-Adresse sieht nicht gültig aus.'] : [];
    },
  },

  contract: {
    helpId: 'contracts',
    label: 'Vertrag',
    labelPlural: 'Verträge',
    title: (r) => r.name,
    parents: [{ field: 'contactId', store: 'contact' }],
    fields: [
      { key: 'name', label: 'Bezeichnung / Vertragsnummer', type: 'text', required: true, placeholder: 'z. B. Wartung Netzwerk 2027-114' },
      { key: 'kind', label: 'Art', type: 'choice', list: 'contractKind', required: true },
      { key: 'contactId', label: 'Vertragspartner (Kontakt)', listLabel: 'Partner', type: 'ref', store: 'contact' },
      { key: 'startDate', label: 'Beginn', type: 'date' },
      { key: 'endDate', label: 'Ende', type: 'date' },
      { key: 'term', label: 'Laufzeit / Kündigung', type: 'text', placeholder: 'z. B. 36 Monate, Kündigung 3 Monate zum Ende' },
      { key: 'deviceIds', label: 'Abgedeckte Geräte', type: 'refList', store: 'device' },
    ],
    columns: ['name', 'kind', 'contactId', 'endDate', 'deviceIds'],
    warnings(record) {
      const warnings = [];
      if (record.startDate && record.endDate && record.endDate < record.startDate) warnings.push('Das Ende liegt vor dem Beginn.');
      if (record.endDate) {
        const days = Math.round((new Date(record.endDate) - new Date(new Date().toISOString().slice(0, 10))) / 86400000);
        if (days < 0) warnings.push('Der Vertrag ist abgelaufen.');
        else if (days <= 90) warnings.push(`Der Vertrag endet in ${days} Tagen.`);
      }
      return warnings;
    },
  },

  sla: {
    helpId: 'contracts',
    label: 'SLA',
    labelPlural: 'SLAs',
    title: (r, byId) => `SLA ${byId?.get(r.serviceId)?.name ?? ''}`.trim(),
    parents: [{ field: 'serviceId', store: 'service' }],
    fields: [
      { key: 'serviceId', label: 'Dienst', type: 'ref', store: 'service', required: true },
      { key: 'availabilityPercent', label: 'Verfügbarkeit (%)', listLabel: 'Verfügbarkeit', type: 'number', min: 0, max: 100, placeholder: 'z. B. 99.5' },
      { key: 'responseTime', label: 'Reaktionszeit', type: 'text', placeholder: 'z. B. 4 Stunden' },
      { key: 'serviceTime', label: 'Servicezeit', type: 'text', placeholder: 'z. B. Mo–Fr 8–18 Uhr' },
    ],
    columns: ['serviceId', 'availabilityPercent', 'responseTime', 'serviceTime'],
  },

  // ---------- Acceptance (Abnahme) ----------
  acceptanceTest: {
    helpId: 'acceptance-tests',
    label: 'Test',
    labelPlural: 'Tests',
    title: (r) => r.name,
    parents: [{ field: 'refId', typeField: 'refType' }],
    fields: [
      { key: 'name', label: 'Bezeichnung', type: 'text', required: true, placeholder: 'z. B. Failover Core-Switch, Restore Dateiserver' },
      { key: 'kind', label: 'Art', type: 'choice', list: 'testKind' },
      { key: 'ref', label: 'Getestet', listLabel: 'Bezug', type: 'polyRef', stores: ['device', 'service'] },
      { key: 'date', label: 'Datum', type: 'date' },
      { key: 'result', label: 'Ergebnis', type: 'select', options: TEST_RESULTS, default: 'passed' },
      { key: 'evidence', label: 'Nachweis', type: 'text', placeholder: 'z. B. Protokoll „Test-07.pdf“, Screenshot im Projektordner' },
    ],
    columns: ['name', 'kind', 'ref', 'date', 'result'],
    children: [{ store: 'openItem', field: 'refId', polymorphic: true }],
    sortKey: (r) => -Date.parse(r.date || '1970-01-01'),
    warnings(record) {
      const warnings = [];
      if (record.result !== 'passed' && !record.note) warnings.push('Bitte in der Notiz beschreiben, was nicht funktioniert hat, und einen offenen Punkt anlegen.');
      if (!record.date) warnings.push('Ohne Datum ist der Test nicht nachvollziehbar.');
      return warnings;
    },
    suggestions: (r) => (r.result !== 'passed'
      ? [{ text: 'Test nicht bestanden: offenen Punkt anlegen?', store: 'openItem', preset: { refType: 'acceptanceTest', refId: r.id } }]
      : []),
  },

  openItem: {
    helpId: 'open-items',
    label: 'Offener Punkt',
    labelPlural: 'Offene Punkte',
    title: (r) => r.description,
    parents: [{ field: 'refId', typeField: 'refType' }],
    fields: [
      { key: 'description', label: 'Beschreibung', type: 'textarea', required: true, placeholder: 'Was ist noch zu tun?' },
      { key: 'ref', label: 'Betrifft', listLabel: 'Betrifft', type: 'polyRef',
        stores: ['device', 'service', 'site', 'room', 'rack', 'patchPanel', 'outlet', 'network', 'wlan', 'vpn', 'backupJob', 'monitoringCheck',
          'runbook', 'permission', 'emergencyScenario', 'contract', 'acceptanceTest'] },
      { key: 'responsibleContactId', label: 'Verantwortlich', type: 'ref', store: 'contact' },
      { key: 'dueDate', label: 'Fällig am', listLabel: 'Fällig', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: OPEN_ITEM_STATUS, default: 'open' },
    ],
    columns: ['description', 'ref', 'responsibleContactId', 'dueDate', 'status'],
    sortKey: (r) => (r.status === 'done' ? 1e15 : 0) + Date.parse(r.dueDate || '2999-12-31'),
    warnings(record) {
      const warnings = [];
      if (record.status !== 'done') {
        if (!record.responsibleContactId) warnings.push('Ohne Verantwortlichen wird der Punkt leicht vergessen.');
        if (record.dueDate && record.dueDate < new Date().toISOString().slice(0, 10)) warnings.push('Der Punkt ist überfällig.');
      }
      return warnings;
    },
  },

  network: {
    helpId: 'networks',
    label: 'Netz',
    labelPlural: 'Netze',
    title: (r) => r.name,
    suggestions: (r) => [{ text: 'Netz angelegt: IP-Adressen eintragen?', store: 'ipAddress', preset: { networkId: r.id } }],
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true, placeholder: 'z. B. Clients' },
      { key: 'purpose', label: 'Zweck', type: 'text', placeholder: 'z. B. Arbeitsplatzrechner der Verwaltung' },
      { key: 'addressRange', label: 'Adressbereich (CIDR)', type: 'text', placeholder: '10.0.20.0/24', hint: 'Netzadresse und Präfixlänge, z. B. 192.168.1.0/24.' },
      { key: 'vlan', label: 'VLAN-ID (optional)', type: 'number', min: 1, max: 4094 },
    ],
    columns: ['name', 'addressRange', 'vlan', 'purpose'],
    children: [{ store: 'ipAddress', field: 'networkId' }, { store: 'wlan', field: 'networkId' }],
    warnings(record, ctx) {
      const warnings = cidrWarnings(record.addressRange);
      if (record.vlan && (ctx.data.network ?? []).some((n) => n.id !== record.id && n.vlan === record.vlan)) {
        warnings.push(`VLAN ${record.vlan} ist bereits einem anderen Netz zugeordnet.`);
      }
      return warnings;
    },
  },

  ipAddress: {
    helpId: 'ip-addresses',
    label: 'IP-Adresse',
    labelPlural: 'IP-Adressen',
    title: (r) => r.address,
    parents: [{ field: 'networkId', store: 'network' }],
    fields: [
      { key: 'address', label: 'Adresse', type: 'text', required: true, placeholder: '10.0.20.15' },
      { key: 'networkId', label: 'Netz', type: 'ref', store: 'network', required: true },
      { key: 'deviceId', label: 'Gerät', type: 'ref', store: 'device' },
      { key: 'dnsName', label: 'DNS-Name', type: 'text', placeholder: 'z. B. sw-core-01.firma.internal' },
    ],
    columns: ['address', 'deviceId', 'dnsName', 'networkId'],
    sortKey: (r) => parseIPv4(r.address) ?? Number.MAX_SAFE_INTEGER,
    warnings(record, ctx) {
      const network = ctx.byId.get(record.networkId);
      const warnings = addressWarnings(record.address, network?.addressRange);
      if (record.address && (ctx.data.ipAddress ?? []).some((a) => a.id !== record.id && a.address === record.address)) {
        warnings.push('Diese Adresse ist im Projekt bereits vergeben.');
      }
      if (!record.deviceId) warnings.push('Die Adresse ist keinem Gerät zugeordnet (z. B. reserviert?). Bitte in der Notiz vermerken.');
      return warnings;
    },
  },
};

/** Areas in the project navigation, in this order. */
export const NAV_GROUPS = [
  { title: 'Inventar und Netz', stores: ['site', 'room', 'rack', 'device', 'patchPanel', 'outlet', 'cable', 'network', 'ipAddress', 'wlan', 'vpn'] },
  { title: 'Betrieb', stores: ['service', 'backupJob', 'monitoringCheck', 'runbook'] },
  { title: 'Sicherheit und Notfall', stores: ['permission', 'emergencyScenario'] },
  { title: 'Organisation', stores: ['contact', 'contract', 'sla'] },
  { title: 'Abnahme', stores: ['acceptanceTest', 'openItem'] },
];

/** All editable areas, in navigation order. */
export const AREAS = NAV_GROUPS.flatMap((g) => g.stores);

/**
 * Ports are not an area of their own (they are edited on their device,
 * patch panel or outlet), but need a title for pickers and lists.
 */
const PORT_OWNER_LABEL = { device: '', patchPanel: 'Patchfeld ', outlet: 'Dose ' };
export const PORT_TITLE = (port, byId) => {
  const owner = byId?.get(port.ownerId);
  return `${PORT_OWNER_LABEL[port.ownerType] ?? ''}${owner?.name ?? '?'} · ${portLabel(port)}`;
};

/** German names of choice lists (fallback if a stored list has no label). */
export const CHOICE_LIST_LABELS = {
  roomType: 'Raumtypen',
  deviceType: 'Gerätetypen',
  portType: 'Porttypen',
  cableKind: 'Kabelarten',
  cableCategory: 'Kabelkategorien',
  cableColor: 'Kabelfarben',
  contractKind: 'Vertragsarten',
  testKind: 'Testarten',
  wlanSecurity: 'WLAN-Verschlüsselung',
  wlanBand: 'WLAN-Frequenzbänder',
  vpnKind: 'VPN-Arten',
  vpnProtocol: 'VPN-Verfahren',
};

/** Returns the field definition `key` of entity `store`. */
export function field(store, key) {
  return ENTITIES[store].fields.find((f) => f.key === key);
}

/**
 * Display name of a record of any store (falls back to the id).
 * @param {Map<string, object>} [byId] all project records, needed for
 *   titles built from other records (ports, cables)
 */
export function titleOf(store, record, byId) {
  if (!record) return '';
  if (store === 'port') return PORT_TITLE(record, byId);
  return ENTITIES[store]?.title(record, byId) || record.name || record.id;
}

/** The parent link {field, store, id} of a record, or null. */
export function parentOf(store, record) {
  for (const p of ENTITIES[store]?.parents ?? []) {
    if (!record?.[p.field]) continue;
    const parentStore = p.typeField ? record[p.typeField] : p.store;
    if (parentStore) return { ...p, store: parentStore, id: record[p.field] };
  }
  return null;
}

/** Empty record of a store with defaults, plus presets (e.g. from the URL). */
export function emptyRecord(store, projectId, presets = {}) {
  const record = { projectId, note: '' };
  for (const f of ENTITIES[store].fields) {
    if (f.type === 'polyRef') {
      record.refType = null;
      record.refId = null;
      continue;
    }
    record[f.key] = f.default ?? (f.type === 'checkbox' ? false
      : ['ref', 'port', 'number'].includes(f.type) ? null
        : ['refList', 'lines'].includes(f.type) ? [] : '');
  }
  const hasPolyRef = ENTITIES[store].fields.some((f) => f.type === 'polyRef');
  for (const [key, value] of Object.entries(presets)) {
    if (field(store, key) || (hasPolyRef && ['refType', 'refId'].includes(key))) record[key] = value;
  }
  return record;
}
