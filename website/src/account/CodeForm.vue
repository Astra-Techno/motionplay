<script setup lang="ts">
/**
 * The six digits from the e-mail: typed, pasted or filled in by the phone. Counts down until a new
 * code can be asked for. For signing in and for the deletion, which adds its own tick before the button.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useSite } from '../site';
import { clock, digitsOf, type Challenge } from './api';
import { accountWords, fill } from './words';

const props = defineProps<{
  asked: Challenge;
  /** What is said above the field. */
  sent: string;
  button: string;
  working: string;
  busy: boolean;
  problem: string;
  /** Checks by itself with the sixth digit. Never for something that cannot be undone. */
  byItself?: boolean;
  danger?: boolean;
}>();
const emit = defineEmits<{ code: [code: string]; again: []; change: [] }>();
const t = useSite().words(accountWords);

const code = ref('');
const field = ref<HTMLInputElement | null>(null);
const short = ref(false);
const resent = ref(false);
let tried = '';

const now = ref(0);
const from = ref(0);
let tick: ReturnType<typeof setInterval> | undefined;
const wait = computed(() => props.asked.resendIn - (now.value - from.value) / 1000);
const over = computed(() => now.value - from.value > props.asked.expiresIn * 1000);
const fault = computed(
  () =>
    props.problem ||
    (short.value ? t.value.problem.digits! : over.value ? t.value.problem.code_expired! : ''),
);
/** Read out only when something changes, not with every second. */
const news = computed(() =>
  wait.value > 0 ? (resent.value ? t.value.code.resent : '') : t.value.code.now,
);

function begin() {
  from.value = now.value = Date.now();
}
onMounted(() => {
  begin();
  tick = setInterval(() => (now.value = Date.now()), 500);
  field.value?.focus();
});
onBeforeUnmount(() => clearInterval(tick));
watch(
  () => props.asked,
  async () => {
    begin();
    code.value = tried = '';
    short.value = false;
    resent.value = true;
    await nextTick();
    field.value?.focus();
  },
);
// A wrong code stays to be looked at, and the next key writes over it.
watch(
  () => props.problem,
  async (is) => {
    if (!is) return;
    await nextTick();
    field.value?.focus();
    field.value?.select();
  },
);

function typed() {
  const input = field.value!;
  code.value = digitsOf(input.value);
  if (input.value !== code.value) input.value = code.value;
  short.value = false;
  if (props.byItself && code.value.length === 6 && code.value !== tried) go();
}
function go() {
  if (props.busy) return;
  short.value = code.value.length !== 6;
  if (short.value) return field.value?.focus();
  tried = code.value;
  emit('code', code.value);
}
</script>

<template>
  <form class="form" novalidate data-testid="code-form" @submit.prevent="go">
    <p>{{ sent }}</p>
    <div class="field">
      <label for="account-code">{{ t.code.label }}</label>
      <input
        id="account-code"
        ref="field"
        class="code"
        :value="code"
        name="code"
        inputmode="numeric"
        autocomplete="one-time-code"
        :readonly="busy"
        :aria-invalid="Boolean(fault)"
        :aria-describedby="fault ? 'account-code-fault account-code-note' : 'account-code-note'"
        @input="typed"
      />
      <p v-if="fault" id="account-code-fault" class="fault" role="alert">{{ fault }}</p>
      <p id="account-code-note" class="small">
        {{ fill(t.code.valid, { minutes: Math.round(asked.expiresIn / 60) }) }}
        <template v-if="byItself">{{ t.code.byItself }}</template>
      </p>
    </div>
    <slot />
    <button
      class="btn"
      :class="{ danger }"
      type="submit"
      :aria-disabled="busy"
      data-testid="code-go"
    >
      {{ busy ? working : button }}
    </button>
    <div class="ways">
      <button
        class="link quiet-link"
        type="button"
        :disabled="busy || wait > 0"
        data-testid="code-again"
        @click="emit('again')"
      >
        {{ wait > 0 ? fill(t.code.wait, { time: clock(wait) }) : t.code.again }}
      </button>
      <button class="link quiet-link" type="button" :aria-disabled="busy" @click="emit('change')">
        {{ t.code.change }}
      </button>
    </div>
    <p class="hide" role="status">{{ news }}</p>
  </form>
</template>

<style scoped>
.code {
  max-width: 260px;
  font: 500 28px/1.2 var(--head);
  letter-spacing: 0.24em;
}
.link[disabled] {
  color: var(--mute);
  text-decoration-color: transparent;
  cursor: default;
}
</style>
