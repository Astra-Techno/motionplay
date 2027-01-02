<script setup lang="ts">
/** One challenge as a card: which game, what to do, how far it is. Large enough for a hand. */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { inWords } from '../i18n';
import type { OfferCard } from './useGoals';
import { g } from './words';

const props = defineProps<{ card: OfferCard }>();
const counts = computed(() => props.card.of > 1 && !props.card.offer.need.once);
</script>

<template>
  <component
    :is="card.to ? RouterLink : 'div'"
    class="offer"
    :class="{ done: card.done }"
    :to="card.to ?? undefined"
    :data-testid="`offer-${card.offer.key}`"
    :data-done="card.done"
  >
    <img v-if="card.cover" :src="card.cover" alt="" width="640" height="360" />
    <span v-else class="any" aria-hidden="true"> <i></i><i></i><i></i> </span>
    <span class="words">
      <small>{{ card.title || g('anyGame') }}</small>
      <strong>{{ inWords(card.offer.text) }}</strong>
      <span v-if="card.done" class="state">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11" /></svg>
        {{ g('challengeDone') }}
      </span>
      <span v-else-if="counts" class="state">
        <progress
          :value="card.got"
          :max="card.of"
          :aria-label="inWords(card.offer.text)"
        ></progress>
        <b>{{ g('count', { n: card.got, of: card.of }) }}</b>
      </span>
    </span>
  </component>
</template>

<style scoped>
.offer {
  display: grid;
  grid-template-columns: 27% 1fr;
  min-width: 0;
  overflow: hidden;
  color: var(--ink);
  text-decoration: none;
  background: rgb(8 6 32 / 0.74);
  border-radius: clamp(0.7rem, 1.1vw, 1.4rem);
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 3px;
}
.offer:focus-visible {
  outline-color: #fff;
}
img {
  width: 100%;
  height: 100%;
  min-height: 0;
  object-fit: cover;
  object-position: 72% 50%;
}
.any {
  display: flex;
  gap: 9%;
  align-items: center;
  justify-content: center;
  background: #2a2358;
}
.any i {
  width: 20%;
  aspect-ratio: 3 / 4;
  background: #ffd23f;
  border-radius: 0.25em;
}
.any i:nth-child(2) {
  background: #5fd6c8;
  transform: translateY(-14%);
}
.any i:nth-child(3) {
  background: #ff8c7a;
}
.words {
  display: flex;
  flex-direction: column;
  gap: 0.25em;
  justify-content: center;
  min-width: 0;
  padding: 0.75em 0.9em 0.7em;
}
small {
  overflow: hidden;
  font-size: max(0.8em, 2.6vmin);
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0.85;
}
strong {
  font-weight: 800;
  line-height: 1.2;
  overflow-wrap: anywhere;
  text-wrap: balance;
}
/* Tamil words are long: a little smaller before one is broken. */
strong:lang(ta) {
  font-size: max(0.88em, 2.6vmin);
}
.state {
  display: flex;
  gap: 0.5em;
  align-items: center;
  font-size: max(0.82em, 2.6vmin);
  line-height: 1.15;
}
b {
  flex: none;
  font-weight: inherit;
}
progress {
  flex: 0 1 5em;
  min-width: 1em;
  height: 0.5em;
  overflow: hidden;
  appearance: none;
  background: rgb(255 255 255 / 0.2);
  border: 0;
  border-radius: 1em;
}
progress::-webkit-progress-bar {
  background: transparent;
}
progress::-webkit-progress-value {
  background: #ffd23f;
  border-radius: 1em;
}
progress::-moz-progress-bar {
  background: #ffd23f;
}
.done .state {
  color: #a5f0b4;
}
.state svg {
  flex: none;
  width: 1.2em;
  fill: none;
  stroke: currentColor;
  stroke-width: 3.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.done img {
  opacity: 0.55;
}
</style>
