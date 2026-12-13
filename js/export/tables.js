/**
 * Spreadsheet lists (pure, testable in Node): German column headers,
 * written as Excel-friendly CSV (semicolon, UTF-8 with BOM). For
 * reviews, ordering, inventory systems without NetBox.
 *
 *   const tables = buildTableExport(data, { label });
 *   tables[0] // { file: 'geraete.csv', title, headers, rows }
 */
import { buildCablingIndex, portFullLabel, portLabel } from '../logic/pathTrace.js';
import { parseIPv4 } from '../logic/ip.js';
import { occupiedUnits } from '../logic/rack.js';
import { outletPatchList } from '../logic/patchList.js';

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
const byName = (a, b) => collator.compare(a.name ?? '', b.name ?? '');
const num = (n) => (n === null || n === undefined || n === '' ? '' : String(n).replace('.', ','));

export function buildTableExport(data, options = {}) {
  const label = options.label ?? ((list, value) => value ?? '');
  const byId = new Map();
  for (const records of Object.values(data)) for (const r of records ?? []) byId.set(r.id, r);
  const name = (id) => byId.get(id)?.name ?? '';
  const index = buildCablingIndex(data);
  const siteOfRoom = (roomId) => name(byId.get(roomId)?.siteId);
  const networkLabel = (id) => { const n = byId.get(id); return n ? (n.vlan ? `${n.name} (VLAN ${n.vlan})` : n.name) : ''; };

  const devices = [...(data.device ?? [])].sort(byName).map((d) => {
    const rack = byId.get(d.rackId);
    const roomId = rack ? rack.roomId : d.roomId;
    const units = occupiedUnits(d);
    const ports = (data.port ?? []).filter((p) => p.ownerId === d.id);
    return [d.name, label('deviceType', d.type), d.manufacturer, d.model, d.serialNumber, d.firmware, siteOfRoom(roomId), name(roomId),
      rack?.name ?? '', units.length ? (units.length > 1 ? `${units[0]}-${units.at(-1)}` : units[0]) : '', d.workplace,
      (data.ipAddress ?? []).filter((a) => a.deviceId === d.id).map((a) => a.address).join(', '),
      ports.filter((p) => p.macAddress).map((p) => p.macAddress).join(', '), ports.length, d.note];
  });

  const ips = [...(data.ipAddress ?? [])].sort((a, b) => (parseIPv4(a.address) ?? 0) - (parseIPv4(b.address) ?? 0))
    .map((a) => [a.address, a.dnsName, networkLabel(a.networkId), byId.get(a.networkId)?.addressRange ?? '', name(a.deviceId), a.note]);

  const ports = (data.port ?? []).filter((p) => p.ownerType === 'device' && byId.has(p.ownerId))
    .sort((a, b) => collator.compare(`${name(a.ownerId)} ${a.number}`, `${name(b.ownerId)} ${b.number}`))
    .map((p) => {
      const cable = index.cableByPort.get(p.id);
      const other = cable && index.ports.get(cable.portAId === p.id ? cable.portBId : cable.portAId);
      return [name(p.ownerId), p.number, label('portType', p.type), p.speed, networkLabel(p.networkId),
        (p.taggedNetworkIds ?? []).map(networkLabel).join(', '), p.macAddress ?? '', other ? portFullLabel(index, other) : '',
        p.coupledPortId ? `durchgeleitet zu ${portLabel(index.ports.get(p.coupledPortId))}` : '', p.markedFree ? 'ja' : ''];
    });

  const patch = outletPatchList(data, index).map((r) => [r.outlet.name, r.connector, name(r.outlet.roomId), r.endDevice,
    r.panels.join(', '), r.switchPort, r.networkIds.map(networkLabel).join(', '),
    r.unused ? `frei${r.switchPort ? ', aufgeschaltet' : ', nicht aufgeschaltet'}` : r.openMessages.join('; ')]);

  const cables = (data.cable ?? []).map((c) => {
    const a = index.ports.get(c.portAId);
    const b = index.ports.get(c.portBId);
    return [a ? portFullLabel(index, a) : '', b ? portFullLabel(index, b) : '', label('cableKind', c.kind), label('cableCategory', c.category),
      label('cableColor', c.color), num(c.lengthM), c.label, c.fibers ?? '', num(c.attenuationDb)];
  }).sort((x, y) => collator.compare(x[0], y[0]));

  const networks = [...(data.network ?? [])].sort((a, b) => (a.vlan ?? 9999) - (b.vlan ?? 9999))
    .map((n) => [n.name, n.vlan ?? '', n.addressRange, n.purpose, (data.ipAddress ?? []).filter((a) => a.networkId === n.id).length]);

  return [
    { file: 'geraete.csv', title: 'Geräteinventar', headers: ['Name', 'Typ', 'Hersteller', 'Modell', 'Seriennummer', 'Firmware', 'Standort', 'Raum', 'Rack', 'HE', 'Arbeitsplatz', 'IP-Adressen', 'MAC-Adressen', 'Ports', 'Notiz'], rows: devices },
    { file: 'ip-adressen.csv', title: 'IP-Adressen', headers: ['Adresse', 'DNS-Name', 'Netz', 'Adressbereich', 'Gerät', 'Notiz'], rows: ips },
    { file: 'netze.csv', title: 'Netze', headers: ['Netz', 'VLAN', 'Adressbereich', 'Zweck', 'Feste IPs'], rows: networks },
    { file: 'ports.csv', title: 'Geräteports', headers: ['Gerät', 'Port', 'Typ', 'Geschwindigkeit', 'Netz', 'Getaggte Netze', 'MAC-Adresse', 'Verbunden mit', 'Durchleitung', 'Frei'], rows: ports },
    { file: 'patchliste.csv', title: 'Patchliste (Dosen)', headers: ['Dose', 'Anschluss', 'Raum', 'Endgerät', 'Patchfeld', 'Switch-Port', 'Netz', 'Hinweis'], rows: patch },
    { file: 'verbindungen.csv', title: 'Verbindungen (Kabel)', headers: ['Von', 'Nach', 'Art', 'Kategorie', 'Farbe', 'Länge (m)', 'Beschriftung', 'Fasern', 'Dämpfung (dB)'], rows: cables },
  ];
}
