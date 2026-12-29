<script setup lang="ts" generic="T extends string | number | boolean">
/** One question of the settings with its answers side by side. */
defineProps<{
  name: string;
  value: T;
  answers: readonly (readonly [value: T, label: string])[];
  line?: string;
  testid?: string;
}>();
defineEmits<{ pick: [value: T] }>();
</script>
<template>
  <div class="choice">
    <span class="name">
      {{ name }}<small v-if="line" class="pw-small">{{ line }}</small>
    </span>
    <div class="answers" role="radiogroup" :aria-label="name" data-row>
      <button
        v-for="[v, label] in answers"
        :key="String(v)"
        type="button"
        role="radio"
        class="pw-btn"
        data-hand
        :data-row-here="v === value || undefined"
        :aria-checked="v === value"
        :data-testid="testid && `${testid}-${v}`"
        @click="$emit('pick', v)"
      >
        {{ label }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.choice {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: calc(var(--u) * 0.5) calc(var(--u) * 1.4);
  min-height: calc(var(--u) * 3.6);
  border-bottom: 1px solid var(--faint);
}
.choice:last-child {
  border-bottom: 0;
}
.name {
  font-weight: 550;
}
.name small {
  display: block;
  font-weight: 450;
}
.answers {
  display: flex;
  flex-wrap: wrap;
  gap: calc(var(--u) * 0.4);
}
.pw .answers .pw-btn {
  min-height: calc(var(--u) * 2.6);
  padding: 0.3em 1.1em;
}
@media (orientation: portrait) {
  .choice {
    grid-template-columns: 1fr;
    padding: calc(var(--u) * 0.6) 0;
  }
}
</style>
