<script setup lang="ts">
/**
 * Today's challenges for the launcher, and the way to the goals. One row for the remote. Nothing is
 * here in a hall, or when the goals are switched off. Load it with `defineAsyncComponent`.
 */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useAppInfo } from '../game/registry';
import type { GameEntry } from '../game/types';
import { goalsHere } from './live';
import OfferCard from './OfferCard.vue';
import { useGoals } from './useGoals';
import { g } from './words';

/** Only the games that are offered here; without it all games of the app. */
const props = defineProps<{ games?: readonly GameEntry[] }>();
const all = useAppInfo().games;
const { today } = useGoals(() => props.games ?? all);
const shown = computed(() => goalsHere() && today.value.length > 0);
</script>

<template>
  <section v-if="shown" class="home-today" data-testid="home-today" :aria-label="g('today')">
    <h3>{{ g('studioToday') }}</h3>
    <div class="cards" data-row>
      <OfferCard v-for="c in today" :key="c.offer.key" :card="c" />
      <RouterLink class="more" to="/progress" data-testid="goals-link">{{ g('title') }}</RouterLink>
    </div>
  </section>
</template>

<style scoped>
.home-today {
  font-size: clamp(0.8rem, 1.05vw, 1.4rem);
}
h3 {
  margin: 0 0 0.4em;
  font: 800 1em / 1.1 var(--text);
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(13em, 1fr));
  gap: 0.7em;
}
.more {
  display: grid;
  place-items: center;
  padding: 0.6em 1em;
  font-weight: 800;
  color: var(--ink);
  text-decoration: none;
  background: rgb(8 6 32 / 0.62);
  border-radius: clamp(0.7rem, 1.1vw, 1.4rem);
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 3px;
}
.more:focus-visible {
  outline-color: #fff;
}
</style>
