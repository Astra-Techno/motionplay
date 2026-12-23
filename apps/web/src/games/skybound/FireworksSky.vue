<script setup lang="ts">
/**
 * Soft fireworks over the party screens' night sky, on a canvas behind the words.
 * Fewer sparks on the TV graphics setting, none while a round is played, and none when
 * the device asks for reduced motion. Bursts fade in and out: nothing flashes.
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Fireworks, calm, celebrate, lite as fewer, seeded } from './fireworks';

const props = defineProps<{ active: boolean; party?: boolean; lite?: boolean }>();
const canvas = ref<HTMLCanvasElement | null>(null);
const show = ref(false);
const sky = new Fireworks(seeded(2027), calm);
let frame = 0,
  last = 0,
  reduced = false,
  pen: CanvasRenderingContext2D | null | undefined;

function options() {
  return props.lite ? fewer : props.party ? celebrate : calm;
}
function draw(now: number) {
  frame = 0;
  const c = canvas.value;
  if (!c || !props.active || reduced || document.hidden) return;
  // About 30 frames a second is plenty for slow sparks and spares the TV's graphics chip.
  if (now - last < 32) {
    frame = requestAnimationFrame(draw);
    return;
  }
  const dt = last ? (now - last) / 1000 : 0;
  last = now;
  const scale = props.lite ? 0.5 : 0.75;
  const w = Math.round(c.clientWidth * scale),
    h = Math.round(c.clientHeight * scale);
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  sky.options = options();
  sky.step(dt);
  if (pen === undefined) pen = c.getContext('2d');
  const g = pen;
  if (!g) return; // no 2D drawing here: stop
  {
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    const r = Math.max(1.2, h * 0.0042);
    for (const s of sky.sparks) {
      const a = Fireworks.glow(s);
      if (a <= 0.01) continue;
      g.fillStyle = s.hue < 0 ? `hsla(48, 100%, 92%, ${a})` : `hsla(${s.hue}, 100%, 66%, ${a})`;
      g.beginPath();
      g.arc(s.x * w, s.y * h, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  frame = requestAnimationFrame(draw);
}
function run() {
  if (frame || !props.active || reduced) return;
  last = 0;
  frame = requestAnimationFrame(draw);
}
function visibility() {
  if (!document.hidden) run();
}
onMounted(() => {
  reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  show.value = !reduced;
  document.addEventListener('visibilitychange', visibility);
  run();
});
watch(
  () => props.active,
  (on) => {
    if (on) run();
    else canvas.value?.getContext('2d')?.clearRect(0, 0, canvas.value.width, canvas.value.height);
  },
);
onBeforeUnmount(() => {
  if (frame) cancelAnimationFrame(frame);
  document.removeEventListener('visibilitychange', visibility);
});
</script>

<template>
  <canvas v-if="show" ref="canvas" class="fireworks" aria-hidden="true"></canvas>
</template>

<style scoped>
.fireworks {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 55%;
  pointer-events: none;
}
</style>
