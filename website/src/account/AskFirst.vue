<script setup lang="ts">
/** A button that asks once more, in the same place, before it does something that hurts. */
import { nextTick, ref } from 'vue';
import { useSite } from '../site';
import { accountWords } from './words';

const props = defineProps<{ name: string; question: string; yes: string; busy?: boolean }>();
const emit = defineEmits<{ yes: [] }>();
const t = useSite().words(accountWords);
const open = ref(false);
const button = ref<HTMLElement | null>(null);
const asks = ref<HTMLElement | null>(null);

async function ask() {
  if (props.busy) return;
  open.value = true;
  await nextTick();
  asks.value?.focus();
}
async function back() {
  open.value = false;
  await nextTick();
  button.value?.focus();
}
/** First back to the button: if its line goes away, whoever removes it says where to go on. */
async function go() {
  await back();
  emit('yes');
}
</script>

<template>
  <button
    v-if="!open"
    ref="button"
    class="link quiet-link"
    type="button"
    :aria-disabled="busy"
    :aria-label="name"
    @click="ask"
  >
    <slot>{{ name }}</slot>
  </button>
  <div v-else class="ask" role="group" :aria-label="question" @keydown.esc.stop="back">
    <p ref="asks" tabindex="-1">{{ question }}</p>
    <div class="ways">
      <button class="btn danger" type="button" @click="go">{{ yes }}</button>
      <button class="link quiet-link" type="button" @click="back">{{ t.cancel }}</button>
    </div>
  </div>
</template>

<style scoped>
.ask {
  display: grid;
  gap: 12px;
  width: 100%;
  padding: 14px 16px;
  border-left: 4px solid var(--bad);
}
.ask p {
  font-weight: 500;
}
.ask .btn {
  width: auto;
  min-height: 44px;
  padding-block: 10px;
}
</style>
