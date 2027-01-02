<script setup lang="ts">
/** In the menu, after a game: five answers and "Maybe later". Never over a game, never twice a week. */
import { computed, nextTick, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { noteUse } from '../store/uses';
import { remote } from '../store/remote';
import type { Here } from '../account/main';
import type { Lang } from '../account/account';
import { nothingFocused } from '../composables/remoteFocus';
import { f } from './words';

const props = defineProps<{ here: Here; lang: Lang }>();
const game = ref(
  props.here.prompt.due({ days: remote.feedbackDays, rounds: remote.feedbackRounds }),
);
const shown = ref<'ask' | 'thanks' | 'gone'>(game.value ? 'ask' : 'gone');
const child = computed(() => props.here.account.childPlays());
function focusOn(): void {
  void nextTick(() => {
    if (nothingFocused())
      document.querySelector<HTMLElement>('[data-primary]')?.focus({ preventScroll: true });
  });
}
function rate(stars: number): void {
  props.here.prompt.asked();
  noteUse('feedback_asked', { answer: 'given' });
  void props.here.box.send({
    kind: 'rating',
    rating: stars,
    game: game.value ?? '',
    ...(child.value ? { child: true } : {}),
  });
  shown.value = 'thanks';
  focusOn();
}
function later(): void {
  props.here.prompt.asked();
  noteUse('feedback_asked', { answer: 'later' });
  shown.value = 'gone';
  focusOn();
}
</script>

<template>
  <div v-if="shown === 'ask'" class="wow" :lang="lang" data-testid="wow-card" role="status">
    <p>
      <strong>{{ f('ask', lang) }}</strong> <span>{{ f('askMore', lang) }}</span>
    </p>
    <div class="answers">
      <button
        v-for="n in [1, 2, 3, 4, 5] as const"
        :key="n"
        type="button"
        :class="{ best: n === 5 }"
        :data-testid="`wow-${n}`"
        @click="rate(n)"
      >
        {{ f(`r${n}`, lang) }}
      </button>
      <button type="button" class="quiet" data-testid="wow-later" @click="later">
        {{ f('later', lang) }}
      </button>
    </div>
  </div>
  <div
    v-else-if="shown === 'thanks'"
    class="wow"
    :lang="lang"
    data-testid="wow-thanks"
    role="status"
  >
    <p>
      <strong>{{ f('thanks', lang) }}</strong>
    </p>
    <div v-if="!child" class="answers">
      <RouterLink to="/feedback" data-testid="wow-more">{{ f('more', lang) }}</RouterLink>
    </div>
  </div>
</template>

<style scoped>
.wow {
  display: flex;
  flex: 1 0 100%;
  flex-wrap: wrap;
  gap: 0.4rem 1.2rem;
  align-items: center;
  justify-content: space-between;
  padding: 0.5em 0.6em 0.45em 1.1em;
  font-size: clamp(0.85rem, 1.1vw, 1.4rem);
  line-height: 1.3;
  color: #fafaf7;
  background: #172033;
  border-radius: 1em;
}
p {
  margin: 0;
}
strong {
  color: #ffe7a3;
}
.answers {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5em;
}
.answers button,
.answers a {
  min-width: 4.4em;
  padding: 0.35em 0.9em 0.3em;
  font: inherit;
  font-weight: 700;
  color: #fafaf7;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
  background: #33415f;
  border: 0;
  border-radius: 999px;
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 2px;
}
.answers .best {
  color: #172033;
  background: #ffe7a3;
}
.answers .quiet {
  background: transparent;
  box-shadow: inset 0 0 0 2px rgb(250 250 247 / 0.45);
}
.answers button:focus-visible,
.answers a:focus-visible {
  outline-color: #fff;
}
@media (orientation: landscape) and (max-height: 32rem) {
  .wow {
    padding-block: 0.25em 0.2em;
    font-size: 0.78rem;
  }
}
</style>
