<script setup lang="ts">
/**
 * "Use my hands here", for the menu: switches the menu's camera on and off and always says what it
 * does. Put it anywhere on a page where hands may work; it needs nothing. Not there in a hall, nor
 * when hands are switched off in the settings. A hand can't press it: nobody switches off by mistake
 * what they steer with.
 */
import { computed } from 'vue';
import { exhibition } from '../exhibition/store';
import { inWords, language } from '../i18n';
import { studio } from '../venue/store';
import { menuCamera } from './menuCamera';
import { handsSettings } from './settings';
import { handsWords, type HandsLine } from './words';

const shown = computed(() => handsSettings.on && !exhibition.on && !studio.on);
const { state, offered, wanted, nobody } = menuCamera;
const on = computed(() => wanted.value && state.value !== 'asleep' && state.value !== 'failed');
const line = computed((): HandsLine => {
  if (!offered.value) return handsWords.first;
  switch (state.value) {
    case 'on':
      return nobody.value ? handsWords.nobody : handsWords.on;
    case 'starting':
      return handsWords.starting;
    case 'asleep':
      return handsWords.asleep;
    case 'failed':
      return handsWords.failed;
    default:
      return handsWords.off;
  }
});
</script>

<template>
  <button
    v-if="shown"
    type="button"
    class="hands-switch"
    role="switch"
    data-hands="off"
    data-testid="hands-switch"
    :lang="language"
    :disabled="!offered"
    :aria-checked="on"
    :data-state="state"
    @click="menuCamera.toggle()"
  >
    <svg viewBox="-24 -24 48 48" aria-hidden="true">
      <path
        d="M-9 20c-6-5-11-12-13-18-1-4 4-6 7-3l5 6V-15c0-5 7-5 7 0V0h1v-20c0-5 7-5 7 0V0h1v-17c0-5 7-5 7 0V2h1v-12c0-5 6-5 6 0V8c0 7-3 11-6 14z"
      />
    </svg>
    <span>
      {{ inWords(handsWords.use) }}
      <small data-testid="hands-state"><i aria-hidden="true"></i>{{ inWords(line) }}</small>
    </span>
  </button>
</template>

<style scoped>
.hands-switch {
  display: inline-flex;
  align-items: center;
  gap: 0.6em;
  padding: 0.4em 1.1em 0.36em 0.8em;
  font: inherit;
  font-size: max(0.95rem, 2.7vmin);
  font-weight: 700;
  line-height: 1.2;
  text-align: left;
  color: #fff;
  cursor: pointer;
  background: rgb(8 6 32 / 0.62);
  border: 0;
  border-radius: 1.2em;
  outline: 3px solid transparent;
  outline-offset: 3px;
}
.hands-switch:focus-visible {
  outline-color: #fff;
}
.hands-switch:disabled {
  cursor: default;
  opacity: 0.7;
}
.hands-switch > svg {
  width: 1.7em;
  fill: currentcolor;
}
small {
  display: flex;
  align-items: center;
  gap: 0.4em;
  font-size: max(0.78em, 2.3vmin);
  font-weight: 500;
}
i {
  flex: none;
  width: 0.6em;
  height: 0.6em;
  border-radius: 50%;
  background: #9aa3c7;
}
[data-state='starting'] i {
  background: #ffd23f;
}
/* The camera is open: as plain as the light on the camera itself. */
[data-state='on'] i {
  background: #3ddc84;
  box-shadow: 0 0 0 0.2em rgb(61 220 132 / 0.35);
}
[data-state='failed'] i {
  background: #ff9d3c;
}
</style>
