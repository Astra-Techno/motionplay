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
  right: 50%;
  bottom: max(0.35rem, env(safe-area-inset-bottom));
  padding: 0.15em 0.9em;
  font: 700 clamp(0.75rem, 1.1vw, 1.2rem) / 1.4 var(--text);
  color: #fff;
  pointer-events: none;
  background: rgb(14 6 38 / 0.6);
  border-radius: 999px;
  transform: translateX(50%);
}
</style>
