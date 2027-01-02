<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import {
  CameraHelp,
  PositionGuide,
  exhibition,
  hasExtra,
  inWords,
  language,
  nothingFocused,
  usePlacement,
  vFitScreen,
  type PanelRow,
} from '@mp/game-kit';
import { chargeGoal, laneEdge } from './run';
import {
  courseChoice,
  easy,
  mode,
  modes,
  moveChoices,
  party,
  practice,
  runners,
  who,
} from './mode';
import { lights, lightsOpen } from './missions';
import { chooseLight, progressState } from './progress';
import { fill, words, type SkyWord } from './words';
// Party screens are the heaviest screen in the game and only party mode
// shows them: load that chunk on first use, not with the HUD.
const PartyScreens = defineAsyncComponent(() => import('./PartyScreens.vue'));
const props = defineProps<{
  panel: readonly PanelRow[];
  score: number;
  phase: string;
  source: string;
  hint?: string;
  progress?: number;
  people?: number;
}>();
const emit = defineEmits<{ start: []; preview: [el: HTMLElement | null] }>();
/** Camera play: a live picture with the lanes on the title and end screens (webcam only). */
const placement = usePlacement();
const preview = ref<HTMLElement | null>(null);
watch(preview, (el) => emit('preview', el), { flush: 'post' });
const m = computed(() => Object.fromEntries(props.panel.map((v) => [v.key, v.value])));
const w = (key: SkyWord, name?: string | number): string =>
  name === undefined ? inWords(words[key]) : fill(inWords(words[key]), name);
const sections = ['Sunrise Gorge', 'Amber Steps', 'Moonfall', 'Jade Reach'];
const seated = computed(() => courseChoice.moves === 'seated');
const actions = computed<Record<string, { body: string; key: string }>>(() => ({
  left: { body: w(seated.value ? 'leanLeft' : 'stepLeft'), key: 'Move left' },
  right: { body: w(seated.value ? 'leanRight' : 'stepRight'), key: 'Move right' },
  jump: { body: w('jump'), key: 'Jump' },
  slide: { body: w('squat'), key: 'Slide' },
}));
/** After a crash: what the camera made of the move, if that says more than the obstacle does. */
const missed = computed(() => {
  const slide = m.value.hit === 'overhang';
  switch (m.value.missed) {
    case 'unseen':
      // With keys nothing goes unseen: there the obstacle's own line helps more.
      return body.value ? w(slide ? 'unseenSlide' : 'unseenJump') : '';
    case 'late':
      return w('earlier');
    case 'early':
      return w('later');
    default:
      return '';
  }
});
const crashWords = computed(() => {
  const hit = String(m.value.hit);
  return missed.value || (hit in words ? w(hit as SkyWord) : w('walkedOff'));
});
const cue = computed(() => actions.value[String(m.value.cue)]);
/** Webcam or phone: the player moves their body, starts with a raised hand. */
const body = computed(() => props.source === 'webcam' || props.source === 'phone');
const camera = computed(
  () =>
    ({
      no_body: w('standMiddle'),
      stand_still: w('standStill'),
      step_back: w('stepBack'),
      come_closer: w('closer'),
      ok: w(props.phase === 'finished' ? 'raiseAgain' : 'raiseStart'),
    })[props.hint ?? 'no_body'] ?? '',
);
const milestone = computed(() => Math.floor(Number(m.value.metres) / 250));
const title = computed(() => props.phase === 'ready');
/** An easy run that reached the finish line rather than an obstacle. */
const easyDone = computed(() => !!Number(m.value.easy) && !m.value.hit);
/** The best of the course that is chosen, or of the one that was just run. */
const shownBest = computed(() => m.value.best);
/** Three goals for one run, with a tick at those that are done. */
const goals = computed(() =>
  progressState.on && !practice.value
    ? progressState.goals.map((g) => ({
        id: g.id,
        text: w(`goal${g.stat}`, g.goal),
        done: over.value && progressState.reached.includes(g.id),
      }))
    : [],
);
const openLights = computed(() =>
  progressState.on ? lightsOpen(progressState.data.metres, (x) => hasExtra('skybound', x)) : [],
);
function nextLight() {
  const all = openLights.value;
  const at = all.findIndex((l) => l.id === progressState.data.light);
  chooseLight(all[(at + 1) % all.length]!.id);
}
function nextMoves() {
  const at = moveChoices.indexOf(courseChoice.moves);
  courseChoice.moves = moveChoices[(at + 1) % moveChoices.length]!;
}
const over = computed(() => props.phase === 'finished');
const menu = ref<HTMLElement | null>(null);
const start = ref<HTMLButtonElement | null>(null);
// The remote's ring is on the main button from the first moment, as in the other games.
watch(start, (el) => {
  if (body.value) el?.focus({ preventScroll: true });
});
function selectMode(id: typeof mode.value) {
  mode.value = id;
  start.value?.focus({ preventScroll: true });
}
function selectRunner(id: typeof who.value) {
  who.value = id;
  start.value?.focus({ preventScroll: true });
}
// Remote arrows only belong to this menu while the runner is stopped.
function navigate(e: KeyboardEvent) {
  if (!menu.value || !start.value || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented)
    return;
  const current = document.activeElement;
  if (!nothingFocused() && !menu.value.contains(current)) return;
  // From the top: who runs, how hard, and the start button.
  const rows = ['.runners', '.modes']
    .map((row) => Array.from(menu.value!.querySelectorAll<HTMLButtonElement>(row + ' button')))
    .filter((row) => row.length);
  const picked = (row: HTMLButtonElement[]) =>
    Math.max(
      0,
      row.findIndex((b) => b.getAttribute('aria-pressed') === 'true'),
    );
  const at = rows.findIndex((row) => row.includes(current as HTMLButtonElement));
  const row = rows[at] ?? rows[rows.length - 1] ?? [];
  let next: HTMLButtonElement | null | undefined;
  if (e.key === 'ArrowUp') {
    const above = at < 0 ? rows.length - 1 : at - 1;
    // Above the first row is the kit's own menu button.
    if (at === 0 || !rows.length) next = document.querySelector<HTMLButtonElement>('.hud-toggle');
    else next = rows[above]![picked(rows[above]!)] ?? start.value;
  } else if (e.key === 'ArrowDown') {
    const below = at < 0 ? undefined : rows[at + 1];
    next = below ? below[picked(below)] : start.value;
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const dir = e.key === 'ArrowLeft' ? -1 : 1;
    const from = at < 0 ? picked(row) : row.indexOf(current as HTMLButtonElement);
    next = row[(from + dir + row.length) % row.length];
  } else if ((e.key === 'Enter' || e.key === 'Select') && body.value && nothingFocused()) {
    start.value.click();
  } else return;
  e.preventDefault();
  e.stopPropagation();
  next?.focus({ preventScroll: true });
}
onMounted(() => window.addEventListener('keydown', navigate, true));
onBeforeUnmount(() => window.removeEventListener('keydown', navigate, true));
const charge = computed(() =>
  Number(m.value.rush) ? Number(m.value.rush) / 60 : Number(m.value.charge) / chargeGoal,
);
</script>
<template>
  <div
    class="sb"
    :class="{ end: over && !party, ready: title && !party, charged: m.rush, 'body-play': body }"
    :data-state="phase"
    :lang="language"
  >
    <PartyScreens
      v-if="party"
      :phase="phase"
      :source="source"
      :hint="hint"
      :progress="progress"
      :people="people"
      :values="m"
      @start="emit('start')"
      @preview="(el) => emit('preview', el)"
    />
    <div v-else-if="title || over" v-fit-screen class="fit-box">
      <section ref="menu" class="intro">
        <div class="eyebrow">
          <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <path
              d="M32 1 39 20 54 10 45 26 63 32 45 38 54 54 39 44 32 63 25 44 10 54 19 38 1 32 19 26 10 10 25 20Z"
              fill="currentColor"
            />
            <circle cx="32" cy="32" r="10" fill="#122e30" />
            <circle cx="32" cy="32" r="6" fill="currentColor" />
          </svg>
          {{
            w(
              title
                ? 'vault'
                : m.practice
                  ? 'practiceDone'
                  : easyDone && !Number(m.abandoned)
                    ? 'easyDone'
                    : m.record
                      ? 'newRecord'
                      : 'ended',
            )
          }}
        </div>
        <h1 v-if="title">Skybound</h1>
        <h1 v-else>{{ m.metres }}<small> m</small></h1>
        <ul
          v-if="goals.length && (over || progressState.data.metres)"
          class="goals"
          data-testid="sky-goals"
          :aria-label="w('goals')"
        >
          <li v-for="g in goals" :key="g.id" :class="{ done: g.done }">
            <i aria-hidden="true">{{ g.done ? '✓' : '' }}</i>{{ g.text }}
          </li>
        </ul>
        <p v-else-if="title" class="copy">{{ w('copy', chargeGoal) }}</p>
        <template v-if="over">
          <p v-if="m.practice" class="copy">{{ w('tryEasy') }}</p>
          <p v-else-if="easyDone && !Number(m.abandoned)" class="copy">
            {{
              Number(m.stumbles) > 1
                ? w('gotUp', m.stumbles!)
                : w(Number(m.stumbles) ? 'gotUpOnce' : 'tryFull')
            }}
          </p>
          <p v-else class="copy" data-testid="sky-why">
            {{ crashWords }}
            <template v-if="m.lives !== ''">{{ w('noRecord') }}</template>
          </p>
          <p v-if="progressState.light" class="copy gain">
            {{ w('newLight', w(progressState.light)) }}
          </p>
        </template>
        <div class="summary">
          <div v-if="body" class="view" data-testid="sky-view">
            <div class="camera-frame" :style="{ '--aspect': placement?.aspect ?? 16 / 9 }">
              <div v-if="source === 'webcam'" ref="preview" class="picture"></div>
              <PositionGuide :placement="placement" :lane-edge="laneEdge" variant="frame" />
            </div>
          </div>
          <div v-if="title && body" class="keys motion-keys">
            <div>
              <i>↔</i><span>{{ w(seated ? 'leanSide' : 'stepSide') }}</span>
            </div>
            <div v-if="!['noJump', 'seated'].includes(courseChoice.moves)">
              <i>↑</i><span>{{ w('jump') }}</span>
            </div>
            <div v-if="!['noSquat', 'seated'].includes(courseChoice.moves)">
              <i>↓</i><span>{{ w('squatSlide') }}</span>
            </div>
          </div>
          <div v-else-if="title" class="keys">
            <div><kbd>←</kbd><kbd>→</kbd><span>Move</span></div>
            <div><kbd>↑</kbd><span>Jump</span></div>
            <div><kbd>↓</kbd><span>Slide</span></div>
          </div>
          <div v-else class="stats">
            <div>
              <b>{{ score }}</b><span>{{ w('score') }}</span>
            </div>
            <div>
              <b>{{ m.coins }}</b><span>{{ w('coins') }}</span>
            </div>
            <div>
              <b>{{ shownBest }} m</b><span>{{ w('best') }}</span>
            </div>
          </div>
        </div>
        <p v-if="body" class="camera" data-testid="sky-camera" :class="{ ok: hint === 'ok' }">
          {{ camera }}
          <CameraHelp />
        </p>
        <div class="runners" role="group" aria-label="Who runs">
          <span>{{ w('runner') }}</span>
          <button
            v-for="option in runners"
            :key="option.id"
            type="button"
            :aria-pressed="who === option.id"
            :data-testid="'sky-runner-' + option.id"
            @click="selectRunner(option.id)"
          >
            {{ w(option.id) }}
          </button>
          <button
            v-if="openLights.length > 1"
            type="button"
            class="light"
            data-testid="sky-light"
            @click="nextLight"
          >
            <i
              aria-hidden="true"
              :style="{ background: lights.find((l) => l.id === progressState.data.light)!.hex }"
            ></i
            >{{ w(progressState.data.light) }}
          </button>
          <button v-if="!practice" type="button" data-testid="sky-moves" @click="nextMoves">
            {{ w('moves') }}: {{ w(courseChoice.moves) }}
          </button>
          <button
            v-if="mode === 'full' || mode === 'advanced'"
            type="button"
            :aria-label="w('checkpoints')"
            data-testid="sky-checkpoints"
            @click="courseChoice.checkpoints = !courseChoice.checkpoints"
          >
            {{ w('checkpoints') }}: {{ w(courseChoice.checkpoints ? 'on' : 'off') }}
          </button>
        </div>
        <div v-if="!exhibition.on" class="modes" role="group" aria-label="Run difficulty">
          <button
            v-for="option in modes"
            :key="option.id"
            class="practice"
            type="button"
            :aria-pressed="mode === option.id"
            :data-testid="'sky-' + option.id"
            @click="selectMode(option.id)"
          >
            <span
              >{{ w(option.id) }}<small>{{ w(`${option.id}Is`) }}</small></span
            >
          </button>
        </div>
        <button
          ref="start"
          data-primary
          type="button"
          class="start"
          data-testid="sky-start"
          @click="emit('start')"
        >
          {{
            w(
              practice
                ? title
                  ? 'startPractice'
                  : 'practiceAgain'
                : easy
                  ? title
                    ? 'startEasy'
                    : 'easyAgain'
                  : title
                    ? 'start'
                    : 'runAgain',
            )
          }}
          <span v-if="!body">Enter ↵</span>
        </button>
        <div v-if="title && shownBest" class="best">
          {{ w('best') }}<b>{{ shownBest }} m</b>
        </div>
      </section>
    </div>
    <template v-if="phase === 'playing'">
      <div class="tally">
        <b>{{ m.metres }}<small> m</small></b
        ><span>{{ score }} pts</span>
      </div>
      <div class="loot">
        <div>
          <i :key="m.coins">✦</i><b>{{ m.coins }}</b
          ><span>{{ m.rush ? 'Rush ×2' : 'Sun rush' }}</span>
        </div>
        <div class="meter"><div :style="{ transform: 'scaleX(' + charge + ')' }"></div></div>
      </div>
      <div
        v-if="!m.hit && cue"
        class="cue"
        data-testid="sky-cue"
        :data-cue="m.cue"
        :data-timing="m.timing"
        role="status"
      >
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16 28V4M5 15 16 4l11 11" />
        </svg>
        <div>
          <span>{{ w(m.timing === 'now' ? 'now' : 'getReady') }}</span>
          <b>{{ body ? cue.body : cue.key }}</b>
        </div>
      </div>
      <div
        v-else-if="!m.hit && (m.practice || m.easy || (Number(m.metres) < 114 && !m.best))"
        class="guide"
      >
        <template v-if="body"
          ><span>{{ w(seated ? 'leanSide' : 'stepLanes') }}</span
          ><span v-if="!['noJump', 'seated'].includes(courseChoice.moves)">{{ w('jump') }}</span
          ><span v-if="!['noSquat', 'seated'].includes(courseChoice.moves)">{{
            w('squatSlide')
          }}</span></template
        >
        <template v-else><span>← → Move</span><span>↑ Jump</span><span>↓ Slide</span></template>
      </div>
      <div v-if="milestone && Number(m.metres) % 250 < 32 && !m.hit" class="checkpoint">
        {{ milestone * 250 }} m · {{ sections[milestone % 4] }}
      </div>
      <div v-if="m.hit" class="edge"></div>
      <p v-if="m.hit && missed" class="why" role="status" data-testid="sky-missed">{{ missed }}</p>
      <p v-if="m.lives !== ''" class="lives">{{ w('livesLeft', m.lives!) }}</p>
    </template>
  </div>
</template>
<style>
[data-game='skybound'] .round-time {
  display: none;
}
[data-game='skybound'] .hud-toggle {
  background: #052125dd;
  border: 1px solid #fff5c575;
  color: #fff3c7;
}
/* The whole warning must fit above the strip, including on a 360p display. */
[data-game='skybound'] .position-guide.strip .pg-track {
  height: 1.6vh;
}
[data-game='skybound'] .position-guide.strip .pg-warning {
  position: absolute;
  bottom: calc(100% + 1.3vh);
  left: 50%;
  translate: -50% 0;
  width: max-content;
  max-width: 92vw;
  padding: 0.36em 0.8em;
  font-size: min(3vw, 2.7vh);
  line-height: 1.15;
  text-align: center;
  white-space: normal;
}
[data-game='skybound'] .position-guide.strip .pg-dot {
  width: 3.25vh;
  height: 3.25vh;
  border-width: 0.42vh;
}
/* The results screen already presents the current camera hint. */
[data-game='skybound'][data-session='finished'] [data-testid='body-hint'] {
  display: none;
}
</style>
<style scoped>
.sb {
  --gold: #ffcf59;
  --ink: #092321;
  --u: min(1vw, 1.78vh);
  color: #fffbed;
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  font-family: 'Segoe UI', sans-serif;
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  line-height: 1.1;
  background: linear-gradient(180deg, #0018205e, transparent 22%);
}
.sb.ready,
.sb.end {
  background:
    linear-gradient(90deg, #031b20fc 0%, #042127df 30%, #041b2196 49%, transparent 69%),
    linear-gradient(0deg, #031b2166, transparent 30%);
}
/* The menu's own box: it shrinks as a whole when the menu would not fit the screen. */
.fit-box {
  position: absolute;
  inset: 0;
}
.intro {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  align-items: center;
  position: absolute;
  left: 6%;
  top: 50%;
  transform: translateY(-50%);
  width: calc(45 * var(--u));
  font-size: calc(1.6 * var(--u));
}
.intro > * {
  grid-column: 1 / -1;
}
.eyebrow,
.keys,
.stats,
.intro button,
.loot > div,
.guide {
  display: flex;
  align-items: center;
}
.eyebrow {
  color: var(--gold);
  text-transform: uppercase;
  letter-spacing: 0.24em;
  font-weight: 800;
  font-size: max(0.87em, var(--tiny));
  gap: 0.8em;
}
.eyebrow svg {
  height: 1.95em;
}
h1 {
  margin: 0.06em 0 0;
  color: #fff5cb;
  font:
    900 4.05em/1.05 Impact,
    'Arial Black',
    sans-serif;
  letter-spacing: 0.004em;
  text-transform: uppercase;
  text-shadow:
    0 0.042em #b26625,
    0 0.095em #481f0b,
    0 0.14em 0.21em #00161690;
  transform: skewX(-6deg);
  transform-origin: left bottom;
}
h1 small {
  font-size: 0.53em;
}
.copy {
  margin: 0.8em 0 1em;
  font-weight: 550;
  line-height: 1.35;
  width: 100%;
  text-wrap: balance;
  text-shadow: 0 1px 4px #06171c;
}
.summary {
  display: flex;
  gap: 1.15em;
  align-items: center;
}
.sb:not(.body-play) .summary {
  margin: 0.6em 0 1.8em;
}
.keys,
.stats {
  gap: 1.55em;
}
.motion-keys,
.body-play .stats {
  flex-direction: column;
  align-items: stretch;
  gap: 1.05em;
  flex: 1;
  text-shadow: 0 1px 4px #06171c;
}
.keys > div,
.stats > div {
  display: flex;
  align-items: center;
  gap: 0.27em;
}
.keys span {
  margin-left: 0.27em;
  font-size: max(0.96em, var(--tiny));
  font-weight: 650;
}
/* With a camera the arrows show a way to move: no box, or they look like keys to press. */
.motion-keys i {
  width: 1.4em;
  color: var(--gold);
  font: 800 1.35em/1 system-ui;
  text-align: center;
}
kbd {
  font: 800 1em/1 system-ui;
  display: grid;
  place-items: center;
  width: 1.85em;
  height: 1.75em;
  border: 1px solid #eafff98c;
  background: #ffffff13;
  border-radius: 0.32em;
  box-shadow: 0 0.14em #cee4dd8c;
}
.stats > div {
  display: grid;
  gap: 0.15em;
  padding-right: 1.28em;
  border-right: 1px solid #faf5cc4f;
}
.stats > div:last-child {
  border: 0;
}
.body-play .stats > div {
  display: flex;
  flex-direction: row-reverse;
  justify-content: space-between;
  gap: 0.5em;
  border: 0;
  padding: 0;
}
.body-play .stats b {
  font-size: 1.22em;
  white-space: nowrap;
}
.stats b {
  font-size: 1.55em;
}
.stats span,
.best {
  font-size: 0.78em;
  text-transform: uppercase;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: #a8d5ce;
}
.intro button {
  pointer-events: auto;
  font-family: inherit;
  background: linear-gradient(165deg, #ffe79b, #ffbc32 68%);
  color: var(--ink);
  height: 3.08em;
  font-size: 1.15em;
  font-weight: 900;
  padding: 0 1em 0 1.25em;
  border-radius: 0.55em;
  border: 1px solid #fff2a7;
  box-shadow:
    0 0.22em #bf651e,
    0 0.45em 0.65em #0417198f;
  gap: 1.7em;
  cursor: pointer;
  text-transform: uppercase;
}
.intro button:hover {
  filter: brightness(1.08);
}
.intro button:focus-visible {
  outline: max(4px, 0.16em) solid #fff;
  outline-offset: 0.18em;
}
.intro .start {
  grid-column: 1;
  padding-inline: 1.45em;
}
.start span {
  font-size: 0.59em;
  border: 1px solid #51341275;
  border-radius: 0.35em;
  padding: 0.42em 0.62em;
  letter-spacing: 0.08em;
}
.best {
  grid-column: 2;
  margin-left: 2em;
}
.best b {
  display: block;
  font-size: 1.55em;
  letter-spacing: normal;
  margin-top: 0.15em;
  color: #fff5cb;
}
.intro button.practice {
  background: #052125cc;
  color: #e8fff9;
  border: max(1px, 0.09em) solid #a8d5ce;
  box-shadow: none;
  height: 3.3em;
  font-size: max(0.84em, var(--tiny));
  padding: 0 0.3em;
  justify-content: center;
  text-align: center;
  letter-spacing: 0;
  white-space: nowrap;
}
/* Who runs: a small switch above the modes. */
/* Three goals take the place of the first visit's explanation. */
.goals {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3em 1.2em;
  margin: 0.5em 0 0.9em;
  padding: 0;
  list-style: none;
  font-weight: 700;
  color: #e8fff9;
}
.goals i {
  display: inline-grid;
  place-items: center;
  width: 1.1em;
  height: 1.1em;
  margin-right: 0.45em;
  border: max(1px, 0.1em) solid currentColor;
  border-radius: 50%;
  font-style: normal;
  font-size: 0.85em;
}
.goals .done,
.copy.gain {
  color: var(--gold);
}
.light i {
  width: 0.9em;
  height: 0.9em;
  margin-right: 0.45em;
  border-radius: 50%;
}
/* Right after a fall: what the camera saw of the move. */
.why {
  position: absolute;
  top: 24%;
  left: 50%;
  translate: -50% 0;
  margin: 0;
  padding: 0.4em 1em;
  border-radius: 0.6em;
  background: #031b20e6;
  color: #fff5cb;
  font-size: calc(3 * var(--u));
  font-weight: 800;
  text-align: center;
}
.lives {
  position: absolute;
  top: calc(13 * var(--u));
  left: 2.4%;
  margin: 0;
  font-size: calc(1.7 * var(--u));
  font-weight: 700;
  color: #e8fff9;
  text-shadow: 0 1px 3px #001616;
}
.runners {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6em;
  margin-bottom: 0.75em;
}
.runners span {
  margin-right: 0.2em;
  font-weight: 700;
  color: #cfe0d6;
}
.intro .runners button {
  min-width: 4.4em;
  height: 2.5em;
  padding: 0.45em 0.7em;
  gap: 0;
  justify-content: center;
  text-transform: none;
  letter-spacing: 0;
  box-shadow: none;
  border: 1px solid #87b8a199;
  border-radius: 0.45em;
  background: #0b2f31b3;
  color: #f3f6ea;
  font: inherit;
  font-size: 0.9em;
  font-weight: 700;
  cursor: pointer;
}
.intro .runners button[aria-pressed='true'] {
  border-color: #ffd36b;
  background: #274a35;
  color: #ffe29a;
}
.modes {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  /* A little wider than the text above, up to where the runner stands. */
  width: calc(49 * var(--u));
  gap: 0.5em;
  margin-bottom: 0.9em;
}
.practice small {
  display: block;
  font-size: max(0.85em, var(--tiny));
  text-transform: none;
  font-weight: 550;
  color: #e8fff9;
  margin-top: 0.14em;
}
.intro button.practice[aria-pressed='true'] {
  border-color: var(--gold);
  color: var(--ink);
  background: var(--gold);
}
.intro button.practice[aria-pressed='true'] small {
  color: var(--ink);
}
/* Fit every camera shape into the same slot so controls never move on rotation. */
.view {
  position: relative;
  display: grid;
  place-items: center;
  width: calc(26 * var(--u));
  aspect-ratio: 16 / 9;
  flex: none;
  outline: 1px solid #fff3c475;
  outline-offset: -1px;
  border-radius: 0.6em;
  overflow: hidden;
  background: #04161b;
}
.camera-frame {
  position: relative;
  aspect-ratio: var(--aspect);
  width: min(100%, calc(14.625 * var(--u) * var(--aspect)));
  max-height: 100%;
  background: linear-gradient(180deg, #10373a, #145752);
}
.view :deep(.pg-warning) {
  width: max-content;
  max-width: calc(25 * var(--u));
  text-align: center;
  white-space: normal;
  text-wrap: balance;
  font-size: 0.93em;
  line-height: 1.16;
  padding: 0.35em 0.7em;
  border-radius: 0.7em;
}
.view :deep(.pg-dot) {
  width: 1.05em;
  height: 1.05em;
  border-width: 0.14em;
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
.body-play .guide {
  bottom: 12%;
}
.camera {
  margin: 0.64em 0 0.85em;
  font-weight: 800;
  color: #a8d5ce;
  letter-spacing: 0.04em;
}
.camera.ok {
  color: var(--gold);
}
.tally,
.loot,
.guide {
  position: absolute;
  color: #fff9d4;
  text-shadow: 0 2px 4px #061823a6;
}
.tally {
  top: 3.5%;
  left: 3%;
  display: grid;
  font-weight: 800;
  gap: 0.16em;
}
.tally b,
.loot b {
  font-size: calc(3.1 * var(--u));
  font-weight: 950;
  letter-spacing: -0.03em;
  line-height: 1;
}
.tally small {
  font-size: max(0.6em, var(--tiny));
}
.tally span,
.loot span {
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.055em;
  font-size: max(1.35 * var(--u), var(--tiny));
}
.loot {
  right: 2vw;
  top: 3.5%;
  padding: calc(0.52 * var(--u)) calc(1.15 * var(--u)) calc(0.79 * var(--u));
  border: 1px solid #fff1bd50;
  background: #072427d9;
  border-radius: calc(1.17 * var(--u));
  min-width: calc(15 * var(--u));
}
.loot > div {
  gap: calc(0.66 * var(--u));
}
.loot i {
  font-style: normal;
  font-size: calc(1.86 * var(--u));
  background: radial-gradient(#fb9f11 40%, #b05b09 60%, #ffda52 62%);
  color: #fff6ba;
  display: grid;
  place-items: center;
  width: 1.27em;
  height: 1.27em;
  border-radius: 50%;
  border: 1px solid #fff398;
}
.loot b {
  font-size: calc(2.08 * var(--u));
}
.loot span {
  color: var(--gold);
  margin-left: auto;
  font-size: max(1.15 * var(--u), var(--tiny));
  letter-spacing: 0.02em;
}
.meter {
  height: calc(0.43 * var(--u));
  background: #304e4c;
  margin-top: calc(0.55 * var(--u));
  border-radius: 1em;
  overflow: hidden;
}
.meter div {
  background: #ffbf22;
  width: 100%;
  height: 100%;
  transform-origin: left;
}
.charged .meter div {
  background: #62ffec;
}
.charged .loot span {
  color: #70fff3;
}
.cue {
  position: absolute;
  left: 3%;
  bottom: 12%;
  display: flex;
  align-items: center;
  gap: 0.75em;
  padding: 0.62em 1em;
  background: #052725eb;
  border: 0.1em solid #9de5ca;
  border-radius: 0.9em;
  color: #dcfff2;
  font-size: calc(1.8 * var(--u));
  font-weight: 800;
  text-transform: uppercase;
}
.cue[data-timing='now'] {
  background: #ffcd56;
  border-color: #fff1b1;
  color: #10261f;
}
.cue span {
  font-size: 0.76em;
  letter-spacing: 0.1em;
}
.cue b {
  display: block;
  font-size: 1.45em;
}
.cue svg {
  width: 2em;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 4;
  fill: none;
}
.cue[data-cue='left'] svg {
  transform: rotate(-90deg);
}
.cue[data-cue='right'] svg {
  transform: rotate(90deg);
}
.cue[data-cue='slide'] svg {
  transform: rotate(180deg);
}
.guide {
  bottom: 4%;
  left: 50%;
  translate: -50% 0;
  gap: 1.5em;
  padding: 0.68em 1.5em;
  background: #061d24cc;
  font-weight: 700;
  font-size: calc(1.44 * var(--u));
  border-radius: 3em;
  white-space: nowrap;
}
.checkpoint {
  position: absolute;
  top: 7%;
  left: 50%;
  translate: -50% 0;
  font-size: calc(1.55 * var(--u));
  font-weight: 800;
  text-transform: uppercase;
  text-shadow: 0 2px 5px #081e26;
  letter-spacing: 0.12em;
  color: #ffebae;
}
.edge {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse, transparent 48%, #9e22057a);
}
@media (prefers-reduced-motion: no-preference) {
  .loot i {
    animation: pickup 0.19s ease-out;
  }
  @keyframes pickup {
    from {
      transform: scale(1.32) rotate(20deg);
    }
  }
  .edge {
    animation: bruise 0.77s both;
  }
  @keyframes bruise {
    from {
      opacity: 1;
    }
    to {
      opacity: 0.35;
    }
  }
}
@media (max-aspect-ratio: 1/1) {
  .sb {
    --u: 1.53vw;
  }
  .intro {
    left: 5%;
    top: 60%;
    font-size: 3.2vw;
    width: 90vw;
  }
  .modes {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    width: 100%;
  }
  .sb.ready,
  .sb.end {
    background: linear-gradient(0deg, #052025f5 20%, #07202599 73%, transparent);
  }
}
</style>
