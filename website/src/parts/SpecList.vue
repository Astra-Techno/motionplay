<script setup lang="ts">
/** Pairs of a name and what is to be said about it, line by line. */
import { named } from '../settings';
/** Measures stay on one line. */
const whole = (s: string) => named(s).replace(/(\d) x (\d+) (?=\S)/g, '$1\u00a0x\u00a0$2\u00a0');
defineProps<{ rows: readonly (readonly [string, string])[]; narrow?: boolean }>();
</script>

<template>
  <dl :class="{ narrow }">
    <div v-for="[name, text] in rows" :key="name">
      <dt>{{ named(name) }}</dt>
      <dd>{{ whole(text) }}</dd>
    </div>
  </dl>
</template>

<style scoped>
div {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 8fr);
  gap: 6px clamp(16px, 2.4vw, 40px);
  padding-block: 18px;
  border-top: 1px solid var(--line);
}
div:last-child {
  border-bottom: 1px solid var(--line);
}
dt {
  overflow-wrap: anywhere;
  font: 600 18px/1.35 var(--head);
}
dd {
  color: var(--mute);
}
.narrow div {
  grid-template-columns: minmax(0, 1fr);
}
@media (max-width: 620px) {
  div {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
