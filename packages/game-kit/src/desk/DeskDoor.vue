<script setup lang="ts">
/** In front of the desk: the first owner PIN, the daily PIN, and what to do when it is forgotten. */
import { computed, ref } from 'vue';
import { BRAND } from '../brand';
import { pinProblem, RECOVERY_MS, type PinProblem } from '../venue/access';
import PinPad from './PinPad.vue';
import { useDesk } from './useDesk';
import { clock, dateOf, timeOf, w } from './words';

const emit = defineEmits<{ open: [] }>();
const { access, settings, now } = useDesk();
const WORDS: Readonly<Record<PinProblem, string>> = {
  too_short: 'Please use 4 to 8 digits.',
  too_simple: 'That one is too easy to guess. Please take another.',
  taken: 'Somebody else uses this PIN. Please take another.',
  no_name: 'Please write a name first.',
  not_allowed: 'This is not possible now.',
  not_kept: 'The device could not remember it. Is the storage full or blocked?',
};
const trouble = ref('');
const working = ref(false);
const secure = typeof crypto !== 'undefined' && 'subtle' in crypto;

// ---- A new PIN is asked for twice.
const first = ref('');
const name = ref('');
const padKey = ref(0);
async function newPin(pin: string, keep: (pin: string) => Promise<PinProblem | null>) {
  trouble.value = '';
  const problem = pinProblem(pin);
  if (problem) return void (trouble.value = w(WORDS[problem]));
  if (!first.value) {
    first.value = pin;
    padKey.value++;
    return;
  }
  const same = first.value === pin;
  first.value = '';
  if (!same) return void (trouble.value = w('The two were not the same. Please begin again.'));
  working.value = true;
  const answer = await keep(pin).finally(() => (working.value = false));
  if (answer) trouble.value = w(WORDS[answer]);
  else emit('open');
}

// ---- The daily PIN.
const waitMs = computed(() => (void now.value, access.waitMs()));
async function enter(pin: string): Promise<void> {
  working.value = true;
  trouble.value = '';
  const answer = await access.signIn(pin).finally(() => (working.value = false));
  if (answer.ok) return emit('open');
  trouble.value = w('That PIN is not known.');
}

const forgotten = ref(false);
const recoveryIn = computed(() => (void now.value, access.recoveryIn()));
const readyAt = computed(() => (access.recoveryAt.value ?? 0) + RECOVERY_MS);
</script>

<template>
  <section class="door" data-testid="desk-door">
    <div class="door-words">
      <p class="small">{{ settings.studioName || BRAND.name }} · {{ settings.stationName }}</p>
      <template v-if="access.needsOwner.value">
        <h1>{{ w('Set up your studio desk') }}</h1>
        <p>
          {{
            w(
              'The desk runs paid sessions, the queue and the day’s money. Choose a PIN for the owner first: 4 to 8 digits that visitors will not guess.',
            )
          }}
        </p>
        <p class="small">
          {{
            w(
              'Write it down somewhere safe. A forgotten owner PIN takes a day to replace. The PIN keeps visitors out; it does not stop somebody with developer tools on this device.',
            )
          }}
        </p>
        <div data-row>
          <label class="field">
            <span class="label">{{ w('Short name of the owner (optional)') }}</span>
            <input
              v-model="name"
              type="text"
              maxlength="16"
              autocomplete="off"
              data-testid="owner-name"
            />
          </label>
        </div>
      </template>
      <template v-else-if="forgotten">
        <h1>{{ w('Forgotten the owner PIN?') }}</h1>
        <template v-if="recoveryIn === 0">
          <p>{{ w('A day has passed. Choose a new owner PIN now.') }}</p>
        </template>
        <template v-else-if="recoveryIn !== null">
          <p data-testid="recovery-wait">
            {{
              w('A new owner PIN can be chosen here from {date}, {time}.', {
                date: dateOf(readyAt),
                time: timeOf(readyAt),
              })
            }}
          </p>
          <p class="small">{{ w('If the owner signs in before that, the request ends.') }}</p>
        </template>
        <template v-else>
          <p>
            {{
              w(
                'Ask for a new one now and come back to this device in 24 hours. Until then the old PIN works, and the owner sees that somebody asked. Nothing of the studio is lost.',
              )
            }}
          </p>
          <div data-row>
            <button
              type="button"
              class="main"
              data-testid="recovery-ask"
              @click="access.askRecovery()"
            >
              {{ w('Ask for a new owner PIN') }}
            </button>
          </div>
        </template>
        <div data-row>
          <button type="button" @click="forgotten = false">{{ w('Back to the PIN') }}</button>
        </div>
      </template>
      <template v-else>
        <h1>{{ w('Staff only') }}</h1>
        <p>{{ w('Please enter your PIN.') }}</p>
        <div class="chips" data-row>
          <slot name="back" />
          <button type="button" data-testid="pin-forgotten" @click="forgotten = true">
            {{ w('Forgotten?') }}
          </button>
        </div>
      </template>
      <p v-if="trouble" class="bad" role="alert" data-testid="door-trouble">{{ trouble }}</p>
      <p
        v-if="waitMs > 0 && !access.needsOwner.value"
        class="bad"
        role="alert"
        data-testid="door-wait"
      >
        {{ w('Too many wrong tries. Please wait {time}.', { time: clock(waitMs) }) }}
      </p>
    </div>
    <p v-if="!secure" class="bad" role="alert">
      {{
        w(
          'PINs need a safe address. Open this page with https, on localhost, or in the app, as for the camera.',
        )
      }}
    </p>
    <PinPad
      v-else-if="access.needsOwner.value"
      :key="`new${padKey}`"
      :label="first ? w('The same PIN once more') : w('New owner PIN')"
      :button="first ? w('Save') : w('Next')"
      :disabled="working"
      @pin="(p) => newPin(p, (pin) => access.firstOwner(name, pin))"
    />
    <PinPad
      v-else-if="forgotten && recoveryIn === 0"
      :key="`again${padKey}`"
      :label="first ? w('The same PIN once more') : w('New owner PIN')"
      :button="first ? w('Save') : w('Next')"
      :disabled="working"
      @pin="(p) => newPin(p, (pin) => access.recover(pin))"
    />
    <PinPad
      v-else-if="!forgotten"
      key="daily"
      :label="w('PIN')"
      :button="w('Open')"
      :disabled="working || waitMs > 0"
      @pin="enter"
    />
  </section>
</template>

<style scoped>
.door {
  display: grid;
  grid-template-columns: minmax(0, 32rem) minmax(0, 20rem);
  align-content: center;
  align-items: center;
  justify-content: center;
  gap: 1.5rem clamp(1.5rem, 7vw, 7rem);
  min-height: 100%;
  padding: 1rem;
}
.door-words {
  display: grid;
  gap: 0.9rem;
}
.door h1,
.door p {
  margin: 0;
}
@media (orientation: portrait), (max-width: 40rem) {
  .door {
    grid-template-columns: minmax(0, 30rem);
    justify-items: center;
  }
  .door-words {
    justify-self: stretch;
  }
}
</style>
