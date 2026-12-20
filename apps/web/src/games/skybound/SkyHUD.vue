<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { PositionGuide, usePlacement, type PanelRow } from '@mp/game-kit';
import { chargeGoal, laneEdge } from './run';
import { easy, practice } from './mode';
function togglePractice(event: MouseEvent) {
  practice.value = !practice.value;
  if (practice.value) easy.value = false;
  // Enter starts the run with the keyboard; it must not press this button again.
  (event.currentTarget as HTMLButtonElement).blur();
}
function toggleEasy(event: MouseEvent) {
  easy.value = !easy.value;
  if (easy.value) practice.value = false;
  (event.currentTarget as HTMLButtonElement).blur();
}
const props = defineProps<{
  panel: readonly PanelRow[];
  score: number;
  phase: string;
  source: string;
  hint?: string;
  progress?: number;
}>();
const emit = defineEmits<{ start: []; preview: [el: HTMLElement | null] }>();
/** Camera play: a live picture with the lanes on the title and end screens (webcam only). */
const placement = usePlacement();
const preview = ref<HTMLElement | null>(null);
watch(preview, (el) => emit('preview', el), { flush: 'post' });
const m = computed(() => Object.fromEntries(props.panel.map((v) => [v.key, v.value])));
const message: Record<string, string> = {
  barrier: 'Change lanes before the stone sentry.',
  gap: 'Jump from the broken edge to cross the ravine.',
  overhang: 'Slide under the lintel just before you reach it.',
  hurdle: 'Jump over the log as it approaches.',
};
const sections = ['Sunrise Gorge', 'Amber Steps', 'Moonfall', 'Jade Reach'];
/** Webcam or phone: the player moves their body, starts with a raised hand. */
const body = computed(() => props.source === 'webcam' || props.source === 'phone');
const camera = computed(
  () =>
    ({
      no_body: 'Step into view',
      stand_still: 'Stand still · ' + Math.round((props.progress ?? 0) * 100) + '%',
      step_back: 'Step back so your hips show',
      come_closer: 'Move a little closer',
      ok: props.phase === 'finished' ? 'Raise a hand to run again' : 'Raise a hand to start',
    })[props.hint ?? 'no_body'] ?? '',
);
const milestone = computed(() => Math.floor(Number(m.value.metres) / 250));
const title = computed(() => props.phase === 'ready');
/** An easy run that reached the finish line rather than an obstacle. */
const easyDone = computed(() => !!Number(m.value.easy) && !m.value.hit);
/** The best for the mode on screen: the one picked on the title, the one just played after. */
const shownBest = computed(() =>
  (title.value ? easy.value : !!Number(m.value.easy)) ? m.value.easyBest : m.value.best,
);
const over = computed(() => props.phase === 'finished');
const charge = computed(() =>
  Number(m.value.rush) ? Number(m.value.rush) / 60 : Number(m.value.charge) / chargeGoal,
);
</script>
<template>
  <div
    class="sb"
    :class="{ end: over, ready: title, charged: m.rush, 'body-play': body }"
    :data-state="phase"
  >
    <template v-if="title || over">
      <section class="intro">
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
            title
              ? 'The Sun Vault'
              : m.practice
                ? 'Practice complete'
                : easyDone
                  ? 'Easy run complete'
                  : m.record
                    ? m.easy
                      ? 'New easy record'
                      : 'New distance record'
                    : 'Expedition ended'
          }}
        </div>
        <h1 v-if="title">Skybound</h1>
        <h1 v-else>{{ m.metres }}<small> m</small></h1>
        <p v-if="title" class="copy">
          Stay on the aqueduct. Collect {{ chargeGoal }} sun coins to trigger a magnetic rush and
          double their value.
        </p>
        <p v-else-if="m.practice" class="copy">
          Well done! Practise again, or turn practice off for the real run with obstacles.
        </p>
        <p v-else-if="easyDone" class="copy">
          Well done! Go again, or turn easy off for the full run.
        </p>
        <p v-else class="copy">{{ message[String(m.hit)] }}</p>
        <div v-if="title && body" class="keys moves">
          <div><kbd>⇄</kbd><span>Step to a side</span></div>
          <div><kbd>⤒</kbd><span>Jump</span></div>
          <div><kbd>⤓</kbd><span>Squat to slide</span></div>
        </div>
        <div v-else-if="title" class="keys">
          <div><kbd>←</kbd><kbd>→</kbd><span>Move</span></div>
          <div><kbd>↑</kbd><span>Jump</span></div>
          <div><kbd>↓</kbd><span>Slide</span></div>
        </div>
        <div v-else class="stats">
          <div>
            <b>{{ score }}</b><span>Score</span>
          </div>
          <div>
            <b>{{ m.coins }}</b><span>Coins</span>
          </div>
          <div>
            <b>{{ shownBest }} m</b><span>{{ m.easy ? 'Easy best' : 'Best' }}</span>
          </div>
        </div>
        <div
          v-if="body"
          class="view"
          :style="{ aspectRatio: String(placement?.aspect ?? 16 / 9) }"
          data-testid="sky-view"
        >
          <div v-if="source === 'webcam'" ref="preview" class="picture"></div>
          <PositionGuide :placement="placement" :lane-edge="laneEdge" variant="frame" />
        </div>
        <p v-if="body" class="camera" data-testid="sky-camera" :class="{ ok: hint === 'ok' }">
          {{ camera }}
        </p>
        <div class="modes">
          <button
            class="practice"
            type="button"
            :aria-pressed="practice"
            data-testid="sky-practice"
            @click="togglePractice"
          >
            <i aria-hidden="true">{{ practice ? '✓' : '' }}</i>Practice · no obstacles
          </button>
          <button
            class="practice"
            type="button"
            :aria-pressed="easy"
            data-testid="sky-easy"
            @click="toggleEasy"
          >
            <i aria-hidden="true">{{ easy ? '✓' : '' }}</i>Easy · slow obstacles
          </button>
        </div>
        <button @click="emit('start')">
          {{
            practice
              ? title
                ? 'Start practice'
                : 'Practise again'
              : easy
                ? title
                  ? 'Start easy run'
                  : 'Easy run again'
                : title
                  ? 'Start run'
                  : 'Run again'
          }}
          <span v-if="!body">Enter ↵</span>
        </button>
        <div v-if="title && shownBest" class="best">
          {{ easy ? 'Easy best' : 'Personal best' }} &nbsp; {{ shownBest }} m
        </div>
      </section>
    </template>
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
        v-if="!m.hit && (m.practice || m.easy || (Number(m.metres) < 114 && !m.best))"
        class="guide"
      >
        <template v-if="body"
          ><span>Step to change lanes</span><span>Jump</span><span>Squat to slide</span></template
        >
        <template v-else><span>← → Move</span><span>↑ Jump</span><span>↓ Slide</span></template>
      </div>
      <div v-if="milestone && Number(m.metres) % 250 < 32 && !m.hit" class="checkpoint">
        {{ milestone * 250 }} m · {{ sections[milestone % 4] }}
      </div>
      <div v-if="m.hit" class="edge"></div>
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
  top: 4vh;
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
    linear-gradient(90deg, #031b20fc 0%, #042127db 26%, #041b2144 58%, transparent 80%),
    linear-gradient(0deg, #031b2166, transparent 30%);
}
.intro {
  position: absolute;
  left: 7%;
  top: 49%;
  transform: translateY(-50%);
  width: calc(46 * var(--u));
  font-size: calc(1.6 * var(--u));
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
  font-size: 0.87em;
  gap: 0.8em;
}
.eyebrow svg {
  height: 2.25em;
}
h1 {
  margin: 0.04em 0 0.15em;
  color: #fff5cb;
  font:
    400 4.6em/1.05 Impact,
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
  margin: 1em 0 1.32em;
  font-weight: 500;
  line-height: 1.45;
  width: 85%;
  text-wrap: balance;
  text-shadow: 0 1px 4px #06171c;
}
.keys,
.stats {
  gap: 1.55em;
  margin-bottom: 2em;
}
.keys > div,
.stats > div {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.27em;
}
.keys span {
  margin-left: 0.27em;
  font-size: 0.88em;
  font-weight: 650;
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
.intro button span {
  font-size: 0.59em;
  border: 1px solid #51341275;
  border-radius: 0.35em;
  padding: 0.42em 0.62em;
  letter-spacing: 0.08em;
}
.best {
  margin-top: 2em;
}
.intro button.practice {
  background: #052125cc;
  color: #e8fff9;
  border: 2px solid #a8d5ce;
  box-shadow: none;
  height: 2.6em;
  font-size: 0.95em;
  gap: 0.6em;
  padding: 0 1.1em 0 0.8em;
}
.modes {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6em;
  margin-bottom: 1em;
}
.intro button.practice i {
  display: grid;
  place-items: center;
  width: 1.3em;
  height: 1.3em;
  border: 2px solid currentColor;
  border-radius: 0.25em;
  font-style: normal;
}
.intro button.practice[aria-pressed='true'] {
  border-color: var(--gold);
  color: var(--gold);
}
.view {
  position: relative;
  width: 72%;
  margin: -0.4em 0 1.2em;
  border: 1px solid #fff3c475;
  border-radius: 0.6em;
  overflow: hidden;
  background: #04161b;
  font-size: 0.8em;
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
  width: 100%;
  height: 100%;
  object-fit: fill;
  transform: scaleX(-1);
}
.body-play .guide {
  bottom: 11%;
}
.camera {
  margin: -0.6em 0 1.2em;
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
  font-size: 0.6em;
}
.tally span,
.loot span {
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.055em;
  font-size: calc(1.35 * var(--u));
}
.loot {
  right: calc(3.5vw + clamp(36px, 6.4vh, 68px));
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
  font-size: calc(1.15 * var(--u));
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
    font-size: 2.9vw;
    width: 88vw;
  }
  .sb.ready,
  .sb.end {
    background: linear-gradient(0deg, #052025f5 20%, #07202599 73%, transparent);
  }
}
</style>
