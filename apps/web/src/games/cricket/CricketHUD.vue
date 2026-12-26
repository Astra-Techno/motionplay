<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useQrDataUrl, useRemoteRows, vFitScreen } from '@mp/game-kit';
import { hud, type BallRow } from './hud';
import { settings, type HandChoice } from './settings';
import { onBar, viewFromMs, viewToMs } from './explain';
import { kmh } from './flight';
import { motiSays } from './moti';
import { ballsInTest, contactMs, flightMs, perfectMs, type Pace } from './over';

const props = defineProps<{
  phase: string;
  source: string;
  hint?: string;
  progress?: number;
}>();
const emit = defineEmits<{ start: [] }>();

const body = computed(() => props.source === 'webcam' || props.source === 'phone');
const title = computed(() => props.phase === 'ready');
const over = computed(() => props.phase === 'finished');
const playing = computed(() => props.phase === 'playing');
/** With the keyboard the kit shows its own pause card. */
const waiting = computed(() => body.value && props.phase === 'paused');

const words = { perfect: 'PERFECT!', early: 'EARLY', late: 'LATE', missed: 'MISSED' } as const;
/** One circle a ball: the runs it made, the next ball in white. */
const circles = computed(() =>
  Array.from({ length: ballsInTest }, (_, i) => {
    const runs = hud.rows[i]?.result.runs;
    if (runs === undefined)
      return { text: '', look: i === hud.rows.length && !card.value ? 'next' : '' };
    const look = runs === 6 ? 'six' : runs === 4 ? 'four' : runs ? 'some' : 'none';
    return {
      text: String(runs),
      look: i === hud.rows.length - 1 && card.value ? look + ' just' : look,
    };
  }),
);
const left = computed(() => {
  const n = ballsInTest - hud.rows.length;
  return n === 0 ? 'Last ball done' : n === 1 ? '1 ball left' : `${n} balls left`;
});
/** The ball just decided, until the bowler runs in again. */
const card = computed<BallRow | null>(() =>
  playing.value && (hud.phase === 'shot' || hud.phase === 'past')
    ? (hud.rows.at(-1) ?? null)
    : null,
);
const moti = computed(() =>
  card.value ? motiSays(card.value.result.runs, card.value.said.why) : null,
);
/** The camera's own sign: is the player being followed, hands and all? */
const sign = computed(() => {
  if (hud.hands === 'ok') return { ok: true, text: 'Motion locked' };
  return {
    ok: false,
    text: hud.hands === 'apart' ? 'Both hands on the bat' : 'I cannot see your hands',
  };
});
/** The speed of the hands, as a share of a full swing. */
const power = computed(() =>
  Math.round(100 * Math.min(1, Math.max(0, card.value?.result.power ?? 0))),
);
const coming = computed(() => playing.value && (hud.phase === 'runup' || hud.phase === 'flight'));
const runsOf = (n: number) => (n === 1 ? '1 run' : `${n} runs`);

/** The hint, but only once it has stayed: one lost reading must not change the words. */
const hint = ref(props.hint);
let changing: ReturnType<typeof setTimeout> | undefined;
watch(
  () => props.hint,
  (now) => {
    clearTimeout(changing);
    if (now !== hint.value) changing = setTimeout(() => (hint.value = now), 500);
  },
);
onBeforeUnmount(() => clearTimeout(changing));
const find = computed(() => {
  switch (hint.value) {
    case 'stand_still':
      return `Hold still · ${Math.round((props.progress ?? 0) * 100)}%`;
    case 'step_back':
      return 'Step back so I see your hips';
    case 'come_closer':
      return 'Come a little closer';
    case 'ok':
      return '';
    default:
      return 'Step into the picture';
  }
});
/** What the camera sees right now, so a problem shows before the first ball. */
const checks = computed(() => [
  { ok: hint.value === 'ok', text: hint.value === 'ok' ? 'I see you' : find.value },
  {
    ok: hud.hands === 'ok',
    text:
      hud.hands === 'ok'
        ? 'Hands together'
        : hud.hands === 'apart'
          ? 'Put both hands on the bat'
          : 'I cannot see your hands',
  },
  {
    ok: hud.sideKnown,
    text: hud.sideKnown ? `Batting ${hud.side}-handed` : 'Turn sideways to the TV',
  },
  {
    ok: hud.seenSwings > 0,
    text: hud.seenSwings ? `Swings seen: ${hud.seenSwings}` : 'Try a swing',
  },
]);

const handNames: Readonly<Record<HandChoice, string>> = {
  auto: 'Auto',
  right: 'Right-handed',
  left: 'Left-handed',
};
const paceNames: Readonly<Record<Pace, string>> = { slow: 'Slow', medium: 'Medium', fast: 'Fast' };
function step<T extends string>(names: Readonly<Record<T, string>>, now: T): T {
  const all = Object.keys(names) as T[];
  return all[(all.indexOf(now) + 1) % all.length]!;
}
const nextHand = () => (settings.hand = step(handNames, settings.hand));
const nextPace = () => (settings.pace = step(paceNames, settings.pace));

const qr = useQrDataUrl(() => (over.value && hud.record ? hud.record : null), 360);
/** The perfect stretch of the timing bar, in percent. */
const good = 100 * (onBar(perfectMs) - onBar(-perfectMs));
/** Where in the small charts the ball should be hit. */
const ballAt = -viewFromMs / (viewToMs - viewFromMs);
const touch = 100 * (onBar(contactMs) - onBar(-contactMs));

const root = ref<HTMLElement | null>(null);
const { focusPrimary } = useRemoteRows(root, {
  active: () => title.value || over.value,
  enterPresses: () => body.value,
});
watch([title, over], ([a, b]) => (a || b) && body.value && focusPrimary(), { immediate: true });
</script>

<template>
  <div ref="root" class="cr" :class="{ menu: title, results: over }" data-testid="cricket-hud">
    <div v-if="title" v-fit-screen class="fit-box">
      <section class="card" data-testid="cricket-title">
        <h1>SWING <span>TEST</span></h1>
        <ol class="how">
          <template v-if="body">
            <li>Stand sideways, with your front shoulder to the TV.</li>
            <li>Hold an imaginary bat in both hands.</li>
            <li>Swing as the ring closes on the ball.</li>
          </template>
          <li v-else>Press F as the ring closes on the ball.</li>
        </ol>
        <ul v-if="body" class="checks" data-testid="cricket-checks">
          <li v-for="(c, i) in checks" :key="i" :class="{ ok: c.ok }">
            <i aria-hidden="true">{{ c.ok ? '✓' : '•' }}</i>{{ c.text }}
          </li>
        </ul>
        <div class="chips" data-row>
          <button type="button" class="chip" data-testid="cricket-hand" @click="nextHand">
            <small>Batting</small>{{ handNames[settings.hand] }}
          </button>
          <button type="button" class="chip" data-testid="cricket-pace" @click="nextPace">
            <small>Ball</small>{{ paceNames[settings.pace] }}
          </button>
        </div>
        <div class="chips" data-row>
          <button
            type="button"
            class="chip go"
            data-primary
            data-testid="cricket-start"
            @click="emit('start')"
          >
            Start · 6 balls
          </button>
          <span v-if="body" class="or">or hold one hand up high</span>
        </div>
      </section>
    </div>

    <template v-if="playing || phase === 'countdown'">
      <div class="score" data-testid="cricket-score">
        <div class="line">
          <p>
            <strong>{{ hud.runs }}</strong> {{ hud.runs === 1 ? 'run' : 'runs' }}
          </p>
          <span class="left">{{ left }}</span>
        </div>
        <ol class="dots" :aria-label="left">
          <li v-for="(c, i) in circles" :key="i" :class="c.look">{{ c.text }}</li>
        </ol>
      </div>
      <p
        v-if="playing && body && !card"
        class="sign"
        :class="{ ok: sign.ok }"
        data-testid="cricket-sign"
      >
        <i aria-hidden="true"></i>{{ sign.text }}
      </p>
      <div v-if="coming" class="pace-card" data-testid="cricket-speed">
        <span>{{ paceNames[settings.pace] }} ball</span>
        <p>
          <strong>{{ kmh(flightMs[settings.pace]) }}</strong> km/h
        </p>
      </div>
      <p v-if="playing && hud.ball === 1 && !card" class="tip">
        {{ body ? 'Swing' : 'Press F' }} as the white ring closes on the green one
      </p>
    </template>

    <template v-if="card">
      <div class="verdict" :class="card.result.verdict" data-testid="cricket-verdict">
        <b>{{ words[card.result.verdict] }}</b>
        <strong v-if="card.result.runs">{{ runsOf(card.result.runs) }}</strong>
        <p v-if="card.result.verdict !== 'perfect'">{{ card.said.text }}</p>
        <p v-if="card.said.tip" class="advice">{{ card.said.tip }}</p>
        <template v-if="card.result.off !== null">
          <div class="bar big" aria-hidden="true">
            <i class="touch" :style="{ width: touch + '%' }"></i>
            <i class="good" :style="{ width: good + '%' }"></i>
            <i class="mark" :style="{ left: onBar(card.result.off) * 100 + '%' }"></i>
          </div>
          <div class="ends" aria-hidden="true"><span>Early</span><span>Late</span></div>
        </template>
        <div v-if="card.result.runs" class="power">
          <span>Power</span>
          <span class="full"><i :style="{ width: power + '%' }"></i></span>
          <span>{{ power }}%</span>
        </div>
      </div>
      <p v-if="moti" class="moti" lang="ta" data-testid="cricket-moti">
        <b>{{ moti.shout }}</b>{{ moti.rest }}
      </p>
    </template>

    <section v-if="waiting" class="waiting" data-testid="cricket-paused">
      <b>Paused</b>
      <p>{{ find || 'Get ready' }}</p>
      <small>It goes on by itself. The same ball is bowled again.</small>
    </section>

    <div v-if="over" v-fit-screen class="fit-box">
      <section class="report" data-testid="cricket-results">
        <header>
          <h1>{{ runsOf(hud.runs).toUpperCase() }}</h1>
          <p>{{ hud.advice }}</p>
        </header>
        <div class="both">
          <ol class="balls">
            <li v-for="b in hud.rows" :key="b.result.n" :class="b.result.verdict">
              <span class="n">{{ b.result.n }}</span>
              <strong>{{ words[b.result.verdict].replace('!', '') }}</strong>
              <span class="why">{{ b.said.text }}</span>
              <span class="bar" aria-hidden="true">
                <i class="touch" :style="{ width: touch + '%' }"></i>
                <i class="good" :style="{ width: good + '%' }"></i>
                <i
                  v-if="b.result.off !== null"
                  class="mark"
                  :style="{ left: onBar(b.result.off) * 100 + '%' }"
                ></i>
              </span>
              <span class="speed">
                <svg v-if="b.trace" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
                  <rect
                    v-for="([from, to], i) in b.trace.gaps"
                    :key="i"
                    :x="from"
                    y="0"
                    :width="Math.max(0.01, to - from)"
                    height="1"
                  />
                  <line :x1="ballAt" y1="0" :x2="ballAt" y2="1" />
                  <path v-if="b.trace.line" :d="b.trace.line" /></svg
              ></span>
              <span class="runs">{{ b.result.runs }}</span>
            </li>
          </ol>
          <aside>
            <img v-if="qr" :src="qr" alt="The details of this test as a QR code" />
            <p>Scan to get the details of this test as text.</p>
            <p v-if="body" class="key">
              The small charts show how fast your hands moved. Green is when to hit, red is when I
              could not see them.
            </p>
          </aside>
        </div>
        <div class="chips" data-row>
          <button
            type="button"
            class="chip go"
            data-primary
            data-testid="cricket-again"
            @click="emit('start')"
          >
            Bat again
          </button>
          <button type="button" class="chip" @click="nextHand">
            <small>Batting</small>{{ handNames[settings.hand] }}
          </button>
          <button type="button" class="chip" @click="nextPace">
            <small>Ball</small>{{ paceNames[settings.pace] }}
          </button>
          <span v-if="body" class="or">or hold one hand up high</span>
        </div>
      </section>
    </div>
  </div>
</template>

<style>
/* The kit's own timer and score are replaced by this HUD. */
[data-game='cricket'] .round-time {
  display: none;
}
/* Bottom left is the one corner nothing else needs. */
[data-game='cricket'] .hud-toggle {
  top: auto;
  bottom: 5vh;
  right: auto;
  left: 3.75vw;
  color: #fff;
  border-color: #7c8aa3;
  background: #16243a;
  box-shadow: none;
}
/* The kit's camera box and hint line wait a moment, so that a few lost readings do not make them
   jump in and out; without a picture (a phone sends only points) there is no box at all. */
[data-game='cricket'] .camera-sink.setup-preview:empty {
  display: none;
}
[data-game='cricket'] .camera-sink.setup-preview,
[data-game='cricket'] .banner[data-testid='body-hint'] {
  animation: cricket-wait 0.2s 1.2s both;
}
@keyframes cricket-wait {
  from {
    opacity: 0;
  }
}
</style>

<style scoped>
/* Anek Tamil (fonts/OFL-AnekTamil.txt): one family for English and Tamil, packed in the app. */
@font-face {
  font-family: 'CR Display';
  src: url('./fonts/AnekTamil-ExpandedExtraBold-latin.woff2') format('woff2');
  font-display: swap;
}
@font-face {
  font-family: 'CR Text';
  src: url('./fonts/AnekTamil-Bold-latin.woff2') format('woff2');
  font-display: swap;
}
@font-face {
  font-family: 'CR Tamil';
  src: url('./fonts/AnekTamil-Bold-tamil.woff2') format('woff2');
  font-display: swap;
}
/* The number on the shirts is painted with Wall Volley's font (its player.ts). */
@font-face {
  font-family: 'WV Lilita';
  src: url('../wall-volley/art/fonts/LilitaOne-Regular.ttf') format('truetype');
  font-display: swap;
}
.cr {
  --u: min(1vw, 1.78vh);
  --display: 'CR Display', 'Arial Black', sans-serif;
  --green: #00e676;
  --gold: #ffd600;
  --grey: #bbc7df;
  --perfect: #00e676;
  --early: #5cc8ff;
  --late: #ff9a3c;
  --missed: #ff6b61;
  --ink: #00210b;
  --panel: rgba(22, 36, 58, 0.95);
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  overflow: hidden;
  color: #fff;
  font-family: 'CR Text', 'CR Tamil', 'Noto Sans Tamil', system-ui, sans-serif;
  /* The packed letters are bold already: no second, smeared bold on top. */
  font-weight: 400;
  font-synthesis: none;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
}
.cr b,
.cr strong {
  font-weight: 400;
}
.cr.menu {
  background: linear-gradient(
    90deg,
    rgba(10, 22, 40, 0.96) 0%,
    rgba(10, 22, 40, 0.86) 42%,
    rgba(10, 22, 40, 0) 66%
  );
}
.cr.results {
  background: #0a1628;
}
.fit-box {
  position: absolute;
  inset: 0;
}
p,
h1,
ol,
ul {
  margin: 0;
}
ol,
ul {
  list-style: none;
  padding: 0;
}
h1 {
  font-family: var(--display);
  font-size: calc(6.4 * var(--u));
  line-height: 0.95;
  color: #fff;
}
h1 span {
  color: var(--green);
}
.card {
  position: absolute;
  left: 5%;
  top: 50%;
  translate: 0 -50%;
  width: min(90%, calc(52 * var(--u)));
  display: flex;
  flex-direction: column;
  gap: calc(2.2 * var(--u));
  pointer-events: auto;
}
.how {
  counter-reset: how;
  display: grid;
  gap: calc(0.8 * var(--u));
  font-size: calc(2.5 * var(--u));
}
.how li {
  counter-increment: how;
  display: flex;
  gap: calc(1.2 * var(--u));
}
.how li::before {
  content: counter(how);
  color: var(--gold);
  font-family: var(--display);
}
.checks {
  display: flex;
  flex-wrap: wrap;
  row-gap: calc(0.8 * var(--u));
  padding: calc(1.4 * var(--u));
  border-radius: calc(1.6 * var(--u));
  background: rgba(255, 255, 255, 0.09);
  font-size: calc(1.8 * var(--u));
  color: #ffd9a8;
}
.checks li {
  flex: 0 0 50%;
  /* Room for two lines, whatever it says: the card must not move while the words change. */
  height: 2.3em;
  align-items: center;
  display: flex;
  gap: calc(0.8 * var(--u));
}
.checks i {
  font-style: normal;
  width: 1em;
  flex: none;
}
.checks .ok {
  color: #9dffb0;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: calc(1 * var(--u));
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: calc(0.8 * var(--u));
  min-height: 40px;
  padding: calc(0.7 * var(--u)) calc(1.8 * var(--u));
  border-radius: 999px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
  font: inherit;
  font-size: calc(2 * var(--u));
  cursor: pointer;
  pointer-events: auto;
}
.chip small {
  font-size: 0.8em;
  color: #bbc7df;
}
.chip.go {
  background: var(--perfect);
  border-color: var(--perfect);
  color: var(--ink);
}
.chip:focus-visible {
  outline: 4px solid #fff;
  outline-offset: 3px;
}
.or {
  font-size: calc(2 * var(--u));
}
/* ---- During the six balls: score top left, the camera top right, the ball's speed below ---- */
.score,
.pace-card,
.verdict,
.moti,
.sign {
  position: absolute;
  box-sizing: border-box;
  margin: 0;
  background: var(--panel);
  border: 1px solid #253144;
  border-radius: calc(1.875 * var(--u));
}
.score {
  left: calc(3.75 * var(--u));
  top: calc(2.8 * var(--u));
  width: calc(31 * var(--u));
  padding: calc(1.1 * var(--u)) calc(1.875 * var(--u)) calc(1.55 * var(--u));
}
.line {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.score p {
  font-size: calc(2.65 * var(--u));
  line-height: 1;
  white-space: nowrap;
}
.score strong {
  font-family: var(--display);
  font-variant-numeric: normal;
  font-size: calc(6.55 * var(--u));
  line-height: 1;
}
.score .left {
  font-size: calc(2.35 * var(--u));
  line-height: 1.1;
  color: var(--green);
  white-space: nowrap;
}
.dots {
  display: flex;
  justify-content: space-between;
  margin-top: calc(0.8 * var(--u));
}
.dots li {
  width: calc(3.75 * var(--u));
  height: calc(3.75 * var(--u));
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: calc(0.24 * var(--u)) solid #7c8aa3;
  background: #060e1a;
  font-size: calc(2.35 * var(--u));
  line-height: 1;
}
.dots .next {
  border: calc(0.4 * var(--u)) solid #fff;
}
.dots .six {
  background: var(--gold);
  border-color: var(--gold);
  color: #221b00;
}
.dots .four {
  background: var(--green);
  border-color: var(--green);
  color: var(--ink);
}
.dots .some {
  background: var(--grey);
  border-color: var(--grey);
  color: #101c2e;
}
.dots .none {
  border-color: var(--missed);
  color: var(--missed);
}
.dots .just {
  border: calc(0.4 * var(--u)) solid #fff;
}
.sign {
  right: calc(3.75 * var(--u));
  top: calc(2.8 * var(--u));
  display: flex;
  align-items: center;
  gap: calc(0.95 * var(--u));
  padding: calc(0.8 * var(--u)) calc(1.8 * var(--u));
  border-radius: 999px;
  background: #8c1d18;
  font-size: calc(2.2 * var(--u));
  line-height: 1.2;
  white-space: nowrap;
}
.sign i {
  flex: none;
  width: calc(1.55 * var(--u));
  height: calc(1.55 * var(--u));
  border-radius: 50%;
  background: #fff;
}
.sign.ok {
  background: var(--panel);
}
.sign.ok i {
  background: var(--green);
}
.pace-card {
  right: calc(3.75 * var(--u));
  bottom: calc(2.8 * var(--u));
  padding: calc(1.1 * var(--u)) calc(1.875 * var(--u));
  font-size: calc(2.2 * var(--u));
  line-height: 1.1;
}
.pace-card span {
  color: var(--grey);
}
.pace-card p {
  margin-top: calc(0.3 * var(--u));
  font-size: calc(2.35 * var(--u));
  line-height: 1;
}
.pace-card strong {
  font-family: var(--display);
  font-size: calc(4.05 * var(--u));
}
.tip {
  position: absolute;
  left: calc(3.75 * var(--u));
  bottom: 14.5vh;
  width: calc(27 * var(--u));
  font-size: calc(2.35 * var(--u));
  text-shadow:
    0 0 calc(0.5 * var(--u)) #06200c,
    0 1px 2px #06200c;
}
.verdict {
  --tone: var(--missed);
  right: calc(3.75 * var(--u));
  top: calc(2.8 * var(--u));
  width: calc(37.8 * var(--u));
  display: flex;
  flex-direction: column;
  gap: calc(0.8 * var(--u));
  padding: calc(1.4 * var(--u)) calc(2.2 * var(--u)) calc(1.7 * var(--u));
  font-size: calc(2.2 * var(--u));
  line-height: 1.1;
  text-align: center;
}
.perfect {
  --tone: var(--perfect);
}
.early {
  --tone: var(--early);
}
.late {
  --tone: var(--late);
}
.missed {
  --tone: var(--missed);
}
.verdict b {
  font-family: var(--display);
  font-size: calc(6.25 * var(--u));
  line-height: 1;
  color: var(--tone);
  white-space: nowrap;
}
.verdict strong {
  font-family: var(--display);
  font-size: calc(3.75 * var(--u));
  line-height: 1;
  color: var(--gold);
}
.verdict .advice {
  color: var(--gold);
}
.ends,
.power {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: calc(1.25 * var(--u));
}
.power .full {
  flex: 1;
  height: calc(1.4 * var(--u));
  border-radius: 99px;
  background: #3b4a63;
}
.power i {
  display: block;
  height: 100%;
  border-radius: 99px;
  background: var(--gold);
}
.moti {
  right: calc(3.75 * var(--u));
  bottom: calc(2.8 * var(--u));
  width: calc(37.8 * var(--u));
  padding: calc(1.1 * var(--u)) calc(1.875 * var(--u));
  font-size: calc(2.2 * var(--u));
  line-height: 1.3;
  text-align: center;
}
.moti b {
  display: block;
  font-size: calc(2.8 * var(--u));
  color: var(--gold);
}
/* ---- Timing: early on the left, late on the right ---- */
.bar {
  position: relative;
  display: block;
  height: calc(1.4 * var(--u));
  border-radius: 99px;
  background: #3b4a63;
}
.bar.big {
  height: calc(2 * var(--u));
  margin-top: calc(1.2 * var(--u));
}
.bar i {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  translate: -50% 0;
}
.bar .touch {
  background: #7c8aa3;
}
.bar .good {
  background: var(--green);
}
.bar .mark {
  width: calc(0.8 * var(--u));
  top: calc(-0.6 * var(--u));
  bottom: calc(-0.6 * var(--u));
  border-radius: 99px;
  background: #fff;
  outline: calc(0.24 * var(--u)) solid #060e1a;
}
.bar.big .mark {
  top: calc(-0.8 * var(--u));
  bottom: calc(-0.8 * var(--u));
}
.waiting {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: calc(1.4 * var(--u));
  text-align: center;
  background: rgba(10, 22, 40, 0.82);
}
.waiting b {
  font-family: var(--display);
  font-size: calc(8 * var(--u));
}
.waiting p {
  font-size: calc(4.2 * var(--u));
  color: var(--gold);
}
.waiting small {
  font-size: calc(2.2 * var(--u));
}
/* ---- After the six balls ---- */
.report {
  position: absolute;
  inset: calc(3 * var(--u)) 4%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: calc(1.6 * var(--u));
  pointer-events: auto;
}
/* The kit's round button is in the corner below. */
.report .chips {
  padding-left: max(4rem, calc(6 * var(--u)));
}
.report header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: calc(3 * var(--u));
}
.both {
  display: flex;
  gap: calc(3 * var(--u));
}
.report h1 {
  font-size: calc(5.6 * var(--u));
  color: var(--gold);
}
.report header p {
  font-size: calc(2.5 * var(--u));
}
.balls {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: calc(0.7 * var(--u));
}
.balls li {
  display: flex;
  align-items: center;
  gap: calc(1.4 * var(--u));
  min-height: calc(4.9 * var(--u));
  padding: calc(0.4 * var(--u)) calc(1.4 * var(--u));
  border-radius: calc(1.2 * var(--u));
  background: rgba(255, 255, 255, 0.08);
  font-size: calc(1.8 * var(--u));
}
.balls .n {
  flex: none;
  width: calc(1.6 * var(--u));
}
.balls .why {
  flex: 1;
}
.balls .bar {
  flex: none;
  width: calc(14 * var(--u));
}
.balls .speed {
  flex: none;
  width: calc(11 * var(--u));
}
.balls strong {
  flex: none;
  width: calc(11.4 * var(--u));
  font-family: var(--display);
  font-size: calc(2.1 * var(--u));
  color: var(--tone);
}
.balls .runs {
  font-family: var(--display);
  flex: none;
  width: calc(2.4 * var(--u));
  font-size: calc(3.4 * var(--u));
  text-align: right;
}
.balls svg {
  display: block;
  width: 100%;
  height: calc(3.8 * var(--u));
  background: rgba(0, 0, 0, 0.3);
}
.balls path,
.balls line {
  fill: none;
  stroke: #fff;
  stroke-width: 2.5px;
  vector-effect: non-scaling-stroke;
}
.balls line {
  stroke: #00e676;
}
.balls rect {
  fill: rgba(255, 93, 108, 0.55);
}
.report aside {
  flex: none;
  width: calc(26 * var(--u));
  display: flex;
  flex-direction: column;
  gap: calc(0.8 * var(--u));
  font-size: calc(1.6 * var(--u));
}
.report aside img {
  width: 100%;
  border-radius: calc(1 * var(--u));
  image-rendering: pixelated;
}
.report .key {
}
/* An upright phone: one column, larger letters. */
@media (max-aspect-ratio: 1 / 1) {
  .score,
  .verdict,
  .moti {
    left: 12px;
    right: 12px;
    width: auto;
  }
  .score {
    top: 12px;
  }
  .verdict {
    top: calc(17.6 * var(--u));
  }
  .sign {
    right: 12px;
    top: calc(17.6 * var(--u));
  }
  .moti,
  .pace-card {
    bottom: 12px;
    right: 12px;
  }
  .cr {
    --u: min(1.84vw, 0.98vh);
  }
  .cr.menu {
    background: rgba(10, 22, 40, 0.88);
  }
  .both {
    flex-direction: column;
  }
  .report aside {
    width: auto;
    flex-direction: row;
  }
  .report aside img {
    width: calc(20 * var(--u));
  }
  .report .key,
  .balls .bar {
    display: none;
  }
  .balls .speed {
    width: calc(8 * var(--u));
  }
}
</style>
