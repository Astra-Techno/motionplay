<script setup lang="ts">
/**
 * "Test for two players": two people pop bubbles on their own halves, together or against each other,
 * while the page counts what the camera makes of them. For whoever works on the camera, not a game;
 * reached from Settings. How to measure: docs/commercial-edition/TWO_PLAYER_ARCHITECTURE.md.
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import {
  NO_POINTS,
  PairMeter,
  SEATS,
  TwoPlayers,
  addPoints,
  defaultMirrorForSource,
  pairResult,
  type BodyDetection,
  type BodySide,
  type PairCounts,
  type PairMode,
  type PairRoundView,
  type PairScore,
  type TwoPlayersFrame,
} from '@mp/motion-core';
import { profileNow } from '../calibration/settings';
import { vFitScreen } from '../composables/fitScreen';
import { useRemoteRows } from '../composables/useRemoteRows';
import { inWords } from '../i18n';
import { createBodyCamera, type BodyCamera } from '../input/bodyCamera';
import { loadLastSource, sourceHere } from '../input/cameraSource';
import { isNativeApp } from '../input/nativeApp';
import { getActiveConnection } from '../transport/activeConnection';
import { BubbleField, type Bubble } from './bubbles';
import { COLOURS, drawLab, inOwnHalf } from './draw';
import { NUMBER, labLine, labWords } from './words';

/** One test round; the goal is for two people who know what to do. */
const ROUND_MS = 60_000;
const GOAL = 30;
const EACH = 8;
const POP_MS = 300;
const COUNTS_MS = 250;

const route = useRoute();
const wanted =
  sourceHere(route.query['source'], false) ??
  (!isNativeApp() && getActiveConnection() ? loadLastSource() : null);
const source = wanted === 'phone' ? 'phone' : 'webcam';
/** The same turn of the picture as for one player (`createBodyCamera`). */
const mirror = defaultMirrorForSource(source === 'phone' ? 'webrtc' : 'webcam');
/** The Android app's own tracker, and a phone's, find two people at most. */
const canAskForThree = source === 'webcam' && !isNativeApp();

const canvas = ref<HTMLCanvasElement | null>(null);
const root = ref<HTMLElement | null>(null);
const state = ref<'starting' | 'running' | 'error'>('starting');
const mode = ref<PairMode>('together');
const people = ref(2);
const score = ref<PairScore>(NO_POINTS);
const meter = new PairMeter();
const counts = shallowRef<PairCounts>(meter.counts());
const players = new TwoPlayers({ mirror, session: { roundMs: ROUND_MS } });
const round = shallowRef<PairRoundView>(players.getRound());
const seats = shallowRef({ left: players.getSeat('left'), right: players.getSeat('right') });
const modelMs = ref(0);

const field = new BubbleField(Math.random);
let pops: { bubble: Bubble; at: number }[] = [];
let jumped: BodySide[] = [];
let newest: TwoPlayersFrame | null = null;
let startAsked = false;
let roundNo = 0;
let camera: BodyCamera | null = null;
let raf = 0;
let last = 0;
let countsAt = 0;
let gone = false;

const rules = computed(() =>
  mode.value === 'together'
    ? ({ mode: 'together', goal: GOAL, each: EACH } as const)
    : ({ mode: 'against' } as const),
);
const result = computed(() => pairResult(score.value, rules.value));
const line = computed(() => {
  if (state.value === 'starting') return inWords(labWords.starting);
  if (state.value === 'error') return 'The camera did not start. Check it, then press Try again.';
  const r = round.value;
  if (r.phase === 'finished') {
    const { reached, leader } = result.value;
    if (mode.value === 'together') return inWords(reached ? labWords.reached : labWords.over);
    return leader ? `${NUMBER[leader]} ${inWords(labWords.ahead)}` : inWords(labWords.draw);
  }
  const say = labLine(r, seats.value);
  return say ? inWords(say) : '';
});

function onBodies(bodies: readonly BodyDetection[], t: number, arrived: number): void {
  const frame = players.note(bodies, t, Math.max(0, arrived - t));
  newest = frame;
  for (const e of frame.events) if (e.type === 'jump') jumped.push(e.seat);
  if (players.lock.isLocked())
    meter.note(
      [frame.picks.left, frame.picks.right],
      [players.lock.getIdentity(0), players.lock.getIdentity(1)],
      players.lock.people,
      t,
    );
}

async function startCamera(): Promise<void> {
  camera?.stop();
  camera = null;
  state.value = 'starting';
  try {
    const c = createBodyCamera(source, {
      profile: profileNow(),
      onBodies,
      ...(people.value !== 2 ? { people: people.value } : {}),
    });
    camera = c;
    await c.start();
    if (camera === c && !gone) state.value = 'running';
  } catch {
    if (!gone) state.value = 'error';
  }
}

function newTest(): void {
  meter.clear();
  counts.value = meter.counts();
  score.value = NO_POINTS;
  field.clear();
  players.changePlayers();
}
function changeMode(to: PairMode): void {
  if (mode.value === to) return;
  mode.value = to;
  score.value = NO_POINTS;
  field.clear();
  players.reset();
}
function lookFor(n: number): void {
  if (people.value === n) return;
  people.value = n;
  newTest();
  void startCamera();
}
function swapSeen(): void {
  meter.noteSwap();
  counts.value = meter.counts();
}

function frame(now: number): void {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(100, now - last);
  last = now;
  players.tick(performance.now());
  const r = players.update(dt, startAsked);
  startAsked = false;
  if (r.round !== roundNo) {
    roundNo = r.round;
    score.value = NO_POINTS;
    field.clear();
  }
  round.value = r;
  seats.value = { left: players.getSeat('left'), right: players.getSeat('right') };
  const hands = (side: BodySide) => {
    const at = inOwnHalf(seats.value[side]);
    return [at('leftWrist'), at('rightWrist')].filter((h) => h !== null);
  };
  const hit = field.update(dt, r.active, { left: hands('left'), right: hands('right') }, jumped);
  jumped = [];
  for (const bubble of hit) {
    score.value = addPoints(score.value, bubble.side, 1);
    pops.push({ bubble, at: now });
  }
  if (r.phase === 'playing' && result.value.reached) players.finish();
  pops = pops.filter((p) => now - p.at < POP_MS);
  const g = canvas.value?.getContext('2d');
  if (g)
    drawLab(g, {
      seats: seats.value,
      picks: newest?.picks ?? null,
      round: r,
      bubbles: field.bubbles,
      jump: inWords(labWords.jump),
      pops: pops.map((p) => ({ bubble: p.bubble, age: (now - p.at) / POP_MS })),
      mirror,
    });
  if (now - countsAt > COUNTS_MS) {
    countsAt = now;
    counts.value = meter.counts();
    modelMs.value = camera?.getStatsSnapshot().stats.inferenceMs ?? 0;
  }
}

const remote = useRemoteRows(root, { active: () => true, enterPresses: () => true });
onMounted(() => {
  last = performance.now();
  raf = requestAnimationFrame(frame);
  remote.focusPrimary();
  void startCamera();
});
onBeforeUnmount(() => {
  gone = true;
  cancelAnimationFrame(raf);
  camera?.stop();
});

const seconds = (ms: number): string => (ms / 1000).toFixed(1);
</script>

<template>
  <main
    ref="root"
    v-fit-screen
    class="lab menu-page"
    data-testid="lab-two"
    :data-phase="round.phase"
    :data-wait="round.waitFor ?? ''"
  >
    <header data-row>
      <div>
        <h1>{{ inWords(labWords.title) }}</h1>
        <p>{{ inWords(labWords.note) }}</p>
      </div>
      <RouterLink class="button" to="/settings" data-testid="lab-done">Done</RouterLink>
    </header>

    <div class="stage">
      <canvas ref="canvas" width="1280" height="720" aria-hidden="true"></canvas>
      <div
        v-for="side in SEATS"
        :key="side"
        class="points"
        :class="side"
        :style="{ color: COLOURS[side] }"
      >
        <b :data-testid="`lab-score-${side}`">{{ score[side] }}</b>
        <span :data-testid="`lab-id-${side}`">
          {{ NUMBER[side] }} · {{ seats[side].playerId ?? '–' }} · {{ seats[side].certainty }}
        </span>
      </div>
      <p v-if="round.phase === 'countdown'" class="count">{{ round.count }}</p>
      <p v-else-if="line" class="say" role="status" data-testid="lab-line">{{ line }}</p>
      <p v-if="round.phase === 'playing'" class="goal" data-testid="lab-goal">
        {{ Math.ceil(round.remainingMs / 1000) }} s
        <template v-if="mode === 'together'"> · {{ result.total }} / {{ GOAL }}</template>
      </p>
    </div>

    <dl class="counts" data-testid="lab-counts">
      <div>
        <dt>Readings a second</dt>
        <dd data-testid="lab-rate">
          {{ counts.perSecond.toFixed(0) }} (1: {{ counts.seen[0].toFixed(0) }}, 2:
          {{ counts.seen[1].toFixed(0) }})
        </dd>
      </div>
      <div>
        <dt>Model</dt>
        <dd>{{ modelMs.toFixed(0) }} ms</dd>
      </div>
      <div>
        <dt>People seen</dt>
        <dd data-testid="lab-people">{{ counts.people }}</dd>
      </div>
      <div>
        <dt>Crossings</dt>
        <dd data-testid="lab-crossings">{{ counts.crossings }}</dd>
      </div>
      <div>
        <dt>Not sure who is who</dt>
        <dd data-testid="lab-uncertain">
          {{ counts.uncertain }}× ({{ seconds(counts.longestMs) }} s at most)
        </dd>
      </div>
      <div>
        <dt>Gone</dt>
        <dd>{{ counts.away }}×</dd>
      </div>
      <div>
        <dt>Settled by hands</dt>
        <dd data-testid="lab-sorted">{{ counts.sorted }}×</dd>
      </div>
      <div>
        <dt>Exchanged</dt>
        <dd data-testid="lab-swaps">{{ counts.reported }} seen, {{ counts.suspected }} by shirt</dd>
      </div>
    </dl>

    <footer data-row>
      <button
        v-if="state === 'error'"
        type="button"
        class="button main"
        data-testid="lab-retry"
        @click="startCamera"
      >
        Try again
      </button>
      <button
        type="button"
        class="button main"
        data-primary
        data-testid="lab-start"
        @click="startAsked = true"
      >
        Start
      </button>
      <button
        type="button"
        class="button"
        :aria-pressed="mode === 'together'"
        data-testid="lab-together"
        @click="changeMode('together')"
      >
        Together
      </button>
      <button
        type="button"
        class="button"
        :aria-pressed="mode === 'against'"
        data-testid="lab-against"
        @click="changeMode('against')"
      >
        Against each other
      </button>
      <button type="button" class="button" data-testid="lab-swap" @click="swapSeen">
        The numbers changed places
      </button>
      <button
        v-if="canAskForThree"
        type="button"
        class="button"
        :aria-pressed="people === 3"
        data-testid="lab-three"
        @click="lookFor(people === 3 ? 2 : 3)"
      >
        Look for 3 people
      </button>
      <button type="button" class="button" data-testid="lab-find" @click="players.findPlayers()">
        Find us again
      </button>
      <button type="button" class="button" data-testid="lab-new" @click="newTest">New test</button>
    </footer>
  </main>
</template>

<style scoped>
.lab {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto auto;
  gap: 1.2vh;
  height: 100%;
  overflow: hidden;
  padding: 2.4vh 3vw calc(2vh + var(--app-buttons, 0px));
  font: 700 max(0.9rem, 2.6vmin) / 1.25 var(--text);
  background: #0c0924;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
h1 {
  margin: 0;
  font: 800 clamp(1.3rem, 4vh, 3rem) / 1.1 var(--display);
}
header p {
  margin: 0;
  opacity: 0.85;
}
.stage {
  position: relative;
  justify-self: center;
  height: 100%;
  max-width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 1rem;
}
canvas {
  width: 100%;
  height: 100%;
}
.points {
  position: absolute;
  top: 2%;
  display: grid;
  line-height: 1.1;
}
.points.left {
  left: 2%;
}
.points.right {
  right: 2%;
  text-align: right;
}
.points b {
  font: 800 clamp(1.6rem, 7vh, 5rem) / 1 var(--display);
}
.points span {
  color: var(--ink);
}
.say,
.count,
.goal {
  position: absolute;
  left: 50%;
  margin: 0;
  text-align: center;
  transform: translateX(-50%);
}
.say {
  top: 36%;
  width: max-content;
  max-width: 88%;
  padding: 0.35em 0.9em;
  font-size: clamp(1.1rem, 4vh, 2.8rem);
  color: #1c0b3d;
  background: #ffd23f;
  border-radius: 0.6em;
}
.count {
  top: 22%;
  font: 800 30vh / 1 var(--display);
}
.goal {
  top: 2%;
  padding: 0.1em 0.7em;
  font-size: 1.3em;
  background: rgb(8 6 32 / 0.8);
  border-radius: 999px;
}
.counts {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.2rem 1.6rem;
  margin: 0;
}
.counts dt {
  font-size: max(0.85em, 2.6vmin);
  opacity: 0.8;
}
.counts dd {
  margin: 0;
}
footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.6rem;
}
.button {
  padding: 0.4em 1em 0.35em;
  font: inherit;
  color: var(--ink);
  text-decoration: none;
  cursor: pointer;
  background: rgb(255 255 255 / 0.14);
  border: 0;
  border-radius: 999px;
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 3px;
}
.button[aria-pressed='true'] {
  background: rgb(255 255 255 / 0.34);
}
.button.main {
  color: #1c0b3d;
  background: #ffd23f;
}
.button:focus-visible {
  outline-color: #fff;
}
</style>
