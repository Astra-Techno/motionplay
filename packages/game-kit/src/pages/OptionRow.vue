<script setup lang="ts" generic="T extends string | number | boolean">
/** One setting: its name, its choices side by side, and what the choice means. */
import { useId } from 'vue';

defineProps<{
  label: string;
  options: readonly { readonly value: T; readonly label: string; readonly testid?: string }[];
  note?: string;
  testid?: string;
}>();
const model = defineModel<T>({ required: true });
const id = useId();
</script>

<template>
  <div class="option-row" :data-testid="testid">
    <span class="option-name" aria-hidden="true">{{ label }}</span>
    <div
      class="options"
      data-row
      role="group"
      :aria-label="label"
      :aria-describedby="note ? id : undefined"
    >
      <button
        v-for="o in options"
        :key="String(o.value)"
        type="button"
        :aria-pressed="model === o.value"
        :data-row-here="model === o.value ? '' : undefined"
        :data-testid="o.testid"
        @click="model = o.value"
      >
        {{ o.label }}
      </button>
    </div>
    <p v-if="note" :id="id" class="option-note" :data-testid="testid && `${testid}-note`">
      {{ note }}
    </p>
  </div>
</template>

<style scoped>
.option-row {
  display: grid;
  grid-template-columns: var(--line-columns, minmax(8rem, 0.62fr) 1fr);
  align-items: center;
  gap: 0.25rem 1rem;
}
.option-name {
  font-weight: 700;
}
.options {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}
button {
  padding: 0.35em 0.95em 0.3em;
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
button[aria-pressed='true'] {
  color: #1c0b3d;
  background: #ffd23f;
}
button:focus-visible {
  outline-color: #fff;
}
.option-note {
  grid-column: var(--note-column, 2);
  margin: 0;
  font-size: max(0.82em, 2.6vmin);
  line-height: 1.3;
  opacity: 0.85;
}
</style>
