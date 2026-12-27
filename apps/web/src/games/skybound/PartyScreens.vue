<script setup lang="ts">
/**
 * Party mode's screens: who plays next and how to start, the results with tonight's top 10,
 * the attract loop when nobody is around, the round timer and the party settings.
 * Everything works with a TV remote (arrows and OK) as well as touch and the keyboard.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  CameraHelp,
  PositionGuide,
  getVoice,
  usePlacement,
  usePlayerPhoto,
  useQrDataUrl,
  vFitScreen,
} from '@mp/game-kit';
import { Greeter } from './greeter';
import { laneEdge, partySeconds } from './run';
import { mode, runners, who } from './mode';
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
import { midnightView, partyLabel } from './newYear';
import FireworksSky from './FireworksSky.vue';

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
      return 'Hold still…';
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
  hue: ['#ffcf59', '#ff7cc4', '#7fe9ff', '#fff5cb'][i % 4],
}));

// --- the New Year look: the year on the pill, the midnight countdown, the attract loop ---
const now = ref(new Date());
const label = computed(() => partyLabel(now.value));
const midnight = computed(() => midnightView(now.value));
/** The attract loop shows the call to play, then tonight's top 10, in turn. */
const attractView = ref<'call' | 'board'>('call');
let seconds = 0;
const second = setInterval(() => {
  now.value = new Date();
  seconds = screen.value === 'attract' ? seconds + 1 : 0;
  if (seconds && seconds % 12 === 0 && board.value.length)
    attractView.value = attractView.value === 'call' ? 'board' : 'call';
  if (!seconds) attractView.value = 'call';
}, 1000);
onBeforeUnmount(() => clearInterval(second));
const rings = ['gold', 'silver', 'bronze'] as const;
const ring = (i: number) => rings[i] ?? 'plain';
const top3 = computed(() => board.value.slice(0, 3));
/** Podium order: second, first, third. */
const podium = computed(() =>
  [1, 0, 2].filter((i) => board.value[i]).map((i) => ({ e: board.value[i]!, i })),
);
const rest = computed(() => board.value.slice(3, 10).map((e, k) => ({ e, i: k + 3 })));
const celebrate = computed(
  () =>
    (screen.value === 'results' && !!last.value?.highScore) || midnight.value?.kind === 'cheers',
);
/** The three steps beside the camera: done, now, or still to come. */
const steps = computed(() => {
  const g = greet.value.step;
  const list = [
    {
      key: 'box',
      text: 'Step into the box',
      sub: props.hint === 'ok' ? 'You are in. Great spot!' : step.value,
      state: props.hint === 'ok' ? 'done' : 'now',
    },
    {
      key: 'name',
      text: 'Say your name',
      sub: partyState.named ? partyState.player : g === 'listening' ? 'Listening…' : 'When I ask',
      state: partyState.named
        ? 'done'
        : g === 'asking' || g === 'listening' || g === 'missed'
          ? 'now'
          : 'next',
    },
  ];
  if (partyState.data.photos)
    list.push({
      key: 'photo',
      text: 'Smile for the board',
      sub: partyState.photo
        ? 'Photo taken'
        : g === 'smile' && greet.value.count
          ? `Photo in ${greet.value.count}…`
          : 'A quick photo',
      state: partyState.photo ? 'done' : g === 'smile' ? 'now' : 'next',
    });
  return list;
});
const figure =
  'M12 2.5a2.2 2.2 0 1 1 0 4.4a2.2 2.2 0 0 1 0-4.4Zm-5.6 4.9 4.1 1.3h3l3.6-3.4 1.2 1.2-3.9 4.1v4.2l2.4 6.7-1.7.6-2.6-6.3h-1l-2.6 6.3-1.7-.6 2.4-6.7v-4.4l-3.6-1.1Z';
</script>

<template>
  <div ref="root" class="party" :data-screen="screen" data-testid="party">
    <FireworksSky
      :active="screen === 'attract' || screen === 'title' || screen === 'results'"
      :party="celebrate"
      :lite="partyState.lite"
    />

    <!-- Nobody around: the runner plays by itself behind this. -->
    <section v-if="screen === 'attract'" v-fit-screen class="attract" data-testid="party-attract">
      <template v-if="attractView === 'call' || !board.length">
        <div class="brand">
          <h1 class="logo">Skybound</h1>
          <span class="pill">{{ label }}</span>
        </div>
        <div class="panel callout">
          <svg class="figure" viewBox="0 0 24 24" aria-hidden="true"><path :d="figure" /></svg>
          <div>
            <p class="call">Step into the box to play</p>
            <p class="sub">
              60-second rounds · raise a hand to start
              <template v-if="leader"> · beat {{ leader.name }}</template>
            </p>
          </div>
        </div>
        <aside class="panel champions" aria-label="Tonight's champions">
          <h2>Tonight's champions</h2>
          <ol v-if="board.length" class="mini">
            <li v-for="(e, i) in top3" :key="e.id">
              <span class="medal" :class="ring(i)" :style="{ '--s': i ? '4.2em' : '5em' }">
                <img v-if="photoOf(e)" class="pic" :src="photoOf(e)!" alt="" />
                <i v-else class="pic" aria-hidden="true">{{ e.name.charAt(0) }}</i>
                <b class="badge">{{ i + 1 }}</b>
              </span>
              <div>
                <em>{{ e.name }}</em><strong class="gold-text">{{ e.score }}</strong>
              </div>
            </li>
          </ol>
          <p class="sub center">
            {{
              leader ? `Beat ${leader.score} to take the crown` : "Be the first on tonight's board"
            }}
          </p>
        </aside>
      </template>
      <template v-else>
        <div class="brand">
          <h1 class="logo small" data-testid="party-scoreboard">Tonight's top 10</h1>
          <span class="pill">{{ label }}</span>
        </div>
        <div class="podium" aria-label="Tonight's top 3">
          <div v-for="p in podium" :key="p.e.id" class="step-block" :class="ring(p.i)">
            <span class="medal" :class="ring(p.i)" :style="{ '--s': p.i ? '6em' : '7.4em' }">
              <img v-if="photoOf(p.e)" class="pic" :src="photoOf(p.e)!" alt="" />
              <i v-else class="pic" aria-hidden="true">{{ p.e.name.charAt(0) }}</i>
            </span>
            <em>{{ p.e.name }}</em>
            <div class="block">
              <b class="place">{{ p.i + 1 }}</b><strong>{{ p.e.score }}</strong>
            </div>
          </div>
        </div>
        <ol class="rows" :start="4">
          <li v-for="r in rest" :key="r.e.id" :class="{ me: r.e.id === last?.entry.id }">
            <span class="num">{{ r.i + 1 }}</span>
            <span class="medal plain" style="--s: 2.4em">
              <img v-if="photoOf(r.e)" class="pic" :src="photoOf(r.e)!" alt="" />
              <i v-else class="pic" aria-hidden="true">{{ r.e.name.charAt(0) }}</i>
            </span>
            <em>{{ r.e.name }}</em><strong class="gold-text">{{ r.e.score }}</strong>
          </li>
        </ol>
      </template>
      <div v-if="midnight" class="midnight" data-testid="party-midnight" role="timer">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
        <template v-if="midnight.kind === 'countdown'">
          <span>{{ midnight.label }}</span><b>{{ midnight.time }}</b>
        </template>
        <b v-else>{{ midnight.label }}</b>
        <small>· {{ rounds }} {{ rounds === 1 ? 'round' : 'rounds' }} tonight</small>
      </div>
    </section>

    <section
      v-else-if="screen === 'title'"
      v-fit-screen
      class="screen next-up"
      data-testid="party-title"
    >
      <div class="brand top">
        <h1 class="logo small">Skybound</h1>
        <span class="pill">{{ label }} · {{ partySeconds }}-second rounds</span>
      </div>
      <div v-if="body" class="view panel glow">
        <span class="tag"><i aria-hidden="true"></i>Camera</span>
        <div class="camera-frame" :style="{ '--aspect': placement?.aspect ?? 16 / 9 }">
          <div v-if="source === 'webcam'" ref="preview" class="picture"></div>
          <PositionGuide :placement="placement" :lane-edge="laneEdge" variant="frame" />
        </div>
        <span class="box-label">Play box</span>
      </div>
      <aside v-else class="panel board" aria-label="Tonight's top 10">
        <h2>Tonight's top 10</h2>
        <ol v-if="board.length" data-testid="party-board">
          <li v-for="(e, i) in board" :key="e.id" :class="{ me: e.id === last?.entry.id }">
            <span class="num">{{ i + 1 }}</span>
            <span class="medal" :class="ring(i)" style="--s: 2.2em">
              <img v-if="photoOf(e)" class="pic" :src="photoOf(e)!" alt="" />
              <i v-else class="pic" aria-hidden="true">{{ e.name.charAt(0) }}</i>
            </span>
            <em>{{ e.name }}</em><strong class="gold-text">{{ e.score }}</strong>
          </li>
        </ol>
        <p v-else class="empty">No scores yet. Be the first!</p>
      </aside>

      <div class="side">
        <div class="bubble">
          <span class="mic-badge" :class="{ on: greet.step === 'listening' }" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M6 11a6 6 0 0 0 12 0M12 17v4" />
            </svg>
          </span>
          <div>
            <p
              v-if="greetText"
              class="say greet"
              :class="greet.step"
              data-testid="party-greet"
              role="status"
            >
              {{ greetText }}
            </p>
            <p
              v-else
              class="say step"
              :class="{ ok: hint === 'ok' || !body }"
              data-testid="party-step"
              role="status"
            >
              {{ step }}
              <CameraHelp />
            </p>
            <p v-if="greet.step === 'heard' && greet.heard" class="heard">
              I heard “{{ greet.heard }}”
            </p>
          </div>
        </div>
        <p v-if="crowd" class="crowd" data-testid="party-crowd">
          One player at a time. Everyone else, please step back.
        </p>
        <ol v-if="body" class="steps" aria-label="Before the round">
          <li v-for="(s, i) in steps" :key="s.key" :class="s.state">
            <span class="tick" aria-hidden="true">{{ s.state === 'done' ? '✓' : i + 1 }}</span>
            <div>
              <b>{{ s.text }}</b><small>{{ s.sub }}</small>
            </div>
          </li>
        </ol>
        <div class="who">
          <span class="medal gold" style="--s: 3.2em">
            <img
              v-if="partyState.photo"
              class="pic"
              :src="partyState.photo"
              alt=""
              data-testid="party-photo"
            />
            <i v-else class="pic" aria-hidden="true">{{ partyState.player.charAt(0) }}</i>
          </span>
          <span class="label">Next player</span
          ><b data-testid="party-player">{{ partyState.player }}</b>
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
          <button
            type="button"
            class="chip"
            data-testid="party-runner"
            @click="who = who === 'man' ? 'woman' : 'man'"
          >
            Runner: {{ runners.find((it) => it.id === who)!.name }}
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
            {{ body ? 'Raise a hand to start' : 'Start round' }}<span v-if="!body">Enter ↵</span>
          </button>
          <button type="button" class="small" data-testid="party-settings" @click="openSettings">
            Settings
          </button>
        </div>
        <p v-if="body && partyState.data.photos" class="note" data-testid="party-photo-note">
          Your photo goes on tonight's board and stays on this device.
        </p>
        <p class="count" data-testid="party-rounds">
          {{ rounds }} {{ rounds === 1 ? 'round' : 'rounds' }} played tonight
          <template v-if="partyState.unsaved"> · this device can't save the scores</template>
          <template v-if="midnight">
            ·
            {{
              midnight.kind === 'countdown' ? `${midnight.label} ${midnight.time}` : midnight.label
            }}
          </template>
        </p>
      </div>
      <div
        v-if="settings"
        v-fit-screen
        data-fit-ignore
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

    <section
      v-else-if="screen === 'results' && last"
      v-fit-screen
      class="screen results"
      :class="{ high: last.highScore }"
      data-testid="party-results"
    >
      <div v-if="last.highScore" class="sparks" aria-hidden="true" data-fit-ignore>
        <i
          v-for="(s, i) in sparks"
          :key="i"
          :style="{ left: s.left, animationDelay: s.delay, color: s.hue }"
          >✦</i
        >
      </div>
      <h1 class="headline" :class="{ pink: last.highScore }" data-testid="party-headline">
        {{
          last.highScore
            ? 'New high score!'
            : last.rank <= 10
              ? `Top 10 · number ${last.rank}`
              : 'Round over'
        }}
      </h1>
      <div class="hero">
        <span class="laurel" :class="{ crowned: last.highScore }">
          <span v-if="last.highScore" class="crown" aria-hidden="true"></span>
          <span class="medal gold" style="--s: 15em">
            <img
              v-if="photoOf(last.entry)"
              class="pic"
              :src="photoOf(last.entry)!"
              alt=""
              data-testid="party-result-photo"
            />
            <i v-else class="pic" aria-hidden="true">{{ last.entry.name.charAt(0) }}</i>
          </span>
        </span>
        <p class="name plate">{{ last.entry.name }}</p>
        <div v-if="qr" class="qr panel" data-testid="party-qr">
          <img :src="qr" width="220" height="220" alt="QR code for the feedback form" />
          <p><b>How did it feel?</b> Scan for 3 quick questions.</p>
        </div>
      </div>
      <div class="card">
        <span class="label">Score</span>
        <p class="score gold-text" data-testid="party-score">
          {{ last.entry.score }}<small> pts</small>
        </p>
        <p class="rank pill" data-testid="party-rank">
          Number {{ last.rank }} of {{ players }} tonight
        </p>
        <div class="stats">
          <div class="panel">
            <b>{{ last.entry.metres }} m</b><span>Distance</span>
          </div>
          <div class="panel">
            <b>{{ last.entry.coins }}</b><span>Coins</span>
          </div>
          <div class="panel">
            <b>{{ last.stumbles }}</b><span>Stumbles</span>
          </div>
        </div>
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
          <button type="button" class="small blue" data-testid="party-next" @click="newPlayer">
            Next player
          </button>
        </div>
        <p v-if="body" class="step" :class="{ ok: hint === 'ok' }">{{ step }}<CameraHelp /></p>
        <ol class="strip" data-testid="party-board" aria-label="Tonight's top 5">
          <li
            v-for="(e, i) in board.slice(0, 5)"
            :key="e.id"
            :class="{ me: e.id === last.entry.id }"
          >
            <span class="num">{{ i + 1 }}</span><em>{{ e.name }}</em
            ><b>{{ e.score }}</b>
          </li>
          <li v-if="last.rank > 5" class="me">
            <span class="num">{{ last.rank }}</span><em>{{ last.entry.name }}</em
            ><b>{{ last.entry.score }}</b>
          </li>
        </ol>
      </div>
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
/* Festive type, bundled with their SIL Open Font Licence files (see THIRD_PARTY_NOTICES.md). */
@font-face {
  font-family: 'Skybound Lilita';
  src: url('./art/fonts/LilitaOne-Regular.ttf') format('truetype');
  font-display: swap;
}
@font-face {
  font-family: 'Skybound Baloo';
  src: url('./art/fonts/Baloo2.ttf') format('truetype');
  font-weight: 400 800;
  font-display: swap;
}
.party {
  --gold: #ffcf59;
  --gold-deep: #c9761a;
  --pink: #ff5fae;
  --navy: #0a0f30;
  --ink: #2b1500;
  --mist: #c8ccf5;
  --display:
    'Cooper Black', 'Cooper Std', 'Arial Rounded MT Bold', 'Trebuchet MS', system-ui, sans-serif;
  --u: min(1vw, 1.78vh);
  position: absolute;
  inset: 0;
  pointer-events: none;
  color: #fffbed;
  font-family: 'Skybound Baloo', 'Segoe UI', system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
}
.party[data-screen='title'],
.party[data-screen='results'],
.party[data-screen='attract'] {
  background:
    radial-gradient(120% 80% at 50% 0%, transparent 40%, #050820b3 100%),
    linear-gradient(90deg, #070b25d9 0%, #0a0f30a6 45%, #0a0f3059 70%, #070b2599 100%);
}
.party[data-screen='results'] {
  background: linear-gradient(0deg, #070b25e6, #0a0f30b3 60%, #0a0f3080);
}

/* --- shared pieces --- */
.logo,
.headline,
.call,
.say,
.gold-text,
.score,
.place {
  font-family: var(--display);
  font-weight: 900;
}
.logo {
  margin: 0;
  font-size: 7em;
  line-height: 0.95;
  text-transform: uppercase;
  letter-spacing: 0.01em;
  background: linear-gradient(180deg, #fff6c2 0%, #ffd45a 48%, #f19a1e 72%, #ffcf59 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-stroke: 0.035em #5a2a06;
  filter: drop-shadow(0 0.05em 0 #5a2a06) drop-shadow(0 0.1em 0.12em #0009);
  transform: skewX(-6deg);
  transform-origin: left bottom;
}
.logo.small {
  font-size: 4em;
}
.gold-text {
  color: var(--gold);
  text-shadow:
    0 0.06em 0 #6b3608,
    0 0.12em 0.2em #0008;
}
.pill {
  display: inline-block;
  padding: 0.4em 1.2em;
  border-radius: 99em;
  background: linear-gradient(180deg, #ff7cc4, #e23f97);
  border: 0.12em solid #ffd0ea;
  box-shadow: 0 0 1.2em #ff5fae80;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  white-space: nowrap;
}
.brand {
  display: grid;
  justify-items: start;
  gap: 0.8em;
}
.panel {
  background: linear-gradient(180deg, #161c52d9, #0b1038e6);
  border: 0.14em solid #ffe39a99;
  border-radius: 1.2em;
  box-shadow:
    0 0 1.6em #ffcf5926,
    inset 0 0.1em 0 #ffffff1f;
}
.panel.glow {
  border-color: #ffe39a;
  box-shadow:
    0 0 2.4em #ffb13b80,
    inset 0 0.1em 0 #ffffff1f;
}
h2 {
  margin: 0 0 0.6em;
  color: var(--gold);
  text-transform: uppercase;
  letter-spacing: 0.12em;
  font-size: 1.1em;
  font-weight: 900;
}
.label,
.count,
.note,
.stats span,
.who .label {
  color: var(--mist);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  font-size: 0.8em;
}
.count,
.note {
  margin: 0;
}
.center {
  text-align: center;
}

/* Photo medallions: a ring of gold, silver or bronze around the face, a number on the rim. */
.medal {
  --s: 3em;
  --ring: linear-gradient(160deg, #fff0a8, #f5b028 55%, #9a5a0a);
  position: relative;
  display: inline-grid;
  flex: none;
  place-items: center;
  width: var(--s);
  height: var(--s);
  padding: calc(var(--s) * 0.07);
  border-radius: 50%;
  background: var(--ring);
  box-sizing: border-box;
}
.medal.silver {
  --ring: linear-gradient(160deg, #ffffff, #c4cbe0 55%, #6e7896);
}
.medal.bronze {
  --ring: linear-gradient(160deg, #ffd9b0, #d7833f 55%, #7a3c15);
}
.medal.plain {
  --ring: linear-gradient(160deg, #c8ccf5, #6d74b8);
}
.medal.gold {
  box-shadow: 0 0 calc(var(--s) * 0.25) #ffc84a73;
}
.pic {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  background: linear-gradient(180deg, #6e58e0, #2e2384);
  font-style: normal;
  font-family: var(--display);
  font-weight: 900;
  font-size: calc(var(--s) * 0.42);
  color: #fff3c4;
}
.badge {
  position: absolute;
  top: -4%;
  right: -4%;
  display: grid;
  place-items: center;
  width: 34%;
  height: 34%;
  border-radius: 50%;
  background: var(--ring);
  color: var(--navy);
  font-size: calc(var(--s) * 0.2);
  font-weight: 900;
  border: calc(var(--s) * 0.025) solid #fffbe8;
}

/* --- attract: the call to play, tonight's champions, then the top 10 --- */
.attract {
  position: absolute;
  inset: 0;
  font-size: calc(1.6 * var(--u));
}
.attract > .brand {
  position: absolute;
  left: 5%;
  top: 9%;
}
.callout {
  position: absolute;
  left: 5%;
  top: 46%;
  width: calc(46 * var(--u));
  display: flex;
  align-items: center;
  gap: 1.4em;
  padding: 1.5em 1.8em;
}
.figure {
  flex: none;
  width: 4.6em;
  height: 4.6em;
  padding: 0.5em;
  border: 0.16em solid var(--gold);
  border-radius: 0.6em;
  fill: #fff;
}
.call {
  margin: 0 0 0.3em;
  font-size: 2.6em;
  line-height: 1.05;
  color: var(--gold);
  text-transform: uppercase;
  animation: breathe 3.2s ease-in-out infinite;
}
.sub {
  margin: 0;
  color: var(--mist);
  font-weight: 700;
}
.champions {
  position: absolute;
  right: 4%;
  top: 8%;
  width: calc(24 * var(--u));
  padding: 1.4em 1.4em 1.2em;
  text-align: center;
}
.mini {
  margin: 0 0 0.8em;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 1.1em;
  text-align: left;
}
.mini li {
  display: flex;
  align-items: center;
  gap: 0.9em;
}
.mini li div {
  display: grid;
}
.mini em {
  font-style: normal;
  font-weight: 800;
  font-size: 1.5em;
}
.mini strong {
  font-size: 1.7em;
}
.midnight {
  position: absolute;
  left: 50%;
  bottom: 5%;
  translate: -50% 0;
  display: flex;
  align-items: center;
  gap: 0.7em;
  padding: 0.55em 1.6em;
  border-radius: 99em;
  background: #0b1038e6;
  border: 0.14em solid #ff7cc4;
  box-shadow: 0 0 1.4em #ff5fae66;
  white-space: nowrap;
  font-size: 1.2em;
}
.midnight svg {
  width: 1.4em;
  height: 1.4em;
  fill: none;
  stroke: var(--gold);
  stroke-width: 2.2;
  stroke-linecap: round;
}
.midnight span {
  color: #ff9fd2;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.midnight b {
  color: var(--gold);
  font-family: var(--display);
  font-size: 1.5em;
}
.midnight small {
  color: var(--mist);
  font-weight: 700;
  font-size: 0.8em;
}
.podium {
  position: absolute;
  left: 4%;
  bottom: 0;
  display: flex;
  align-items: flex-end;
  gap: 1em;
}
.step-block {
  display: grid;
  justify-items: center;
  gap: 0.4em;
}
.step-block em {
  font-style: normal;
  font-weight: 900;
  font-size: 1.6em;
}
.block {
  display: grid;
  justify-items: center;
  align-content: start;
  width: calc(14 * var(--u));
  padding-top: 0.6em;
  border-radius: 0.4em 0.4em 0 0;
  background: linear-gradient(180deg, #e9ecff, #9ea6c8);
  color: #2a2f52;
}
.step-block.gold .block {
  height: calc(28 * var(--u));
  background: linear-gradient(180deg, #ffe27e, #d88d1e);
  color: #4a2200;
}
.step-block.silver .block {
  height: calc(22 * var(--u));
}
.step-block.bronze .block {
  height: calc(17 * var(--u));
  background: linear-gradient(180deg, #f6b585, #a6562a);
  color: #3a1606;
}
.place {
  font-size: 4em;
  line-height: 1;
}
.block strong {
  font-size: 1.8em;
  font-weight: 900;
}
.rows {
  position: absolute;
  right: 4%;
  top: 7%;
  width: calc(42 * var(--u));
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.6em;
}
.rows li,
.board li {
  display: grid;
  grid-template-columns: 2.2em auto 1fr auto;
  align-items: center;
  gap: 0.8em;
  padding: 0.45em 1em;
  border-radius: 0.9em;
  background: linear-gradient(180deg, #161c52d9, #0b1038e6);
  border: 0.1em solid #8f97d866;
}
.rows li.me,
.board li.me {
  border-color: var(--pink);
  box-shadow: 0 0 1em #ff5fae66;
}
.rows em,
.board em {
  font-style: normal;
  font-weight: 800;
  font-size: 1.4em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rows strong {
  font-size: 1.6em;
}
.num {
  display: grid;
  place-items: center;
  width: 1.9em;
  height: 1.9em;
  border-radius: 50%;
  border: 0.1em solid #8f97d8;
  font-weight: 900;
}

/* --- title: the camera, the greeting and the steps --- */
.screen {
  position: absolute;
  inset: 0;
  font-size: calc(1.5 * var(--u));
}
/* Not `.title`: the kit's global `.title` (gradient text) would hide every name here. */
.next-up {
  display: grid;
  grid-template-columns: calc(52 * var(--u)) calc(36 * var(--u));
  grid-template-rows: auto 1fr;
  justify-content: space-between;
  align-items: center;
  column-gap: 3%;
  padding: 3% 4% 2%;
  box-sizing: border-box;
}
.brand.top {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 1.2em;
}
.view {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 16 / 11;
  overflow: hidden;
  background: #0b0f2c;
}
.camera-frame {
  position: relative;
  aspect-ratio: var(--aspect);
  width: 100%;
  max-height: 100%;
  background: linear-gradient(180deg, #1b1e48, #2a2350);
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
  opacity: 0.9;
}
.picture :deep(video),
.picture :deep(img) {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.picture :deep(video) {
  transform: scaleX(-1);
}
.view :deep(.pg-warning) {
  max-width: 80%;
  white-space: normal;
  text-align: center;
  font-size: 0.9em;
}
.tag,
.box-label {
  position: absolute;
  z-index: 1;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.tag {
  top: 1em;
  left: 1em;
  display: flex;
  align-items: center;
  gap: 0.5em;
  padding: 0.3em 0.9em;
  border-radius: 99em;
  background: #050820e6;
}
.tag i {
  width: 0.7em;
  height: 0.7em;
  border-radius: 50%;
  background: #ff4f6a;
}
.box-label {
  bottom: 1em;
  left: 50%;
  translate: -50% 0;
  padding: 0.3em 0.9em;
  border-radius: 0.4em;
  background: var(--gold);
  color: var(--navy);
}
.side {
  display: grid;
  gap: 0.8em;
  align-content: center;
}
.bubble {
  display: flex;
  align-items: center;
  gap: 1em;
  padding: 1em 1.3em;
  border-radius: 1.2em;
  background: #fff7e6f2;
  color: #3a2e50;
}
.mic-badge {
  display: grid;
  place-items: center;
  flex: none;
  width: 3.4em;
  height: 3.4em;
  border-radius: 50%;
  background: var(--pink);
}
.mic-badge svg {
  width: 1.7em;
  height: 1.7em;
  fill: none;
  stroke: #fff;
  stroke-width: 2.2;
  stroke-linecap: round;
}
.mic-badge.on {
  animation: breathe 1.2s ease-in-out infinite;
}
.say {
  margin: 0;
  font-size: 2.1em;
  line-height: 1.05;
  color: #e23f97;
}
.say.step {
  color: #4a3f6b;
}
.say.step.ok,
.say.greet {
  color: #e23f97;
}
.say.smile {
  font-size: 2.6em;
}
.heard {
  margin: 0.3em 0 0;
  font-weight: 700;
  color: #6a5f86;
}
.crowd {
  margin: 0;
  padding: 0.45em 0.8em;
  border-radius: 0.6em;
  background: #6b1f45e6;
  border: 0.1em solid var(--pink);
  font-weight: 800;
}
.steps {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.5em;
}
.steps li {
  display: flex;
  align-items: center;
  gap: 0.9em;
  padding: 0.55em 1em;
  border-radius: 0.9em;
  background: #0b1038d9;
  border: 0.1em solid #8f97d866;
}
.steps li.now {
  border-color: var(--pink);
  box-shadow: 0 0 1em #ff5fae59;
}
.steps li.next {
  opacity: 0.7;
}
.steps li div {
  display: grid;
}
.steps b {
  font-size: 1.3em;
  font-weight: 900;
}
.steps li.now b {
  color: #ffb6dc;
}
.steps small {
  color: var(--mist);
  font-weight: 700;
}
.tick {
  display: grid;
  place-items: center;
  flex: none;
  width: 2em;
  height: 2em;
  border-radius: 50%;
  border: 0.14em solid var(--pink);
  color: #ffb6dc;
  font-weight: 900;
}
.steps li.done .tick {
  background: var(--gold);
  border-color: var(--gold);
  color: var(--navy);
}
.who {
  display: flex;
  align-items: center;
  gap: 0.7em;
}
.who b {
  font-size: 1.6em;
  font-weight: 900;
}
.board {
  align-self: center;
  padding: 1.2em 1.4em;
}
.board ol {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.35em;
}
.board li {
  padding: 0.3em 0.8em;
}
.board em {
  font-size: 1.15em;
}
.empty {
  margin: 0.6em 0 0;
  color: var(--mist);
}

/* --- buttons and inputs --- */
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
  border-radius: 99em;
  font-weight: 850;
}
button:focus-visible,
input:focus-visible {
  outline: 0.18em solid #fff;
  outline-offset: 0.16em;
}
.chip,
.small {
  background: #0b1038e6;
  color: #eef0ff;
  border: max(1px, 0.09em) solid #8f97d8;
  padding: 0.55em 1em;
}
.chip[aria-pressed='true'] {
  border-color: var(--gold);
  color: var(--gold);
}
.small.blue {
  background: linear-gradient(180deg, #4a5bc0, #263296);
  border-color: #aab4ff;
  height: 3.2em;
  padding: 0 1.6em;
  font-size: 1.15em;
  text-transform: uppercase;
  box-shadow: 0 0.22em #141a5c;
}
.danger {
  border-color: #ff9b6b;
  color: #ffd2bd;
}
.start {
  display: flex;
  align-items: center;
  gap: 1.2em;
  background: linear-gradient(180deg, #fff0a8, #ffc845 55%, #f0961e);
  color: var(--ink);
  border: 0.1em solid #fff6cf;
  box-shadow:
    0 0.22em #a85b10,
    0 0.45em 0.8em #0009,
    0 0 1.6em #ffc84a59;
  height: 3.2em;
  padding: 0 1.6em;
  font-size: 1.2em;
  font-weight: 900;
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
  padding: 0.55em 0.9em;
  border-radius: 0.6em;
  border: max(1px, 0.09em) solid var(--gold);
  background: #070b25;
  color: #fffbed;
}
.settings {
  position: absolute;
  inset: 12% 22%;
  display: flex;
  flex-direction: column;
  gap: 0.7em;
  padding: 1.6em 2em;
  background: #0a0f30f7;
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

/* --- results: the crowned photo, the score and the next step --- */
.results {
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: auto 1fr;
  align-items: center;
  padding: 2% 5% 3%;
  box-sizing: border-box;
}
.headline {
  grid-column: 1 / -1;
  justify-self: center;
  margin: 0;
  font-size: 4.6em;
  text-transform: uppercase;
  color: var(--gold);
  text-shadow:
    0 0.05em 0 #6b3608,
    0 0.1em 0.2em #0009;
}
.headline.pink {
  color: #ff8fcb;
  text-shadow:
    0 0.05em 0 #7a0f4a,
    0 0.1em 0.2em #0009,
    0 0 0.6em #ff5fae80;
}
.hero {
  display: grid;
  justify-items: center;
  gap: 0.2em;
}
.laurel {
  position: relative;
  display: grid;
  place-items: center;
  padding: 1.4em;
  border-radius: 50%;
}
.laurel.crowned {
  background: radial-gradient(circle, transparent 62%, #ffcf5938 63%, transparent 74%);
}
.crown {
  position: absolute;
  top: -1.2em;
  left: 50%;
  translate: -50% 0;
  z-index: 1;
  width: 6em;
  height: 3.6em;
  background: linear-gradient(180deg, #fff0a8, #f5b028 60%, #b8680e);
  clip-path: polygon(
    0 100%,
    0 30%,
    20% 60%,
    35% 10%,
    50% 55%,
    65% 10%,
    80% 60%,
    100% 30%,
    100% 100%
  );
  filter: drop-shadow(0 0.15em 0.2em #0008);
}
.hero:has(.qr) .medal {
  --s: 10em !important;
}
.plate {
  margin: -1.4em 0 0;
  z-index: 1;
  padding: 0.25em 1.6em;
  border-radius: 99em;
  background: linear-gradient(180deg, #fff0a8, #ffc845 55%, #f0961e);
  color: var(--ink);
  font-family: var(--display);
  font-size: 2.6em;
  font-weight: 900;
  text-transform: uppercase;
  box-shadow: 0 0.12em #a85b10;
}
.card {
  display: grid;
  justify-items: start;
  gap: 0.7em;
}
.score {
  margin: 0;
  font-size: 9em;
  line-height: 0.9;
}
.score small {
  font-size: 0.3em;
}
.rank {
  margin: 0;
  background: linear-gradient(180deg, #161c52, #0b1038);
  border-color: var(--gold);
  box-shadow: none;
  color: #fff;
}
.stats {
  display: flex;
  gap: 0.7em;
}
.stats div {
  display: grid;
  justify-items: center;
  gap: 0.1em;
  min-width: 6.5em;
  padding: 0.5em 0.8em;
  border-radius: 0.8em;
}
.stats b {
  font-size: 1.6em;
}
.step {
  margin: 0;
  font-size: 1.4em;
  font-weight: 900;
  color: var(--mist);
}
.step.ok {
  color: var(--gold);
}
.strip {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4em;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.9em;
}
.strip li {
  display: flex;
  align-items: center;
  gap: 0.4em;
  padding: 0.25em 0.8em 0.25em 0.3em;
  border-radius: 99em;
  background: #0b1038d9;
  border: 0.1em solid #8f97d866;
}
.strip li.me {
  border-color: var(--pink);
}
.strip .num {
  width: 1.6em;
  height: 1.6em;
}
.strip em {
  font-style: normal;
  font-weight: 800;
}
/* Under the player's name, so it never covers the name or the photo. */
.qr {
  margin-top: 0.8em;
  display: flex;
  align-items: center;
  gap: 0.8em;
  padding: 0.7em;
}
.qr img {
  width: calc(10 * var(--u));
  height: calc(10 * var(--u));
  border-radius: 0.4em;
  background: #fff;
}
.qr p {
  max-width: calc(12 * var(--u));
  margin: 0;
  font-weight: 700;
}
.qr b {
  display: block;
  font-size: 1.3em;
}

/* --- the round clock while playing --- */
.timer {
  position: absolute;
  top: 3%;
  left: 50%;
  translate: -50% 0;
  display: grid;
  justify-items: center;
  padding: 0.3em 1.3em 0.4em;
  border-radius: 1em;
  background: #0b1038e0;
  border: 0.12em solid #ffe39a99;
  font-size: calc(1.6 * var(--u));
  text-shadow: 0 2px 4px #050820a6;
}
.timer b {
  font-family: var(--display);
  font-size: 2.6em;
  font-weight: 900;
  line-height: 1;
  color: var(--gold);
}
.timer span {
  font-weight: 800;
  color: #ffb6dc;
}
.timer.late b {
  color: #ff8fcb;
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
  font-size: calc(2.4 * var(--u));
  animation: fall 5.2s linear infinite;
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
/* A phone on its side: the top 10 in two columns, so the screen needs little shrinking. */
@media (min-aspect-ratio: 1/1) and (max-height: 32rem) {
  .board ol {
    grid-template-rows: repeat(5, auto);
    grid-auto-flow: column;
    column-gap: 0.5em;
  }
  .board li {
    grid-template-columns: 1.9em auto minmax(0, 1fr) auto;
    gap: 0.5em;
    padding: 0.3em 0.6em;
  }
}
/* A phone held upright: one column, sized by the width (everything still shrinks to fit). */
@media (max-aspect-ratio: 1/1) {
  .party {
    --u: 2.3vw;
  }
  .party[data-screen] {
    background: linear-gradient(0deg, #070b25f0, #0a0f30c7 55%, #0a0f3080);
  }
  .next-up {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: none;
    align-content: center;
    row-gap: 1.2em;
    padding: max(14%, 4.5em) 5% 5%;
  }
  .brand.top {
    flex-wrap: wrap;
    gap: 0.6em 1em;
  }
  .board ol {
    grid-template-rows: repeat(5, auto);
    grid-auto-flow: column;
    column-gap: 0.5em;
  }
  .board li {
    grid-template-columns: 1.9em auto minmax(0, 1fr) auto;
    gap: 0.5em;
    padding: 0.3em 0.6em;
  }
  .view {
    aspect-ratio: 4 / 3;
  }
  input {
    width: 100%;
    flex: 1;
  }
  .type {
    flex-wrap: nowrap;
  }
  .settings {
    inset: 8% 4%;
    padding: 1.4em 1.4em;
  }
  .results {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: none;
    align-content: center;
    justify-items: center;
    row-gap: 1em;
    padding: max(14%, 4.5em) 5% 5%;
  }
  .headline {
    font-size: 3.4em;
    text-align: center;
  }
  .hero .medal {
    --s: 10em !important;
  }
  .card {
    justify-items: center;
  }
  .score {
    font-size: 7em;
  }
  .hero:has(.qr) .medal {
    --s: 8em !important;
  }
  .attract {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 1.6em;
    padding: max(14%, 4.5em) 6% 6%;
    box-sizing: border-box;
    font-size: calc(1.5 * var(--u));
  }
  .attract > .brand,
  .callout,
  .champions,
  .midnight,
  .podium,
  .rows {
    position: static;
    translate: none;
    width: auto;
  }
  .attract .logo {
    font-size: 4.6em;
  }
  .attract .logo.small {
    font-size: 3.2em;
  }
  .callout {
    padding: 1.2em 1.4em;
  }
  .podium {
    align-self: center;
  }
  .block {
    width: calc(22 * var(--u));
  }
  .midnight {
    align-self: center;
    white-space: normal;
    flex-wrap: wrap;
    justify-content: center;
  }
}
@media (prefers-reduced-motion: reduce) {
  .sparks i,
  .call,
  .mic-badge.on {
    animation: none;
  }
  .sparks i {
    top: 8%;
  }
}
</style>
