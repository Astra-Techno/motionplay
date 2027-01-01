<script setup lang="ts">
/** In the place of a list that is being loaded or could not be. */
import { useSite } from '../site';
import type { AccountError } from './api';
import { accountWords, problemIn } from './words';

defineProps<{ failed: AccountError | null }>();
const emit = defineEmits<{ again: [] }>();
const t = useSite().words(accountWords);
</script>

<template>
  <div v-if="failed" role="alert">
    <p class="fault">{{ problemIn(t, failed) }}</p>
    <button class="link quiet-link" type="button" @click="emit('again')">{{ t.again }}</button>
  </div>
  <p v-else class="quiet">{{ t.loading }}</p>
</template>
