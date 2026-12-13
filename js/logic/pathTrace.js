/**
 * Path tracing through the cabling (pure functions, testable in Node).
 *
 * Model: every cable connects exactly two ports. Passive components
 * (outlet, patch panel) have per connector a front and a back port that
 * are coupled internally (`coupledPortId`). Devices are active: a path
 * ends at a device port — except at ports of „pass-through“ devices
 * (powerline adapter, media converter): device ports with a
 * `coupledPortId` are passed through like a patch panel. Such port items
 * carry `transit: true`.
 *
 * Algorithm (spec „Ablauf der Verfolgung“):
 *   1. from the start port follow its cable to the opposite port
 *   2. if that port belongs to a passive component, switch to the coupled
 *      port and follow its cable
 *   3. repeat until an active device is reached or no cable follows
 * Starting at a passive port, both directions are traced and joined, so
 * the result always shows the complete path from one end to the other,
 * oriented from the end device toward the switch where possible.
 *
 * Usage:
 *   const index = buildCablingIndex(ctx.data);
 *   const path = tracePath(index, portId);
 *   path.items  // [{kind:'port', …}, {kind:'cable', …}, {kind:'internal'}, {kind:'port', …}, …]
 *   path.start / path.end  // { status: 'device'|'open'|'loop', message }
 *   path.networkIds        // networks from switch ports on the path
 */

const PASSIVE = new Set(['outlet', 'patchPanel']);

/** True if a path continues through this port to its coupled port. */
export function passesThrough(index, port) {
  if (!port) return false;
  return PASSIVE.has(index.owners.get(port.ownerId)?.store) || !!port.coupledPortId;
}
const SIDE_LABEL = { front: 'Vorderseite', back: 'Rückseite' };
const OWNER_LABEL = { device: 'Gerät', patchPanel: 'Patchfeld', outlet: 'Dose' };

/**
 * Builds lookup maps once per project data set.
 * @param {Object<string, object[]>} data project data grouped by store
 */
export function buildCablingIndex(data) {
  const ports = new Map((data.port ?? []).map((p) => [p.id, p]));
  const owners = new Map();
  for (const store of ['device', 'patchPanel', 'outlet']) {
    for (const r of data[store] ?? []) owners.set(r.id, { store, record: r });
  }
  const cableByPort = new Map();
  for (const c of data.cable ?? []) {
    cableByPort.set(c.portAId, c);
    cableByPort.set(c.portBId, c);
  }
  return { ports, owners, cableByPort };
}

/** Short label of a port, e.g. "Gi1/0/5" or "12 (Rückseite)". */
export function portLabel(port) {
  if (!port) return '?';
  const name = port.connector || port.number || '?';
  return port.side ? `${name} (${SIDE_LABEL[port.side] ?? port.side})` : String(name);
}

/** Label of a port including its owner, e.g. "Patchfeld PF-01, Port 12 (Vorderseite)". */
export function portFullLabel(index, port) {
  const owner = index.owners.get(port?.ownerId);
  const ownerText = owner ? `${OWNER_LABEL[owner.store]} ${owner.record.name}` : 'Unbekanntes Objekt';
  return `${ownerText}, ${owner?.store === 'outlet' ? 'Anschluss' : 'Port'} ${portLabel(port)}`;
}

function portItem(index, port) {
  const owner = index.owners.get(port.ownerId);
  const ownerStore = owner?.store ?? null;
  return { kind: 'port', port, ownerStore, owner: owner?.record ?? null, transit: ownerStore === 'device' && !!port.coupledPortId };
}

/**
 * Follows cables from `port` outward (away from the port's own component).
 * Returns the items after the start port and how the walk ended.
 */
function walk(index, port, visited) {
  const items = [];
  let current = port;
  for (;;) {
    const cable = index.cableByPort.get(current.id);
    if (!cable) {
      return { items, end: { status: 'open', portId: current.id, message: `${portFullLabel(index, current)}: kein Kabel` } };
    }
    const otherId = cable.portAId === current.id ? cable.portBId : cable.portAId;
    const other = index.ports.get(otherId);
    if (!other) {
      items.push({ kind: 'cable', cable });
      return { items, end: { status: 'open', message: 'Kabel führt zu einem gelöschten Port' } };
    }
    if (visited.has(other.id)) {
      items.push({ kind: 'cable', cable });
      return { items, end: { status: 'loop', message: `Schleife bei ${portFullLabel(index, other)}` } };
    }
    visited.add(other.id);
    items.push({ kind: 'cable', cable }, portItem(index, other));
    if (!passesThrough(index, other)) {
      return { items, end: { status: 'device', portId: other.id, message: '' } };
    }
    const coupled = index.ports.get(other.coupledPortId);
    if (!coupled) {
      return { items, end: { status: 'open', portId: other.id, message: `${portFullLabel(index, other)}: keine gekoppelte Gegenseite` } };
    }
    if (visited.has(coupled.id)) {
      return { items, end: { status: 'loop', message: `Schleife bei ${portFullLabel(index, coupled)}` } };
    }
    visited.add(coupled.id);
    items.push({ kind: 'internal' }, portItem(index, coupled));
    current = coupled;
  }
}

/**
 * Traces the complete path through a port.
 * @param {ReturnType<typeof buildCablingIndex>} index
 * @param {string} portId
 * @returns {{items: object[], start: object, end: object, networkIds: string[]}|null}
 */
export function tracePath(index, portId) {
  const port = index.ports.get(portId);
  if (!port) return null;
  const visited = new Set([port.id]);
  const isPassive = passesThrough(index, port);
  const forward = walk(index, port, visited);
  let items = [portItem(index, port), ...forward.items];
  let start = { status: 'device', portId: port.id, message: '' };

  if (isPassive) {
    const coupled = index.ports.get(port.coupledPortId);
    if (coupled) {
      visited.add(coupled.id);
      const backward = walk(index, coupled, visited);
      items = [...reverseItems(backward.items), portItem(index, coupled), { kind: 'internal' }, ...items];
      start = backward.end;
    } else {
      start = { status: 'open', portId: port.id, message: `${portFullLabel(index, port)}: keine gekoppelte Gegenseite` };
    }
  }
  const path = { items, start, end: forward.end, networkIds: networksOnPath(items) };
  return switchEndLast(path);
}

/**
 * Orientation like the spec drawing („Endgerät bis Switch-Port“): if only
 * the first port carries a network (switch side), turn the path around.
 */
function switchEndLast(path) {
  const ports = path.items.filter((i) => i.kind === 'port');
  const hasNetwork = (item) => item?.ownerStore === 'device' && (item.port.networkId || item.port.taggedNetworkIds?.length);
  return hasNetwork(ports[0]) && !hasNetwork(ports[ports.length - 1]) ? reversePath(path) : path;
}

/** Reverses a walk result so that it reads from the far end toward the start. */
function reverseItems(items) {
  return [...items].reverse();
}

/** Turns a path around (UI: „Richtung umkehren“). */
export function reversePath(path) {
  return { ...path, items: reverseItems(path.items), start: path.end, end: path.start };
}

/** Networks assigned to device ports on the path (untagged first, then tagged). */
function networksOnPath(items) {
  const ids = [];
  for (const item of items) {
    if (item.kind !== 'port' || item.ownerStore !== 'device') continue;
    for (const id of [item.port.networkId, ...(item.port.taggedNetworkIds ?? [])]) {
      if (id && !ids.includes(id)) ids.push(id);
    }
  }
  return ids;
}

/** True if the path ends open at a passive component on either side (progress rule, stage 4). */
export function endsAtPassive(index, path) {
  return [path.start, path.end].some((e) => e.status === 'open' && passesThrough(index, index.ports.get(e.portId)));
}
