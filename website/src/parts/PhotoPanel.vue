<script setup lang="ts">
/**
 * A picture that is a way on: the name and one sentence stand on its foot, the whole panel is the
 * link. For places that lead somewhere (industries, business models, setups), three to six in
 * `.tiles`. "Concept picture" stands once under the group, not in every panel.
 */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { picture } from '../media';

const props = withDefaults(
  defineProps<{
    /** By its name in media/. */
    image: string;
    alt: string;
    title: string;
    text?: string;
    /** Finished address: `to('/solutions/schools/')`. */
    to: string;
    /** What the link says, with the arrow. */
    go: string;
    /** Width / height. On a phone never taller than 4 / 3. */
    shape?: string;
    sizes?: string;
    /** Which part of the picture must stay, as in `object-position`. */
    keep?: string;
  }>(),
  {
    text: undefined,
    shape: '4 / 5',
    sizes: '(min-width: 1100px) 33vw, (min-width: 620px) 50vw, 100vw',
    keep: '50% 50%',
  },
);
const shown = computed(() => picture(props.image));
</script>

<template>
  <RouterLink class="photo" :to="to" :style="{ '--shape': shape }">
    <img
      v-if="shown"
      :src="shown.src"
      :srcset="shown.set"
      :sizes="sizes"
      :alt="alt"
      loading="lazy"
      decoding="async"
      :style="{ objectPosition: keep }"
    />
    <span class="says">
      <h3>{{ title }}</h3>
      <span v-if="text" class="text">{{ text }}</span>
      <span class="go">{{ go }}</span>
    </span>
  </RouterLink>
</template>

<style scoped>
.photo {
  position: relative;
  display: grid;
  align-items: end;
  aspect-ratio: var(--shape);
  overflow: hidden;
  background: var(--ink);
  color: var(--white);
  text-decoration: none;
}
.photo > * {
  grid-area: 1 / 1;
}
img {
  position: absolute;
  inset: 0 0 auto;
  width: 100%;
  height: 84%;
  object-fit: cover;
  transform-origin: 50% 40%;
  transition: transform 0.9s cubic-bezier(0.2, 0.7, 0.2, 1);
}
.photo:hover img {
  transform: scale(1.035);
}
.photo::after {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    0deg,
    var(--ink) 17%,
    rgb(23 32 51 / 78%) 30%,
    rgb(23 32 51 / 10%) 56%,
    transparent
  );
  content: '';
}
.says {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 10px;
  justify-items: start;
  padding: clamp(18px, 1.7vw, 30px);
}
h3 {
  font-size: clamp(24px, 2.1vw, 34px);
}
.text {
  max-width: 34ch;
  color: #dbe3ee;
  font-size: 16px;
  line-height: 1.45;
}
.says .go {
  margin-top: 6px;
}
@media (max-width: 620px) {
  .photo {
    aspect-ratio: 4 / 3;
  }
  /* The words reach higher up the lower panel. */
  .photo::after {
    background: linear-gradient(
      0deg,
      var(--ink) 22%,
      rgb(23 32 51 / 88%) 44%,
      rgb(23 32 51 / 62%) 60%,
      transparent 84%
    );
  }
}
</style>
