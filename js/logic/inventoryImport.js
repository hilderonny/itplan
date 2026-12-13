/**
 * Import of device inventory lists from CSV (pure, testable in Node).
 *
 *   const mapping = guessMapping(headers);                 // column → target key
 *   const plan = planDeviceImport(rows, mapping, data, { deviceTypes, updateExisting });
 *   plan.rows      // one entry per CSV row: status, messages, device, ports, ipAddresses
 *   plan.summary   // { create, update, skip, error }
 * The plan contains complete records; js/data/repository.js writes them
 * (`importDevicePlan`). Nothing is written here.
 *
 * Rules:
 *   - a row needs a device name; rows without name are errors
 *   - existing devices are matched by serial number, else by name
 *     (case-insensitive); with updateExisting = false they are skipped
 *   - only non-empty cells change a field (empty cells never delete data)
 *   - type: matched against the choice list (value or label) and common
 *     synonyms; unknown types become 'other' with a warning
 *   - room / rack: matched by name; rack wins (room follows from the rack)
 *   - HE: "20" or "20-21" (position 20, height 2)
 *   - IP: valid IPv4 inside a network of the project, not yet used;
 *     otherwise skipped with a warning
 *   - MAC: normalised; stored on the first port without MAC, else a new port „LAN“
 */
import { parseIPv4, isInCidr } from './ip.js';
import { normalizeMac } from './mac.js';

/** Import targets: key, German label, header synonyms (lower case). */
export const DEVICE_TARGETS = [
  { key: 'name', label: 'Name / Hostname', synonyms: ['name', 'hostname', 'gerät', 'geraet', 'gerätename', 'bezeichnung', 'device', 'computername'] },
  { key: 'type', label: 'Typ', synonyms: ['typ', 'type', 'gerätetyp', 'geraetetyp', 'art', 'kategorie', 'category'] },
  { key: 'manufacturer', label: 'Hersteller', synonyms: ['hersteller', 'manufacturer', 'vendor', 'marke'] },
  { key: 'model', label: 'Modell', synonyms: ['modell', 'model', 'produkt', 'product'] },
  { key: 'serialNumber', label: 'Seriennummer', synonyms: ['seriennummer', 'serial', 'serialnumber', 'serial number', 'sn', 's/n', 'serien-nr', 'seriennr'] },
  { key: 'firmware', label: 'Firmware / Betriebssystem', synonyms: ['firmware', 'betriebssystem', 'os', 'version', 'software'] },
  { key: 'room', label: 'Raum (Name)', synonyms: ['raum', 'room', 'standort', 'location', 'ort'] },
  { key: 'rack', label: 'Rack (Name)', synonyms: ['rack', 'schrank', 'cabinet'] },
  { key: 'units', label: 'HE-Position (z. B. 20 oder 20-21)', synonyms: ['he', 'he-position', 'position', 'u', 'unit', 'höheneinheit', 'hoeheneinheit'] },
  { key: 'workplace', label: 'Arbeitsplatz', synonyms: ['arbeitsplatz', 'workplace', 'platz', 'benutzer', 'user'] },
  { key: 'ip', label: 'IP-Adresse', synonyms: ['ip', 'ip-adresse', 'ipadresse', 'ip address', 'ipv4', 'adresse'] },
  { key: 'dnsName', label: 'DNS-Name', synonyms: ['dns', 'dns-name', 'fqdn'] },
  { key: 'mac', label: 'MAC-Adresse', synonyms: ['mac', 'mac-adresse', 'macadresse', 'mac address'] },
  { key: 'note', label: 'Notiz', synonyms: ['notiz', 'note', 'bemerkung', 'kommentar', 'comment', 'beschreibung'] },
];

/** Common words for device types → default choice values. */
const TYPE_SYNONYMS = {
  server: ['server', 'host', 'hypervisor', 'vm-host'],
  switch: ['switch'],
  router: ['router'],
  firewall: ['firewall', 'utm'],
  accessPoint: ['access point', 'accesspoint', 'ap', 'wlan-ap', 'wap'],
  storage: ['nas', 'san', 'storage', 'speichersystem'],
  ups: ['usv', 'ups'],
  pc: ['pc', 'client', 'desktop', 'arbeitsplatz', 'workstation'],
  laptop: ['notebook', 'laptop'],
  printer: ['drucker', 'printer', 'mfp', 'multifunktionsgerät'],
  phone: ['telefon', 'phone', 'voip-telefon', 'ip-telefon'],
  powerline: ['powerline', 'dlan'],
  mediaConverter: ['medienkonverter', 'media converter'],
};

const norm = (s) => String(s ?? '').trim().toLowerCase();

/** Guesses the target of each column from its header; unknown columns map to ''. */
export function guessMapping(headers) {
  const used = new Set();
  return headers.map((h) => {
    const n = norm(h).replace(/[_]/g, ' ');
    const target = DEVICE_TARGETS.find((t) => !used.has(t.key) && (t.synonyms.includes(n) || norm(t.label) === n));
    if (target) used.add(target.key);
    return target?.key ?? '';
  });
}

/**
 * Finds the device type value for a text.
 * @param {string} text cell value
 * @param {{value: string, label: string}[]} entries choice list deviceType
 * @returns {string|null} value, or null if unknown
 */
export function matchDeviceType(text, entries) {
  const t = norm(text);
  if (!t) return null;
  const direct = entries.find((e) => norm(e.value) === t || norm(e.label) === t);
  if (direct) return direct.value;
  for (const [value, words] of Object.entries(TYPE_SYNONYMS)) {
    if (words.includes(t) && entries.some((e) => e.value === value)) return value;
  }
  return null;
}

/** "20" → {position 20, height null}; "20-21" / "20–21" → {20, 2}; invalid → null. */
export function parseUnits(text) {
  const m = String(text ?? '').trim().match(/^(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?$/);
  if (!m) return null;
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : a;
  return { position: Math.min(a, b), height: m[2] ? Math.abs(b - a) + 1 : null };
}

/**
 * Plans the import.
 * @param {string[][]} rows CSV rows
 * @param {string[]} mapping target key per column ('' = ignore)
 * @param {object} data current project data (project, device, room, rack, port, network, ipAddress)
 * @param {{deviceTypes: {value, label}[], updateExisting?: boolean, newId?: () => string}} options
 */
export function planDeviceImport(rows, mapping, data, options) {
  const projectId = data.project?.[0]?.id;
  const newId = options.newId ?? (() => crypto.randomUUID());
  const byName = (store) => new Map((data[store] ?? []).map((r) => [norm(r.name), r]));
  const rooms = byName('room');
  const racks = byName('rack');
  const devicesByName = byName('device');
  const devicesBySerial = new Map((data.device ?? []).filter((d) => d.serialNumber).map((d) => [norm(d.serialNumber), d]));
  const usedIps = new Set((data.ipAddress ?? []).map((a) => a.address));
  const seenNames = new Set();

  const planned = rows.map((cells, index) => {
    const value = (key) => {
      const col = mapping.indexOf(key);
      return col >= 0 ? (cells[col] ?? '').trim() : '';
    };
    const messages = [];
    const name = value('name');
    if (!name) return { line: index + 2, status: 'error', messages: ['Kein Name – Zeile wird übersprungen.'], name: '' };
    if (seenNames.has(norm(name))) return { line: index + 2, status: 'error', messages: [`„${name}“ kommt in der Datei mehrfach vor – nur die erste Zeile wird übernommen.`], name };
    seenNames.add(norm(name));

    const existing = (value('serialNumber') && devicesBySerial.get(norm(value('serialNumber')))) || devicesByName.get(norm(name)) || null;
    if (existing && !options.updateExisting) {
      return { line: index + 2, status: 'skip', messages: ['Gerät ist schon vorhanden – übersprungen.'], name, existing };
    }
    const device = existing ? { ...existing } : {
      projectId, name, type: 'other', manufacturer: '', model: '', serialNumber: '', firmware: '',
      rackId: null, rackPosition: null, heightUnits: 1, roomId: null, workplace: '', note: '',
    };
    if (!existing) device.id = newId();
    device.name = name;
    for (const key of ['manufacturer', 'model', 'serialNumber', 'firmware', 'workplace']) if (value(key)) device[key] = value(key);
    if (value('note')) device.note = existing?.note ? `${existing.note}\n${value('note')}` : value('note');

    if (value('type')) {
      const type = matchDeviceType(value('type'), options.deviceTypes);
      if (type) device.type = type;
      else { device.type = existing?.type ?? 'other'; messages.push(`Typ „${value('type')}“ unbekannt – als „${existing ? 'bisheriger Typ' : 'Sonstiges'}“ übernommen.`); }
    }
    if (value('rack')) {
      const rack = racks.get(norm(value('rack')));
      if (rack) { device.rackId = rack.id; device.roomId = null; } else messages.push(`Rack „${value('rack')}“ nicht gefunden.`);
    }
    if (value('room') && !device.rackId) {
      const room = rooms.get(norm(value('room')));
      if (room) device.roomId = room.id; else messages.push(`Raum „${value('room')}“ nicht gefunden.`);
    }
    if (value('units')) {
      const units = parseUnits(value('units'));
      if (!units) messages.push(`HE-Position „${value('units')}“ nicht lesbar.`);
      else if (!device.rackId) messages.push('HE-Position ohne Rack wird ignoriert.');
      else { device.rackPosition = units.position; if (units.height) device.heightUnits = units.height; }
    }

    // MAC address → port
    const ports = [];
    if (value('mac')) {
      const mac = normalizeMac(value('mac'));
      if (!mac) messages.push(`MAC „${value('mac')}“ ungültig – ignoriert.`);
      else {
        const devicePorts = (data.port ?? []).filter((p) => p.ownerId === device.id);
        if (devicePorts.some((p) => p.macAddress === mac)) { /* already there */ } else {
          const free = devicePorts.find((p) => !p.macAddress);
          ports.push(free ? { ...free, macAddress: mac } : {
            id: newId(), projectId, ownerType: 'device', ownerId: device.id, number: 'LAN', connector: '', side: null,
            type: 'rj45', speed: '', coupledPortId: null, networkId: null, taggedNetworkIds: [], markedFree: false, macAddress: mac, note: '',
          });
        }
      }
    }

    // IP address → ipAddress record in the matching network
    const ipAddresses = [];
    if (value('ip')) {
      const ip = value('ip');
      const network = (data.network ?? []).find((n) => n.addressRange && isInCidr(ip, n.addressRange));
      if (parseIPv4(ip) === null) messages.push(`IP „${ip}“ ungültig – ignoriert.`);
      else if ((data.ipAddress ?? []).some((a) => a.address === ip && a.deviceId === device.id)) { /* already assigned */ } else if (usedIps.has(ip)) messages.push(`IP ${ip} ist im Projekt schon vergeben – ignoriert.`);
      else if (!network) messages.push(`Kein Netz mit passendem Adressbereich für ${ip} – IP ignoriert. Netz zuerst anlegen.`);
      else {
        usedIps.add(ip);
        ipAddresses.push({ id: newId(), projectId, address: ip, networkId: network.id, deviceId: device.id, dnsName: value('dnsName'), note: '' });
      }
    }
    return { line: index + 2, status: existing ? 'update' : 'create', messages, name, device, ports, ipAddresses, existing };
  });

  const summary = { create: 0, update: 0, skip: 0, error: 0 };
  for (const p of planned) summary[p.status] += 1;
  return { rows: planned, summary };
}

/** Header line of the CSV template offered for download. */
export const TEMPLATE_HEADERS = ['Name', 'Typ', 'Hersteller', 'Modell', 'Seriennummer', 'Firmware', 'Raum', 'Rack', 'HE', 'Arbeitsplatz', 'IP-Adresse', 'DNS-Name', 'MAC-Adresse', 'Notiz'];
