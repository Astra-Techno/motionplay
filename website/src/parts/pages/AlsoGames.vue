<script setup lang="ts">
/** Further games for a place, by name: beneath the ones that are shown with a film. */
import { RouterLink } from 'vue-router';
import { gameOf, type CatalogueId } from '../../catalogue';
import { frameWords } from '../../content/solution';
import { useSite } from '../../site';

defineProps<{ list: readonly { readonly id: CatalogueId; readonly text: string }[] }>();
const { ui, to, words } = useSite();
const w = words(frameWords);
</script>

<template>
  <div class="also">
    <h3>{{ w.also }}</h3>
    <ul>
      <li v-for="g in list" :key="g.id">
        <RouterLink :to="to(gameOf(g.id).path)">{{ gameOf(g.id).name }}</RouterLink>
        <p class="quiet">{{ g.text }}</p>
      </li>
    </ul>
    <RouterLink class="go" :to="to('/experiences/')">{{ ui.menu.allExperiences }}</RouterLink>
  </div>
</template>

<style scoped>
.also {
  display: grid;
  gap: 20px;
  justify-items: start;
  margin-top: clamp(40px, 4.4vw, 76px);
}
ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr));
  gap: 0 clamp(20px, 3vw, 56px);
  width: 100%;
}
li {
  display: grid;
  gap: 6px;
  align-content: start;
  padding-block: 16px 22px;
  border-top: 1px solid var(--line);
}
li a {
  justify-self: start;
  font: 600 18px/1.35 var(--head);
  text-decoration-color: var(--line);
  text-underline-offset: 5px;
}
li a:hover {
  text-decoration-color: currentcolor;
}
li p {
  font-size: 16px;
  line-height: 1.5;
}
</style>
