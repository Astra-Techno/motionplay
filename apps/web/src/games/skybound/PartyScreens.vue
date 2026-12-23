<script setup lang="ts">
/**
 * Party mode's screens: who plays next and how to start, the results with tonight's top 10,
 * the attract loop when nobody is around, the round timer and the party settings.
 * Everything works with a TV remote (arrows and OK) as well as touch and the keyboard.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { PositionGuide, getVoice, usePlacement, usePlayerPhoto, useQrDataUrl } from '@mp/game-kit';
import { Greeter } from './greeter';
import { laneEdge, partySeconds } from './run';
import { mode } from './mode';
import {
  board,
  clearNight,
  nextPlayer,
  partyState,
  photoOf,
  quickNames,
  setFeedbackUrl,
  setPhoto,
  setPhotosOn,
  setPlayer,
} from './partyStore';
import { nameLength } from './party';

const props = defineProps<{
  phase: string;
  source: string;
  hint?: string;
  progress?: number;
  people?: number;
  values: Record<string, string | number>;
}>();
const emit = defineEmits<{ start: []; preview: [el: HTMLElement | null] }>();

const body = computed(() => props.source === 'webcam' || props.source === 'phone');
const placement = usePlacement();
const preview = ref<HTMLElement | null>(null);
watch(preview, (el) => emit('preview', el), { flush: 'post' });

const screen = computed(() => {
  if (partyState.attract) return 'attract';
  if (props.phase === 'ready') return 'title';
  if (props.phase === 'finished') return partyState.results ? 'results' : 'title';
  if (props.phase === 'playing' || props.phase === 'paused') return 'playing';
  return 'none';
});

/** The step-in guide: one big instruction for whoever stands in front of the camera. */
const step = computed(() => {
  if (!body.value) return 'Press Enter to start';
  switch (props.hint) {
    case 'stand_still':
      return `Hold still… ${Math.round((props.progress ?? 0) * 100)}%`;
    case 'step_back':
      return 'Step back until your whole body is in the box';
    case 'come_closer':
      return 'Come a little closer';
    case 'ok':
      return screen.value === 'results' ? 'Raise a hand to play again' : 'Raise a hand to start';
    default:
      return 'Step into the box';
  }
});
const crowd = computed(() => body.value && (props.people ?? 0) > 1);

// --- the greeting: name by voice, then a photo ---
const voice = getVoice();
const takePhoto = usePlayerPhoto();
let photoOnly = false;
const greeter = new Greeter(partyState.greet, voice, {
  wantName: () => !photoOnly && !partyState.named,
  wantPhoto: () => partyState.data.photos && !partyState.photo,
  setName: (name) => setPlayer(name),
  setPhoto: (data) => setPhoto(data),
  takePhoto,
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
});
const greet = computed(() => partyState.greet);
const canAsk = ref(voice.canListen());
let settle: ReturnType<typeof setTimeout> | null = null;
function startGreeting(onlyPhoto = false) {
  photoOnly = onlyPhoto;
  partyState.greeted = true;
  greeter.cancel();
  void greeter.greet();
}
// A new player stands in the box and holds still a moment: greet them once.
watch(
  () => [screen.value, props.hint, partyState.greeted, body.value] as const,
  ([s, hint, greeted, cam]) => {
    canAsk.value = voice.canListen();
    if (settle) clearTimeout(settle);
    settle = null;
    if (s !== 'title') {
      greeter.cancel();
      return;
    }
    if (!greeted && greeter.state.step !== 'idle') greeter.reset(); // the next player
    if (cam && hint === 'ok' && !greeted)
      settle = setTimeout(() => {
        if (screen.value === 'title' && props.hint === 'ok' && !partyState.greeted) startGreeting();
      }, 700);
  },
  { immediate: true },
);
function askAgain() {
  partyState.named = false;
  startGreeting();
}
function retakePhoto() {
  setPhoto(null);
  startGreeting(true);
}
/** What the greeting shows instead of the usual instruction while it runs. */
const greetText = computed(() => {
  switch (greet.value.step) {
    case 'asking':
    case 'listening':
      return 'Say your name';
    case 'heard':
      return `Hi ${greet.value.heard}!`;
    case 'missed':
      return `Didn't catch that. You're ${partyState.player}`;
    case 'smile':
      return greet.value.count ? `Smile! ${greet.value.count}` : 'Smile!';
    default:
      return '';
  }
});

const last = computed(() => partyState.last);
const players = computed(() => partyState.data.entries.length);
const rounds = computed(() => partyState.data.rounds);
const leader = computed(() => board.value[0] ?? null);
const qr = useQrDataUrl(
  () => (screen.value === 'results' ? partyState.data.feedbackUrl : null),
  220,
);
const timeLeft = computed(() => Number(props.values.left) || 0);
const clock = computed(() => {
  const s = Math.max(0, timeLeft.value);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
});

// --- names ---
const typing = ref(false);
const typed = ref('');
const nameInput = ref<HTMLInputElement | null>(null);
async function typeName() {
  typed.value = /^Player \d+$/.test(partyState.player) ? '' : partyState.player;
  typing.value = true;
  await nextTick();
  nameInput.value?.focus();
}
function saveName() {
  setPlayer(typed.value);
  typing.value = false;
  void nextTick(() => primary.value?.focus({ preventScroll: true }));
}
function pick(name: string) {
  setPlayer(name);
  typing.value = false;
}
/** Typing a name must not steer the runner, mute the sound or move the menu focus. */
function keepKeys(e: KeyboardEvent) {
  e.stopPropagation();
  if (e.key === 'Escape') {
    typing.value = false;
    e.preventDefault();
  }
}

// --- settings ---
const settings = ref(false);
const link = ref('');
const linkError = ref('');
const confirmClear = ref(false);
function openSettings() {
  link.value = partyState.data.feedbackUrl;
  linkError.value = '';
  confirmClear.value = false;
  settings.value = true;
  void nextTick(() => document.querySelector<HTMLElement>('[data-testid="party-link"]')?.focus());
}
function closeSettings() {
  settings.value = false;
  void nextTick(() => primary.value?.focus({ preventScroll: true }));
}
function saveLink() {
  if (setFeedbackUrl(link.value)) {
    link.value = partyState.data.feedbackUrl;
    linkError.value = '';
  } else linkError.value = 'That is not a web address. Example: forms.gle/abc123';
}
function clearScores() {
  if (!confirmClear.value) {
    confirmClear.value = true;
    return;
  }
  clearNight();
  confirmClear.value = false;
}
function leaveParty() {
  settings.value = false;
  mode.value = body.value ? 'easy' : 'full';
}

function playAgain() {
  emit('start');
}
function newPlayer() {
  nextPlayer();
}

// --- remote and keyboard: arrows move between rows of buttons, OK presses ---
const root = ref<HTMLElement | null>(null);
const primary = ref<HTMLButtonElement | null>(null);
function navigate(e: KeyboardEvent) {
  const el = root.value;
  if (!el || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
  if (!['title', 'results'].includes(screen.value)) return;
  const current = document.activeElement;
  // In a text box only up and down leave it (a remote has no Tab key).
  if (current instanceof HTMLInputElement && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
  if (current !== document.body && current !== null && !el.contains(current)) return;
  const scope = el.querySelector<HTMLElement>('.settings') ?? el;
  const rows = Array.from(scope.querySelectorAll<HTMLElement>('[data-row]'))
    .map((row) => Array.from(row.querySelectorAll<HTMLElement>('button:not(:disabled), input')))
    .filter((row) => row.length);
  const r = rows.findIndex((row) => row.includes(current as HTMLElement));
  const c = r < 0 ? 0 : rows[r]!.indexOf(current as HTMLElement);
  let next: HTMLElement | undefined;
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    if (r < 0) next = primary.value ?? undefined;
    else {
      const row = rows[Math.max(0, Math.min(rows.length - 1, r + (e.key === 'ArrowUp' ? -1 : 1)))]!;
      next = row[Math.min(c, row.length - 1)];
    }
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    if (r < 0) next = primary.value ?? undefined;
    else
      next =
        rows[r]![Math.max(0, Math.min(rows[r]!.length - 1, c + (e.key === 'ArrowLeft' ? -1 : 1)))];
  } else if (e.key === 'Escape' && settings.value) {
    closeSettings();
  } else if (
    (e.key === 'Enter' || e.key === 'Select') &&
    body.value &&
    (current === document.body || current === null)
  ) {
    primary.value?.click();
  } else return;
  e.preventDefault();
  e.stopPropagation();
  next?.focus({ preventScroll: true });
}
onMounted(() => window.addEventListener('keydown', navigate, true));
onBeforeUnmount(() => {
  window.removeEventListener('keydown', navigate, true);
  if (settle) clearTimeout(settle);
  greeter.cancel();
});
// A new screen puts the remote's focus on its main button.
watch(
  screen,
  (s) => {
    typing.value = false;
    settings.value = false;
    if (s === 'title' || s === 'results')
      void nextTick(() => primary.value?.focus({ preventScroll: true }));
  },
  { flush: 'post', immediate: true },
);

const sparks = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  delay: `${((i * 0.29) % 2.4).toFixed(2)}s`,
  hue: ['#ffcf59', '#62ffec', '#ff9b6b', '#fff5cb'][i % 4],
}));
</script>

<template>
  <div ref="root" class="party" :data-screen="screen" data-testid="party">
    <!-- Nobody around: the runner plays by itself behind this. -->
    <section v-if="screen === 'attract'" class="attract" data-testid="party-attract">
      <div class="eyebrow">Party mode</div>
      <h1>Skybound</h1>
      <p class="call">Step into the box to play</p>
      <p class="sub">
        60-second rounds.
        <template v-if="leader">Beat {{ leader.name }}: {{ leader.score }} points</template>
        <template v-else>Be the first on tonight's board</template>
      </p>
      <ol v-if="board.length" class="mini">
        <li v-for="(e, i) in board.slice(0, 5)" :key="e.id">
          <span>{{ i + 1 }}</span>
          <img v-if="photoOf(e)" class="face" :src="photoOf(e)!" alt="" />
          <i v-else class="face" aria-hidden="true">{{ e.name.charAt(0) }}</i>
          <em>{{ e.name }}</em><b>{{ e.score }}</b>
        </li>
      </ol>
    </section>

    <section v-else-if="screen === 'title'" class="screen" data-testid="party-title">
      <div class="card">
        <div class="eyebrow">Party · {{ partySeconds }}-second rounds</div>
        <h1>Skybound</h1>
        <div v-if="body" class="view">
          <div class="camera-frame" :style="{ '--aspect': placement?.aspect ?? 16 / 9 }">
            <div v-if="source === 'webcam'" ref="preview" class="picture"></div>
            <PositionGuide :placement="placement" :lane-edge="laneEdge" variant="frame" />
          </div>
        </div>
        <p
          v-if="greetText"
          class="step greet"
          :class="greet.step"
          data-testid="party-greet"
          role="status"
        >
          <span v-if="greet.step === 'listening'" class="mic" aria-hidden="true"></span
          >{{ greetText }}
        </p>
        <p
          v-else
          class="step"
          :class="{ ok: hint === 'ok' || !body }"
          data-testid="party-step"
          role="status"
        >
          {{ step }}
        </p>
        <p v-if="crowd" class="crowd" data-testid="party-crowd">
          One player at a time. Everyone else, please step back.
        </p>
        <div class="who">
          <img
            v-if="partyState.photo"
            class="face big"
            :src="partyState.photo"
            alt=""
            data-testid="party-photo"
          />
          <span>Next player</span><b data-testid="party-player">{{ partyState.player }}</b>
        </div>
        <form v-if="typing" class="type" @submit.prevent="saveName">
          <input
            ref="nameInput"
            v-model="typed"
            data-testid="party-name-input"
            :maxlength="nameLength"
            aria-label="Player name"
            placeholder="Type a name"
            autocomplete="off"
            enterkeyhint="done"
            @keydown="keepKeys"
          />
          <button type="submit" class="small" data-testid="party-name-save">OK</button>
        </form>
        <div v-else class="names" data-row role="group" aria-label="Pick a name">
          <button type="button" class="chip" data-testid="party-new" @click="newPlayer()">
            New player
          </button>
          <button
            v-for="n in quickNames"
            :key="n"
            type="button"
            class="chip"
            :aria-pressed="partyState.player === n"
            @click="pick(n)"
          >
            {{ n }}
          </button>
          <button type="button" class="chip" data-testid="party-type" @click="typeName">
            Type a name
          </button>
          <button
            v-if="body && canAsk"
            type="button"
            class="chip"
            data-testid="party-ask"
            @click="askAgain"
          >
            Ask name again
          </button>
          <button
            v-if="body && partyState.data.photos"
            type="button"
            class="chip"
            data-testid="party-retake"
            @click="retakePhoto"
          >
            {{ partyState.photo ? 'Retake photo' : 'Take photo' }}
          </button>
        </div>
        <div class="actions" data-row>
          <button
            ref="primary"
            type="button"
            class="start"
            data-testid="party-start"
            @click="emit('start')"
          >
            Start round<span v-if="!body">Enter ↵</span>
          </button>
          <button type="button" class="small" data-testid="party-settings" @click="openSettings">
            Settings
          </button>
        </div>
        <p v-if="body && partyState.data.photos" class="note" data-testid="party-photo-note">
          Each player's photo goes on tonight's board. It stays on this device.
        </p>
        <p class="count" data-testid="party-rounds">
          {{ rounds }} {{ rounds === 1 ? 'round' : 'rounds' }} played tonight
          <template v-if="partyState.unsaved"> · this device can't save the scores</template>
        </p>
      </div>
      <aside class="board" aria-label="Tonight's top 10">
        <h2>Tonight's top 10</h2>
        <ol v-if="board.length" data-testid="party-board">
          <li v-for="(e, i) in board" :key="e.id" :class="{ me: e.id === last?.entry.id }">
            <span>{{ i + 1 }}</span>
            <img v-if="photoOf(e)" class="face" :src="photoOf(e)!" alt="" />
            <i v-else class="face" aria-hidden="true">{{ e.name.charAt(0) }}</i>
            <em>{{ e.name }}</em><b>{{ e.score }}</b>
          </li>
        </ol>
        <p v-else class="empty">No scores yet. Be the first!</p>
      </aside>
      <div
        v-if="settings"
        class="settings"
        role="dialog"
        aria-label="Party settings"
        data-testid="party-settings-panel"
      >
        <h2>Party settings</h2>
        <form data-row @submit.prevent="saveLink">
          <label for="party-link">Feedback form link (shown as a QR code after each round)</label>
          <input
            id="party-link"
            v-model="link"
            data-testid="party-link"
            inputmode="url"
            autocomplete="off"
            placeholder="forms.gle/…"
            @keydown="keepKeys"
          />
          <button type="submit" class="small" data-testid="party-link-save">Save link</button>
        </form>
        <p v-if="linkError" class="error" role="alert">{{ linkError }}</p>
        <p class="note">
          {{
            partyState.data.feedbackUrl
              ? 'QR code on: ' + partyState.data.feedbackUrl
              : 'No QR code yet. Leave the link empty to show none.'
          }}
        </p>
        <p class="note">
          {{ rounds }} rounds and {{ players }} scores tonight, saved on this device only. A new
          night starts by itself 12 hours after the last round.
        </p>
        <div class="actions" data-row>
          <button
            type="button"
            class="small"
            data-testid="party-photos"
            :aria-pressed="partyState.data.photos"
            @click="setPhotosOn(!partyState.data.photos)"
          >
            Player photos: {{ partyState.data.photos ? 'on' : 'off' }}
          </button>
        </div>
        <div class="actions" data-row>
          <button type="button" class="small danger" data-testid="party-clear" @click="clearScores">
            {{ confirmClear ? 'Press again to clear' : "Clear tonight's scores and photos" }}
          </button>
          <button type="button" class="small" data-testid="party-leave" @click="leaveParty">
            Leave party mode
          </button>
          <button type="button" class="small" data-testid="party-close" @click="closeSettings">
            Close
          </button>
        </div>
      </div>
    </section>

    <section v-else-if="screen === 'results' && last" class="screen" data-testid="party-results">
      <div v-if="last.highScore" class="sparks" aria-hidden="true">
        <i
          v-for="(s, i) in sparks"
          :key="i"
          :style="{ left: s.left, animationDelay: s.delay, color: s.hue }"
          >✦</i
        >
      </div>
      <div class="card">
        <div class="eyebrow" data-testid="party-headline">
          {{
            last.highScore
              ? 'New high score!'
              : last.rank <= 10
                ? `Top 10 · number ${last.rank}`
                : 'Round over'
          }}
        </div>
        <p class="name">
          <img
            v-if="photoOf(last.entry)"
            class="face big"
            :src="photoOf(last.entry)!"
            alt=""
            data-testid="party-result-photo"
          />{{ last.entry.name }}
        </p>
        <h1 data-testid="party-score">{{ last.entry.score }}<small> pts</small></h1>
        <div class="stats">
          <div>
            <b>{{ last.entry.metres }} m</b><span>Distance</span>
          </div>
          <div>
            <b>{{ last.entry.coins }}</b><span>Coins</span>
          </div>
          <div>
            <b>{{ last.stumbles }}</b><span>Stumbles</span>
          </div>
        </div>
        <p class="rank" data-testid="party-rank">Number {{ last.rank }} of {{ players }} tonight</p>
        <div class="actions" data-row>
          <button
            ref="primary"
            type="button"
            class="start"
            data-testid="party-again"
            @click="playAgain"
          >
            Play again<span v-if="!body">Enter ↵</span>
          </button>
          <button type="button" class="small" data-testid="party-next" @click="newPlayer">
            Next player
          </button>
        </div>
        <p v-if="body" class="step" :class="{ ok: hint === 'ok' }">{{ step }}</p>
        <div v-if="qr" class="qr" data-testid="party-qr">
          <img :src="qr" width="220" height="220" alt="QR code for the feedback form" />
          <p>How did it feel? Scan to tell us in 3 quick questions.</p>
        </div>
      </div>
      <aside class="board" aria-label="Tonight's top 10">
        <h2>Tonight's top 10</h2>
        <ol data-testid="party-board">
          <li v-for="(e, i) in board" :key="e.id" :class="{ me: e.id === last.entry.id }">
            <span>{{ i + 1 }}</span>
            <img v-if="photoOf(e)" class="face" :src="photoOf(e)!" alt="" />
            <i v-else class="face" aria-hidden="true">{{ e.name.charAt(0) }}</i>
            <em>{{ e.name }}</em><b>{{ e.score }}</b>
          </li>
        </ol>
        <p v-if="last.rank > 10" class="empty">{{ last.entry.name }}: number {{ last.rank }}</p>
      </aside>
    </section>

    <div
      v-else-if="screen === 'playing'"
      class="timer"
      :class="{ late: timeLeft <= 10 }"
      data-testid="party-timer"
      role="timer"
    >
      <b>{{ clock }}</b><span>{{ partyState.player }}</span>
    </div>
  </div>
</template>

<style scoped>
.party {
  --gold: #ffcf59;
  --ink: #092321;
  --u: min(1vw, 1.78vh);
  position: absolute;
  inset: 0;
  pointer-events: none;
  color: #fffbed;
  font-family: 'Segoe UI', sans-serif;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
}
.party[data-screen='title'],
.party[data-screen='results'],
.party[data-screen='attract'] {
  background:
    linear-gradient(90deg, #031b20f7 0%, #042127dc 36%, #041b2190 56%, #031b2190 100%),
    linear-gradient(0deg, #031b2166, transparent 30%);
}
.screen {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: calc(46 * var(--u)) calc(34 * var(--u));
  justify-content: space-between;
  align-items: center;
  padding: 0 5%;
  font-size: calc(1.6 * var(--u));
}
.card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.55em;
}
.eyebrow {
  color: var(--gold);
  text-transform: uppercase;
  letter-spacing: 0.22em;
  font-weight: 850;
  font-size: 0.95em;
}
h1 {
  margin: 0;
  color: #fff5cb;
  font:
    900 3.6em/1.02 Impact,
    'Arial Black',
    sans-serif;
  text-transform: uppercase;
  text-shadow:
    0 0.042em #b26625,
    0 0.095em #481f0b,
    0 0.14em 0.21em #00161690;
  transform: skewX(-6deg);
  transform-origin: left bottom;
}
h1 small {
  font-size: 0.45em;
}
h2 {
  margin: 0 0 0.5em;
  color: var(--gold);
  text-transform: uppercase;
  letter-spacing: 0.16em;
  font-size: 1em;
}
.view {
  position: relative;
  display: grid;
  place-items: center;
  width: calc(30 * var(--u));
  aspect-ratio: 16 / 9;
  border: calc(0.35 * var(--u)) dashed var(--gold);
  border-radius: 0.6em;
  overflow: hidden;
  background: #04161b;
}
.camera-frame {
  position: relative;
  aspect-ratio: var(--aspect);
  width: min(100%, calc(16.9 * var(--u) * var(--aspect)));
  max-height: 100%;
  background: linear-gradient(180deg, #10373a, #145752);
}
.picture {
  position: absolute;
  inset: 0;
}
.picture :deep(.embedded-preview) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0.85;
}
.picture :deep(video) {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  transform: scaleX(-1);
}
.view :deep(.pg-warning) {
  max-width: calc(28 * var(--u));
  white-space: normal;
  text-align: center;
  font-size: 0.9em;
}
.step {
  margin: 0;
  font-size: 1.75em;
  font-weight: 900;
  color: #a8d5ce;
}
.step.ok {
  color: var(--gold);
}
.crowd {
  margin: 0;
  padding: 0.35em 0.7em;
  border-radius: 0.5em;
  background: #5a2a08d9;
  font-weight: 800;
}
.who {
  display: flex;
  align-items: center;
  gap: 0.6em;
}
.who span,
.count,
.rank,
.note,
.stats span {
  color: #a8d5ce;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  font-size: 0.8em;
}
.who b {
  font-size: 1.5em;
}
.names,
.actions,
.type {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5em;
  align-items: center;
}
button,
input {
  pointer-events: auto;
  font: inherit;
}
button {
  cursor: pointer;
  border-radius: 0.55em;
  font-weight: 850;
}
button:focus-visible,
input:focus-visible {
  outline: 0.18em solid #fff;
  outline-offset: 0.16em;
}
.chip,
.small {
  background: #052125cc;
  color: #e8fff9;
  border: max(1px, 0.09em) solid #a8d5ce;
  padding: 0.55em 0.9em;
}
.chip[aria-pressed='true'] {
  border-color: var(--gold);
  color: var(--gold);
}
.danger {
  border-color: #ff9b6b;
  color: #ffd2bd;
}
.start {
  display: flex;
  align-items: center;
  gap: 1.4em;
  background: linear-gradient(165deg, #ffe79b, #ffbc32 68%);
  color: var(--ink);
  border: 1px solid #fff2a7;
  box-shadow:
    0 0.22em #bf651e,
    0 0.45em 0.65em #0417198f;
  height: 3em;
  padding: 0 1.4em;
  font-size: 1.2em;
  text-transform: uppercase;
}
.start span {
  font-size: 0.58em;
  border: 1px solid #51341275;
  border-radius: 0.35em;
  padding: 0.42em 0.62em;
}
input {
  width: calc(22 * var(--u));
  padding: 0.55em 0.7em;
  border-radius: 0.5em;
  border: max(1px, 0.09em) solid var(--gold);
  background: #021417;
  color: #fffbed;
}
.count,
.rank,
.note {
  margin: 0;
}
.board {
  align-self: center;
  padding: 1.2em 1.4em;
  background: #052125d9;
  border: 1px solid #fff1bd50;
  border-radius: 1em;
  font-size: 1.05em;
}
.board ol {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.25em;
}
.board li {
  display: grid;
  grid-template-columns: 1.8em 1.7em 1fr auto;
  align-items: center;
  gap: 0.5em;
  padding: 0.28em 0.5em;
  border-radius: 0.4em;
}
.board li:first-child {
  color: var(--gold);
}
.board li.me {
  background: #ffcf5933;
  outline: 1px solid var(--gold);
}
.board em {
  font-style: normal;
  font-weight: 750;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.board span {
  opacity: 0.75;
}
.empty {
  margin: 0.6em 0 0;
  color: #a8d5ce;
}
.name {
  margin: 0;
  font-size: 1.8em;
  font-weight: 900;
}
.stats {
  display: flex;
  gap: 1.6em;
}
.stats div {
  display: grid;
  gap: 0.1em;
}
.stats b {
  font-size: 1.5em;
}
.qr {
  display: flex;
  align-items: center;
  gap: 0.8em;
  margin-top: 0.4em;
}
.qr img {
  width: calc(11 * var(--u));
  height: calc(11 * var(--u));
  border-radius: 0.4em;
}
.qr p {
  max-width: calc(20 * var(--u));
  margin: 0;
  font-weight: 700;
}
.settings {
  position: absolute;
  inset: 12% 22%;
  display: flex;
  flex-direction: column;
  gap: 0.7em;
  padding: 1.6em 2em;
  background: #031b20f7;
  border: 1px solid var(--gold);
  border-radius: 1em;
  pointer-events: auto;
  font-size: 1.05em;
}
.settings form {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5em;
  align-items: center;
}
.settings label {
  width: 100%;
  font-weight: 700;
}
.settings input {
  flex: 1;
}
.error {
  margin: 0;
  color: #ffb08c;
  font-weight: 800;
}
.attract {
  position: absolute;
  left: 6%;
  top: 50%;
  transform: translateY(-50%);
  font-size: calc(1.8 * var(--u));
}
.attract h1 {
  font-size: 4.6em;
}
.call {
  margin: 0.35em 0 0.2em;
  font-size: 2.1em;
  font-weight: 900;
  color: var(--gold);
  animation: breathe 3.2s ease-in-out infinite;
}
.sub {
  margin: 0 0 0.9em;
  font-weight: 700;
}
.mini {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.2em;
  width: calc(32 * var(--u));
}
.mini li {
  display: grid;
  grid-template-columns: 1.6em 1.7em 1fr auto;
  align-items: center;
  gap: 0.5em;
}
.mini em {
  font-style: normal;
}
.face {
  display: grid;
  place-items: center;
  width: 1.7em;
  height: 1.7em;
  border-radius: 50%;
  object-fit: cover;
  background: #173b33;
  border: 1px solid #fff1bd80;
  font-style: normal;
  font-weight: 800;
  font-size: 0.95em;
  color: var(--gold);
}
.face.big {
  width: 2.6em;
  height: 2.6em;
  vertical-align: middle;
  margin-right: 0.4em;
}
.greet {
  color: var(--gold);
}
.greet.smile {
  font-size: 2.3em;
}
.mic {
  display: inline-block;
  width: 0.7em;
  height: 0.7em;
  margin-right: 0.4em;
  border-radius: 50%;
  background: #ff8b5e;
  animation: breathe 1.2s ease-in-out infinite;
}
.timer {
  position: absolute;
  top: 3%;
  left: 50%;
  translate: -50% 0;
  display: grid;
  justify-items: center;
  padding: 0.3em 1.1em 0.4em;
  border-radius: 0.6em;
  background: #072427d9;
  border: 1px solid #fff1bd50;
  font-size: calc(1.6 * var(--u));
  text-shadow: 0 2px 4px #061823a6;
}
.timer b {
  font-size: 2.6em;
  font-weight: 950;
  line-height: 1;
}
.timer span {
  font-weight: 800;
  color: var(--gold);
}
.timer.late b {
  color: #ffb08c;
}
.sparks {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.sparks i {
  position: absolute;
  top: -5%;
  font-style: normal;
  font-size: calc(3 * var(--u));
  animation: fall 4.8s linear infinite;
  opacity: 0.85;
}
@keyframes fall {
  to {
    transform: translateY(110vh) rotate(260deg);
  }
}
@keyframes breathe {
  50% {
    opacity: 0.72;
  }
}
@media (prefers-reduced-motion: reduce) {
  .sparks i,
  .call {
    animation: none;
  }
  .sparks i {
    top: 8%;
  }
}
</style>
