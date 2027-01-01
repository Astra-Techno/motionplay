<script setup lang="ts">
/**
 * Six boxes that are one field: a code can be typed, pasted or filled in by the phone. On a TV the
 * digits stand on the screen, three in a row, for the arrows and OK of a remote.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { DIGITS, digitsOf } from './signIn';

const props = defineProps<{
  code: string;
  /** For a screen reader. */
  label: string;
  /** Number pad on the screen. */
  pad: boolean;
  /** The code is on its way to the server. */
  waiting: boolean;
  wrong: boolean;
  deleteLabel: string;
}>();
const emit = defineEmits<{ code: [text: string] }>();

const field = ref<HTMLInputElement | null>(null);
const boxes = computed(() => Array.from({ length: DIGITS }, (_, i) => props.code[i] ?? ''));
const PAD = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['', '0', '<'],
] as const;

function put(text: string): void {
  const next = digitsOf(text);
  // The field shows what counts, also after letters were typed.
  if (field.value) field.value.value = next;
  emit('code', next);
}
const onInput = (e: Event): void => put((e.target as HTMLInputElement).value);
function press(key: string): void {
  if (props.waiting) return;
  put(key === '<' ? props.code.slice(0, -1) : props.code + key);
}
/** The number keys of a remote or a keyboard, wherever the ring is. */
function onKey(e: KeyboardEvent): void {
  if (e.ctrlKey || e.metaKey || e.altKey || document.activeElement === field.value) return;
  if (/^\d$/.test(e.key)) press(e.key);
  else if (e.key === 'Backspace') press('<');
  else return;
  e.preventDefault();
}
onMounted(() => {
  window.addEventListener('keydown', onKey);
  if (!props.pad) field.value?.focus({ preventScroll: true });
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <div class="entry" :class="{ wrong, waiting }">
    <div class="boxes" :data-row="pad ? undefined : ''">
      <span
        v-for="(digit, i) in boxes"
        :key="i"
        class="box"
        :class="{ next: i === code.length }"
        aria-hidden="true"
        >{{ digit }}</span
      >
      <input
        v-if="!pad"
        ref="field"
        data-primary
        type="text"
        inputmode="numeric"
        autocomplete="one-time-code"
        pattern="[0-9]*"
        enterkeyhint="done"
        :value="code"
        :aria-label="label"
        :aria-invalid="wrong"
        :readonly="waiting"
        data-testid="code-field"
        @input="onInput"
      />
      <output v-else class="spoken" :aria-label="label">{{ code.split('').join(' ') }}</output>
    </div>
    <div v-if="pad" class="pad" data-testid="number-pad">
      <div v-for="row in PAD" :key="row[1]" class="pad-row" data-row>
        <template v-for="key in row" :key="key">
          <span v-if="key === ''"></span>
          <button
            v-else
            type="button"
            :aria-label="key === '<' ? deleteLabel : undefined"
            :data-primary="key === '5' ? '' : undefined"
            :data-row-here="key === '0' ? '' : undefined"
            :data-testid="`pad-${key === '<' ? 'delete' : key}`"
            @click="press(key)"
          >
            {{ key === '<' ? '⌫' : key }}
          </button>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.entry {
  display: flex;
  flex-wrap: wrap;
  gap: 1.2rem 2.4rem;
  align-items: center;
  width: 100%;
}
.boxes {
  position: relative;
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.35em;
  width: min(100%, var(--code-width, 10.5em));
  font: 800 1.9em / 1 var(--display);
}
.box {
  display: grid;
  place-items: center;
  aspect-ratio: 4 / 5;
  background: rgb(255 255 255 / 0.12);
  border: 3px solid transparent;
  border-radius: 0.3em;
}
.box.next {
  border-color: #ffd23f;
}
.wrong .box {
  border-color: #ff9aa6;
}
.waiting .box {
  opacity: 0.6;
}
/* The real field lies over the boxes; only its text is not seen. */
input {
  position: absolute;
  inset: 0;
  width: 100%;
  padding: 0;
  font: inherit;
  font-size: max(16px, 1em); /* an iPhone zooms into smaller ones */
  color: transparent;
  caret-color: transparent;
  background: transparent;
  border: 0;
  border-radius: 0.3em;
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 5px;
}
input::selection {
  background: transparent;
}
input:focus-visible {
  outline-color: #fff;
}
.spoken {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.pad {
  display: grid;
  gap: 0.5rem;
}
.pad-row {
  display: grid;
  grid-template-columns: repeat(3, 3.2em);
  gap: 0.5rem;
}
.pad button {
  padding: 0.3em 0 0.24em;
  font: 800 1.25em / 1.2 var(--display);
  color: var(--ink);
  cursor: pointer;
  background: rgb(255 255 255 / 0.14);
  border: 0;
  border-radius: 0.5em;
  outline: calc(var(--ring, 3px) + 1px) solid transparent;
  outline-offset: 3px;
}
.pad button:focus-visible {
  color: #1c0b3d;
  background: #ffd23f;
  outline-color: #fff;
}
</style>
