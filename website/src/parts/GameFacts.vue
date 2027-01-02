<script setup lang="ts">
/** What somebody has to know before they install and play one game; the words are in content/game-facts.ts. */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { factRows, factWords } from '../content/game-facts';
import type { ExperienceId } from '../experiences';
import { useSite } from '../site';
import SpecList from './SpecList.vue';

const props = defineProps<{ id: ExperienceId }>();
const { to, words, lang } = useSite();
const t = words(factWords);
const rows = computed(() => factRows(props.id, lang.value));
const ways = ['hardware', 'safety', 'privacy'] as const;
const paths = { hardware: '/hardware/', safety: '/safety/', privacy: '/camera-privacy/' } as const;
</script>

<template>
  <section class="sec on-white" data-testid="game-facts">
    <div class="wrap cols">
      <div class="c4 stack">
        <h2 v-reveal>{{ t.title }}</h2>
        <p class="quiet">{{ t.lead }}</p>
        <RouterLink class="btn" :to="to('/download/')">{{ t.play }}</RouterLink>
        <ul>
          <li v-for="w in ways" :key="w">
            <RouterLink class="link" :to="to(paths[w])">{{ t[w] }}</RouterLink>
          </li>
        </ul>
      </div>
      <SpecList class="end7" :rows="rows" />
    </div>
  </section>
</template>

<style scoped>
ul {
  display: grid;
  gap: 14px;
  margin-top: 10px;
}
</style>
