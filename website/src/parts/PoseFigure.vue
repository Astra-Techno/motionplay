<script setup lang="ts">
/** One body with the points and lines that the tracker finds on it. The words stand beside it. */
import { computed } from 'vue';
import { allDots, neckOf, poses, type Dot, type Pose, type PoseName } from './poses';

const props = defineProps<{
  pose: PoseName;
  /** All 33 points instead of the large joints. */
  full?: boolean;
  /** Only the body, as a camera sees it. */
  plain?: boolean;
  /** Only points and lines. */
  bare?: boolean;
}>();
const p = computed<Pose>(() => poses[props.pose]);
const line = (...dots: readonly Dot[]) => 'M' + dots.map((d) => d.join(' ')).join('L');
const torso = computed(() => {
  const { arms, legs } = p.value;
  return line(arms[0][0], arms[1][0], legs[1][0], legs[0][0]) + 'Z';
});
const dots = computed(() => {
  const all = allDots(p.value);
  return props.full
    ? [...all.head, ...all.arms, ...all.legs]
    : [p.value.head, ...p.value.arms.flat(), ...p.value.legs.flat()];
});
/** Hands and feet belong to the lines only when their points are drawn. */
const ends = computed(() => {
  if (!props.full) return [];
  const { arms, legs } = allDots(p.value);
  return [
    line(arms[2]!, arms[3]!, arms[4]!, arms[5]!, arms[2]!),
    line(arms[8]!, arms[9]!, arms[10]!, arms[11]!, arms[8]!),
    line(legs[2]!, legs[3]!, legs[4]!, legs[2]!),
    line(legs[7]!, legs[8]!, legs[9]!, legs[7]!),
  ];
});
const ways = computed(() =>
  (p.value.went ?? []).map(([a, b, c]) => {
    const l = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
    const [u, v] = [((c[0] - b[0]) / l) * 11, ((c[1] - b[1]) / l) * 11];
    return (
      `M${a.join(' ')}Q${b.join(' ')} ${c.join(' ')}` +
      `M${c[0] - u - v * 0.7} ${c[1] - v + u * 0.7}L${c.join(' ')}L${c[0] - u + v * 0.7} ${c[1] - v - u * 0.7}`
    );
  }),
);
const hands = computed(() => {
  const [a, b] = [p.value.arms[0][2], p.value.arms[1][2]];
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
});
</script>

<template>
  <svg viewBox="0 0 240 306" aria-hidden="true">
    <path v-if="p.seat" class="seat" d="M78 246H164M84 246V300M158 246V300" />
    <g v-if="!bare" class="body" :class="{ plain }">
      <path class="torso" :d="torso" />
      <path class="neck" :d="line(p.head, neckOf(p))" />
      <circle :cx="p.head[0]" :cy="p.head[1]" r="24" />
      <g v-for="i in [0, 1] as const" :key="i">
        <path class="arm" :d="line(...p.arms[i])" />
        <path class="leg" :d="line(...p.legs[i])" />
        <path class="foot" :d="`M${p.legs[i][2][0]} ${p.legs[i][2][1] + 3}h${i ? 13 : -13}`" />
      </g>
    </g>
    <path v-if="p.bat" class="bat" :d="line(hands, p.bat)" />
    <template v-if="!plain">
      <g class="lines">
        <path :d="torso" />
        <path :d="line(p.head, neckOf(p))" />
        <path v-for="(l, i) in [...p.arms, ...p.legs]" :key="i" :d="line(...l)" />
        <path v-for="d in ends" :key="d" :d="d" />
      </g>
      <g class="dots" :class="{ full }">
        <circle v-for="(d, i) in dots" :key="i" :cx="d[0]" :cy="d[1]" :r="full ? 3.4 : 5" />
      </g>
      <path v-for="d in ways" :key="d" class="way" :d="d" />
    </template>
  </svg>
</template>

<style scoped>
svg {
  width: 100%;
  height: auto;
  overflow: visible;
  --dot: var(--sky);
}
:is(.on-light, .on-white, .on-cream) svg {
  --dot: var(--blue);
}
path {
  fill: none;
  stroke: currentcolor;
  stroke-linecap: round;
  stroke-linejoin: round;
}
/* The body is one shape: the group is faded, not its overlapping parts. */
.body {
  opacity: 0.15;
}
.body.plain {
  opacity: 0.55;
}
.torso {
  fill: currentcolor;
  stroke-width: 24;
}
.neck {
  stroke-width: 18;
}
.body circle {
  fill: currentcolor;
}
.arm {
  stroke-width: 18;
}
.leg {
  stroke-width: 25;
}
.foot {
  stroke-width: 13;
}
.lines path {
  stroke-width: 2.2;
}
.dots {
  fill: var(--dot);
}
.way {
  stroke: var(--dot);
  stroke-width: 3;
}
.bat {
  stroke-width: 9;
  opacity: 0.5;
}
.seat {
  stroke-width: 3;
  opacity: 0.5;
}
</style>
