<script setup lang="ts">
/** The two hands on the screen, and what they can choose. Moved by hand every frame, not by Vue. */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { BodySide } from '@mp/game-kit';
import { pointers, view } from '../state';
import { createHandButtons } from './handButtons';
import PwIcon from './PwIcon.vue';

const props = defineProps<{ root: HTMLElement | null; hidden: boolean }>();
const marks: Partial<Record<BodySide, HTMLElement>> = {};
const keep = (side: BodySide, el: unknown): void => {
  if (el instanceof HTMLElement) marks[side] = el;
};
const palms = ref<HTMLElement | null>(null);
const buttons = createHandButtons(() => props.root);
defineExpose({ rest: buttons.rest });

const TURN = 2 * Math.PI * 27;
interface Last {
  colour: string;
  state: string;
}
const last: Record<BodySide, Last> = {
  left: { colour: '', state: '' },
  right: { colour: '', state: '' },
};
function show(side: BodySide, el: HTMLElement): void {
  const p = pointers[side];
  const seen = props.hidden || p.sure < 0.03 ? 0 : Math.min(1, p.sure);
  el.style.opacity = seen.toFixed(2);
  if (!seen) return;
  el.style.transform = `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,0)`;
  const share = Math.max(buttons.progress[side], p.over ? 0 : view.penProgress);
  el.style.setProperty('--turn', (TURN * (1 - share)).toFixed(1));
  const l = last[side];
  if (l.colour !== p.colour) el.style.color = l.colour = p.colour;
  const state = p.painting ? 'down' : p.over ? 'over' : 'up';
  if (l.state !== state) el.dataset['state'] = l.state = state;
}
let id = 0;
let before = 0;
function frame(now: number): void {
  id = requestAnimationFrame(frame);
  const dt = Math.min(100, now - before);
  before = now;
  if (props.hidden) buttons.rest(200);
  else buttons.frame(dt);
  if (marks.left) show('left', marks.left);
  if (marks.right) show('right', marks.right);
  if (palms.value) {
    const on = view.menuProgress > 0.02 && pointers.left.active && pointers.right.active;
    palms.value.style.opacity = on ? '1' : '0';
    if (!on) return;
    const x = (pointers.left.x + pointers.right.x) / 2;
    const y = (pointers.left.y + pointers.right.y) / 2;
    palms.value.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    palms.value.style.setProperty('--turn', (TURN * (1 - view.menuProgress)).toFixed(1));
  }
}
onMounted(() => (id = requestAnimationFrame(frame)));
onBeforeUnmount(() => cancelAnimationFrame(id));
</script>

<template>
  <div class="hands" aria-hidden="true">
    <div
      v-for="side in ['left', 'right'] as const"
      :key="side"
      :ref="(el) => keep(side, el)"
      class="hand"
    >
      <svg viewBox="-32 -32 64 64">
        <circle class="halo" r="22" />
        <circle class="ring" r="17" />
        <circle class="heart" r="5" />
        <circle class="time" r="27" :stroke-dasharray="TURN" />
      </svg>
    </div>
    <div ref="palms" class="hand palms">
      <svg viewBox="-32 -32 64 64">
        <circle class="disc" r="27" />
        <circle class="time" r="27" :stroke-dasharray="TURN" />
      </svg>
      <PwIcon name="palette" />
    </div>
  </div>
</template>

<style scoped>
.hands {
  position: absolute;
  inset: 0;
  z-index: 9;
  overflow: hidden;
  pointer-events: none;
}
.hand {
  position: absolute;
  left: 0;
  top: 0;
  opacity: 0;
  color: #fff;
  will-change: transform;
}
.hand > svg:first-child {
  position: absolute;
  width: calc(var(--u) * 4.2);
  height: calc(var(--u) * 4.2);
  margin: calc(var(--u) * -2.1);
  overflow: visible;
}
circle {
  fill: none;
  stroke-linecap: round;
  transform-box: view-box;
  transform-origin: 50% 50%;
  transition:
    transform 0.3s cubic-bezier(0.22, 0.7, 0.2, 1),
    opacity 0.3s;
}
.halo {
  fill: currentColor;
  opacity: 0.2;
}
.ring {
  stroke: currentColor;
  stroke-width: 2.2;
}
.heart {
  fill: #fff;
  stroke: currentColor;
  stroke-width: 2;
}
.time {
  stroke: var(--gold);
  stroke-linecap: butt;
  stroke-width: 4.5;
  stroke-dashoffset: var(--turn, 170);
  transform: rotate(-90deg);
  transition: none;
}
/* Painting: the light itself is the cursor. */
[data-state='down'] .ring {
  opacity: 0.55;
  transform: scale(0.62);
}
[data-state='down'] .halo {
  opacity: 0.26;
  transform: scale(0.72);
}
[data-state='down'] .heart {
  transform: scale(0.8);
}
[data-state='over'] .halo {
  opacity: 0.34;
}
[data-state='over'] .ring {
  transform: scale(1.12);
}
.palms > svg:first-child {
  width: calc(var(--u) * 6);
  height: calc(var(--u) * 6);
  margin: calc(var(--u) * -3);
}
.palms .disc {
  fill: rgb(12 13 18 / 0.72);
  stroke: rgb(255 255 255 / 0.16);
  stroke-width: 1.2;
}
.palms .pw-icon {
  position: absolute;
  width: calc(var(--u) * 2.2);
  height: calc(var(--u) * 2.2);
  margin: calc(var(--u) * -1.1);
}
.contrast .ring,
.contrast .heart {
  stroke: #fff;
  stroke-width: 4;
}
</style>
