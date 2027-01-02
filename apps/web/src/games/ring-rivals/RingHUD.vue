<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import {
  CameraHelp,
  language,
  playStyle,
  useCameraHelp,
  useRemoteRows,
  vFitScreen,
} from '@mp/game-kit';
import { fullPower, rounds } from './fight';
import { hud } from './hud';
import { RIVALS, nextRival, rivals, suited, type Answer, type RivalId } from './rivals';
import { w, type RingWord } from './words';

const props = defineProps<{
  phase: string;
  source: string;
  hint?: string;
  /** How many people the camera sees. */
  people?: number;
}>();
const emit = defineEmits<{ start: [] }>();

const body = computed(() => props.source === 'webcam' || props.source === 'phone');
const over = computed(() => props.phase === 'finished' && hud.result !== null);
const title = computed(
  () => props.phase === 'ready' || (props.phase === 'finished' && !over.value),
);
const playing = computed(() => props.phase === 'playing');
/** With the keyboard the kit shows its own pause card. */
const waiting = computed(() => body.value && props.phase === 'paused');
const foe = computed(() => rivals[hud.rival]);
const next = computed(() => (hud.result?.won ? nextRival(hud.rival) : null));

const cues: Readonly<Record<Answer, readonly [word: RingWord, how: RingWord]>> = {
  duck: ['duck', 'duckHow'],
  dodge: ['dodge', 'dodgeHow'],
  jump: ['jump', 'jumpHow'],
};
/** How the robot goes easier on this player, in words; '' when it fights as always. */
const wishes = computed(() => {
  const s = playStyle;
  if (!suited(foe.value, s)) return '';
  const jumps = foe.value.blows.sweep > 0 && (s.noJump || s.seated);
  const what = [
    jumps && w('noJump'),
    (s.noSquat || s.seated) && w('noSquat'),
    (s.slower || s.longerWindows) && w('calmer'),
  ].filter(Boolean);
  return w('gentle', { what: what.join(', ') });
});
const cue = computed(() => (playing.value && hud.cue ? cues[hud.cue] : null));
const clock = computed(() => `0:${String(Math.max(0, hud.left)).padStart(2, '0')}`);
const percent = (v: number) => `${Math.round(v * 100)}%`;
const ready = computed(() => hud.meter >= fullPower);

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
      return w('holdStill');
    case 'step_back':
      return w('stepBack');
    case 'come_closer':
      return w('closer');
    case 'ok':
      return '';
    default:
      return w('stepIn');
  }
});
const help = useCameraHelp();
const call = computed(() => find.value || w('raise'));
const crowded = computed(() => body.value && !help.value.reason && (props.people ?? 0) > 1);

function pick(id: RivalId) {
  hud.rival = id;
}
function again(id: RivalId) {
  hud.rival = id;
  emit('start');
}

const root = ref<HTMLElement | null>(null);
const { focusPrimary } = useRemoteRows(root, {
  active: () => title.value || over.value,
  enterPresses: () => body.value,
});
watch([title, over], ([a, b]) => (a || b) && body.value && focusPrimary(), { immediate: true });
</script>

<template>
  <div
    ref="root"
    class="rr"
    :lang="language"
    :class="{ menu: title, scored: over }"
    data-testid="ring-hud"
  >
    <div v-if="title" v-fit-screen class="fit-box">
      <section class="card" data-testid="ring-title">
        <h1>RING <span>RIVALS</span></h1>
        <p class="lead">{{ w('lead') }}</p>
        <div class="rivals" data-row role="group" :aria-label="w('choose')">
          <button
            v-for="id in RIVALS"
            :key="id"
            type="button"
            class="rival"
            :class="{ on: id === hud.rival }"
            :style="{ '--c': rivals[id].colour }"
            :aria-pressed="id === hud.rival"
            :data-testid="`ring-${id}`"
            @click="pick(id)"
          >
            <b>{{ rivals[id].name }}</b>
            <span class="level" :aria-label="`Level ${rivals[id].level} of 4`">
              <i v-for="n in 4" :key="n" :class="{ full: n <= rivals[id].level }"></i>
            </span>
            <small>{{ hud.records.beaten.includes(id) ? w('beaten') : w('fresh') }}</small>
          </button>
        </div>
        <p class="line">
          {{ w(`${foe.id}Line`) }}
          <template v-if="hud.records.best[hud.rival]">
            {{ w('best') }} <strong>{{ hud.records.best[hud.rival] }}</strong>
          </template>
        </p>
        <template v-if="body">
          <p class="next" data-testid="ring-next">{{ call }}</p>
          <CameraHelp class="tell" />
          <p v-if="crowded" class="tell">{{ w('onlyBoxer') }}</p>
        </template>
        <p v-else class="tell">{{ w('keys') }}</p>
        <div class="chips" data-row>
          <button
            type="button"
            class="chip go"
            data-primary
            data-testid="ring-start"
            @click="emit('start')"
          >
            {{ w('fight', { name: foe.name }) }}
          </button>
        </div>
        <p v-if="wishes" class="tell" data-testid="ring-gentle">{{ wishes }}</p>
        <p class="safe">{{ w('safe') }}</p>
      </section>
    </div>

    <template v-if="playing || waiting || phase === 'countdown'">
      <div class="top" data-testid="ring-bars">
        <div class="side you">
          <p>
            <b>{{ w('you') }}</b><span data-testid="ring-score">{{ hud.score }}</span>
          </p>
          <div class="bar" :class="{ low: hud.you < 0.3 }">
            <i :style="{ width: percent(hud.you) }"></i>
          </div>
        </div>
        <div class="clock">
          <strong data-testid="ring-clock">{{ clock }}</strong>
          <span>{{ w('roundOf', { n: hud.round, all: rounds }) }}</span>
        </div>
        <div class="side foe" :style="{ '--c': foe.colour }">
          <p>
            <b>{{ foe.name.toUpperCase() }}</b>
          </p>
          <div class="bar"><i :style="{ width: percent(hud.robot) }"></i></div>
        </div>
      </div>
      <div class="meter" :class="{ ready }" data-testid="ring-meter">
        <span>{{ w(ready ? 'powerReady' : 'powerMeter') }}</span>
        <div><i v-for="n in fullPower" :key="n" :class="{ full: n <= hud.meter }"></i></div>
      </div>
    </template>

    <Transition name="pop">
      <div v-if="cue" :key="hud.cue!" class="cue" data-testid="ring-cue" role="status">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path v-if="hud.cue === 'duck'" d="M12 4v14M5.5 12.5 12 19l6.5-6.5" />
          <path v-else-if="hud.cue === 'jump'" d="M12 20V6M5.5 11.5 12 5l6.5 6.5" />
          <path v-else d="M3 12h18M8 7l-5 5 5 5M16 7l5 5-5 5" />
        </svg>
        <b>{{ w(cue[0]) }}</b><span>{{ w(cue[1]) }}</span>
      </div>
    </Transition>
    <Transition name="pop">
      <div
        v-if="playing && hud.said && !cue"
        :key="hud.said.n"
        class="said"
        :class="hud.said.tone"
        data-testid="ring-said"
      >
        <b>{{ hud.said.text }}</b><span v-if="hud.said.sub">{{ hud.said.sub }}</span>
      </div>
    </Transition>

    <section v-if="playing && hud.phase === 'break'" class="rest" data-testid="ring-break">
      <b>{{ w('roundDone', { n: hud.round }) }}</b>
      <p>
        {{ hud.you >= hud.robot ? w('ahead') : w('behind', { name: foe.name }) }}
      </p>
      <small>{{ w('nextIn', { n: hud.rest }) }}</small>
    </section>

    <section v-if="waiting" class="rest" data-testid="ring-paused">
      <b>{{ w('paused') }}</b>
      <p>{{ find || w('getReady') }}</p>
      <CameraHelp class="tell" />
      <small>{{ w('goesOn') }}</small>
    </section>

    <div v-if="over && hud.result" v-fit-screen class="fit-box">
      <section class="card" data-testid="ring-results">
        <h1 v-if="hud.result.won">
          <span>{{ w('youWin') }}</span>
        </h1>
        <h1 v-else class="small">{{ w('itWins', { name: foe.name.toUpperCase() }) }}</h1>
        <p class="lead">
          <template v-if="hud.result.won">
            {{ hud.result.knockout ? w('wonOut', { name: foe.name }) : w('wonBell') }}
          </template>
          <template v-else>{{ w('lost') }}</template>
        </p>
        <p v-if="hud.result.won" class="stars" :aria-label="`${hud.result.stars} of 3 stars`">
          <svg v-for="n in 3" :key="n" viewBox="0 0 24 24" :class="{ full: n <= hud.result.stars }">
            <path d="m12 2.3 3 6.3 6.9.9-5 4.8 1.2 6.9L12 17.9l-6.1 3.3 1.2-6.9-5-4.8 6.9-.9z" />
          </svg>
        </p>
        <ul class="sums">
          <li class="big">
            <strong>{{ hud.result.score }}</strong>{{ w(hud.top ? 'newBest' : 'points') }}
          </li>
          <li>
            <strong>{{ hud.result.landed }}</strong>{{ w('clean') }}
          </li>
          <li>
            <strong>{{ hud.result.avoided }}/{{ hud.result.attacks }}</strong
            >{{ w('away') }}
          </li>
          <li>
            <strong>{{ hud.result.bestRun }}</strong>{{ w('bestRun') }}
          </li>
        </ul>
        <div class="chips" data-row>
          <button
            v-if="next"
            type="button"
            class="chip go"
            data-primary
            data-testid="ring-next-rival"
            @click="again(next)"
          >
            {{ w('fight', { name: rivals[next].name }) }}
          </button>
          <button
            type="button"
            class="chip"
            :class="{ go: !next }"
            v-bind="next ? {} : { 'data-primary': '' }"
            data-testid="ring-again"
            @click="again(hud.rival)"
          >
            {{ w('again') }}
          </button>
          <button type="button" class="chip" data-testid="ring-choose" @click="hud.result = null">
            {{ w('other') }}
          </button>
        </div>
        <p v-if="body" class="tell">{{ w('orHand', { name: foe.name }) }}</p>
      </section>
    </div>
  </div>
</template>

<style>
[data-game='ring-rivals'] .round-time {
  display: none;
}
</style>
<style scoped>
@font-face {
  font-family: 'RR Display';
  src: url('../cricket/fonts/AnekTamil-ExpandedExtraBold-latin.woff2') format('woff2');
  font-display: swap;
}
@font-face {
  font-family: 'RR Text';
  src: url('../cricket/fonts/AnekTamil-Bold-latin.woff2') format('woff2');
  font-display: swap;
}
@font-face {
  font-family: 'RR Tamil';
  src: url('../cricket/fonts/AnekTamil-Bold-tamil.woff2') format('woff2');
  font-display: swap;
}
.rr {
  --u: min(1vw, 1.78vh);
  --display: 'RR Display', 'RR Tamil', 'Arial Black', sans-serif;
  --red: #ff4238;
  --gold: #ffc531;
  --ink: #070d20;
  --panel: rgba(7, 13, 32, 0.82);
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  overflow: hidden;
  color: #fff;
  font-family: 'RR Text', system-ui, sans-serif;
  font-weight: 400;
  font-synthesis: none;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
}
.rr b,
.rr strong {
  font-weight: 400;
}
.rr.menu,
.rr.scored {
  background: linear-gradient(
    90deg,
    rgba(7, 13, 32, 0.95) 0%,
    rgba(7, 13, 32, 0.84) 40%,
    rgba(7, 13, 32, 0) 64%
  );
}
.fit-box {
  position: absolute;
  inset: 0;
}
p,
h1,
ul {
  margin: 0;
}
ul {
  list-style: none;
  padding: 0;
}
h1 {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(7 * var(--u));
  line-height: 0.95;
}
h1.small {
  font-size: calc(5.4 * var(--u));
}
h1 span {
  color: var(--gold);
}
.card {
  position: absolute;
  left: 4.5%;
  top: 50%;
  translate: 0 -50%;
  width: min(91%, calc(53 * var(--u)));
  display: flex;
  flex-direction: column;
  gap: calc(1.9 * var(--u));
  pointer-events: auto;
}
.lead {
  font-size: calc(2.5 * var(--u));
}
.line,
.tell {
  font-size: calc(2.1 * var(--u));
  color: #c6d2ee;
}
.line {
  min-height: 1.2em;
}
.line strong {
  color: #fff;
}
.next {
  font-size: calc(2.9 * var(--u));
  color: var(--gold);
}
.safe {
  font-size: max(1.7 * var(--u), var(--tiny));
  color: #a9b7d9;
}
.rivals {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: calc(1 * var(--u));
}
.rival {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: calc(0.7 * var(--u));
  min-height: 44px;
  padding: calc(1.2 * var(--u)) calc(1.2 * var(--u)) calc(1 * var(--u));
  border: 3px solid rgba(255, 255, 255, 0.18);
  border-top: calc(0.7 * var(--u)) solid var(--c);
  border-radius: calc(1.1 * var(--u));
  background: rgba(24, 36, 74, 0.82);
  color: #fff;
  font: inherit;
  cursor: pointer;
  pointer-events: auto;
}
.rival b {
  font-size: calc(2.4 * var(--u));
}
.rival small {
  font-size: max(1.6 * var(--u), var(--tiny));
  color: #c6d2ee;
}
.rival.on {
  border-color: var(--c);
  background: rgba(46, 64, 122, 0.95);
}
.level {
  display: flex;
  gap: calc(0.45 * var(--u));
}
.level i {
  width: calc(1.15 * var(--u));
  height: calc(1.15 * var(--u));
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
}
.level i.full {
  background: var(--c);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: calc(1.2 * var(--u));
}
.chip {
  min-height: 44px;
  padding: calc(0.9 * var(--u)) calc(2.6 * var(--u));
  border-radius: 999px;
  border: 2px solid rgba(255, 255, 255, 0.42);
  background: rgba(24, 36, 74, 0.85);
  color: #fff;
  font: inherit;
  font-size: calc(2.4 * var(--u));
  cursor: pointer;
  pointer-events: auto;
}
.chip.go {
  /* A little darker than the red of the bars, for the white letters on it. */
  background: #d3271d;
  border-color: #ff6a62;
  color: #fff;
}
.chip:focus-visible,
.rival:focus-visible {
  outline: 4px solid #fff;
  outline-offset: 3px;
}

/* ---- During the fight ---- */
.top {
  position: absolute;
  left: 3.5%;
  right: calc(3.5% + clamp(36px, 6.4vh, 68px) + 1.5vw);
  top: calc(2.4 * var(--u));
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: start;
  gap: calc(2 * var(--u));
}
.side p {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: calc(2.7 * var(--u));
  text-shadow: 0 2px 8px var(--ink);
}
.side.foe p {
  justify-content: flex-end;
}
.side b {
  font-family: var(--display);
}
.bar {
  height: calc(2.5 * var(--u));
  margin-top: calc(0.5 * var(--u));
  padding: calc(0.35 * var(--u));
  border-radius: 999px;
  background: var(--panel);
  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.35);
  display: flex;
}
.bar i {
  border-radius: 999px;
  background: linear-gradient(#ff7a6e, var(--red));
  transition: width 0.25s ease-out;
}
.foe .bar {
  justify-content: flex-end;
}
.foe .bar i {
  background: var(--c);
}
.clock {
  text-align: center;
  padding: calc(0.7 * var(--u)) calc(1.8 * var(--u)) calc(0.8 * var(--u));
  border-radius: calc(1.4 * var(--u));
  background: var(--panel);
}
.clock strong {
  display: block;
  font-family: var(--display);
  font-size: calc(4 * var(--u));
  line-height: 1;
}
.clock span {
  font-size: calc(1.7 * var(--u));
  color: #c6d2ee;
  white-space: nowrap;
}
.meter {
  position: absolute;
  left: 3.5%;
  bottom: calc(3 * var(--u));
  padding: calc(1 * var(--u)) calc(1.5 * var(--u));
  border-radius: calc(1.3 * var(--u));
  background: var(--panel);
  font-size: calc(2 * var(--u));
}
.meter div {
  display: flex;
  gap: calc(0.6 * var(--u));
  margin-top: calc(0.6 * var(--u));
}
.meter i {
  width: calc(3.6 * var(--u));
  height: calc(1.3 * var(--u));
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
}
.meter i.full {
  background: var(--gold);
}
.meter.ready {
  background: var(--gold);
  color: var(--ink);
}
.meter.ready i {
  background: var(--ink);
}
.cue,
.said {
  position: absolute;
  left: 50%;
  translate: -50% 0;
  display: flex;
  align-items: center;
  white-space: nowrap;
}
.cue {
  left: 62%;
  bottom: calc(4 * var(--u));
  gap: calc(1.4 * var(--u));
  padding: calc(1 * var(--u)) calc(3 * var(--u)) calc(1 * var(--u)) calc(2 * var(--u));
  border-radius: 999px;
  background: #ff9a2e;
  color: var(--ink);
  box-shadow: 0 0.5vh 3vh rgba(0, 0, 0, 0.5);
}
.cue svg {
  width: calc(6 * var(--u));
  fill: none;
  stroke: currentColor;
  stroke-width: 3.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.cue b {
  font-family: var(--display);
  font-size: calc(6 * var(--u));
  line-height: 1;
}
.cue span {
  font-size: calc(2.5 * var(--u));
}
.said {
  left: 77%;
  top: calc(17 * var(--u));
  flex-direction: column;
  text-shadow:
    0 0.3vh 0 var(--ink),
    0 0 2vh var(--ink);
}
.said b {
  font-family: var(--display);
  font-size: calc(5.4 * var(--u));
  line-height: 1;
}
.said span {
  font-size: calc(2.7 * var(--u));
}
.said.good b {
  color: var(--gold);
}
.said.power {
  left: 50%;
}
.said.power b {
  color: var(--gold);
  font-size: calc(7.6 * var(--u));
}
.said.bad b {
  color: #ff8f86;
}
.pop-enter-active {
  transition:
    scale 0.14s ease-out,
    opacity 0.1s;
}
.pop-enter-from {
  scale: 0.7;
  opacity: 0;
}
.pop-leave-active {
  transition: opacity 0.12s;
}
.pop-leave-to {
  opacity: 0;
}
.rest {
  position: absolute;
  left: 50%;
  top: 50%;
  translate: -50% -50%;
  width: min(86%, calc(56 * var(--u)));
  box-sizing: border-box;
  padding: calc(2.6 * var(--u)) calc(3 * var(--u));
  border-radius: calc(2 * var(--u));
  background: rgba(7, 13, 32, 0.9);
  text-align: center;
  font-size: calc(2.5 * var(--u));
}
.rest b {
  display: block;
  font-family: var(--display);
  font-size: calc(5 * var(--u));
}
.rest p {
  margin: calc(1 * var(--u)) 0;
}
.rest small {
  font-size: calc(2.2 * var(--u));
  color: var(--gold);
}
.stars {
  display: flex;
  gap: calc(1 * var(--u));
}
.stars svg {
  width: calc(6.4 * var(--u));
  fill: rgba(255, 255, 255, 0.16);
}
.stars svg.full {
  fill: var(--gold);
}
.sums {
  display: flex;
  flex-wrap: wrap;
  gap: calc(1.2 * var(--u)) calc(3 * var(--u));
  font-size: calc(2 * var(--u));
  color: #c6d2ee;
}
.sums strong {
  display: block;
  font-family: var(--display);
  font-size: calc(3.8 * var(--u));
  line-height: 1.05;
  color: #fff;
}
.sums .big strong {
  color: var(--gold);
}
/* A phone held upright: the words go below the robot. */
@media (max-aspect-ratio: 1) {
  .rr {
    --u: min(1.55vw, 1.05vh);
  }
  .rr.menu,
  .rr.scored {
    background: linear-gradient(
      0deg,
      rgba(7, 13, 32, 0.97) 0%,
      rgba(7, 13, 32, 0.9) 46%,
      rgba(7, 13, 32, 0) 62%
    );
  }
  .card {
    top: auto;
    bottom: calc(3 * var(--u));
    translate: 0 0;
    width: 91%;
  }
  .top {
    top: calc(3 * var(--u));
    gap: calc(1.2 * var(--u));
  }
  .side p {
    font-size: calc(2.3 * var(--u));
  }
  .cue {
    left: 50%;
    bottom: calc(16 * var(--u));
    gap: calc(1 * var(--u));
    padding-right: calc(2.2 * var(--u));
  }
  .cue b {
    font-size: calc(4.6 * var(--u));
  }
  .cue span {
    font-size: calc(2.1 * var(--u));
  }
  .said {
    left: 50%;
    top: calc(20 * var(--u));
  }
  .said.power b {
    font-size: calc(6.6 * var(--u));
  }
}
@media (prefers-reduced-motion: reduce) {
  .pop-enter-active,
  .pop-leave-active,
  .bar i {
    transition: none;
  }
}
</style>
