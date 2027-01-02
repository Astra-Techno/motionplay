<script setup lang="ts">
/** Over the menu: how hard, and "make it easier", for whoever plays now. Works at once. */
import { nextTick, onMounted, ref } from 'vue';
import { vFitScreen } from '../composables/fitScreen';
import { changeStyle, playStyle } from '../player/style';
import StyleRows from './StyleRows.vue';
import { startStyle } from './core';
import { currentPlayer } from './store';
import { w } from './words';

const emit = defineEmits<{ close: [] }>();
const done = ref<HTMLElement | null>(null);
onMounted(() => void nextTick(() => done.value?.focus({ preventScroll: true })));
function key(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return;
  e.preventDefault(); // else the menu behind asks whether to leave the app
  e.stopPropagation();
  emit('close');
}
</script>

<template>
  <div
    class="veil"
    data-remote-only
    data-fit-ignore
    role="dialog"
    aria-modal="true"
    :aria-label="w('howHard')"
    data-testid="easier-panel"
    @keydown="key"
  >
    <div v-fit-screen class="sheet">
      <header data-row>
        <h2>{{ w('howHard') }}</h2>
        <p>{{ w('forWhom', currentPlayer.name || w('guest')) }}</p>
        <button
          type="button"
          class="quiet"
          data-testid="easier-reset"
          @click="changeStyle(startStyle(currentPlayer.ageGroup))"
        >
          {{ w('reset') }}
        </button>
        <button
          ref="done"
          type="button"
          class="done"
          data-primary
          data-row-here
          data-testid="easier-done"
          @click="emit('close')"
        >
          {{ w('done') }}
        </button>
      </header>
      <div class="rows">
        <StyleRows :wishes="playStyle" @change="changeStyle" />
      </div>
      <p class="note">{{ w('easierNote') }}</p>
    </div>
  </div>
</template>

<style scoped>
.veil {
  position: absolute;
  inset: 0;
  z-index: 3;
  background:
    radial-gradient(80% 75% at 85% 0, #2c2f78 0, transparent 70%),
    radial-gradient(80% 75% at 8% 100%, #57224f 0, transparent 70%), #110e30;
}
.sheet {
  display: grid;
  grid-template-rows: auto 1fr auto;
  gap: clamp(0.8rem, 3vh, 2.4rem);
  height: 100%;
  padding: max(clamp(1rem, 6vh, 5rem), env(safe-area-inset-top))
    max(6vw, env(safe-area-inset-right))
    calc(max(clamp(0.8rem, 4vh, 3rem), env(safe-area-inset-bottom)) + var(--app-buttons, 0px))
    max(6vw, env(safe-area-inset-left));
  overflow: hidden;
  font: 700 clamp(1rem, 1.75vw, 2.1rem) / 1.3 var(--text);
}
header {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  align-items: center;
}
h2 {
  margin: 0;
  font: 800 clamp(1.7rem, 3.4vw, 4.2rem) / 1.05 var(--display);
  letter-spacing: -0.02em;
}
header p {
  margin: 0 auto 0 0;
  color: #ffd23f;
}
.rows {
  --line-columns: minmax(6.5rem, 0.24fr) 1fr;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: clamp(0.9rem, 4vh, 3rem);
  align-content: center;
}
.rows :deep(.option-note) {
  font-size: max(0.82em, var(--least));
}
.quiet,
.done {
  padding: 0.5em 1.3em 0.45em;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  background: rgb(255 255 255 / 0.12);
  border: 0;
  border-radius: 999px;
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 3px;
}
.done {
  color: #1c0b3d;
  background: #ffd23f;
}
.quiet:focus-visible,
.done:focus-visible {
  outline-color: #fff;
}
.note {
  margin: 0;
  font-size: max(0.85em, var(--least));
  opacity: 0.85;
}
@media (orientation: portrait) {
  .rows {
    --line-columns: 1fr;
    --note-column: 1;
    align-content: start;
  }
}
@media (max-height: 32rem) {
  .sheet {
    font-size: 0.92rem;
  }
}
</style>
