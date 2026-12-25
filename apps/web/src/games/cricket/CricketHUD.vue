<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useQrDataUrl, useRemoteRows, vFitScreen } from '@mp/game-kit';
import { hud, type BallRow } from './hud';
import { settings, type HandChoice } from './settings';
import { onBar } from './explain';
import { ballsInTest, contactMs, perfectMs, type Pace } from './over';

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
const dots = computed(() =>
  Array.from({ length: ballsInTest }, (_, i) => hud.rows[i]?.result.verdict ?? null),
);
/** The ball just decided, until the bowler runs in again. */
const card = computed<BallRow | null>(() =>
  playing.value && (hud.phase === 'shot' || hud.phase === 'past')
    ? (hud.rows.at(-1) ?? null)
    : null,
);
const runsOf = (n: number) => (n === 1 ? '1 run' : `${n} runs`);

const find = computed(() => {
  switch (props.hint) {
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
  { ok: props.hint === 'ok', text: props.hint === 'ok' ? 'I see you' : find.value },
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
    text: hud.sideKnown ? `Batting ${hud.side}-handed` : 'Turn sideways, front shoulder to the TV',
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
        <p>
          <strong>{{ hud.runs }}</strong> runs
        </p>
        <ol class="dots" :aria-label="`Ball ${hud.ball} of ${ballsInTest}`">
          <li v-for="(d, i) in dots" :key="i" :class="[d, { now: !d && i === hud.ball - 1 }]"></li>
        </ol>
      </div>
      <p v-if="playing && body && hud.hands !== 'ok' && !card" class="lost">
        {{ hud.hands === 'apart' ? 'Both hands on the bat' : 'I cannot see your hands' }}
      </p>
      <p v-else-if="playing && hud.ball === 1 && !card" class="lost tip">
        {{ body ? 'Swing' : 'Press F' }} as the ring closes on the ball
      </p>
    </template>

    <div v-if="card" class="verdict" :class="card.result.verdict" data-testid="cricket-verdict">
      <b>{{ words[card.result.verdict] }}</b>
      <span v-if="card.result.runs">{{ runsOf(card.result.runs) }}</span>
      <p>{{ card.said.text }}</p>
      <p v-if="card.said.tip" class="advice">{{ card.said.tip }}</p>
      <div v-if="card.result.off !== null" class="bar big" aria-hidden="true">
        <i class="touch" :style="{ width: touch + '%' }"></i>
        <i class="good" :style="{ width: good + '%' }"></i>
        <i class="mark" :style="{ left: onBar(card.result.off) * 100 + '%' }"></i>
        <small>early</small><small>late</small>
      </div>
    </div>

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
                  <line x1="0.571" y1="0" x2="0.571" y2="1" />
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
[data-game='cricket'] .hud-toggle {
  top: auto;
  bottom: 4vh;
}
</style>

<style scoped>
@font-face {
  font-family: 'CR Lilita';
  src: url('../wall-volley/art/fonts/LilitaOne-Regular.ttf') format('truetype');
  font-display: swap;
}
@font-face {
  font-family: 'CR Baloo';
  src: url('../wall-volley/art/fonts/Baloo2.ttf') format('truetype');
  font-weight: 400 800;
  font-display: swap;
}
.cr {
  --u: min(1vw, 1.78vh);
  --display: 'CR Lilita', 'Lilita One', 'Arial Black', sans-serif;
  --perfect: #ffd23f;
  --early: #46c8ff;
  --late: #ff8a3c;
  --missed: #ff5d6c;
  --ink: #06240f;
  --panel: rgba(5, 32, 18, 0.86);
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  overflow: hidden;
  color: #fff;
  font-family: 'CR Baloo', 'Baloo 2', system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
}
.cr.menu {
  background: linear-gradient(
    90deg,
    rgba(4, 30, 16, 0.95) 0%,
    rgba(4, 30, 16, 0.84) 42%,
    rgba(4, 30, 16, 0) 66%
  );
}
.cr.results {
  background: rgba(4, 30, 16, 0.93);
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
  font-weight: 400;
  font-size: calc(8 * var(--u));
  line-height: 0.95;
  color: #fff;
}
h1 span {
  color: var(--perfect);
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
  font-weight: 700;
}
.how li {
  counter-increment: how;
  display: flex;
  gap: calc(1.2 * var(--u));
}
.how li::before {
  content: counter(how);
  color: var(--perfect);
  font-family: var(--display);
  font-weight: 400;
}
.checks {
  display: flex;
  flex-wrap: wrap;
  row-gap: calc(0.8 * var(--u));
  padding: calc(1.4 * var(--u));
  border-radius: calc(1.6 * var(--u));
  background: rgba(255, 255, 255, 0.09);
  font-size: calc(1.8 * var(--u));
  font-weight: 700;
  color: #ffd9a8;
}
.checks li {
  flex: 0 0 50%;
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
  font-weight: 800;
  font-size: calc(2 * var(--u));
  cursor: pointer;
  pointer-events: auto;
}
.chip small {
  font-size: 0.8em;
  color: #b8f5c6;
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
  font-weight: 700;
}
/* ---- During the six balls ---- */
.score {
  position: absolute;
  left: calc(2.4 * var(--u));
  top: calc(2 * var(--u));
  padding: calc(1 * var(--u)) calc(2 * var(--u));
  border-radius: calc(1.8 * var(--u));
  background: var(--panel);
}
.score strong {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(6 * var(--u));
  line-height: 1;
}
.score p {
  font-size: calc(2.2 * var(--u));
  font-weight: 700;
  line-height: 1;
}
.dots {
  display: flex;
  gap: calc(0.7 * var(--u));
  margin-top: calc(0.8 * var(--u));
}
.dots li {
  width: calc(2 * var(--u));
  height: calc(2 * var(--u));
  box-sizing: border-box;
  border-radius: 50%;
  border: calc(0.3 * var(--u)) solid rgba(255, 255, 255, 0.45);
}
.dots .now {
  border-color: #fff;
  background: rgba(255, 255, 255, 0.35);
}
.dots .perfect {
  background: var(--perfect);
  border-color: var(--perfect);
}
.dots .early {
  background: var(--early);
  border-color: var(--early);
}
.dots .late {
  background: var(--late);
  border-color: var(--late);
}
.dots .missed {
  background: var(--missed);
  border-color: var(--missed);
}
.lost {
  position: absolute;
  left: 50%;
  bottom: calc(3 * var(--u));
  translate: -50% 0;
  padding: calc(0.9 * var(--u)) calc(2.6 * var(--u));
  border-radius: 999px;
  background: var(--missed);
  color: #fff;
  font-size: calc(2.6 * var(--u));
  font-weight: 800;
  white-space: nowrap;
}
.lost.tip {
  background: var(--panel);
}
.verdict {
  --tone: var(--missed);
  /* Beside the ball's way up into the sky, never over it. */
  position: absolute;
  right: calc(2.4 * var(--u));
  top: calc(2 * var(--u));
  width: calc(36 * var(--u));
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(0.5 * var(--u));
  padding: calc(1.6 * var(--u)) calc(3 * var(--u));
  border-radius: calc(2.4 * var(--u));
  background: var(--panel);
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
  font-weight: 400;
  font-size: calc(8 * var(--u));
  line-height: 1;
  color: var(--tone);
}
.verdict span {
  font-size: calc(3.4 * var(--u));
  font-weight: 800;
}
.verdict p {
  font-size: calc(2.4 * var(--u));
  font-weight: 700;
}
.verdict .advice {
  color: var(--perfect);
}
/* ---- Timing: early on the left, late on the right ---- */
.bar {
  position: relative;
  display: block;
  height: calc(1.4 * var(--u));
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.16);
}
.bar.big {
  width: calc(28 * var(--u));
  height: calc(1.8 * var(--u));
  margin: calc(0.6 * var(--u)) 0 calc(2.4 * var(--u));
}
.bar i {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  translate: -50% 0;
}
.bar .touch {
  background: rgba(255, 255, 255, 0.26);
}
.bar .good {
  background: #46d86a;
}
.bar .mark {
  width: calc(0.8 * var(--u));
  top: calc(-0.6 * var(--u));
  bottom: calc(-0.6 * var(--u));
  border-radius: 99px;
  background: var(--tone, #fff);
  outline: 2px solid #052012;
}
.bar small {
  position: absolute;
  top: calc(2.4 * var(--u));
  left: 0;
  font-size: calc(1.7 * var(--u));
  font-weight: 700;
}
.bar small:last-child {
  left: auto;
  right: 0;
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
  background: rgba(4, 30, 16, 0.78);
}
.waiting b {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(8 * var(--u));
}
.waiting p {
  font-size: calc(4.2 * var(--u));
  font-weight: 800;
  color: var(--perfect);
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
  font-size: calc(7 * var(--u));
  color: var(--perfect);
}
.report header p {
  font-size: calc(2.5 * var(--u));
  font-weight: 700;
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
  font-weight: 700;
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
  width: calc(11 * var(--u));
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(2.6 * var(--u));
  color: var(--tone);
}
.balls .runs {
  font-family: var(--display);
  font-weight: 400;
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
  stroke: #46d86a;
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
  font-weight: 700;
}
.report aside img {
  width: 100%;
  border-radius: calc(1 * var(--u));
  image-rendering: pixelated;
}
.report .key {
  font-weight: 500;
}
/* An upright phone: one column, larger letters. */
@media (max-aspect-ratio: 1 / 1) {
  .cr {
    --u: min(1.7vw, 1.1vh);
  }
  .cr.menu {
    background: rgba(4, 30, 16, 0.84);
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
