<script setup lang="ts">
/**
 * Goes beside a screen's camera hint: a bar that fills while the player stands still, and one plain
 * sentence when something keeps it from filling. Takes the colour and size of the text around it.
 */
import { t } from '../i18n';
import { useCameraHelp } from '../composables/useCameraHelp';
const help = useCameraHelp();
</script>

<template>
  <span
    v-if="help.progress !== null || help.reason"
    class="camera-help"
    data-testid="camera-help"
    role="status"
  >
    <span
      v-if="help.progress !== null"
      class="camera-help-bar"
      role="progressbar"
      :aria-label="t('help.measuring')"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="Math.round(help.progress * 100)"
    >
      <!-- Only a style changes, so the screen is not laid out again for every reading. -->
      <i :style="{ transform: `scaleX(${help.progress.toFixed(2)})` }"></i>
    </span>
    <span v-if="help.reason" class="camera-help-reason" data-testid="camera-reason">{{
      help.reason
    }}</span>
  </span>
</template>

<style scoped>
.camera-help {
  display: grid;
  gap: 0.4em;
  width: fit-content;
  max-width: 24em;
  margin-top: 0.35em;
}
.camera-help-bar {
  display: block;
  width: 11em;
  max-width: 100%;
  height: 0.6em;
  border-radius: 0.3em;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.28);
}
.camera-help-bar i {
  display: block;
  height: 100%;
  background: #ffd23c;
  transform-origin: left;
  transition: transform 0.15s linear;
}
.camera-help-reason {
  font-size: 0.85em;
  font-weight: 700;
  line-height: 1.25;
  text-wrap: balance;
}
</style>
