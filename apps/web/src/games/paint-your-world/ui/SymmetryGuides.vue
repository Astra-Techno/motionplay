<script setup lang="ts">
/** The quiet dots of a pattern, over the canvas and never in a saved picture. */
import { computed } from 'vue';
import { guideDots } from '../core/symmetry';
import { stageHalf, tools } from '../state';
const dots = computed(() => guideDots(tools.symmetry));
</script>
<template>
  <svg
    v-if="tools.guides && dots.length"
    class="guides"
    :viewBox="`${-stageHalf.x} ${-stageHalf.y} ${stageHalf.x * 2} ${stageHalf.y * 2}`"
    preserveAspectRatio="none"
    aria-hidden="true"
    data-testid="pw-guide-dots"
  >
    <circle v-for="([x, y], i) in dots" :key="i" :cx="x" :cy="-y" r="0.045" />
  </svg>
</template>
<style scoped>
.guides {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  fill: #fff;
  opacity: 0.42;
  mix-blend-mode: difference;
}
</style>
