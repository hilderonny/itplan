/**
 * Patch list of the outlets (pure, testable in Node): one entry per
 * outlet connector with the traced path end device → patch panel →
 * switch port and the resulting networks. Used by the technical
 * documentation and the CSV export.
 */
import { buildCablingIndex, tracePath, portLabel } from './pathTrace.js';

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

/**
 * @param {object} data project data (outlets of this data are listed)
 * @param {ReturnType<typeof buildCablingIndex>} [index] cabling index (default: built from data)
 * @returns {{outlet: object, connector: string, endDevice: string, panels: string[], switchPort: string,
 *            networkIds: string[], openMessages: string[], unused: boolean}[]}
 *   unused = nothing plugged in at the front; switchPort set = patched through
 */
export function outletPatchList(data, index = buildCablingIndex(data)) {
  const rows = [];
  const outlets = [...(data.outlet ?? [])].sort((a, b) => collator.compare(a.name ?? '', b.name ?? ''));
  for (const outlet of outlets) {
    const fronts = (data.port ?? []).filter((p) => p.ownerId === outlet.id && p.side !== 'back')
      .sort((a, b) => collator.compare(a.connector ?? '', b.connector ?? ''));
    for (const front of fronts) {
      const path = tracePath(index, front.id);
      const portsOnPath = path.items.filter((i) => i.kind === 'port');
      // devices beyond the front side are end devices, beyond the back side the switch
      const frontPos = portsOnPath.findIndex((i) => i.port.id === front.id);
      const backPos = portsOnPath.findIndex((i) => i.port.id === front.coupledPortId);
      const devicesOnPath = portsOnPath.map((i, pos) => ({ ...i, pos })).filter((i) => i.ownerStore === 'device' && !i.transit);
      const onFrontSide = (pos) => backPos < 0 || Math.sign(pos - backPos) === Math.sign(frontPos - backPos);
      const endDevice = devicesOnPath.find((i) => onFrontSide(i.pos));
      const switchPort = devicesOnPath.find((i) => !onFrontSide(i.pos));
      rows.push({
        outlet,
        connector: front.connector,
        endDevice: endDevice ? `${endDevice.owner.name} · ${portLabel(endDevice.port)}` : '',
        panels: [...new Set(portsOnPath.filter((i) => i.ownerStore === 'patchPanel').map((i) => `${i.owner.name} · ${i.port.connector}`))],
        switchPort: switchPort ? `${switchPort.owner.name} · ${portLabel(switchPort.port)}` : '',
        networkIds: path.networkIds,
        openMessages: [path.start, path.end].filter((e) => e.status !== 'device').map((e) => e.message),
        unused: !endDevice && !index.cableByPort.has(front.id),
      });
    }
  }
  return rows;
}
