<script setup lang="ts">
/** The glowing player: acts out a move, or copies whoever stands in front of the camera. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { actAt, drawing, type ActName, type ActNow } from '../../body/acts';

const props = defineProps<{
  act?: ActName;
  /** A live player; read on every picture. */
  live?: () => ActNow | null;
  /** What it shows, for people who cannot see it; without it, it is decoration. */
  label?: string;
}>();

const now = ref<ActNow>(actAt(props.act ?? 'stand', 0.5));
const lines = computed(() => {
  const d = drawing(now.value, !props.live);
  return {
    limbs: d.limbs.map((l) => ({
      side: l.side,
      points: l.points.map((p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`).join(' '),
    })),
    head: d.head,
  };
});

const root = ref<SVGSVGElement | null>(null);
let frame = 0;
let seen = false;
let calm = false;
let start = 0;
function draw(t: number) {
  frame = 0;
  start ||= t;
  const live = props.live?.();
  if (live) now.value = live;
  else if (!calm) now.value = actAt(props.act ?? 'stand', (t - start) / 1000);
  go();
}
function go() {
  if (!frame && seen && (!calm || props.live)) frame = requestAnimationFrame(draw);
}
let look: IntersectionObserver | undefined;
onMounted(() => {
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  look = new IntersectionObserver(([e]) => {
    seen = e?.isIntersecting ?? false;
    go();
  });
  if (root.value) look.observe(root.value);
});
watch(
  () => [props.act, props.live],
  () => {
    start = 0;
    if (calm && props.act) now.value = actAt(props.act, 0.5);
    go();
  },
);
onBeforeUnmount(() => {
  look?.disconnect();
  cancelAnimationFrame(frame);
});
</script>

<template>
  <svg
    ref="root"
    class="player"
    viewBox="-1 -2.2 2 2.32"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : 'true'"
  >
    <ellipse class="floor" :cx="now.x" cy="0.03" :rx="0.42 - now.lift * 0.3" ry="0.05" />
    <polyline v-for="(l, i) in lines.limbs" :key="i" :class="l.side" :points="l.points" />
    <circle class="head" :cx="lines.head[0]" :cy="lines.head[1]" r="0.125" />
  </svg>
</template>

<style scoped>
.player {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
polyline {
  fill: none;
  stroke-width: 0.085;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.middle {
  stroke: var(--white);
}
.left {
  stroke: var(--cyan);
}
.right {
  stroke: var(--lime);
}
.head {
  fill: var(--white);
}
.floor {
  fill: rgb(0 0 0 / 45%);
}
</style>
