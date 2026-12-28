<script setup lang="ts">
/**
 * What the player does, one after the other: drawn bodies side by side on one floor line, the words
 * beneath. On a phone each one stands beside its words.
 */
import { named } from '../settings';
import PoseFigure from './PoseFigure.vue';
import type { PoseName } from './poses';

defineProps<{
  steps: readonly { readonly name: string; readonly text: string }[];
  poses: readonly PoseName[];
}>();
</script>

<template>
  <ol :style="{ '--n': steps.length }">
    <li v-for="(s, i) in steps" :key="s.name">
      <div class="floor"><PoseFigure :pose="poses[i]!" /></div>
      <h3>{{ named(s.name) }}</h3>
      <p class="quiet">{{ named(s.text) }}</p>
    </li>
  </ol>
</template>

<style scoped>
ol {
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
}
li {
  display: grid;
  grid-template-rows: subgrid;
  grid-row: span 3;
  row-gap: 0;
  padding-right: clamp(16px, 2.2vw, 40px);
}
/* The floor runs through under all of them. */
.floor {
  margin-right: calc(-1 * clamp(16px, 2.2vw, 40px));
  padding-right: clamp(16px, 2.2vw, 40px);
  border-bottom: 1px solid var(--line);
}
.floor :deep(svg) {
  max-width: 250px;
}
h3 {
  margin-top: 26px;
}
p {
  margin-top: 8px;
}
@media (max-width: 900px) {
  ol {
    grid-template-columns: minmax(0, 1fr);
  }
  li {
    grid-template-rows: auto 1fr;
    grid-template-columns: 124px minmax(0, 1fr);
    grid-row: auto;
    column-gap: clamp(18px, 5vw, 48px);
    padding: 22px 0;
    border-top: 1px solid var(--line);
  }
  li:last-child {
    border-bottom: 1px solid var(--line);
  }
  .floor {
    grid-row: span 2;
    margin: 0;
    padding: 0;
    border: 0;
  }
  h3 {
    align-self: end;
    margin-top: 0;
  }
}
</style>
