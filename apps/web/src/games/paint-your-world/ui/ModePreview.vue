<script setup lang="ts">
/** The moving picture on a card: it runs while the card is chosen, and rests otherwise. */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { PaintMode } from '../core/types';
import { SIZE, modePainter } from './modeArt';

const props = defineProps<{ mode: PaintMode; run: boolean }>();
const canvas = ref<HTMLCanvasElement | null>(null);
/** 25 pictures a second are plenty here; the canvas behind needs the rest. */
const EVERY = 40;
let paint: ((at: number) => void) | null = null;
let id = 0;
let at = 0;
let last = 0;
function frame(now: number): void {
  id = requestAnimationFrame(frame);
  if (now - last < EVERY) return;
  at += Math.min(0.1, (now - last) / 1000);
  last = now;
  paint?.(at);
}
const go = (on: boolean): void => {
  cancelAnimationFrame(id);
  if (on && paint) id = requestAnimationFrame(frame);
};
let gone = false;
onMounted(async () => {
  const g = canvas.value?.getContext('2d');
  if (!g) return;
  const made = await modePainter(props.mode, g).catch(() => null);
  if (gone || !made) return;
  paint = made;
  paint(0);
  go(props.run);
});
watch(() => props.run, go);
onBeforeUnmount(() => {
  gone = true;
  cancelAnimationFrame(id);
});
</script>
<template><canvas ref="canvas" :width="SIZE" :height="SIZE"></canvas></template>
