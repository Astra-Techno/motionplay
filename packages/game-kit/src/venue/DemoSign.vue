<script setup lang="ts">
/** While the demo runs, every screen says so, small and out of the way. */
import { computed } from 'vue';
import { licence } from './licence';

const l = licence();
const shown = computed(() => l.state === 'demo');
</script>

<template>
  <div v-if="shown" class="demo-sign" data-testid="demo-sign">Demo</div>
</template>

<style scoped>
.demo-sign {
  position: fixed;
  z-index: 50;
  /* Between the words at the left or in the middle and the menu button at the right. */
  right: 26%;
  bottom: max(0.35rem, env(safe-area-inset-bottom));
  padding: 0.15em 0.9em;
  font: 700 max(0.75rem, 2.6vmin) / 1.4 var(--text);
  color: #fff;
  pointer-events: none;
  background: rgb(14 6 38 / 0.6);
  border-radius: 999px;
}
@media (orientation: portrait) {
  .demo-sign {
    right: 4vw;
  }
}
</style>
