<script setup lang="ts">
/** The end of a game page: the questions that only this game raises, and three other games. */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { factWords, gameFacts, related } from '../content/game-facts';
import { experiencePath, type ExperienceId } from '../experiences';
import { useSite } from '../site';
import FaqList from './FaqList.vue';

const props = defineProps<{ id: ExperienceId }>();
const { ui, to, words } = useSite();
const t = words(factWords);
const all = words(gameFacts);
const title = computed(() =>
  t.value.questions.replace('{name}', ui.value.experience[props.id].name),
);
</script>

<template>
  <div>
    <FaqList :title="title" :list="all[id].faq" />
    <!-- Words only: the pictures of the others stand on the overview. -->
    <nav class="sec more" :aria-label="t.related">
      <div class="wrap">
        <div class="row">
          <h2>{{ t.related }}</h2>
          <RouterLink class="link" :to="to('/experiences/')">{{ t.all }}</RouterLink>
        </div>
        <ul>
          <li v-for="o in related[id]" :key="o">
            <RouterLink :to="to(experiencePath(o))">
              <b>{{ ui.experience[o].name }}</b>
              <span>{{ ui.experience[o].line }}</span>
            </RouterLink>
          </li>
        </ul>
      </div>
    </nav>
  </div>
</template>

<style scoped>
.more {
  padding-block: clamp(48px, 5vw, 88px);
}
.row {
  justify-content: space-between;
  align-items: baseline;
}
h2 {
  font-size: clamp(26px, 2.4vw, 38px);
}
:lang(ta) h2 {
  font-size: clamp(22px, 1.9vw, 30px);
}
ul {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 clamp(20px, 3vw, 56px);
  margin-top: clamp(22px, 2.4vw, 40px);
}
li a {
  display: grid;
  gap: 6px;
  height: 100%;
  align-content: start;
  padding-block: 20px;
  border-top: 1px solid var(--line);
  text-decoration: none;
}
li a:hover {
  border-top-color: var(--sky);
}
b {
  font: 600 clamp(22px, 2vw, 32px) / 1.2 var(--head);
  letter-spacing: -0.02em;
}
a:hover b {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-decoration-thickness: 3px;
  text-underline-offset: 8px;
}
span {
  color: var(--mute);
}
@media (max-width: 760px) {
  ul {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
