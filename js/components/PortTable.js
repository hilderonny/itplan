/**
 * Ports of one device, patch panel or outlet, shown on its detail page.
 *
 * Devices: one row per port; type, speed, network of the port (untagged
 * and tagged), "frei" note, connection, links to cable and path. Bulk
 * creation of ports (e.g. 48 ports "Gi1/0/1" …). The detail row of a port
 * holds tagged networks, MAC address and the pass-through coupling
 * (powerline adapter, media converter: the path continues to the coupled
 * port).
 *
 * Patch panels and outlets: one row per connector with front and back
 * side (coupled internally), connection of each side and the result of
 * the path tracing (end point and network). Connectors can be added.
 *
 * All changes go through the repository, then the project context is
 * reloaded.
 */
import { ref, computed } from 'vue';
import * as repo from '../data/repository.js';
import { buildCablingIndex, tracePath, portFullLabel, portLabel } from '../logic/pathTrace.js';
import { portNumbers, expandRange, parseConnectors } from '../logic/bulk.js';
import { normalizeMac } from '../logic/mac.js';
import { choices } from '../model/choices.js';
import { useProject } from '../model/projectContext.js';
import { link } from '../router.js';

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

export default {
  name: 'PortTable',
  props: { ownerStore: String, owner: Object },
  setup(props) {
    const ctx = useProject();
    const error = ref('');
    const message = ref('');
    const expanded = ref(null); // port id whose tagged networks are being edited
    const bulk = ref({ prefix: '', start: 1, count: 24, type: 'rj45', speed: '1 GbE', networkId: null });
    const newConnectors = ref('');

    const isPassive = computed(() => props.ownerStore !== 'device');
    const index = computed(() => buildCablingIndex(ctx.data));
    const ports = computed(() => (ctx.data.port ?? []).filter((p) => p.ownerId === props.owner.id));
    const networks = computed(() => [...(ctx.data.network ?? [])].sort((a, b) => collator.compare(a.name, b.name)));
    const portTypes = computed(() => choices.portType?.entries ?? []);

    /** Device ports sorted naturally ("Gi1/0/2" before "Gi1/0/10"). */
    const devicePorts = computed(() => [...ports.value].sort((a, b) => collator.compare(a.number ?? '', b.number ?? '')));

    /** Passive components: one row per connector with front and back port. */
    const connectors = computed(() => {
      const rows = new Map();
      for (const p of ports.value) {
        const key = p.connector ?? '';
        if (!rows.has(key)) rows.set(key, { connector: key, front: null, back: null });
        rows.get(key)[p.side === 'back' ? 'back' : 'front'] = p;
      }
      return [...rows.values()].sort((a, b) => collator.compare(a.connector, b.connector));
    });

    /** Other end of the cable at a port: { cable, label, href } or null. */
    function connection(port) {
      const cable = port && index.value.cableByPort.get(port.id);
      if (!cable) return null;
      const other = index.value.ports.get(cable.portAId === port.id ? cable.portBId : cable.portAId);
      const owner = other && index.value.owners.get(other.ownerId);
      return {
        cable,
        label: other ? portFullLabel(index.value, other) : '(gelöscht)',
        href: owner ? link.item(ctx.projectId, owner.store, owner.record.id) : null,
        cableHref: link.item(ctx.projectId, 'cable', cable.id),
      };
    }

    /** Summary of the traced path through a connector: far end + network. */
    function pathSummary(port) {
      const path = port && tracePath(index.value, port.id);
      if (!path) return null;
      const ends = [path.start, path.end];
      const open = ends.find((e) => e.status !== 'device');
      const deviceEnds = ends.filter((e) => e.status === 'device').map((e) => portFullLabel(index.value, index.value.ports.get(e.portId)));
      const networkNames = path.networkIds.map((id) => {
        const n = ctx.byId.get(id);
        return n ? (n.vlan ? `${n.name} (VLAN ${n.vlan})` : n.name) : '';
      }).filter(Boolean);
      return { open: open?.message ?? '', deviceEnds, networkNames };
    }

    function networkName(id) {
      return ctx.byId.get(id)?.name ?? '';
    }

    async function run(action, successMessage = '') {
      error.value = '';
      message.value = '';
      try {
        await action();
        await ctx.reload();
        message.value = successMessage;
      } catch (e) {
        error.value = e.message;
      }
    }

    function updatePort(port, changes) {
      return run(() => repo.save('port', { ...port, ...changes }));
    }

    function updateMac(port, text) {
      const mac = normalizeMac(text);
      if (mac === null) { error.value = `„${text}“ ist keine gültige MAC-Adresse (z. B. 00:1A:2B:3C:4D:5E).`; return; }
      return updatePort(port, { macAddress: mac });
    }
    function setCoupling(port, otherId) {
      return run(() => repo.setPortCoupling(ports.value, port.id, otherId || null));
    }
    function portName(id) {
      return ports.value.find((p) => p.id === id)?.number ?? '';
    }

    function toggleTagged(port, networkId, checked) {
      const tagged = new Set(port.taggedNetworkIds ?? []);
      if (checked) tagged.add(networkId); else tagged.delete(networkId);
      return updatePort(port, { taggedNetworkIds: [...tagged] });
    }

    function removePort(port) {
      if (!confirm(`Port ${portLabel(port)} löschen? Ein angeschlossenes Kabel wird mitgelöscht.`)) return;
      return run(() => repo.removeWithDependents('port', port.id));
    }

    function removeConnector(row) {
      if (!confirm(`Anschluss ${row.connector} (Vorder- und Rückseite) löschen? Angeschlossene Kabel werden mitgelöscht.`)) return;
      return run(async () => {
        for (const p of [row.front, row.back].filter(Boolean)) await repo.removeWithDependents('port', p.id);
      });
    }

    function addDevicePorts() {
      return run(async () => {
        const b = bulk.value;
        const numbers = portNumbers(b.prefix, b.start, b.count);
        const existing = new Set(ports.value.map((p) => p.number));
        const duplicates = numbers.filter((n) => existing.has(n));
        if (duplicates.length) throw new Error(`Diese Ports gibt es schon: ${duplicates.slice(0, 5).join(', ')}${duplicates.length > 5 ? ' …' : ''}`);
        await repo.createDevicePorts(props.owner, numbers, b);
      }, `${bulk.value.count} Ports angelegt.`);
    }

    function addConnectors() {
      return run(async () => {
        const text = newConnectors.value.trim();
        if (!text) throw new Error('Bitte Anschlüsse angeben, z. B. „25 bis 48“ oder „C, D“.');
        const list = /bis|\.\.|–| - /.test(text) ? expandRange(text) : parseConnectors(text);
        const existing = new Set(ports.value.map((p) => p.connector));
        const duplicates = list.filter((c) => existing.has(c));
        if (duplicates.length) throw new Error(`Diese Anschlüsse gibt es schon: ${duplicates.join(', ')}`);
        await repo.createPassivePorts(props.ownerStore, props.owner, list);
        newConnectors.value = '';
      }, 'Anschlüsse angelegt.');
    }

    const cableLink = (port) => link.newItem(ctx.projectId, 'cable', { portAId: port.id });
    const pathLink = (port) => link.paths(ctx.projectId, { port: port.id });

    return {
      ctx, error, message, expanded, bulk, newConnectors, isPassive, devicePorts, connectors, networks, portTypes,
      connection, pathSummary, networkName, updatePort, toggleTagged, updateMac, setCoupling, portName, removePort, removeConnector,
      addDevicePorts, addConnectors, cableLink, pathLink, portLabel,
    };
  },
  template: `
    <section class="port-table" data-test="port-table">
      <h2>{{ isPassive ? 'Anschlüsse' : 'Ports' }} <span class="count">({{ isPassive ? connectors.length : devicePorts.length }})</span>
        <a :href="isPassive ? '#/help/cabling' : '#/help/ports'" class="help-link" title="Hilfe">?</a></h2>
      <p v-if="error" class="message error" data-test="port-error">{{ error }}</p>
      <p v-if="message" class="message ok" data-test="port-message">{{ message }}</p>

      <!-- Patch panels and outlets -->
      <template v-if="isPassive">
        <p v-if="connectors.length === 0" class="empty">Noch keine Anschlüsse.</p>
        <table v-else class="list ports">
          <thead><tr><th>Anschluss</th><th>Vorderseite</th><th>Rückseite</th><th>Pfad / Netz</th><th></th></tr></thead>
          <tbody>
            <tr v-for="row in connectors" :key="row.connector" :data-test="'connector-' + row.connector">
              <td><strong>{{ row.connector }}</strong></td>
              <td v-for="side in ['front', 'back']" :key="side">
                <template v-if="row[side] && connection(row[side])">
                  <a :href="connection(row[side]).href">{{ connection(row[side]).label }}</a>
                  <a :href="connection(row[side]).cableHref" class="cable-link" title="Kabel öffnen">Kabel</a>
                </template>
                <a v-else-if="row[side]" :href="cableLink(row[side])" class="muted" :data-test="'cable-' + side + '-' + row.connector">+ Kabel</a>
                <span v-else class="message error">fehlt</span>
              </td>
              <td class="path-cell">
                <template v-if="pathSummary(row.front || row.back)">
                  <span v-for="n in pathSummary(row.front || row.back).networkNames" :key="n" class="badge">{{ n }}</span>
                  <span v-if="pathSummary(row.front || row.back).open" class="open-end">{{ pathSummary(row.front || row.back).open }}</span>
                  <a :href="pathLink(row.front || row.back)" :data-test="'path-' + row.connector">Pfad</a>
                </template>
              </td>
              <td class="actions"><button type="button" class="danger small" @click="removeConnector(row)" title="Anschluss löschen">×</button></td>
            </tr>
          </tbody>
        </table>
        <form class="add-row" @submit.prevent="addConnectors">
          <input v-model="newConnectors" placeholder="Anschlüsse ergänzen, z. B. 25 bis 48 oder C, D" data-test="add-connectors">
          <button type="submit">Hinzufügen</button>
        </form>
      </template>

      <!-- Devices -->
      <template v-else>
        <p v-if="devicePorts.length === 0" class="empty">Noch keine Ports. Unten mehrere auf einmal anlegen.</p>
        <table v-else class="list ports">
          <thead><tr><th>Port</th><th>Typ</th><th>Geschw.</th><th>Netz</th><th>Verbunden mit</th><th>frei</th><th></th></tr></thead>
          <tbody>
            <template v-for="p in devicePorts" :key="p.id">
              <tr :data-test="'port-' + p.number">
                <td>
                  <input class="inline-input" :value="p.number" @change="updatePort(p, { number: $event.target.value.trim() })">
                  <small v-if="p.coupledPortId" class="port-extra" title="Durchleitung: der Pfad läuft zu diesem Port weiter">⇄ {{ portName(p.coupledPortId) }}</small>
                  <small v-if="p.macAddress" class="port-extra mono">{{ p.macAddress }}</small>
                </td>
                <td>
                  <select class="inline-input" :value="p.type" @change="updatePort(p, { type: $event.target.value })">
                    <option v-for="t in portTypes" :key="t.value" :value="t.value">{{ t.label }}</option>
                  </select>
                </td>
                <td><input class="inline-input short" :value="p.speed" @change="updatePort(p, { speed: $event.target.value.trim() })"></td>
                <td>
                  <select class="inline-input" :value="p.networkId ?? ''" @change="updatePort(p, { networkId: $event.target.value || null })" :data-test="'port-network-' + p.number">
                    <option value="">–</option>
                    <option v-for="n in networks" :key="n.id" :value="n.id">{{ n.name }}</option>
                  </select>
                  <button type="button" class="link-button" @click="expanded = expanded === p.id ? null : p.id"
                    title="Getaggte Netze, MAC-Adresse, Durchleitung" :data-test="'port-details-' + p.number">{{ (p.taggedNetworkIds ?? []).length ? '+' + p.taggedNetworkIds.length + ' getaggt · ' : '' }}Details …</button>
                </td>
                <td>
                  <template v-if="connection(p)">
                    <a :href="connection(p).href">{{ connection(p).label }}</a>
                    <a :href="connection(p).cableHref" class="cable-link">Kabel</a>
                    <a :href="pathLink(p)" class="cable-link" :data-test="'path-' + p.number">Pfad</a>
                  </template>
                  <a v-else :href="cableLink(p)" class="muted">+ Kabel</a>
                </td>
                <td><input type="checkbox" :checked="p.markedFree" @change="updatePort(p, { markedFree: $event.target.checked })" title="Bewusst frei"></td>
                <td class="actions"><button type="button" class="danger small" @click="removePort(p)" title="Port löschen">×</button></td>
              </tr>
              <tr v-if="expanded === p.id" class="tagged-row">
                <td></td>
                <td colspan="6" class="port-details">
                  <div>
                    Getaggte Netze (Trunk):
                    <label v-for="n in networks" :key="n.id" class="tag-option">
                      <input type="checkbox" :checked="(p.taggedNetworkIds ?? []).includes(n.id)" @change="toggleTagged(p, n.id, $event.target.checked)">
                      {{ n.name }}<template v-if="n.vlan"> ({{ n.vlan }})</template>
                    </label>
                  </div>
                  <label class="detail-field">MAC-Adresse
                    <input class="inline-input mono" :value="p.macAddress ?? ''" placeholder="00:1A:2B:3C:4D:5E" @change="updateMac(p, $event.target.value)" :data-test="'port-mac-' + p.number">
                  </label>
                  <label class="detail-field" title="Für Powerline-Adapter und Medienkonverter: Der Pfad läuft durch das Gerät zum gekoppelten Port weiter.">Durchleitung zu Port
                    <select class="inline-input" :value="p.coupledPortId ?? ''" @change="setCoupling(p, $event.target.value)" :data-test="'port-couple-' + p.number">
                      <option value="">– keine (Gerät ist Endpunkt) –</option>
                      <option v-for="o in devicePorts.filter(x => x.id !== p.id)" :key="o.id" :value="o.id">{{ o.number }}</option>
                    </select>
                  </label>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
        <details class="bulk" :open="devicePorts.length === 0">
          <summary>Mehrere Ports anlegen</summary>
          <form class="bulk-form" @submit.prevent="addDevicePorts" data-test="bulk-ports">
            <label>Präfix <input v-model="bulk.prefix" name="prefix" placeholder="z. B. Gi1/0/"></label>
            <label>Start <input v-model.number="bulk.start" name="start" type="number" min="0"></label>
            <label>Anzahl <input v-model.number="bulk.count" name="count" type="number" min="1" max="500"></label>
            <label>Typ
              <select v-model="bulk.type" name="type"><option v-for="t in portTypes" :key="t.value" :value="t.value">{{ t.label }}</option></select>
            </label>
            <label>Geschwindigkeit <input v-model="bulk.speed" name="speed"></label>
            <label>Netz
              <select v-model="bulk.networkId" name="networkId"><option :value="null">–</option><option v-for="n in networks" :key="n.id" :value="n.id">{{ n.name }}</option></select>
            </label>
            <button type="submit" class="primary">Ports anlegen</button>
          </form>
          <p class="meta">Beispiel: Präfix „Gi1/0/“, Start 1, Anzahl 48 ergibt Gi1/0/1 bis Gi1/0/48.</p>
        </details>
      </template>
    </section>
  `,
};
