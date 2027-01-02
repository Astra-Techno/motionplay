<script setup lang="ts">
/**
 * Today's challenges for the launcher, and the way to the goals. One row for the remote. Nothing is
 * here in a hall, or when the goals are switched off. Load it with `defineAsyncComponent`.
 */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useAppInfo } from '../game/registry';
import type { GameEntry } from '../game/types';
import { useHomeGreeting } from '../companion/homeGreeting';
import { voiceSettings } from '../voice/settings';
import { goalsHere } from './live';
import OfferCard from './OfferCard.vue';
import { useGoals } from './useGoals';
import { g } from './words';

/** Only the games that are offered here; without it all games of the app. */
const props = defineProps<{ games?: readonly GameEntry[] }>();
const all = useAppInfo().games;
const { today } = useGoals(() => props.games ?? all);
/** Moti's word of welcome stands beside the heading for a moment. */
const moti = useHomeGreeting();
const shown = computed(() => goalsHere() && today.value.length > 0);
</script>

<template>
  <section
    v-if="shown || moti"
    class="home-today"
    data-testid="home-today"
    :aria-label="g('today')"
  >
    <header>
      <h3 v-if="shown">{{ g('challenges') }}</h3>
      <p v-if="moti" class="moti" :lang="voiceSettings.language" data-testid="home-moti">
        <b>Moti</b> {{ moti }}
      </p>
    </header>
    <div v-if="shown" class="cards" data-row>
      <OfferCard v-for="c in today" :key="c.offer.key" :card="c" />
      <RouterLink class="more" to="/progress" data-testid="goals-link">{{ g('title') }}</RouterLink>
    </div>
  </section>
</template>

<style scoped>
.home-today {
  font-size: max(0.85rem, min(1.5vw, 2.7vh));
}
header {
  display: flex;
  gap: 0.3em 1.4em;
  align-items: baseline;
  min-height: 1.5em;
  margin-bottom: 0.35em;
}
h3 {
  flex: none;
  margin: 0;
  font: 800 1em / 1.1 var(--text);
}
.moti {
  margin: 0;
  line-height: 1.2;
}
.moti b {
  color: #ffe38a;
}
.cards {
  display: flex;
  gap: 0.7em;
}
.cards > .offer {
  grid-template-columns: 21% 1fr;
  flex: 1 1 0;
}
.more {
  display: grid;
  flex: none;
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
@media (orientation: portrait) {
  header {
    flex-direction: column;
  }
  /* Two by two, the way to the goals last: it has to fit a phone. */
  .cards {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-auto-rows: 1fr;
    gap: 0.45em;
  }
  .cards > .offer {
    grid-template-columns: 24% 1fr;
    min-height: 6em;
  }
}
</style>
