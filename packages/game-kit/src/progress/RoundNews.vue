<script setup lang="ts">
/** One line after a round, if it brought something: never more than one, and nothing in a hall. */
import { computed } from 'vue';
import { inWords } from '../i18n';
import { oneOf, type News } from './book';
import { goalsHere, roundNews } from './live';
import { g } from './words';

const props = defineProps<{ game: string; finished: boolean }>();
const one = computed<News | null>(() => {
  const now = roundNews.value;
  return props.finished && goalsHere() && now?.game === props.game ? oneOf(now.news) : null;
});
const text = computed(() => {
  const n = one.value;
  switch (n?.kind) {
    case 'best':
      return g('newBest', { n: n.value, unit: inWords(n.unit) });
    case 'achievement':
      return g('newAchievement', { name: inWords(n.name) });
    case 'challenge':
      return g('newChallenge', { name: inWords(n.text) });
    case 'mission':
      return g('newMission', { name: inWords(n.text) });
    case 'step':
      return inWords(n.text);
    default:
      return '';
  }
});
</script>

<template>
  <p v-if="text" class="round-news" role="status" data-testid="round-news" :data-kind="one!.kind">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.5L12 16.9l-5.8 3.3 1.4-6.5L2.7 9.3l6.5-.7z" /></svg
    >{{ text }}
  </p>
</template>

<style scoped>
.round-news {
  position: absolute;
  top: max(2.2vh, env(safe-area-inset-top));
  left: 50%;
  z-index: 6;
  display: flex;
  gap: 0.5em;
  align-items: center;
  max-width: min(64vw, 46rem);
  margin: 0;
  padding: 0.45em 1.1em 0.4em 0.8em;
  font: 800 clamp(0.95rem, 2.9vmin, 2.1rem) / 1.2 var(--text);
  color: #1c0b3d;
  pointer-events: none;
  background: #ffe38a;
  border-radius: 1.4em;
  transform: translateX(-50%);
  animation: news-in 320ms ease-out;
}
svg {
  flex: none;
  width: 1.25em;
  fill: #e58a00;
}
@keyframes news-in {
  from {
    opacity: 0;
    transform: translate(-50%, -0.8em);
  }
}
@media (prefers-reduced-motion: reduce) {
  .round-news {
    animation: none;
  }
}
</style>
