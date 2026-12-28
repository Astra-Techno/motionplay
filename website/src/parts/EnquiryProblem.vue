<script setup lang="ts">
/** Below the button of both forms: what is missing, or why it was not sent. */
import { computed } from 'vue';
import { faults, state } from '../lib/useEnquiry';
import { settings } from '../settings';
import { useSite } from '../site';

const props = defineProps<{
  /** The reference of the enquiry that details are added to: that one is safe. */
  addedTo?: string;
}>();
const { ui } = useSite();
const f = computed(() => ui.value.form);
const words = computed(() => {
  if (state.value === 'write' || state.value === 'sending') return '';
  if (state.value === 'failed') return props.addedTo ? f.value.notAdded : f.value.unavailable;
  return f.value[state.value];
});
</script>

<template>
  <div aria-live="polite">
    <p v-if="Object.keys(faults).length" class="fault">{{ f.check }}</p>
    <div v-else-if="words" class="note" data-testid="enquiry-failed">
      {{ words }}
      <template v-if="settings.contact.email || settings.contact.phone">
        {{ f.instead }}
        {{ [settings.contact.email, settings.contact.phone].filter(Boolean).join(', ') }}
      </template>
    </div>
  </div>
</template>

<style scoped>
.fault {
  color: var(--bad);
  font-size: 15px;
  font-weight: 500;
}
</style>
