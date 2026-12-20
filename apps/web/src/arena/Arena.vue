<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { start } from './simulation';
defineOptions({ name: 'DaylightArena' });
const canvas = ref<HTMLCanvasElement>();
const status = ref('Loading daylight and Havok…');
let stop: (() => void) | undefined,
  closed = false;
onMounted(async () => {
  try {
    stop = await start(canvas.value!, (value) => (status.value = value));
    if (closed) stop();
  } catch (e) {
    status.value = String(e);
    console.error(e);
  }
});
onUnmounted(() => {
  closed = true;
  stop?.();
});
</script>
<template>
  <main class="lab">
    <canvas ref="canvas" tabindex="0" aria-label="Third-person test arena"></canvas>
    <header><a href="/">← MotionPlay</a><strong>01 &nbsp; / &nbsp; Daylight range</strong></header>
    <output>{{ status }}</output>
    <footer>
      <b>WASD</b> move · <b>Shift</b> sprint · <b>Space</b> jump · Click to look · Scroll to zoom ·
      <b>R</b> reset · <b>Esc</b> release<br />Gamepad &nbsp; <b>LS / RS</b> move / look ·
      <b>RT / L3</b> sprint · <b>A</b> jump · <b>Y</b> reset · <b>LB / RB</b> zoom
    </footer>
  </main>
</template>
<style scoped>
.lab {
  position: fixed;
  inset: 0;
  background: #142435;
  color: white;
  font: 500 clamp(11px, 1vw, 15px)/1.65 system-ui;
}
canvas {
  width: 100%;
  height: 100%;
  display: block;
  outline: none;
  touch-action: none;
}
header,
output,
footer {
  position: absolute;
  background: #0c2034dc;
  border: 1px solid #ffffff26;
  border-radius: 9px;
  padding: 10px 16px;
  pointer-events: none;
}
header {
  top: 18px;
  left: 18px;
}
a {
  color: #8df4e8;
  margin-right: 22px;
  pointer-events: auto;
  text-decoration: none;
}
output {
  top: 18px;
  right: 18px;
  font-variant-numeric: tabular-nums;
}
footer {
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  text-align: center;
  width: max-content;
  max-width: 94%;
  box-sizing: border-box;
}
b {
  color: #ffbd69;
}
@media (max-width: 740px) {
  output {
    top: 70px;
    left: 18px;
    right: auto;
  }
}
</style>
