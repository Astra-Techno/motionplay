<script setup lang="ts">
/** The camera did not start or went off: why, in plain words, and the ways to go on. */
import type { Trouble } from '../../body/useCamera';
import { useSite } from '../site';
defineProps<{ trouble: Trouble; without?: string }>();
const emit = defineEmits<{ retry: []; without: [] }>();
const { t } = useSite();
</script>

<template>
  <div class="help" role="alert" data-testid="camera-help" :data-trouble="trouble">
    <div class="stack">
      <h2>{{ t.camera.trouble[trouble].title }}</h2>
      <p class="lead">{{ t.camera.trouble[trouble].text }}</p>
      <div class="row">
        <button class="btn" type="button" @click="emit('retry')">{{ t.camera.retry }}</button>
        <button
          v-if="without"
          class="btn line"
          type="button"
          data-testid="without"
          @click="emit('without')"
        >
          {{ without }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.help {
  position: absolute;
  inset: 0;
  z-index: 7;
  display: grid;
  align-content: safe center;
  overflow: auto;
  padding: 84px var(--gap) 40px;
  background: var(--ink);
}
.stack {
  max-width: 760px;
}
</style>
