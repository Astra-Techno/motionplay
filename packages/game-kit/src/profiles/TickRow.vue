<script setup lang="ts" generic="T extends string">
/** One setting with several answers at once: each is on or off by itself. */
defineProps<{
  label: string;
  options: readonly { readonly value: T; readonly label: string }[];
  on: readonly T[];
  testid?: string;
}>();
const emit = defineEmits<{ tick: [value: T] }>();
</script>

<template>
  <div class="tick-row" :data-testid="testid">
    <span class="name" aria-hidden="true">{{ label }}</span>
    <div class="ticks" data-row role="group" :aria-label="label">
      <button
        v-for="o in options"
        :key="o.value"
        type="button"
        :aria-pressed="on.includes(o.value)"
        :data-testid="testid && `${testid}-${o.value}`"
        @click="emit('tick', o.value)"
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="8.5" />
          <path v-if="on.includes(o.value)" d="M5.8 10.4l3 3 5.6-6.6" />
        </svg>
        {{ o.label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.tick-row {
  display: grid;
  grid-template-columns: var(--line-columns, minmax(8rem, 0.62fr) 1fr);
  align-items: center;
  gap: 0.25rem 1rem;
}
.name {
  font-weight: 700;
}
.ticks {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}
button {
  display: inline-flex;
  gap: 0.45em;
  align-items: center;
  padding: 0.35em 0.95em 0.3em 0.6em;
  font: inherit;
  font-weight: 700;
  color: var(--ink);
  cursor: pointer;
  background: rgb(255 255 255 / 0.12);
  border: 0;
  border-radius: 999px;
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 3px;
}
button svg {
  flex: none;
  width: 1.15em;
  height: 1.15em;
  fill: none;
  stroke: currentcolor;
  stroke-width: 1.8;
}
button path {
  stroke-width: 2.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
button[aria-pressed='true'] {
  color: #1c0b3d;
  background: #ffd23f;
}
button:focus-visible {
  outline-color: #fff;
}
</style>
