<script setup lang="ts">
/** The quiet dots of a pattern and the lines of a template, over the canvas and never in a saved picture. */
import { computed } from 'vue';
import { guideDots } from '../core/symmetry';
import { templateOf } from '../core/templates';
import { stageHalf, tools, view } from '../state';
const template = computed(() => (tools.template ? templateOf(tools.template) : null));
const dots = computed(() =>
  tools.guides && !template.value ? guideDots(tools.symmetry) : (template.value?.dots ?? []),
);
</script>
<template>
  <svg
    v-if="template || dots.length"
    class="guides"
    :class="{ behind: view.panel }"
    :viewBox="`${-stageHalf.x} ${-stageHalf.y} ${stageHalf.x * 2} ${stageHalf.y * 2}`"
    preserveAspectRatio="none"
    aria-hidden="true"
    data-testid="pw-guide-dots"
  >
    <path
      v-if="template"
      :key="tools.template!"
      :d="template.path"
      data-testid="pw-template-lines"
    />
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
.guides.behind {
  opacity: 0.1;
}
.guides path {
  fill: none;
  stroke: #fff;
  stroke-width: 0.026;
  stroke-linecap: round;
  stroke-linejoin: round;
  animation: arrive 1.2s ease-out;
}
@keyframes arrive {
  from {
    opacity: 0;
  }
}
</style>
