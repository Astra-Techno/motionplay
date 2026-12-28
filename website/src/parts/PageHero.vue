<script setup lang="ts">
/**
 * The first screen of an inner page: the title large on the dark page, the picture or film beneath
 * across the whole width. Buttons go into the slot.
 */
import type { ExperienceId } from '../experiences';
import type { Picture } from '../media';
import FilmView from './FilmView.vue';
import PicView from './PicView.vue';

defineProps<{
  title: string;
  lead?: string;
  /** A picture by name, a concept picture unless `real`. */
  image?: string;
  instead?: ExperienceId;
  real?: boolean;
  film?: string;
  poster?: Picture;
  alt?: string;
}>();
</script>

<template>
  <section class="sec first hero" :class="{ bare: !image && !poster }">
    <div class="wrap cols">
      <h1 class="c8">{{ title }}</h1>
      <div v-if="lead || $slots.default" class="end4 stack side">
        <p v-if="lead" class="lead">{{ lead }}</p>
        <slot />
      </div>
    </div>
    <div v-if="image || poster" class="shown">
      <FilmView
        v-if="film || poster"
        :src="film"
        :poster="poster"
        :alt="alt ?? ''"
        shape="21 / 9"
        first
      />
      <PicView
        v-else
        :name="image!"
        :instead="instead"
        :alt="alt ?? ''"
        :concept="!real"
        shape="21 / 9"
        first
      />
    </div>
  </section>
</template>

<style scoped>
.hero {
  padding-bottom: 0;
}
.bare {
  padding-bottom: clamp(40px, 5vw, 80px);
}
.side {
  align-self: end;
}
.shown {
  margin-top: clamp(40px, 5vw, 80px);
}
.shown :deep(figcaption) {
  padding-inline: var(--gap);
}
@media (max-width: 760px) {
  .shown :deep(:is(.film, img)) {
    aspect-ratio: 4 / 3 !important;
  }
}
</style>
