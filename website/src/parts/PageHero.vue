<script setup lang="ts">
/**
 * The first screen of an inner page: the title large on the dark page, the picture or film beneath
 * across the whole width. Buttons go into the slot.
 */
import { hasPicture, type Picture } from '../media';
import FilmView from './FilmView.vue';
import PicView from './PicView.vue';

defineProps<{
  title: string;
  lead?: string;
  /** A picture by name, a concept picture unless `real`. */
  image?: string;
  real?: boolean;
  film?: string;
  poster?: Picture;
  alt?: string;
  /** What the film is made of, under it. */
  note?: string;
  /** The film has to be seen whole: its own shape instead of the wide cut. */
  shape?: string;
}>();
</script>

<template>
  <section class="sec first hero" :class="{ bare: !(image && hasPicture(image)) && !poster }">
    <div class="wrap cols">
      <h1 class="c8">{{ title }}</h1>
      <div v-if="lead || $slots.default" class="end4 stack side">
        <p v-if="lead" class="lead">{{ lead }}</p>
        <slot />
      </div>
    </div>
    <div v-if="(image && hasPicture(image)) || poster" class="shown" :class="{ cut: !shape }">
      <FilmView
        v-if="film || poster"
        :src="film"
        :poster="poster"
        :alt="alt ?? ''"
        :shape="shape ?? '21 / 9'"
        first
      />
      <PicView v-else :name="image!" :alt="alt ?? ''" :concept="!real" shape="21 / 9" first />
    </div>
    <p v-if="note" class="wrap small made">{{ note }}</p>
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
.made {
  max-width: none;
  padding-block: 18px 28px;
}
.shown :deep(figcaption) {
  padding-inline: var(--gap);
}
@media (max-width: 760px) {
  .cut :deep(:is(.film, img)) {
    aspect-ratio: 4 / 3 !important;
  }
}
</style>
