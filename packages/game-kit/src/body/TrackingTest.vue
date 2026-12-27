<script setup lang="ts">
/** The tracking test numbers over a game: small, in a corner, and only when asked for. */
defineProps<{ lines: readonly (readonly [string, string])[] }>();
</script>

<template>
  <dl class="tracking-test" data-testid="tracking-test" aria-label="Tracking test numbers">
    <template v-for="[name, value] in lines" :key="name">
      <dt>{{ name }}</dt>
      <dd>{{ value }}</dd>
    </template>
  </dl>
</template>

<style scoped>
.tracking-test {
  position: absolute;
  right: 0.6rem;
  bottom: 0.6rem;
  z-index: 6;
  display: grid;
  grid-template-columns: auto auto;
  gap: 0.1rem 0.8rem;
  margin: 0;
  padding: 0.5rem 0.7rem;
  border-radius: 0.5rem;
  background: rgba(8, 12, 24, 0.82);
  color: #fff;
  font:
    600 clamp(0.62rem, 1.5vmin, 0.95rem) / 1.3 ui-monospace,
    monospace;
  pointer-events: none;
}
dt {
  opacity: 0.75;
}
dd {
  margin: 0;
  text-align: right;
}
</style>
