<script setup lang="ts">
/**
 * A picture by its name in media/. While it is missing, the cover of an experience stands there.
 * `concept`: says beside it that this is no photo of a real installation.
 */
import { computed } from 'vue';
import { posterOf, type ExperienceId } from '../experiences';
import { picture } from '../media';
import { useSite } from '../site';

const props = withDefaults(
  defineProps<{
    name: string;
    alt: string;
    instead?: ExperienceId;
    concept?: boolean;
    /** Width of the large file. */
    wide?: number;
    sizes?: string;
    /** Width / height it is shown in. */
    shape?: string;
    /** On the first screen: loaded at once. */
    first?: boolean;
  }>(),
  { instead: undefined, wide: 2000, sizes: '100vw', shape: '16 / 10' },
);
const { ui } = useSite();
const own = computed(() => picture(props.name, props.wide));
const shown = computed(() => own.value ?? (props.instead ? posterOf(props.instead) : undefined));
</script>

<template>
  <figure v-if="shown">
    <img
      :src="shown.src"
      :srcset="shown.set"
      :sizes="sizes"
      :alt="alt"
      :loading="first ? 'eager' : 'lazy'"
      :fetchpriority="first ? 'high' : undefined"
      decoding="async"
      :style="{ aspectRatio: shape }"
    />
    <figcaption v-if="concept && own">{{ ui.concept }}</figcaption>
  </figure>
</template>

<style scoped>
img {
  width: 100%;
  height: auto;
  object-fit: cover;
  background: var(--deep);
}
figcaption {
  padding-top: 10px;
  color: var(--mute);
  font-size: 14px;
  line-height: 1.4;
}
</style>
