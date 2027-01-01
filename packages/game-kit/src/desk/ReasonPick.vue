<script setup lang="ts">
/** Why: a few ready answers for the remote, or a line of one's own. */
import { w } from './words';

defineProps<{ options: readonly string[]; label?: string }>();
const model = defineModel<string>({ required: true });
</script>

<template>
  <div class="field" role="group" :aria-label="label ?? w('Why')">
    <span class="label">{{ label ?? w('Why') }}</span>
    <div class="chips" data-row>
      <button
        v-for="o in options"
        :key="o"
        type="button"
        :aria-pressed="model === o"
        @click="model = o"
      >
        {{ w(o) }}
      </button>
    </div>
    <div data-row>
      <input
        v-model="model"
        type="text"
        maxlength="80"
        autocomplete="off"
        :placeholder="w('or write it here, without names')"
        data-testid="reason"
      />
    </div>
  </div>
</template>
