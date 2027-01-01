<script setup lang="ts">
/** Today, a day before, this month, a month before. */
import { computed } from 'vue';
import { isNow, step, type Period } from './period';
import { useDesk } from './useDesk';
import { dateOf, w } from './words';

const model = defineModel<Period>({ required: true });
const { now } = useDesk();
const title = computed(() => {
  const { kind, at } = model.value;
  if (kind === 'month')
    return new Date(at).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  return isNow(model.value, now.value) ? w('Today, {date}', { date: dateOf(at) }) : dateOf(at);
});
const last = computed(() => isNow(model.value, now.value));
</script>

<template>
  <div class="period" data-testid="period">
    <h2>{{ title }}</h2>
    <div class="chips" data-row role="group" :aria-label="w('Time')">
      <button
        type="button"
        :aria-pressed="model.kind === 'day' && last"
        data-testid="period-day"
        @click="model = { kind: 'day', at: now }"
      >
        {{ w('Today') }}
      </button>
      <button
        type="button"
        :aria-pressed="model.kind === 'month' && last"
        data-testid="period-month"
        @click="model = { kind: 'month', at: now }"
      >
        {{ w('This month') }}
      </button>
      <button type="button" data-testid="period-back" @click="model = step(model, -1, now)">
        {{ w('‹ Before') }}
      </button>
      <button type="button" :disabled="last" @click="model = step(model, 1, now)">
        {{ w('After ›') }}
      </button>
    </div>
  </div>
</template>
