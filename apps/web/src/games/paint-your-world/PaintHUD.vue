<script setup lang="ts">
import { watch } from 'vue';
import { act, view } from './state';
defineProps<{ phase: string; source: string }>();
const emit = defineEmits<{ start: [] }>();
watch(
  () => view.screen,
  (s) => {
    if (s === 'create') emit('start');
  },
);
</script>
<template>
  <div class="pw">
    <button v-if="view.screen === 'welcome'" data-testid="pw-start" @click="act.begin('free')">
      Start Creating
    </button>
  </div>
</template>
<style scoped>
.pw {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
}
button {
  pointer-events: auto;
  margin: 40vh 5vw;
  font-size: 2rem;
}
</style>
