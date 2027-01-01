<script setup lang="ts">
/** A player's picture. Its name stands beside it, so it is hidden from screen readers. */
import { computed, useId } from 'vue';
import { DRAWINGS } from './avatars';
import type { Avatar } from './players';

/** Null: the guest. */
const props = defineProps<{ avatar: Avatar | null }>();
const drawing = computed(() => (props.avatar ? DRAWINGS[props.avatar] : null));
const clip = useId();
</script>

<template>
  <svg class="avatar" viewBox="0 0 64 64" aria-hidden="true">
    <clipPath :id="clip"><circle cx="32" cy="32" r="32" /></clipPath>
    <circle cx="32" cy="32" r="32" :fill="drawing?.ground ?? '#4a5480'" />
    <g :clip-path="`url(#${clip})`">
      <template v-if="drawing">
        <path v-for="[d, fill] in drawing.shapes" :key="d" :d="d" :fill="fill" />
      </template>
      <template v-else>
        <circle cx="32" cy="25" r="11" fill="#dfe7f5" />
        <path d="M10 62C10 46 20 40 32 40S54 46 54 62z" fill="#dfe7f5" />
      </template>
    </g>
  </svg>
</template>

<style scoped>
.avatar {
  display: block;
  flex: none;
  width: 1em;
  height: 1em;
}
</style>
