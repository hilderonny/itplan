/**
 * Export for NetBox bulk import (pure, testable in Node).
 *
 * Returns one CSV table per NetBox object type, numbered in the order in
 * which they must be imported (later files refer to earlier objects by
 * name). Column names and choice values follow the NetBox CSV import
 * (NetBox 3.6 / 4.x). Mapping of this app's model:
 *   site → Site, room → Location, rack → Rack,
 *   device → Device (role = device type label, device type = manufacturer + model),
 *   patch panel / outlet → Device with rear ports (back side) and front ports,
 *   device port → Interface, cable → Cable, network → VLAN + Prefix,
 *   IP address → IP address (assigned to an interface where it is clear),
 *   WLAN → Wireless LAN, VPN connection → Tunnel, contact → Contact,
 *   power (stage 9): normal / safe building supply → Power panel + Power
 *   feed, PSU → Power port, PDU socket and UPS output → Power outlet,
 *   PSU ↔ socket, PDU ↔ UPS / feed → power cable.
 *
 *   const tables = buildNetboxExport(data, { label });
 *   tables[0] // { file: '01-sites.csv', title, headers, rows }
 */
import { parseCidr } from '../logic/ip.js';

/** NetBox slug: lower case, umlauts transliterated, only a-z 0-9 and "-". */
export function slugify(text) {
  return String(text ?? '').toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100) || 'x';
}

const GENERIC_MANUFACTURER = 'Generisch';
const UNKNOWN_MANUFACTURER = 'Unbekannt';
const PATCH_PANEL_ROLE = 'Patchfeld';
const OUTLET_ROLE = 'Netzwerkdose';

/** Interface type of a device port (NetBox choice values). */
function interfaceType(port) {
  const speed = String(port.speed ?? '').toLowerCase();
  switch (port.type) {
    case 'sfp': return '1000base-x-sfp';
    case 'sfpPlus': return '10gbase-x-sfpp';
    case 'qsfp': return '40gbase-x-qsfpp';
    case 'rj45':
      if (speed.startsWith('10 g') || speed.startsWith('10g')) return '10gbase-t';
      if (speed.startsWith('2.5') || speed.startsWith('2,5')) return '2.5gbase-t';
      if (speed.startsWith('100 m') || speed.startsWith('100m')) return '100base-tx';
      return '1000base-t';
    default: return 'other';
  }
}

/** Front/rear port type of patch panels and outlets. */
function passivePortType(type) {
  return { rj45: '8p8c', lc: 'lc', sc: 'sc' }[type] ?? 'other';
}

/** Cable type (NetBox choice values) from the cable category. */
const CABLE_TYPES = { cat5e: 'cat5e', cat6: 'cat6', cat6a: 'cat6a', cat7: 'cat7', om3: 'mmf-om3', om4: 'mmf-om4', os2: 'smf-os2' };
const CABLE_COLORS = { grey: '9e9e9e', blue: '2196f3', green: '4caf50', yellow: 'ffeb3b', red: 'f44336', black: '111111', white: 'ffffff', orange: 'ff9800' };
const WLAN_AUTH = { wpa3Enterprise: 'wpa-enterprise', wpa2Enterprise: 'wpa-enterprise', wpa3Personal: 'wpa-personal', wpa2Personal: 'wpa-personal', open: 'open' };
const TUNNEL_ENCAPSULATION = { ipsec: 'ipsec-tunnel', wireguard: 'wireguard', openvpn: 'openvpn', sslvpn: 'openvpn' };

/**
 * @param {object} data project data
 * @param {{label?: (list: string, value: string) => string}} [options]
 * @returns {{file: string, title: string, headers: string[], rows: Array<Array<string|number>>}[]}
 */
export function buildNetboxExport(data, options = {}) {
  const label = options.label ?? ((list, value) => value ?? '');
  const byId = new Map();
  for (const records of Object.values(data)) for (const r of records ?? []) byId.set(r.id, r);
  const name = (id) => byId.get(id)?.name ?? '';
  const sites = [...(data.site ?? [])];
  const fallbackSite = sites[0]?.name ?? 'Standort';

  /** Site and location (room) of anything placed in a rack or a room. */
  function placement(record) {
    const rack = record.rackId ? byId.get(record.rackId) : null;
    const room = byId.get(rack ? rack.roomId : record.roomId);
    return { site: room ? name(room.siteId) : fallbackSite, location: room?.name ?? '', rack: rack?.name ?? '' };
  }

  // ----- device catalogue: manufacturers, roles, device types -----
  const devices = [...(data.device ?? [])].sort((a, b) => String(a.name).localeCompare(String(b.name), 'de', { numeric: true }));
  const manufacturerOf = (d) => d.manufacturer || UNKNOWN_MANUFACTURER;
  const modelOf = (d) => d.model || `${label('deviceType', d.type) || 'Gerät'} (Modell unbekannt)`;
  const roleOf = (d) => label('deviceType', d.type) || 'Sonstiges';
  const deviceTypes = new Map();
  for (const d of devices) {
    const key = `${manufacturerOf(d)}|${modelOf(d)}`;
    const height = d.rackId ? Math.max(1, Number(d.heightUnits) || 1) : 0;
    deviceTypes.set(key, Math.max(deviceTypes.get(key) ?? 0, height));
  }
  const portsOf = (ownerId) => (data.port ?? []).filter((p) => p.ownerId === ownerId);
  const connectorCount = (ownerId) => new Set(portsOf(ownerId).map((p) => p.connector)).size;
  for (const pp of data.patchPanel ?? []) deviceTypes.set(`${GENERIC_MANUFACTURER}|Patchfeld ${connectorCount(pp.id)} Ports`, Math.max(1, Number(pp.heightUnits) || 1));
  for (const o of data.outlet ?? []) deviceTypes.set(`${GENERIC_MANUFACTURER}|Netzwerkdose ${connectorCount(o.id)}-fach`, 0);
  const manufacturers = [...new Set([...deviceTypes.keys()].map((k) => k.split('|')[0]))].sort();
  const roles = [...new Set([...devices.map(roleOf), ...((data.patchPanel ?? []).length ? [PATCH_PANEL_ROLE] : []), ...((data.outlet ?? []).length ? [OUTLET_ROLE] : [])])].sort();

  const tables = [];
  const add = (file, title, headers, rows) => tables.push({ file, title, headers, rows });

  add('01-sites.csv', 'Standorte (Sites)', ['name', 'slug', 'status', 'physical_address', 'description'],
    sites.map((s) => [s.name, slugify(s.name), 'active', [s.street, [s.zip, s.city].filter(Boolean).join(' ')].filter(Boolean).join(', '), s.note]));
  add('02-locations.csv', 'Räume (Locations)', ['site', 'name', 'slug', 'status', 'description'],
    (data.room ?? []).map((r) => [name(r.siteId), r.name, slugify(r.name), 'active', label('roomType', r.type)]));
  add('03-racks.csv', 'Racks', ['site', 'location', 'name', 'status', 'width', 'u_height', 'comments'],
    (data.rack ?? []).map((r) => { const room = byId.get(r.roomId); return [name(room?.siteId), room?.name ?? '', r.name, 'active', 19, Number(r.heightUnits) || 42, r.note]; }));
  add('04-manufacturers.csv', 'Hersteller (Manufacturers)', ['name', 'slug'], manufacturers.map((m) => [m, slugify(m)]));
  add('05-device-roles.csv', 'Geräterollen (Device roles)', ['name', 'slug', 'color'], roles.map((r) => [r, slugify(r), '9e9e9e']));
  add('06-device-types.csv', 'Gerätetypen (Device types)', ['manufacturer', 'model', 'slug', 'u_height'],
    [...deviceTypes.entries()].map(([key, height]) => { const [m, model] = key.split('|'); return [m, model, slugify(`${m}-${model}`), height]; }));

  const deviceRows = devices.map((d) => {
    const p = placement(d);
    return [d.name, roleOf(d), manufacturerOf(d), modelOf(d), p.site, p.location, p.rack,
      p.rack && d.rackPosition ? d.rackPosition : '', p.rack && d.rackPosition ? 'front' : '', 'active', d.serialNumber, d.workplace, d.note];
  });
  for (const pp of data.patchPanel ?? []) {
    const p = placement(pp);
    deviceRows.push([pp.name, PATCH_PANEL_ROLE, GENERIC_MANUFACTURER, `Patchfeld ${connectorCount(pp.id)} Ports`, p.site, p.location, p.rack,
      pp.rackPosition || '', pp.rackPosition ? 'front' : '', 'active', '', '', pp.note]);
  }
  for (const o of data.outlet ?? []) {
    const p = placement(o);
    deviceRows.push([o.name, OUTLET_ROLE, GENERIC_MANUFACTURER, `Netzwerkdose ${connectorCount(o.id)}-fach`, p.site, p.location, '', '', '', 'active', '', '', o.note]);
  }
  add('07-devices.csv', 'Geräte, Patchfelder und Dosen (Devices)',
    ['name', 'role', 'manufacturer', 'device_type', 'site', 'location', 'rack', 'position', 'face', 'status', 'serial', 'description', 'comments'], deviceRows);

  const devicePorts = (data.port ?? []).filter((p) => p.ownerType === 'device' && byId.has(p.ownerId));
  add('08-interfaces.csv', 'Schnittstellen (Interfaces)', ['device', 'name', 'type', 'enabled', 'mac_address', 'description'],
    devicePorts.map((p) => [name(p.ownerId), p.number, interfaceType(p), 'true', p.macAddress ?? '', [p.speed, p.markedFree ? 'frei' : '', p.note].filter(Boolean).join(', ')]));

  const passive = (data.port ?? []).filter((p) => p.ownerType !== 'device' && byId.has(p.ownerId));
  add('09-rear-ports.csv', 'Rückseiten von Patchfeldern und Dosen (Rear ports)', ['device', 'name', 'type', 'positions'],
    passive.filter((p) => p.side === 'back').map((p) => [name(p.ownerId), p.connector, passivePortType(p.type), 1]));
  add('10-front-ports.csv', 'Vorderseiten von Patchfeldern und Dosen (Front ports)', ['device', 'name', 'type', 'rear_port', 'rear_port_position'],
    passive.filter((p) => p.side !== 'back').map((p) => [name(p.ownerId), p.connector, passivePortType(p.type), byId.get(p.coupledPortId)?.connector ?? p.connector, 1]));

  const networks = data.network ?? [];
  add('11-vlans.csv', 'VLANs', ['vid', 'name', 'status', 'description'],
    networks.filter((n) => n.vlan).map((n) => [n.vlan, n.name, 'active', n.purpose]));
  add('12-prefixes.csv', 'Netze (Prefixes)', ['prefix', 'status', 'vlan', 'description'],
    networks.filter((n) => n.addressRange).map((n) => [n.addressRange, 'active', n.vlan ?? '', [n.name, n.purpose].filter(Boolean).join(' – ')]));

  add('13-ip-addresses.csv', 'IP-Adressen', ['address', 'status', 'dns_name', 'device', 'interface', 'description'],
    (data.ipAddress ?? []).map((a) => {
      const range = parseCidr(byId.get(a.networkId)?.addressRange);
      const ports = devicePorts.filter((p) => p.ownerId === a.deviceId);
      // assign to an interface only when it is clear: port in this network, or the only port of the device
      const iface = ports.find((p) => p.networkId === a.networkId) ?? (ports.length === 1 ? ports[0] : null);
      return [`${a.address}/${range ? range.prefix : 32}`, 'active', a.dnsName, iface ? name(a.deviceId) : '', iface?.number ?? '',
        [!iface && a.deviceId ? `Gerät ${name(a.deviceId)}` : '', a.note].filter(Boolean).join(', ')];
    }));

  const end = (portId) => {
    const p = byId.get(portId);
    if (!p || !byId.has(p.ownerId)) return null;
    if (p.ownerType === 'device') return [name(p.ownerId), 'dcim.interface', p.number];
    return [name(p.ownerId), p.side === 'back' ? 'dcim.rearport' : 'dcim.frontport', p.connector];
  };
  add('14-cables.csv', 'Verbindungen (Cables)',
    ['side_a_device', 'side_a_type', 'side_a_name', 'side_b_device', 'side_b_type', 'side_b_name', 'type', 'status', 'label', 'color', 'length', 'length_unit', 'description'],
    (data.cable ?? []).map((c) => [end(c.portAId), end(c.portBId), c]).filter(([a, b]) => a && b).map(([a, b, c]) => [
      ...a, ...b, CABLE_TYPES[c.category] ?? '', 'connected', c.label, CABLE_COLORS[c.color] ?? '',
      c.lengthM ?? '', c.lengthM ? 'm' : '', [label('cableKind', c.kind), c.fibers, c.attenuationDb != null ? `Dämpfung ${c.attenuationDb} dB` : ''].filter(Boolean).join(', ')]));

  add('15-wireless-lans.csv', 'WLANs (Wireless LANs)', ['ssid', 'status', 'vlan', 'auth_type', 'description'],
    (data.wlan ?? []).map((w) => [w.ssid, 'active', byId.get(w.networkId)?.vlan ?? '', WLAN_AUTH[w.security] ?? '',
      [label('wlanSecurity', w.security), label('wlanBand', w.band), (w.accessPointIds ?? []).map(name).join(' ')].filter(Boolean).join(', ')]));
  add('16-tunnels.csv', 'VPN-Verbindungen (Tunnels)', ['name', 'status', 'encapsulation', 'description'],
    (data.vpn ?? []).map((v) => [v.name, 'active', TUNNEL_ENCAPSULATION[v.protocol] ?? 'ipsec-tunnel',
      [label('vpnKind', v.kind), `Gateway ${name(v.deviceId)}`, v.remoteEndpoint ? `Gegenstelle ${v.remoteEndpoint}` : '', v.remoteNetworks].filter(Boolean).join(', ')]));
  add('17-contacts.csv', 'Kontakte (Contacts)', ['name', 'title', 'phone', 'email', 'description'],
    (data.contact ?? []).map((c) => [c.name, c.role, c.phone, c.email, [c.company, c.escalationLevel ? `Eskalationsstufe ${c.escalationLevel}` : ''].filter(Boolean).join(', ')]));

  // ----- power (stage 9) -----
  const pdus = devices.filter((d) => d.type === 'pdu');
  const upses = devices.filter((d) => d.type === 'ups');
  const powered = [...pdus, ...upses];
  const panelName = (type, site) => `${type === 'safeMains' ? 'Ausfallsicheres Hausnetz' : 'Hausnetz'} ${site}`;
  const feedName = (d) => d.circuit || `Einspeisung ${d.name}`;
  const onPanel = powered.filter((d) => d.feedType === 'mains' || d.feedType === 'safeMains');
  const panels = new Map();
  for (const d of onPanel) { const site = placement(d).site; panels.set(panelName(d.feedType, site), site); }
  add('18-power-panels.csv', 'Stromverteilungen (Power panels)', ['site', 'name', 'description'],
    [...panels.entries()].map(([panel, site]) => [site, panel, panel.startsWith('Ausfallsicheres') ? 'z. B. über Netzersatzanlage' : '']));
  add('19-power-feeds.csv', 'Einspeisungen (Power feeds)', ['site', 'power_panel', 'rack', 'name', 'status', 'type', 'supply', 'phase', 'voltage', 'description'],
    onPanel.map((d) => { const p = placement(d); return [p.site, panelName(d.feedType, p.site), p.rack, feedName(d), 'active', 'primary', 'ac', 'single-phase', 230, `für ${d.name}`]; }));
  const supplies = (data.powerSupply ?? []).filter((p) => byId.has(p.deviceId));
  add('20-power-ports.csv', 'Netzteile und Stromeingänge (Power ports)', ['device', 'name', 'maximum_draw', 'description'], [
    ...supplies.map((p) => [name(p.deviceId), p.name, p.wattage ?? '', 'Netzteil']),
    ...powered.map((d) => [d.name, 'Eingang', '', d.type === 'ups' ? 'Eingang der USV' : 'Eingang der Steckdosenleiste']),
  ]);
  const outlets = [];
  for (const pdu of pdus) {
    const count = Math.max(Number(pdu.socketCount) || 0, ...supplies.filter((p) => p.pduId === pdu.id).map((p) => Number(p.socket) || 0));
    for (let i = 1; i <= count; i += 1) outlets.push([pdu.name, String(i), 'Eingang', '']);
  }
  for (const pdu of pdus.filter((d) => d.feedType === 'ups' && byId.has(d.feedUpsId))) outlets.push([name(pdu.feedUpsId), `Ausgang ${pdu.name}`, 'Eingang', `versorgt ${pdu.name}`]);
  add('21-power-outlets.csv', 'Steckplätze und USV-Ausgänge (Power outlets)', ['device', 'name', 'power_port', 'description'], outlets);
  const powerCables = [];
  for (const p of supplies.filter((x) => byId.has(x.pduId) && x.socket)) {
    powerCables.push(['', name(p.deviceId), 'dcim.powerport', p.name, '', name(p.pduId), 'dcim.poweroutlet', String(p.socket), 'power', 'connected', '']);
  }
  for (const d of powered) {
    if (d.feedType === 'ups' && byId.has(d.feedUpsId)) powerCables.push(['', d.name, 'dcim.powerport', 'Eingang', '', name(d.feedUpsId), 'dcim.poweroutlet', `Ausgang ${d.name}`, 'power', 'connected', '']);
    else if (d.feedType === 'mains' || d.feedType === 'safeMains') powerCables.push(['', d.name, 'dcim.powerport', 'Eingang', placement(d).site, '', 'dcim.powerfeed', feedName(d), 'power', 'connected', d.circuit ?? '']);
  }
  add('22-power-cables.csv', 'Stromkabel (Cables)',
    ['side_a_site', 'side_a_device', 'side_a_type', 'side_a_name', 'side_b_site', 'side_b_device', 'side_b_type', 'side_b_name', 'type', 'status', 'label'], powerCables);

  return tables;
}
