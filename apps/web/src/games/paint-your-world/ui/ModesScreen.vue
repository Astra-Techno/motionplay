<script setup lang="ts">
import { computed, ref } from 'vue';
import type { PaintMode } from '../core/types';
import { modes } from '../modes';
import { act } from '../state';
import { nameOf, t } from '../words';
import { choose } from './flow';
import ModePreview from './ModePreview.vue';
import PwIcon from './PwIcon.vue';

/** The card a hand, a finger or the remote is on; one is always open. */
const open = ref<PaintMode>(modes[0]!.id);
const count = computed(() => modes.length);
/** A hand marks a card without any event of the page: its mark is watched instead. */
function watchHeld(el: unknown): void {
  observer?.disconnect();
  if (!(el instanceof HTMLElement)) return;
  observer = new MutationObserver((list) => {
    for (const m of list) {
      const card = m.target as HTMLElement;
      if (card.dataset['held'] !== undefined && card.dataset['mode'])
        open.value = card.dataset['mode'] as PaintMode;
    }
  });
  observer.observe(el, { attributes: true, subtree: true, attributeFilter: ['data-held'] });
}
let observer: MutationObserver | null = null;
</script>

<template>
  <section class="pw-screen modes" data-testid="pw-modes">
    <div class="shade"></div>
    <header data-row>
      <button
        type="button"
        class="pw-round"
        data-hand
        data-testid="pw-back"
        :aria-label="t('back')"
        @click="act.go('welcome')"
      >
        <PwIcon name="back" />
      </button>
      <h1 class="pw-title">{{ t('chooseMode') }}</h1>
    </header>
    <div :ref="watchHeld" class="cards" data-row :data-count="count">
      <button
        v-for="(m, i) in modes"
        :key="m.id"
        type="button"
        class="card"
        data-hand
        :data-mode="m.id"
        :data-primary="i === 0 || undefined"
        :data-testid="`pw-mode-${m.id}`"
        :class="{ open: open === m.id }"
        @pointerenter="open = m.id"
        @focus="open = m.id"
        @click="choose(m.id)"
      >
        <ModePreview class="art" :mode="m.id" :run="open === m.id" />
        <span class="words">
          <strong>{{ nameOf(m.name) }}</strong>
          <span class="line">{{ nameOf(m.line) }}</span>
        </span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.modes {
  display: flex;
  flex-direction: column;
  gap: calc(var(--u) * 1.1);
  padding: var(--edge) calc(var(--edge) * 1.6) calc(var(--edge) * 1.8);
}
.shade {
  position: absolute;
  inset: 0;
  background: rgb(4 5 10 / 0.5);
}
header {
  position: relative;
  display: flex;
  align-items: center;
  gap: calc(var(--u) * 1);
}
.cards {
  position: relative;
  display: flex;
  flex: 1;
  gap: calc(var(--u) * 0.7);
  min-height: 0;
}
.pw .card {
  flex: 1 1 0;
  min-width: 0;
  overflow: hidden;
  text-align: left;
  background: #08090d;
  border: 1px solid var(--line);
  border-radius: calc(var(--u) * 1.3);
  box-shadow: 0 calc(var(--u) * 0.8) calc(var(--u) * 2) rgb(0 0 0 / 0.45);
  transition:
    flex-grow 0.42s var(--ease),
    border-color 0.3s;
}
.pw .card.open {
  flex-grow: 2.15;
  border-color: rgb(255 255 255 / 0.34);
}
.pw .card[data-hand]::after {
  inset: 0;
  z-index: 2;
}
.art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.62;
  transition: opacity 0.4s;
}
.open .art {
  opacity: 1;
}
.words {
  position: absolute;
  inset: auto 0 0;
  display: block;
  padding: calc(var(--u) * 4) calc(var(--u) * 1.1) calc(var(--u) * 1.05);
  background: linear-gradient(0deg, rgb(4 5 10 / 0.9) 25%, transparent);
}
.words strong {
  display: block;
  font:
    500 calc(var(--u) * 1.22) / 1.2 'PW Head',
    'PW Tamil',
    system-ui,
    sans-serif;
  letter-spacing: -0.01em;
  transition: font-size 0.3s;
}
.words strong:lang(ta) {
  font-size: calc(var(--u) * 1.06);
  line-height: 1.4;
}
.open .words strong,
.open .words strong:lang(ta) {
  font-size: calc(var(--u) * 1.6);
}
.line {
  display: block;
  max-height: 0;
  overflow: hidden;
  color: rgb(244 241 234 / 0.84);
  opacity: 0;
  transition:
    max-height 0.4s var(--ease),
    opacity 0.3s;
}
.open .line {
  max-height: 3.4em;
  opacity: 1;
}
@media (orientation: portrait) {
  .cards {
    flex-direction: column;
  }
  .modes {
    padding: var(--edge) var(--edge) calc(var(--edge) * 1.4);
  }
  .words {
    padding-top: calc(var(--u) * 2.4);
  }
}
</style>
