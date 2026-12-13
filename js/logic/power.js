/**
 * Power supply logic (pure, testable in Node).
 *
 * Model: a power strip (device type `pdu`) or UPS (`ups`) has a feed:
 * `feedType` 'ups' (with `feedUpsId`), 'mains' or 'safeMains'. Devices have
 * power supplies (store `powerSupply`: deviceId, name, wattage, pduId,
 * socket). A power supply is fed by the feed of its power strip.
 *
 *   feedOfPdu(pdu, byId)              → { type, upsId, key, label }
 *   upsLoads(data)                    → per UPS: watts behind it, capacity, percent
 *   outageStatus(device, data, byId)  → how the device behaves in a mains outage
 */

export const FEED_LABELS = { ups: 'USV', mains: 'Normales Netz', safeMains: 'Ausfallsicheres Hausnetz' };

/** Feed of a power strip; `key` is equal for strips with the same source. */
export function feedOfPdu(pdu, byId) {
  if (!pdu?.feedType) return { type: null, upsId: null, key: 'unknown', label: 'Einspeisung unbekannt' };
  if (pdu.feedType === 'ups') {
    const ups = byId.get(pdu.feedUpsId);
    return { type: 'ups', upsId: ups?.id ?? null, key: `ups:${ups?.id ?? '?'}`, label: `USV ${ups?.name ?? '?'}` };
  }
  return { type: pdu.feedType, upsId: null, key: pdu.feedType, label: FEED_LABELS[pdu.feedType] ?? pdu.feedType };
}

/** Power supplies of a device, sorted by name. */
export function suppliesOf(data, deviceId) {
  return (data.powerSupply ?? []).filter((p) => p.deviceId === deviceId)
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'de', { numeric: true }));
}

/**
 * Load of every UPS: sum of the wattage of all power supplies on power
 * strips fed by this UPS (nominal values – real consumption is lower).
 * @returns {{ups: object, watts: number, capacityW: number|null, percent: number|null, supplies: object[]}[]}
 */
export function upsLoads(data) {
  const pdusByUps = new Map();
  for (const d of data.device ?? []) {
    if (d.type === 'pdu' && d.feedType === 'ups' && d.feedUpsId) pdusByUps.set(d.feedUpsId, [...(pdusByUps.get(d.feedUpsId) ?? []), d.id]);
  }
  return (data.device ?? []).filter((d) => d.type === 'ups').map((ups) => {
    const pduIds = new Set(pdusByUps.get(ups.id) ?? []);
    const supplies = (data.powerSupply ?? []).filter((p) => pduIds.has(p.pduId));
    const watts = supplies.reduce((sum, p) => sum + (Number(p.wattage) || 0), 0);
    const capacityW = Number(ups.capacityW) || null;
    return { ups, watts, capacityW, percent: capacityW ? Math.round((100 * watts) / capacityW) : null, supplies };
  });
}

/**
 * How a device behaves in a mains outage, from the feeds of its power supplies:
 *   'both'      – supplies behind a UPS and on the safe building supply
 *   'ups'       – at least one supply behind a UPS (runs for the UPS runtime)
 *   'safeMains' – at least one supply on the safe building supply
 *   'fails'     – all supplies on normal mains
 *   'unknown'   – no power supply assigned to a power strip, or feeds unknown
 * @returns {{status: string, label: string}}
 */
export function outageStatus(device, data, byId) {
  const feeds = suppliesOf(data, device.id).filter((p) => p.pduId).map((p) => feedOfPdu(byId.get(p.pduId), byId));
  if (!feeds.length || feeds.every((f) => !f.type)) return { status: 'unknown', label: 'unbekannt (kein Stromanschluss erfasst)' };
  const ups = feeds.find((f) => f.type === 'ups');
  const safe = feeds.some((f) => f.type === 'safeMains');
  if (ups && safe) return { status: 'both', label: `läuft weiter (${ups.label} und ausfallsicheres Hausnetz)` };
  if (ups) {
    const runtime = byId.get(ups.upsId)?.runtimeMinutes;
    return { status: 'ups', label: `läuft weiter über ${ups.label}${runtime ? ` (ca. ${runtime} min bei Volllast)` : ''}` };
  }
  if (feeds.some((f) => f.type === 'safeMains')) return { status: 'safeMains', label: 'läuft weiter (ausfallsicheres Hausnetz)' };
  return { status: 'fails', label: 'fällt aus (nur normales Netz)' };
}
