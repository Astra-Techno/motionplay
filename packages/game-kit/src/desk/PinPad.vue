<script setup lang="ts">
/** Digits for a remote, a finger or the keyboard. Shows only how many there are. */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { PIN_MAX, PIN_MIN } from '../venue/access';
import { w } from './words';

const props = defineProps<{ label: string; button: string; disabled?: boolean }>();
const emit = defineEmits<{ pin: [pin: string] }>();
const pin = ref('');
const KEYS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];
function add(d: string): void {
  if (!props.disabled && pin.value.length < PIN_MAX) pin.value += d;
}
function done(): void {
  if (props.disabled || pin.value.length < PIN_MIN) return;
  const was = pin.value;
  pin.value = '';
  emit('pin', was);
}
function onKey(e: KeyboardEvent): void {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
  if (/^\d$/.test(e.key)) add(e.key);
  else if (e.key === 'Backspace') pin.value = pin.value.slice(0, -1);
  else if (e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) done();
  else return;
  e.preventDefault();
}
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <div class="pin-pad" role="group" :aria-label="label" data-testid="pin-pad">
    <p class="label">{{ label }}</p>
    <p class="dots" aria-live="polite" :aria-label="w('{n} digits', { n: pin.length })">
      <i v-for="n in Math.max(PIN_MIN, pin.length)" :key="n" :class="{ on: n <= pin.length }"></i>
    </p>
    <div v-for="(row, r) in KEYS" :key="r" class="keys" data-row>
      <button
        v-for="d in row"
        :key="d"
        type="button"
        :data-primary="d === '5' ? '' : undefined"
        :disabled="disabled"
        @click="add(d)"
      >
        {{ d }}
      </button>
    </div>
    <div class="keys" data-row>
      <button
        type="button"
        :aria-label="w('Delete the last digit')"
        @click="pin = pin.slice(0, -1)"
      >
        ⌫
      </button>
      <button type="button" :disabled="disabled" @click="add('0')">0</button>
      <button
        type="button"
        class="main"
        data-testid="pin-ok"
        :aria-disabled="disabled || pin.length < PIN_MIN"
        @click="done"
      >
        {{ button }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.pin-pad {
  display: grid;
  gap: 0.5rem;
  width: min(100%, 20rem);
}
.pin-pad p {
  margin: 0;
  text-align: center;
}
.dots {
  display: flex;
  justify-content: center;
  gap: 0.6rem;
  padding: 0.5rem;
}
.dots i {
  width: 0.9rem;
  height: 0.9rem;
  border: 2px solid currentcolor;
  border-radius: 50%;
}
.dots i.on {
  background: currentcolor;
}
.keys {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
}
.keys button {
  padding-inline: 0.2rem;
  font-size: 1.3em;
}
.keys .main {
  font-size: 1em;
}
</style>
