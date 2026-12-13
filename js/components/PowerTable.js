/**
 * Power supplies on the detail page of a device (stage 9).
 *
 * Normal devices: one row per power supply (Netzteil) with name,
 * wattage, power strip and socket; the feed of the strip is shown, so it
 * is visible whether redundant supplies really have separate sources.
 * Power strips (type pdu): overview of the sockets and which power supply
 * uses which socket. UPS: load from the supplies behind it.
 * Data: store `powerSupply`; logic: js/logic/power.js.
 */
import { ref, computed } from 'vue';
import * as repo from '../data/repository.js';
import { feedOfPdu, suppliesOf, upsLoads, outageStatus } from '../logic/power.js';
import { useProject } from '../model/projectContext.js';
import { link } from '../router.js';

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

export default {
  name: 'PowerTable',
  props: { device: Object },
  setup(props) {
    const ctx = useProject();
    const error = ref('');

    const isPdu = computed(() => props.device.type === 'pdu');
    const isUps = computed(() => props.device.type === 'ups');
    const supplies = computed(() => suppliesOf(ctx.data, props.device.id));
    const pdus = computed(() => (ctx.data.device ?? []).filter((d) => d.type === 'pdu')
      .sort((a, b) => collator.compare(a.name, b.name))
      .map((d) => ({ id: d.id, label: `${d.name} – ${feedOfPdu(d, ctx.byId).label}` })));
    const feedLabel = (p) => (p.pduId ? feedOfPdu(ctx.byId.get(p.pduId), ctx.byId).label : '');
    const outage = computed(() => outageStatus(props.device, ctx.data, ctx.byId));

    /** Power strip: one row per socket with the supplies plugged in. */
    const sockets = computed(() => {
      const onStrip = (ctx.data.powerSupply ?? []).filter((p) => p.pduId === props.device.id);
      const count = Math.max(Number(props.device.socketCount) || 0, ...onStrip.map((p) => Number(p.socket) || 0));
      const rows = Array.from({ length: count }, (_, i) => ({ socket: String(i + 1), supplies: onStrip.filter((p) => String(p.socket) === String(i + 1)) }));
      const unnumbered = onStrip.filter((p) => !p.socket || !Number.isInteger(Number(p.socket)));
      if (unnumbered.length) rows.push({ socket: 'ohne Angabe', supplies: unnumbered });
      return rows;
    });
    const load = computed(() => (isUps.value ? upsLoads(ctx.data).find((l) => l.ups.id === props.device.id) : null));

    async function run(action) {
      error.value = '';
      try {
        await action();
        await ctx.reload();
      } catch (e) {
        error.value = e.message;
      }
    }
    function update(p, changes) {
      return run(() => repo.save('powerSupply', { ...p, ...changes }));
    }
    function add() {
      const n = supplies.value.length + 1;
      return run(() => repo.save('powerSupply', { projectId: ctx.projectId, deviceId: props.device.id, name: `PSU ${n}`, wattage: null, pduId: null, socket: '' }));
    }
    function remove(p) {
      if (!confirm(`Netzteil „${p.name}“ löschen?`)) return;
      return run(() => repo.removeWithDependents('powerSupply', p.id));
    }
    const deviceName = (id) => ctx.byId.get(id)?.name ?? '';

    return { ctx, error, isPdu, isUps, supplies, pdus, feedLabel, outage, sockets, load, update, add, remove, deviceName, link };
  },
  template: `
    <section class="power-table" data-test="power-table">
      <template v-if="isPdu">
        <h2>Steckplätze</h2>
        <p v-if="!sockets.length" class="empty">Anzahl Steckplätze oben eintragen; Netzteile werden auf der Seite des jeweiligen Geräts zugeordnet.</p>
        <table v-else class="list sockets">
          <thead><tr><th>Steckplatz</th><th>Belegt durch</th></tr></thead>
          <tbody>
            <tr v-for="s in sockets" :key="s.socket" :class="{ conflict: s.supplies.length > 1 }" :data-test="'socket-' + s.socket">
              <td>{{ s.socket }}</td>
              <td>
                <span v-if="!s.supplies.length" class="muted">frei</span>
                <template v-for="(p, i) in s.supplies" :key="p.id"><span v-if="i">, </span>
                  <a :href="link.item(ctx.projectId, 'device', p.deviceId)">{{ deviceName(p.deviceId) }} · {{ p.name }}</a>
                  <span class="muted" v-if="p.wattage"> ({{ p.wattage }} W)</span></template>
              </td>
            </tr>
          </tbody>
        </table>
      </template>

      <template v-else>
        <h2>Netzteile <a href="#/help/power" class="help-link" title="Hilfe">?</a></h2>
        <p v-if="isUps && load" class="meta" data-test="ups-load">
          Angeschlossen über Steckdosenleisten: {{ load.watts }} W<template v-if="load.capacityW"> von {{ load.capacityW }} W ({{ load.percent }} %)</template>.
        </p>
        <p v-if="error" class="message error">{{ error }}</p>
        <p v-if="!supplies.length" class="empty">Noch keine Netzteile erfasst.</p>
        <table v-else class="list supplies">
          <thead><tr><th>Netzteil</th><th>Leistung (W)</th><th>Steckdosenleiste</th><th>Steckplatz</th><th>Einspeisung</th><th></th></tr></thead>
          <tbody>
            <tr v-for="p in supplies" :key="p.id" :data-test="'psu-' + p.name">
              <td><input class="inline-input" :value="p.name" @change="update(p, { name: $event.target.value.trim() })"></td>
              <td><input class="inline-input short" type="number" min="0" :value="p.wattage ?? ''" @change="update(p, { wattage: $event.target.value === '' ? null : Number($event.target.value) })"></td>
              <td>
                <select class="inline-input" :value="p.pduId ?? ''" @change="update(p, { pduId: $event.target.value || null })" :data-test="'psu-pdu-' + p.name">
                  <option value="">– nicht angeschlossen –</option>
                  <option v-for="d in pdus" :key="d.id" :value="d.id">{{ d.label }}</option>
                </select>
              </td>
              <td><input class="inline-input short" :value="p.socket ?? ''" @change="update(p, { socket: $event.target.value.trim() })" :data-test="'psu-socket-' + p.name"></td>
              <td>{{ feedLabel(p) }}</td>
              <td class="actions"><button type="button" class="danger small" @click="remove(p)" title="Netzteil löschen">×</button></td>
            </tr>
          </tbody>
        </table>
        <p class="meta" data-test="outage">Bei Stromausfall: {{ outage.label }}</p>
        <div class="buttons"><button type="button" @click="add" data-test="add-psu">Netzteil hinzufügen</button></div>
      </template>
    </section>
  `,
};
