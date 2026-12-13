/**
 * Height-unit table of a rack: which device occupies which unit.
 * (The graphical SVG rack view follows in stage 3.)
 */
import { computed } from 'vue';
import { rackOccupancy } from '../logic/rack.js';
import { useProject } from '../model/projectContext.js';
import { link } from '../router.js';

export default {
  name: 'RackUnits',
  props: { rack: Object },
  setup(props) {
    const ctx = useProject();
    const items = computed(() => [...(ctx.data.device ?? []), ...(ctx.data.patchPanel ?? [])]
      .filter((d) => d.rackId === props.rack.id)
      .map((d) => ({ ...d, store: ctx.data.device.includes(d) ? 'device' : 'patchPanel' })));
    const occupancy = computed(() => rackOccupancy(props.rack, items.value));
    const rows = computed(() => occupancy.value.rows);
    // power strips without position are mounted vertically (0 HE) – not a gap in the documentation
    const vertical = computed(() => occupancy.value.unplaced.filter((i) => i.type === 'pdu'));
    const unplaced = computed(() => occupancy.value.unplaced.filter((i) => i.type !== 'pdu'));
    const free = computed(() => occupancy.value.rows.filter((r) => r.items.length === 0).length);
    return { ctx, occupancy, rows, free, vertical, unplaced, link };
  },
  template: `
    <section class="rack-units" data-test="rack-units">
      <h2>Belegung</h2>
      <p class="meta">{{ free }} von {{ occupancy.rows.length }} HE frei.</p>
      <p v-for="g in occupancy.overlaps" class="message warn">Überschneidung: {{ g.map(i => i.name).join(', ') }}</p>
      <p v-for="i in occupancy.outOfRange" class="message warn">{{ i.name }} ragt über die Rackhöhe hinaus.</p>
      <p v-if="vertical.length" class="meta" data-test="rack-vertical">Senkrecht montiert (0 HE): {{ vertical.map(i => i.name).join(', ') }}</p>
      <p v-if="unplaced.length" class="message warn">Ohne HE-Position: {{ unplaced.map(i => i.name).join(', ') }}</p>
      <table class="list units">
        <tbody>
          <tr v-for="r in rows" :key="r.unit" :class="{ used: r.items.length, conflict: r.items.length > 1 }">
            <td class="unit">{{ r.unit }}</td>
            <td>
              <template v-for="(i, n) in r.items" :key="i.id">
                <span v-if="n">, </span>
                <a :href="link.item(ctx.projectId, i.store, i.id)">{{ i.name }}</a>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  `,
};
