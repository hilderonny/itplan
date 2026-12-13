/**
 * Document „Technische Dokumentation“ (spec: Standorte, Rack-Ansichten,
 * Geräteinventar, Netzplan, IP-Plan, Patchliste).
 *
 * Pure function: reads project data, returns HTML built from the blocks
 * in blocks.js. Stores nothing. Testable in Node.
 *
 *   const doc = buildTechnicalDocument(data, { siteId, version, date, label });
 *   doc.html  // complete document (cover, contents, chapters, closing note)
 */
import { esc, raw, table, facts, section, chapter, formatDate } from './blocks.js';
import { findingsChapter, assemble } from './common.js';
import { rackSvg } from './rackSvg.js';
import { networkDiagramSvg } from './networkDiagram.js';
import { outletPatchList } from '../logic/patchList.js';
import { POWER_FEEDS } from '../data/schema.js';
import { feedOfPdu, upsLoads, suppliesOf } from '../logic/power.js';
import { occupiedUnits } from '../logic/rack.js';
import { parseIPv4 } from '../logic/ip.js';
import { buildCablingIndex, tracePath, portLabel } from '../logic/pathTrace.js';

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
const byName = (a, b) => collator.compare(a.name ?? '', b.name ?? '');
const STATUS = { planning: 'Planung', implementation: 'Umsetzung', handedOver: 'Übergeben', operation: 'Im Betrieb' };

/**
 * Restricts project data to one site (rooms, racks, devices, patch
 * panels, outlets and their ports). Networks stay complete; IP
 * addresses are kept for devices in scope and for addresses without device.
 * @returns {object} data subset (same shape as project data)
 */
export function scopeToSite(data, siteId) {
  if (!siteId) return data;
  const rooms = (data.room ?? []).filter((r) => r.siteId === siteId);
  const roomIds = new Set(rooms.map((r) => r.id));
  const racks = (data.rack ?? []).filter((r) => roomIds.has(r.roomId));
  const rackIds = new Set(racks.map((r) => r.id));
  const devices = (data.device ?? []).filter((d) => rackIds.has(d.rackId) || roomIds.has(d.roomId));
  const deviceIds = new Set(devices.map((d) => d.id));
  const patchPanels = (data.patchPanel ?? []).filter((p) => rackIds.has(p.rackId));
  const outlets = (data.outlet ?? []).filter((o) => roomIds.has(o.roomId));
  const owners = new Set([...deviceIds, ...patchPanels.map((p) => p.id), ...outlets.map((o) => o.id)]);
  return {
    ...data,
    site: (data.site ?? []).filter((s) => s.id === siteId),
    room: rooms,
    rack: racks,
    device: devices,
    patchPanel: patchPanels,
    outlet: outlets,
    port: (data.port ?? []).filter((p) => owners.has(p.ownerId)),
    ipAddress: (data.ipAddress ?? []).filter((a) => !a.deviceId || deviceIds.has(a.deviceId)),
  };
}

/** ['1','2','3','5','7','8'] → '1–3, 5, 7–8' (numeric labels); other labels are listed as they are. */
export function compactRanges(labels) {
  const parts = [];
  let start = null;
  let prev = null;
  const flush = () => { if (start !== null) parts.push(start === prev ? `${start}` : `${start}–${prev}`); };
  for (const l of labels) {
    const n = /^\d+$/.test(l) ? Number(l) : null;
    if (n !== null && prev !== null && n === prev + 1) { prev = n; continue; }
    flush();
    if (n === null) { parts.push(l); start = null; prev = null; } else { start = n; prev = n; }
  }
  flush();
  return parts.join(', ');
}

/**
 * Builds the technical documentation.
 * @param {object} data complete project data (paths are traced on all data)
 * @param {{siteId?: string, version?: string, date?: string, label?: (list: string, value: string) => string}} [options]
 * @returns {{title: string, chapters: {id, title, html}[], html: string}}
 */
export function buildTechnicalDocument(data, options = {}) {
  const label = options.label ?? ((list, value) => value ?? '');
  const scoped = scopeToSite(data, options.siteId);
  const project = data.project?.[0] ?? { name: '' };
  const byId = new Map();
  for (const records of Object.values(data)) for (const r of records ?? []) byId.set(r.id, r);
  const index = buildCablingIndex(data);
  const name = (id) => byId.get(id)?.name ?? '';
  const site = options.siteId ? byId.get(options.siteId) : null;

  /** "RK-01 / HE 38–39" or "Büro 1.01, AP 1.01-1". */
  function location(d) {
    if (d.rackId) {
      const units = occupiedUnits(d);
      const he = units.length ? `HE ${units[0]}${units.length > 1 ? `–${units[units.length - 1]}` : ''}` : 'ohne HE';
      return `${name(d.rackId)} / ${he} (${name(byId.get(d.rackId)?.roomId)})`;
    }
    return [name(d.roomId), d.workplace].filter(Boolean).join(', ');
  }
  function networkLabel(id) {
    const n = byId.get(id);
    return n ? (n.vlan ? `${n.name} (VLAN ${n.vlan})` : n.name) : '';
  }
  function cableText(c) {
    return [label('cableKind', c.kind), label('cableCategory', c.category), label('cableColor', c.color),
      c.lengthM ? `${String(c.lengthM).replace('.', ',')} m` : '', c.fibers,
      c.attenuationDb !== null && c.attenuationDb !== undefined ? `${String(c.attenuationDb).replace('.', ',')} dB` : ''].filter(Boolean).join(', ');
  }
  /** Other end of the cable at a port, as "Owner · Port". */
  function connectedTo(portId) {
    const cable = index.cableByPort.get(portId);
    if (!cable) return '';
    const other = index.ports.get(cable.portAId === portId ? cable.portBId : cable.portAId);
    const owner = other && index.owners.get(other.ownerId);
    return owner ? `${owner.record.name} · ${portLabel(other)}` : '';
  }

  const chapters = [];

  // ---------- 1 Projekt und Standorte ----------
  {
    let body = facts([
      ['Projekt', project.name],
      ['Beschreibung', project.description],
      ['Status', STATUS[project.status] ?? project.status],
      ['Zeitraum', project.startDate || project.endDate ? `${formatDate(project.startDate) || '…'} – ${formatDate(project.endDate) || '…'}` : ''],
    ]);
    for (const s of [...(scoped.site ?? [])].sort(byName)) {
      const rooms = (scoped.room ?? []).filter((r) => r.siteId === s.id).sort(byName);
      body += section(`Standort ${s.name}`,
        facts([['Anschrift', [s.street, [s.zip, s.city].filter(Boolean).join(' ')].filter(Boolean).join(', ')], ['Notiz', s.note]])
        + table(['Raum', 'Typ', 'Racks', 'Dosen', 'Endgeräte', 'Notiz'], rooms.map((r) => [
          r.name, label('roomType', r.type),
          (scoped.rack ?? []).filter((x) => x.roomId === r.id).length,
          (scoped.outlet ?? []).filter((x) => x.roomId === r.id).length,
          (scoped.device ?? []).filter((x) => x.roomId === r.id).length,
          r.note,
        ]), { empty: 'Keine Räume erfasst.' }));
    }
    chapters.push(chapter('sites', '1', 'Projekt und Standorte', body));
  }

  // ---------- 2 Rackansichten ----------
  {
    const racks = [...(scoped.rack ?? [])].sort(byName);
    const body = racks.map((rack, i) => {
      const items = [
        ...(scoped.device ?? []).filter((d) => d.rackId === rack.id).map((d) => ({ ...d, kind: 'device' })),
        ...(scoped.patchPanel ?? []).filter((p) => p.rackId === rack.id).map((p) => ({ ...p, kind: 'patchPanel' })),
      ];
      const sorted = [...items].sort((a, b) => (Number(b.rackPosition) || 0) - (Number(a.rackPosition) || 0));
      const svg = rackSvg(rack, items, (it) => (it.kind === 'patchPanel' ? 'Patchfeld' : it.model ?? ''));
      const list = table(['HE', 'Bezeichnung', 'Typ', 'Modell', 'Seriennummer'], sorted.map((it) => {
        const units = occupiedUnits(it);
        return [units.length ? (units.length > 1 ? `${units[0]}–${units[units.length - 1]}` : units[0]) : (it.type === 'pdu' ? 'senkrecht' : '–'), it.name,
          it.kind === 'patchPanel' ? 'Patchfeld' : label('deviceType', it.type), it.model ?? '', it.serialNumber ?? ''];
      }));
      return section(`Rack ${rack.name} – ${name(rack.roomId)}`, `<div class="doc-rack">${svg}<div>${list}</div></div>`, { pageBreak: i > 0 });
    }).join('');
    chapters.push(chapter('racks', '2', 'Rackansichten', body || '<p class="doc-empty">Keine Racks erfasst.</p>'));
  }

  // ---------- 3 Geräteinventar ----------
  {
    const ips = (deviceId) => [
      ...(data.ipAddress ?? []).filter((a) => a.deviceId === deviceId).map((a) => a.address),
      ...(data.port ?? []).filter((p) => p.ownerId === deviceId && p.macAddress).map((p) => `MAC ${p.macAddress}`),
    ].join(', ');
    const rows = [...(scoped.device ?? [])].sort(byName).map((d) => [
      d.name, label('deviceType', d.type), [d.manufacturer, d.model].filter(Boolean).join(' '),
      d.serialNumber, d.firmware, location(d), ips(d.id),
    ]);
    chapters.push(chapter('inventory', '3', 'Geräteinventar',
      table(['Name', 'Typ', 'Hersteller / Modell', 'Seriennummer', 'Firmware', 'Standort', 'IP / MAC'], rows, { className: 'small', empty: 'Keine Geräte erfasst.' })));
  }

  // ---------- 4 Netze ----------
  {
    const rows = [...(data.network ?? [])].sort((a, b) => (a.vlan ?? 9999) - (b.vlan ?? 9999) || byName(a, b)).map((n) => [
      n.name, n.vlan ?? '', n.addressRange, n.purpose,
      (scoped.ipAddress ?? []).filter((a) => a.networkId === n.id).length,
      (scoped.port ?? []).filter((p) => p.networkId === n.id).length,
      (scoped.port ?? []).filter((p) => (p.taggedNetworkIds ?? []).includes(n.id)).length,
    ]);
    const diagram = networkDiagramSvg(scoped);
    chapters.push(chapter('networks', '4', 'Netze',
      (diagram ? section('Netzplan', `<p class="doc-muted">Firewalls und Router oben, darunter Core- und Access-Switches, unten die Patchfelder. In jedem Gerät die VLANs seiner Ports.</p><div class="doc-graph">${diagram}</div>`) : '')
      + section('Netzübersicht', table(['Netz', 'VLAN', 'Adressbereich', 'Zweck', 'Feste IPs', 'Ports ungetaggt', 'Ports getaggt'], rows, { empty: 'Keine Netze erfasst.' }))
      + ((data.wlan ?? []).length ? section('WLANs', table(['SSID', 'Netz', 'Verschlüsselung', 'Band', 'Access Points', 'Schlüssel-Ablage'],
        [...data.wlan].sort((a, b) => collator.compare(a.ssid ?? '', b.ssid ?? '')).map((w) => [
          `${w.ssid}${w.hidden ? ' (versteckt)' : ''}`, networkLabel(w.networkId), label('wlanSecurity', w.security), label('wlanBand', w.band),
          (w.accessPointIds ?? []).map(name).filter(Boolean).join(', '), w.vaultLocation]), { className: 'small' })) : '')
      + ((data.vpn ?? []).length ? section('VPN-Verbindungen', table(['Bezeichnung', 'Art', 'Gateway', 'Gegenstelle', 'Entfernte Netze', 'Eigene Netze', 'Verfahren', 'Authentifizierung'],
        [...data.vpn].sort((a, b) => collator.compare(a.name, b.name)).map((v) => [
          v.name, label('vpnKind', v.kind), name(v.deviceId), v.remoteEndpoint,
          [v.remoteNetworks, v.clientNetworkId ? `Clients: ${networkLabel(v.clientNetworkId)}` : ''].filter(Boolean).join('; '),
          (v.localNetworkIds ?? []).map(networkLabel).join(', '), label('vpnProtocol', v.protocol), v.authentication]), { className: 'small' })) : '')));
  }

  // ---------- 5 IP-Plan ----------
  {
    const body = [...(data.network ?? [])].sort((a, b) => (a.vlan ?? 9999) - (b.vlan ?? 9999) || byName(a, b)).map((n) => {
      const rows = (scoped.ipAddress ?? []).filter((a) => a.networkId === n.id)
        .sort((a, b) => (parseIPv4(a.address) ?? 0) - (parseIPv4(b.address) ?? 0))
        .map((a) => [a.address, a.dnsName, name(a.deviceId) || 'reserviert / ohne Gerät', a.note]);
      return section(`${networkLabel(n.id)} – ${n.addressRange ?? ''}`, table(['Adresse', 'DNS-Name', 'Gerät', 'Notiz'], rows, { empty: 'Keine festen Adressen.' }));
    }).join('');
    chapters.push(chapter('ipplan', '5', 'IP-Plan', body || '<p class="doc-empty">Keine Netze erfasst.</p>'));
  }

  // ---------- 6 Patchliste ----------
  {
    // 6.1 one row per outlet connector, traced end device → switch
    const outletRows = outletPatchList(scoped, index).map((r) => [
      r.outlet.name, r.connector, name(r.outlet.roomId), r.endDevice, r.panels.join(', '), r.switchPort,
      r.networkIds.map(networkLabel).join(', '),
      raw(r.unused ? `<span class="doc-muted">frei${r.switchPort ? ', aufgeschaltet' : ', nicht aufgeschaltet'}</span>`
        : r.openMessages.length ? `<span class="doc-warn">${esc(r.openMessages.join('; '))}</span>` : ''),
    ]);
    let body = section('Dosen', table(['Dose', 'Anschl.', 'Raum', 'Endgerät', 'Patchfeld', 'Switch-Port', 'Netz', 'Hinweis'], outletRows,
      { className: 'small', empty: 'Keine Dosen erfasst.' }));

    // 6.2 patch panels: one row per connector, both sides
    for (const pf of [...(scoped.patchPanel ?? [])].sort(byName)) {
      const connectors = new Map();
      for (const p of (scoped.port ?? []).filter((x) => x.ownerId === pf.id)) {
        if (!connectors.has(p.connector)) connectors.set(p.connector, {});
        connectors.get(p.connector)[p.side === 'back' ? 'back' : 'front'] = p;
      }
      const all = [...connectors.entries()].sort((a, b) => collator.compare(a[0], b[0]));
      const isUsed = ([, pair]) => [pair.front, pair.back].some((p) => p && index.cableByPort.has(p.id));
      const free = all.filter((c) => !isUsed(c)).map(([conn]) => conn);
      const rows = all.filter(isUsed).map(([conn, pair]) => {
        const path = pair.front && tracePath(index, pair.front.id);
        const patch = pair.front && index.cableByPort.get(pair.front.id);
        return [conn, pair.back ? connectedTo(pair.back.id) : '', pair.front ? connectedTo(pair.front.id) : '',
          patch ? cableText(patch) : '', path ? path.networkIds.map(networkLabel).join(', ') : ''];
      });
      body += section(`Patchfeld ${pf.name} (${name(pf.rackId)}${pf.rackPosition ? `, HE ${pf.rackPosition}` : ''})`,
        table(['Port', 'Rückseite (Verlegekabel)', 'Vorderseite (Patchkabel)', 'Patchkabel', 'Netz'], rows, { className: 'small', empty: 'Keine Ports belegt.' })
        + (free.length ? `<p class="doc-muted">Unbelegte Ports: ${esc(compactRanges(free))}</p>` : ''));
    }

    // 6.3 other connections (no outlet or patch panel involved)
    const passive = new Set(['outlet', 'patchPanel']);
    const scopedPorts = new Set((scoped.port ?? []).map((p) => p.id));
    const others = (data.cable ?? []).filter((c) => (scopedPorts.has(c.portAId) || scopedPorts.has(c.portBId))
      && ![c.portAId, c.portBId].some((id) => passive.has(index.owners.get(index.ports.get(id)?.ownerId)?.store)));
    const portText = (id) => {
      const p = index.ports.get(id);
      const owner = p && index.owners.get(p.ownerId);
      return owner ? `${owner.record.name} · ${portLabel(p)}` : '';
    };
    const otherRows = others.map((c) => [portText(c.portAId), portText(c.portBId), cableText(c), c.label])
      .sort((a, b) => collator.compare(a[0], b[0]));
    body += section('Direkte Verbindungen', table(['Von', 'Nach', 'Kabel', 'Beschriftung'], otherRows, { empty: 'Keine direkten Verbindungen.' }));
    chapters.push(chapter('patchlist', '6', 'Patchliste', body));
  }

  // ---------- 7 Stromversorgung ----------
  {
    const feedText = (d) => (d.feedType === 'ups' ? `USV ${name(d.feedUpsId) || '?'}` : POWER_FEEDS.find((f) => f.value === d.feedType)?.label ?? '');
    const where = (d) => (d.rackId ? `${name(d.rackId)}${d.rackPosition ? ` / HE ${d.rackPosition}` : d.type === 'pdu' ? ' / senkrecht' : ''}` : name(d.roomId));
    const upsList = (scoped.device ?? []).filter((d) => d.type === 'ups').sort(byName);
    const pduList = (scoped.device ?? []).filter((d) => d.type === 'pdu').sort(byName);
    const loads = new Map(upsLoads(data).map((l) => [l.ups.id, l]));
    const loadText = (d) => {
      const l = loads.get(d.id);
      if (!l?.watts) return '';
      return l.percent !== null ? raw(`<span class="${l.percent > 80 ? 'doc-warn' : ''}">${esc(`${l.watts} W (${l.percent} %)`)}</span>`) : `${l.watts} W`;
    };
    const body = section('USVs', table(['USV', 'Standort', 'Modell', 'Leistung', 'Überbrückung', 'Auslastung (Nennwerte)', 'Einspeisung', 'Stromkreis'],
      upsList.map((d) => [d.name, where(d), [d.manufacturer, d.model].filter(Boolean).join(' '),
        [d.capacityVA ? `${d.capacityVA} VA` : '', d.capacityW ? `${d.capacityW} W` : ''].filter(Boolean).join(' / '),
        d.runtimeMinutes ? `${d.runtimeMinutes} min` : '', loadText(d), feedText(d), d.circuit]), { className: 'small', empty: 'Keine USV erfasst.' }))
      + section('Steckdosenleisten', table(['Steckdosenleiste', 'Rack / Montage', 'Steckplätze', 'Einspeisung', 'Stromkreis'],
        pduList.map((d) => [d.name, where(d), d.socketCount ?? '', feedText(d), d.circuit]), { empty: 'Keine Steckdosenleisten erfasst.' }))
      + section('Netzteile und Anschlüsse', table(['Gerät', 'Netzteil', 'Leistung', 'Steckdosenleiste', 'Steckplatz', 'Einspeisung'],
        (scoped.device ?? []).filter((d) => !['pdu', 'ups'].includes(d.type)).sort(byName)
          .flatMap((d) => suppliesOf(data, d.id).map((p) => [d.name, p.name, p.wattage ? `${p.wattage} W` : '', name(p.pduId), p.socket,
            p.pduId ? feedOfPdu(byId.get(p.pduId), byId).label : 'nicht angeschlossen'])),
        { className: 'small', empty: 'Keine Netzteile erfasst.' }));
    chapters.push(chapter('power', '7', 'Stromversorgung', body));
  }

  chapters.push(findingsChapter(scoped, data.findingAcceptance, 'technical', '8', options.date));
  return assemble({
    docId: 'technical',
    title: 'Technische Dokumentation', project, scope: site ? `Standort ${site.name}` : 'Alle Standorte', options, chapters,
  });
}
