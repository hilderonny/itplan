/**
 * Draws one traced path (js/logic/pathTrace.js) as a vertical SVG chain:
 * every box is a port (click → opens its device / patch panel / outlet),
 * every solid line a cable with colour dot and kind / category / length
 * (click → opens the cable), dashed short lines are the internal
 * coupling of front and back side. Open ends are marked red.
 * The direction can be reversed.
 */
import { ref, computed } from 'vue';
import { reversePath, portLabel } from '../logic/pathTrace.js';
import { choiceLabel } from '../model/choices.js';
import { useProject } from '../model/projectContext.js';
import { link } from '../router.js';

/** Screen colours for the default cable colour values; unknown values → grey. */
const CABLE_COLORS = {
  grey: '#8a8f98', blue: '#1f6fd1', green: '#2e9e44', yellow: '#e8c31a', red: '#d33b2f',
  black: '#222', white: '#fff', orange: '#ef8a1a',
};
const OWNER_LABEL = { device: 'Gerät', patchPanel: 'Patchfeld', outlet: 'Dose' };

const BOX_W = 330;
const BOX_H = 44;
const CABLE_GAP = 64;
const INTERNAL_GAP = 22;
const END_H = 36;
const X = 10;

export default {
  name: 'PathView',
  props: { path: Object },
  setup(props) {
    const ctx = useProject();
    const reversed = ref(false);
    const shown = computed(() => (reversed.value ? reversePath(props.path) : props.path));

    /** Computes positions of all elements; returns { elements, height }. */
    const layout = computed(() => {
      const elements = [];
      let y = 10;
      const addEnd = (end, position) => {
        if (end.status === 'device') return;
        elements.push({ type: 'end', y, status: end.status, message: end.message, position });
        y += END_H + 14;
      };
      addEnd(shown.value.start, 'start');
      for (const item of shown.value.items) {
        if (item.kind === 'port') {
          elements.push({
            type: 'port', y,
            title: `${OWNER_LABEL[item.ownerStore] ?? ''} ${item.owner?.name ?? '?'}`.trim(),
            subtitle: `${item.ownerStore === 'outlet' ? 'Anschluss' : 'Port'} ${portLabel(item.port)}`,
            href: item.owner ? link.item(ctx.projectId, item.ownerStore, item.owner.id) : null,
            active: item.ownerStore === 'device' && !item.transit,
          });
          y += BOX_H;
        } else if (item.kind === 'cable') {
          const c = item.cable;
          const parts = [choiceLabel('cableKind', c.kind), choiceLabel('cableCategory', c.category),
            c.lengthM ? `${String(c.lengthM).replace('.', ',')} m` : '', c.label ? `„${c.label}“` : ''].filter(Boolean);
          elements.push({
            type: 'cable', y, height: CABLE_GAP, text: parts.join(' · '),
            color: CABLE_COLORS[c.color] ?? '#8a8f98', colorName: choiceLabel('cableColor', c.color),
            href: link.item(ctx.projectId, 'cable', c.id),
          });
          y += CABLE_GAP;
        } else {
          elements.push({ type: 'internal', y, height: INTERNAL_GAP });
          y += INTERNAL_GAP;
        }
      }
      if (shown.value.end.status !== 'device') {
        // connector line from the last box to the end marker
        elements.push({ type: 'gap', y, height: 14 });
        y += 14;
      }
      addEnd(shown.value.end, 'end');
      return { elements, height: y + 10 };
    });

    const networkNames = computed(() => props.path.networkIds.map((id) => {
      const n = ctx.byId.get(id);
      return n ? (n.vlan ? `${n.name} (VLAN ${n.vlan})` : n.name) : '';
    }).filter(Boolean));

    return { reversed, layout, networkNames, BOX_W, BOX_H, END_H, X };
  },
  template: `
    <div class="path-view" data-test="path-view">
      <div class="path-head">
        <span v-if="networkNames.length">Netz: <strong v-for="(n, i) in networkNames" :key="n">{{ i ? ', ' : '' }}{{ n }}</strong></span>
        <span v-else class="muted">Kein Netz ermittelt</span>
        <button type="button" class="small" @click="reversed = !reversed" data-test="path-reverse">Richtung umkehren</button>
      </div>
      <svg :width="BOX_W + 290" :height="layout.height" :viewBox="'0 0 ' + (BOX_W + 290) + ' ' + layout.height" role="img" aria-label="Pfadansicht">
        <template v-for="(e, i) in layout.elements" :key="i">
          <a v-if="e.type === 'port'" :href="e.href" class="path-port">
            <rect :x="X" :y="e.y" :width="BOX_W" :height="BOX_H" rx="5" :class="e.active ? 'box-active' : 'box-passive'" />
            <text :x="X + 12" :y="e.y + 18" class="box-title">{{ e.title }}</text>
            <text :x="X + 12" :y="e.y + 35" class="box-sub">{{ e.subtitle }}</text>
          </a>
          <a v-else-if="e.type === 'cable'" :href="e.href" class="path-cable">
            <line :x1="X + BOX_W / 2" :y1="e.y" :x2="X + BOX_W / 2" :y2="e.y + e.height" class="cable-line" />
            <circle :cx="X + BOX_W / 2" :cy="e.y + e.height / 2" r="7" :fill="e.color" class="cable-dot" />
            <text :x="X + BOX_W / 2 + 16" :y="e.y + e.height / 2 - 2" class="cable-text">{{ e.text }}</text>
            <text :x="X + BOX_W / 2 + 16" :y="e.y + e.height / 2 + 14" class="cable-sub">{{ e.colorName }}</text>
          </a>
          <line v-else-if="e.type === 'internal'" :x1="X + BOX_W / 2" :y1="e.y" :x2="X + BOX_W / 2" :y2="e.y + e.height" class="internal-line" />
          <line v-else-if="e.type === 'gap'" :x1="X + BOX_W / 2" :y1="e.y" :x2="X + BOX_W / 2" :y2="e.y + e.height" class="open-line" />
          <g v-else-if="e.type === 'end'" :data-test="'path-' + e.position + '-' + e.status">
            <rect :x="X" :y="e.y" :width="BOX_W + 280" :height="END_H" rx="5" :class="'end-' + e.status" />
            <text :x="X + 12" :y="e.y + 23" class="end-text">{{ e.status === 'loop' ? '⟳ ' : '✕ Pfad endet: ' }}{{ e.message }}</text>
          </g>
        </template>
      </svg>
    </div>
  `,
};
