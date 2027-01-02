<script setup lang="ts">
/** The station right now: who plays, how long still, and the few big things staff do about it. */
import { computed, ref, watch } from 'vue';
import { changeComfort, comfort, COMFORTS, takeComfort, type Comfort } from '../venue/comfort';
import { sellable } from '../venue/settings';
import type { PayMethod, QueueEntry } from '../venue/types';
import DeskAsk from './DeskAsk.vue';
import DeskStart from './DeskStart.vue';
import PayPick from './PayPick.vue';
import ReasonPick from './ReasonPick.vue';
import { useDesk } from './useDesk';
import { clock, rupees, w, WAITS } from './words';

const props = defineProps<{ game: string }>();
const emit = defineEmits<{ play: []; game: [id: string]; settings: [] }>();
const { view, settings, set, state, run, busy, owner, said } = useDesk();

const s = computed(() => view.value.session);
const used = computed(() => {
  const now = s.value;
  return now?.budgetMs ? Math.min(1, now.playedMs / now.budgetMs) : 0;
});
const words = computed(() => {
  const now = s.value;
  if (!now) return '';
  if (view.value.emergency) return w('Everything is stopped');
  if (now.waiting.length) return now.waiting.map((r) => w(WAITS[r])).join(' · ');
  if (now.state === 'ending') return w('The time is up. The last round ends by itself.');
  return view.value.game ? w('Playing') : w('The game is not open. The time stands still.');
});
const paused = computed(() => s.value?.state === 'paused' || view.value.emergency);
const next = computed(() => view.value.queue[0] ?? null);
const noPrices = computed(() => !settings.packages.some((p) => !p.demo && sellable(p)));
const waiting = computed(() =>
  [...state.value.charges.values()].find(
    (c) => c.state === 'waiting' && c.sessionId === s.value?.id,
  ),
);

type Ask = 'start' | 'extend' | 'end' | 'game' | 'reset' | 'player' | 'pay' | null;
const ask = ref<Ask>(null);
const queued = ref<QueueEntry | null>(null);
const reason = ref('');
const method = ref<PayMethod | 'free'>('cash');
const reference = ref('');
const sold = ref<string | null>(null);
function open(what: Ask, entry: QueueEntry | null = null): void {
  queued.value = entry;
  reason.value = '';
  reference.value = '';
  method.value = waiting.value?.method ?? 'cash';
  sold.value = null;
  said.value = null;
  ask.value = what;
}
async function close(go: Promise<boolean>): Promise<void> {
  if (await go) ask.value = null;
}
const chosenSale = computed(() => settings.packages.find((p) => p.id === sold.value));
const times = computed(() =>
  settings.packages.filter((p) => sellable(p) && !p.demo && p.minutes !== null),
);
const extendFree = (minutes: number) =>
  close(
    run({ do: 'extend', minutes, reason: reason.value }, w('{n} minutes more.', { n: minutes })),
  );
function extendSold(seen: boolean) {
  const p = chosenSale.value;
  if (!p || method.value === 'free') return;
  return close(
    run(
      {
        do: 'extend',
        minutes: 0,
        reason: '',
        packageId: p.id,
        pay: seen
          ? { how: 'paid', method: method.value, reference: reference.value }
          : { how: 'later', method: method.value },
      },
      w('{name} more.', { name: p.name }),
    ),
  );
}
async function changeGame(id: string): Promise<void> {
  const ok = await run({ do: 'change_game', game: id }, w('The game changes.'));
  if (!ok) return;
  emit('game', id);
  ask.value = null;
}
function confirm() {
  const c = waiting.value;
  if (!c || method.value === 'free') return;
  return close(
    run(
      { do: 'confirm_payment', chargeId: c.id, method: method.value, reference: reference.value },
      w('{amount} noted.', { amount: rupees(c.duePaise) }),
    ),
  );
}
/** What this player's body should not have to do. It goes with the session. */
const COMFORT_WORDS: Readonly<Record<Comfort, string>> = {
  seated: 'Plays seated',
  noJump: 'No jumping',
  noSquat: 'No squatting',
  slower: 'Slower',
  calmEffects: 'Calm pictures',
};
function wish(which: Comfort): void {
  if (!s.value) return;
  takeComfort(s.value.id);
  changeComfort({ [which]: !comfort[which] });
}
watch(
  () => s.value?.id,
  (id) => id && takeComfort(id),
  { immediate: true },
);
const CAMERA = { ok: 'good', starting: 'wait', lost: 'stop', off: 'off' } as const;
</script>

<template>
  <div class="now">
    <div class="facts">
      <p :data-mark="CAMERA[view.camera.state]" data-testid="now-camera">
        <i aria-hidden="true"></i>{{ w('Camera') }}:
        {{ view.camera.line || w(view.game ? 'starting' : 'rests until a game is open') }}
      </p>
      <p :data-mark="view.game ? 'good' : 'off'" data-testid="now-game">
        <i aria-hidden="true"></i>{{ w('Game') }}:
        {{ view.game ? view.game.name : w('none open') }}
      </p>
      <p
        v-if="view.licence.state !== 'off'"
        :data-mark="view.licence.state === 'ok' ? 'good' : 'wait'"
      >
        <i aria-hidden="true"></i>{{ w('Licence') }}:
        {{
          w(
            {
              ok: 'valid',
              grace: 'ended, a few days are left',
              ended: 'ended, demonstrations only',
              demo: 'trial days, everything works',
            }[view.licence.state],
          )
        }}
      </p>
    </div>

    <div v-if="owner && !settings.on" class="panel" data-testid="now-studio-off">
      <p>{{ w('Studio mode is off: visitors can open everything in this app.') }}</p>
      <div data-row>
        <button type="button" data-testid="now-studio-on" @click="set({ on: true })">
          {{ w('Switch studio mode on') }}
        </button>
      </div>
    </div>

    <div v-if="view.emergency" class="panel alarm" role="alert" data-testid="now-emergency">
      <p class="strong">{{ w('Emergency stop. Everything stands still, and no time is used.') }}</p>
      <div data-row>
        <button
          type="button"
          class="main huge"
          data-testid="emergency-over"
          data-primary
          :disabled="busy"
          @click="run({ do: 'resume' }, w('It goes on.'))"
        >
          {{ w('All is well: go on') }}
        </button>
      </div>
    </div>

    <section v-if="s" class="panel session" data-testid="now-session">
      <div class="session-top">
        <div>
          <h2>{{ s.alias || w('Player') }}</h2>
          <p>{{ s.packageName }}</p>
        </div>
        <p class="time" data-testid="now-remaining">
          <b>{{ s.remainingMs === null ? clock(s.playedMs) : clock(s.remainingMs) }}</b>
          <small>{{ s.remainingMs === null ? w('played') : w('left') }}</small>
        </p>
      </div>
      <div
        v-if="s.budgetMs !== null"
        class="bar"
        role="progressbar"
        :aria-label="w('Time used')"
        :aria-valuenow="Math.round(100 * used)"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <i :style="{ width: `${100 * used}%` }"></i>
      </div>
      <p class="state" data-testid="now-state">{{ words }}</p>
      <div v-if="waiting" class="unpaid" data-testid="now-unpaid">
        <p class="strong">{{ w('{amount} not seen yet', { amount: rupees(waiting.duePaise) }) }}</p>
        <div data-row>
          <button type="button" data-testid="now-confirm" @click="open('pay')">
            {{ w('The money has come') }}
          </button>
        </div>
      </div>
      <div class="chips big" data-row>
        <button
          v-if="!view.game"
          type="button"
          class="main"
          data-primary
          data-testid="now-play"
          @click="emit('play')"
        >
          {{ w('Open the game') }}
        </button>
        <button
          v-if="paused"
          type="button"
          :class="{ main: view.game }"
          data-testid="now-resume"
          :disabled="busy"
          @click="run({ do: 'resume' })"
        >
          {{ w('Go on') }}
        </button>
        <button
          v-else
          type="button"
          data-testid="now-pause"
          :disabled="busy"
          @click="run({ do: 'pause' })"
        >
          {{ w('Pause') }}
        </button>
        <button type="button" data-testid="now-extend" @click="open('extend')">
          {{ w('+ Time') }}
        </button>
        <button type="button" data-testid="now-end" @click="open('end')">{{ w('End') }}</button>
      </div>
      <div class="field">
        <span class="label">{{ w('Make it easier for this player') }}</span>
        <div class="chips" data-row role="group" :aria-label="w('Make it easier for this player')">
          <button
            v-for="c in COMFORTS"
            :key="c"
            type="button"
            :aria-pressed="comfort[c]"
            :data-testid="`comfort-${c}`"
            @click="wish(c)"
          >
            {{ w(COMFORT_WORDS[c]) }}
          </button>
        </div>
      </div>
    </section>

    <section v-else class="panel nobody" data-testid="now-nobody">
      <template v-if="noPrices">
        <h2>{{ w('No prices yet') }}</h2>
        <p>
          {{
            owner
              ? w(
                  'Set the prices of your packages before the first paid session. Free demonstrations work already.',
                )
              : w(
                  'The owner has to set the prices before the first paid session. Free demonstrations work already.',
                )
          }}
        </p>
      </template>
      <template v-else>
        <h2>{{ w('The station is free') }}</h2>
        <p v-if="next">
          {{ w('Next in the queue: {name}', { name: next.alias || w('a player') }) }}
        </p>
      </template>
      <div class="chips big" data-row>
        <button
          v-if="noPrices && owner"
          type="button"
          class="main huge"
          data-primary
          data-testid="now-settings"
          @click="emit('settings')"
        >
          {{ w('Set the prices') }}
        </button>
        <button
          v-if="next"
          type="button"
          class="main huge"
          data-primary
          data-testid="now-start-next"
          :disabled="view.emergency"
          @click="open('start', next)"
        >
          {{ w('Start {name}', { name: next.alias || w('the next player') }) }}
        </button>
        <button
          type="button"
          :class="['huge', { main: !next && !(noPrices && owner) }]"
          :data-primary="!next && !(noPrices && owner) ? '' : undefined"
          data-testid="now-start"
          :disabled="view.emergency"
          @click="open('start')"
        >
          {{ next ? w('Somebody else') : w('Start a session') }}
        </button>
      </div>
    </section>

    <section class="panel">
      <div class="chips big" data-row>
        <button type="button" data-testid="now-change-game" @click="open('game')">
          {{ w('Change game') }}
        </button>
        <button
          type="button"
          data-testid="now-change-player"
          :disabled="!view.game"
          @click="open('player')"
        >
          {{ w('Change player') }}
        </button>
        <button type="button" data-testid="now-reset" :disabled="!view.game" @click="open('reset')">
          {{ w('Reset station') }}
        </button>
        <button
          type="button"
          class="danger"
          data-testid="now-stop"
          :disabled="view.emergency"
          @click="run({ do: 'emergency' })"
        >
          {{ w('Emergency stop') }}
        </button>
      </div>
      <p v-if="!view.game" class="small">
        {{ w('Change player and reset work while a game is open on this station.') }}
      </p>
    </section>

    <DeskStart v-if="ask === 'start'" :queued="queued" @close="ask = null" @started="ask = null" />

    <DeskAsk
      v-if="ask === 'extend'"
      :title="w('More time')"
      testid="extend-dialog"
      @close="ask = null"
    >
      <div v-if="times.length" class="field">
        <span class="label">{{ w('Sold') }}</span>
        <div class="chips" data-row>
          <button
            v-for="p in times"
            :key="p.id"
            type="button"
            :aria-pressed="sold === p.id"
            :data-testid="`extend-${p.id}`"
            @click="sold = sold === p.id ? null : p.id"
          >
            {{ p.name }} <small>{{ rupees(p.pricePaise) }}</small>
          </button>
        </div>
      </div>
      <template v-if="chosenSale">
        <PayPick
          v-model:method="method"
          v-model:reference="reference"
          :paise="chosenSale.pricePaise"
          :note="`${settings.stationName}, ${chosenSale.name}`"
        />
        <footer data-row>
          <button
            type="button"
            class="main huge"
            data-testid="extend-paid"
            :disabled="busy"
            @click="extendSold(true)"
          >
            {{ w('I have {amount}: add the time', { amount: rupees(chosenSale.pricePaise) }) }}
          </button>
          <button
            type="button"
            data-testid="extend-later"
            :disabled="busy"
            @click="extendSold(false)"
          >
            {{ w('Add now, payment waits') }}
          </button>
        </footer>
      </template>
      <template v-else>
        <ReasonPick
          v-model="reason"
          :label="w('Free, because')"
          :options="['Camera trouble', 'The game failed', 'Waited too long', 'A present']"
        />
        <footer data-row>
          <button
            v-for="n in [5, 10, 15]"
            :key="n"
            type="button"
            :class="{ main: n === 10 }"
            :data-testid="`extend-free-${n}`"
            :disabled="busy || !reason"
            @click="extendFree(n)"
          >
            {{ w('+ {n} min', { n }) }}
          </button>
        </footer>
      </template>
      <p v-if="said?.bad" class="bad" role="alert">{{ said.text }}</p>
    </DeskAsk>

    <DeskAsk
      v-if="ask === 'end' && s"
      :title="w('End this session?')"
      testid="end-dialog"
      @close="ask = null"
    >
      <p v-if="s.remainingMs">
        {{
          w('{time} of paid time is left. Once ended, it can’t be taken up again.', {
            time: clock(s.remainingMs),
          })
        }}
      </p>
      <footer data-row>
        <button
          type="button"
          class="danger"
          data-testid="end-left"
          :disabled="busy"
          @click="close(run({ do: 'end', reason: 'left' }, w('The session has ended.')))"
        >
          {{ w('They want to stop') }}
        </button>
        <button
          type="button"
          data-testid="end-staff"
          :disabled="busy"
          @click="close(run({ do: 'end', reason: 'operator' }, w('The session has ended.')))"
        >
          {{ w('Ended by staff') }}
        </button>
        <button
          type="button"
          data-testid="end-moved"
          :disabled="busy"
          @click="close(run({ do: 'end', reason: 'moved' }, w('The session has ended.')))"
        >
          {{ w('Moved to another station') }}
        </button>
      </footer>
    </DeskAsk>

    <DeskAsk
      v-if="ask === 'game'"
      :title="w('Which game?')"
      testid="game-dialog"
      @close="ask = null"
    >
      <div class="chips big" data-row>
        <button
          v-for="g in view.games"
          :key="g.id"
          type="button"
          :aria-pressed="(view.game?.id ?? props.game) === g.id"
          :data-testid="`change-to-${g.id}`"
          :disabled="busy"
          @click="changeGame(g.id)"
        >
          {{ g.name }}
        </button>
      </div>
      <p class="small">{{ w('The time of the session stands still while the game changes.') }}</p>
    </DeskAsk>

    <DeskAsk
      v-if="ask === 'player'"
      :title="w('Another person plays on?')"
      testid="player-dialog"
      @close="ask = null"
    >
      <p>{{ w('The camera looks for the new player. The session and its time stay.') }}</p>
      <footer data-row>
        <button
          type="button"
          class="main"
          data-testid="player-go"
          :disabled="busy"
          @click="close(run({ do: 'change_player' }, w('The camera looks for the new player.')))"
        >
          {{ w('Change player') }}
        </button>
      </footer>
    </DeskAsk>
    <DeskAsk
      v-if="ask === 'reset'"
      :title="w('Reset the station?')"
      testid="reset-dialog"
      @close="ask = null"
    >
      <p>{{ w('The game and the camera start afresh. The session and its time stay.') }}</p>
      <footer data-row>
        <button
          type="button"
          class="main"
          data-testid="reset-go"
          :disabled="busy"
          @click="close(run({ do: 'reset_station' }, w('The station starts afresh.')))"
        >
          {{ w('Reset station') }}
        </button>
      </footer>
    </DeskAsk>

    <DeskAsk
      v-if="ask === 'pay' && waiting"
      :title="w('Has the money come?')"
      testid="confirm-dialog"
      @close="ask = null"
    >
      <PayPick
        v-model:method="method"
        v-model:reference="reference"
        :paise="waiting.duePaise"
        :note="`${settings.stationName}, ${waiting.packageName}`"
      />
      <footer data-row>
        <button
          type="button"
          class="main huge"
          data-testid="confirm-go"
          :disabled="busy"
          @click="confirm"
        >
          {{ w('Yes, I have seen {amount}', { amount: rupees(waiting.duePaise) }) }}
        </button>
      </footer>
      <p v-if="said?.bad" class="bad" role="alert">{{ said.text }}</p>
    </DeskAsk>
  </div>
</template>
