<script setup lang="ts">
/** One experience on an industry page: its film, its name as the way on, and why it fits there. */
import { RouterLink } from 'vue-router';
import { experiencePath, filmOf, posterOf, type ExperienceId } from '../../experiences';
import { useSite } from '../../site';
import FilmView from '../FilmView.vue';

withDefaults(defineProps<{ id: ExperienceId; text: string; sizes?: string; shape?: string }>(), {
  sizes: '(min-width: 900px) 45vw, 100vw',
  shape: '16 / 9',
});
const { ui, to } = useSite();
</script>

<template>
  <article>
    <FilmView
      :src="filmOf(id)"
      :poster="posterOf(id)"
      :alt="ui.experience[id].name"
      :sizes="sizes"
      :shape="shape"
    />
    <div class="says">
      <h3>
        <RouterLink :to="to(experiencePath(id))">{{ ui.experience[id].name }}</RouterLink>
      </h3>
      <p class="quiet">{{ text }}</p>
    </div>
  </article>
</template>

<style scoped>
article {
  display: grid;
  gap: 18px;
  align-content: start;
}
.says {
  display: grid;
  gap: 8px;
}
a {
  text-decoration: none;
}
a:hover {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-underline-offset: 6px;
}
</style>
