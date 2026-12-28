<script setup lang="ts">
/**
 * A floor plan to scale, seen from above. The numbers are explained beside it, in words; `plain`
 * leaves them out and draws the player as a dot.
 */
import { computed } from 'vue';
import type { Plan } from '../content/hardware';

const props = defineProps<{ plan: Plan; metre: string; label: string; plain?: boolean }>();
/** The drawing is 460 wide; what is left beside the floor holds the measures. */
const room = 360;
const left = 74;
const top = 30;
const d = computed(() => {
  const p = props.plan;
  const s = room / p.wide;
  const x = (m: number) => left + m * s;
  const y = (m: number) => top + m * s;
  const mid = p.wide / 2;
  const [fx, fy, fw, fd] = p.floor;
  // How far the camera sees to each side where the player stands.
  const side = (p.player - p.camera + 0.35) * 0.5;
  return {
    s,
    height: top + p.deep * s + 62,
    right: x(p.wide),
    bottom: y(p.deep),
    mid: x(mid),
    screen: [x(mid - p.screen / 2), x(mid + p.screen / 2)] as const,
    camera: y(p.camera),
    player: y(p.player),
    projector: p.projector === undefined ? undefined : y(p.projector),
    view: `M${x(mid)} ${y(p.camera)}L${x(mid - side)} ${y(p.player + 0.35)}H${x(mid + side)}Z`,
    floor: { x: x(fx), y: y(fy), width: fw * s, height: fd * s },
    /** Two sides and the back: the front belongs to the screen. */
    line: `M${x(fx)} ${y(fy)}V${y(fy + fd)}H${x(fx + fw)}V${y(fy)}`,
  };
});
/** Two arrows' ends and a line between them. */
const across = (x1: number, x2: number, y: number) =>
  `M${x1} ${y - 7}V${y + 7}M${x1} ${y}H${x2}M${x2} ${y - 7}V${y + 7}`;
const along = (y1: number, y2: number, x: number) =>
  `M${x - 7} ${y1}H${x + 7}M${x} ${y1}V${y2}M${x - 7} ${y2}H${x + 7}`;
const marks = computed(() => {
  const v = d.value;
  const p = props.plan;
  return [
    { n: 1, x: v.screen[1] + 24, y: top },
    { n: 2, x: v.mid - 26, y: v.camera + 12 },
    { n: 3, x: v.mid, y: v.player },
    { n: 4, x: v.floor.x + 24, y: v.floor.y + v.floor.height - 24 },
    {
      n: 5,
      x: v.floor.x + v.floor.width,
      y: v.floor.y + v.floor.height * (p.projector ? 0.78 : 0.7),
    },
    ...(v.projector === undefined ? [] : [{ n: 6, x: v.mid + 38, y: v.projector }]),
  ];
});
</script>

<template>
  <svg
    :viewBox="`0 0 460 ${d.height}`"
    preserveAspectRatio="xMidYMin"
    role="img"
    :aria-label="label"
  >
    <rect class="room" :x="left" :y="top" :width="room" :height="d.bottom - top" />
    <rect class="floor" v-bind="d.floor" />
    <path class="view" :d="d.view" />
    <path class="line" :d="d.line" />
    <path class="screen" :d="`M${d.screen[0]} ${top}H${d.screen[1]}`" />
    <rect class="camera" :x="d.mid - 7" :y="d.camera - 5" width="14" height="10" />
    <rect
      v-if="d.projector !== undefined"
      class="projector"
      :x="d.mid - 14"
      :y="d.projector - 9"
      width="28"
      height="18"
    />
    <path class="measure" :d="across(left, d.right, d.bottom + 24)" />
    <text :x="left + room / 2" :y="d.bottom + 52" text-anchor="middle">
      {{ plan.wide }} {{ metre }}
    </text>
    <path class="measure" :d="along(top, d.bottom, left - 24)" />
    <text :x="left - 36" :y="top + (d.bottom - top) / 2 + 6" text-anchor="end">
      {{ plan.deep }} {{ metre }}
    </text>
    <g v-if="plain" class="mark player"><circle :cx="d.mid" :cy="d.player" r="13" /></g>
    <template v-else>
      <g v-for="m in marks" :key="m.n" class="mark" :class="{ player: m.n === 3 }">
        <circle :cx="m.x" :cy="m.y" r="15" />
        <text :x="m.x" :y="m.y + 6" text-anchor="middle">{{ m.n }}</text>
      </g>
    </template>
  </svg>
</template>

<style scoped>
svg {
  width: 100%;
  max-width: 520px;
  height: auto;
}
path,
rect {
  fill: none;
  stroke: currentcolor;
  stroke-width: 1.5;
}
.room {
  stroke: var(--mute);
  stroke-width: 1;
}
.floor {
  fill: var(--blue);
  fill-opacity: 0.13;
  stroke: none;
}
.view {
  fill: currentcolor;
  fill-opacity: 0.06;
  stroke: var(--mute);
  stroke-width: 1;
}
.line {
  stroke-width: 2.5;
  stroke-dasharray: 9 7;
}
.screen {
  stroke: var(--blue);
  stroke-width: 11;
}
.camera {
  fill: currentcolor;
}
.projector {
  stroke-dasharray: 3 3;
}
.measure {
  stroke: var(--mute);
  stroke-width: 1;
}
text {
  fill: currentcolor;
  font: 500 18px/1 var(--body);
}
.mark circle {
  fill: var(--plan-ground, var(--white));
  stroke: currentcolor;
  stroke-width: 1.5;
}
.mark text {
  font-size: 16px;
  font-weight: 600;
}
.player circle {
  fill: var(--blue);
  stroke: var(--blue);
}
.player text {
  fill: #fff;
}
</style>
