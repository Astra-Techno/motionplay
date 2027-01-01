<script setup lang="ts">
/** A question before something that can't be taken back. The safe answer comes first. */
import { t, type WordKey } from '../words';
defineProps<{
  title: WordKey;
  line?: WordKey;
  answers: readonly { id: string; label: WordKey; safe?: boolean; run: () => void }[];
}>();
</script>
<template>
  <div
    class="pw-ask"
    role="alertdialog"
    data-remote-only
    :aria-label="t(title)"
    data-testid="pw-ask"
  >
    <div class="pw-glass">
      <h2>{{ t(title) }}</h2>
      <p v-if="line">{{ t(line) }}</p>
      <div class="pw-row" data-row>
        <button
          v-for="a in answers"
          :key="a.id"
          type="button"
          class="pw-btn"
          :class="{ gold: a.safe }"
          :data-hand="a.safe ? '' : 'slow'"
          :data-primary="a.safe || undefined"
          :data-testid="`pw-${a.id}`"
          @click="a.run"
        >
          {{ t(a.label) }}
        </button>
      </div>
    </div>
  </div>
</template>
