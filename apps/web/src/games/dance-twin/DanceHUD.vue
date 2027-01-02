<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue';
import {
  CameraHelp,
  changeStyle,
  exhibition,
  inWords,
  playStyle,
  useRemoteRows,
  vFitScreen,
} from '@mp/game-kit';
// The studio panel (recording, consent, saving) is only used between
// rounds, so it loads as its own chunk instead of with the game.
const StudioPanel = defineAsyncComponent(() => import('./StudioPanel.vue'));
import { change, changeWay, hud, look, surprise, wear } from './hud';
import { dances, levelOf, moves, type MoveId } from './routines';
import { act, studio } from './studio';
import { hairColours, hairStyles, outfits, skinColours, type Look } from './twin/look';
import { say, words } from './words';

const props = defineProps<{
  phase: string;
  source: string;
  hint?: string;
  remaining?: number;
}>();
const emit = defineEmits<{ start: [] }>();

/** Webcam or phone: the guest dances and starts with a raised hand. */
const body = computed(() => props.source === 'webcam' || props.source === 'phone');
/** The studio has the screen, between rounds only. */
const inStudio = computed(() => studio.step !== 'off');
const over = computed(() => props.phase === 'finished' && !hud.rested && !inStudio.value);
const title = computed(
  () => !inStudio.value && (props.phase === 'ready' || (props.phase === 'finished' && hud.rested)),
);
const playing = computed(() => props.phase === 'playing');
/** With the keyboard the kit shows its own pause card. */
const waiting = computed(() => body.value && props.phase === 'paused');
const seconds = computed(() => Math.max(0, Math.ceil((props.remaining ?? 0) / 1000)));

const where = computed(() =>
  say(
    {
      no_body: 'Step in front of the camera',
      stand_still: 'Hold still for a moment',
      step_back: 'Step back a little',
      come_closer: 'Come a little closer',
    }[props.hint ?? 'no_body'] ?? '',
  ),
);
const headline = computed(() =>
  say(['GOOD TRY!', 'NICE MOVES!', 'WOW, WHAT A DANCE!', 'DANCE STAR!'][hud.stars]!),
);

const rows = computed(() => {
  const now = look.value;
  return [
    {
      what: 'outfit',
      label: 'Outfit',
      name: outfits[now.outfit]!.name,
      hex: outfits[now.outfit]!.hex,
    },
    { what: 'style', label: 'Hair', name: hairStyles.find((s) => s.id === now.style)!.name },
    {
      what: 'hair',
      label: 'Hair colour',
      name: hairColours[now.hair]!.name,
      hex: hairColours[now.hair]!.hex,
    },
    {
      what: 'skin',
      label: 'Skin',
      name: skinColours[now.skin]!.name,
      hex: skinColours[now.skin]!.hex,
    },
  ] satisfies { what: keyof Look; label: string; name: string; hex?: string }[];
});

// ---- A dance to join in with.
const follows = computed(() => hud.way !== 'free');
const wayName = computed(() => inWords(hud.way === 'free' ? words.free : dances[hud.way]));
const level = computed(() => levelOf(playStyle));
const levels = ['easy', 'normal', 'advanced'] as const;
function changeLevel(): void {
  const next = levels[(levels.indexOf(level.value) + 1) % levels.length]!;
  changeStyle({ level: next, slower: false });
}
const nameOf = (move: MoveId) => inWords(moves[move]);
const moveNow = computed(() => {
  if (hud.move) return nameOf(hud.move);
  return inWords(hud.next ? words.ready : words.finish);
});
const joinedMoves = computed(() => hud.marks.filter((m) => m === 'joined').length);

const root = ref<HTMLElement | null>(null);
const remote = useRemoteRows(root, {
  active: () => title.value || over.value,
  enterPresses: () => body.value,
});
watch(
  [title, over],
  ([t, o]) => {
    if (t || o) remote.focusPrimary();
  },
  { immediate: true, flush: 'post' },
);
</script>

<template>
  <div ref="root" class="dt" :class="{ menu: title || over }" :data-state="phase">
    <div v-if="title || over" v-fit-screen class="dt-fit">
      <section class="sheet" :data-testid="title ? 'dt-title' : 'dt-results'">
        <template v-if="title">
          <h1>DANCE <span>TWIN</span></h1>
          <p class="lead">
            {{
              follows
                ? inWords(words.leadFollow)
                : say('Your cartoon twin copies every move you make.')
            }}
          </p>
        </template>
        <template v-else>
          <div class="stars" :aria-label="hud.stars + ' of 3 stars'">
            <svg v-for="i in 3" :key="i" viewBox="0 0 24 24" :class="{ lit: i <= hud.stars }">
              <path
                d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"
              />
            </svg>
          </div>
          <h1 class="small">{{ headline }}</h1>
          <p v-if="hud.follows" class="lead" data-testid="dt-joined">
            {{ joinedMoves }} / {{ hud.marks.length }} {{ inWords(words.joined) }}
          </p>
        </template>
        <div class="go" data-row>
          <button
            type="button"
            class="play"
            data-primary
            :data-testid="title ? 'dt-start' : 'dt-again'"
            @click="emit('start')"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg>
            {{ say(title ? 'DANCE' : 'AGAIN') }}
            <small v-if="!body">Enter ↵</small>
          </button>
          <button type="button" class="pick way" data-testid="dt-way" @click="changeWay()">
            <small>{{ inWords(words.way) }}</small><span>{{ wayName }}</span>
          </button>
          <button
            v-if="follows"
            type="button"
            class="pick way"
            data-testid="dt-level"
            @click="changeLevel()"
          >
            <small>{{ inWords(words.level) }}</small><span>{{ inWords(words[level]) }}</span>
          </button>
          <p v-if="body" class="tip" :class="{ ok: hint === 'ok' }" data-testid="dt-camera">
            {{ hint === 'ok' ? say('Raise a hand to start') : where }}
            <CameraHelp />
          </p>
          <p v-else class="tip">{{ say('Arrows, F and K dance') }}</p>
        </div>
        <div class="looks" data-row role="group" aria-label="Your twin's look">
          <button
            v-for="r in rows"
            :key="r.what"
            type="button"
            class="pick"
            :data-testid="'dt-' + r.what"
            @click="wear(change(r.what))"
          >
            <small>{{ say(r.label) }}</small>
            <span><i v-if="r.hex" :style="{ background: r.hex }"></i>{{ say(r.name) }}</span>
          </button>
          <button type="button" class="pick" data-testid="dt-surprise" @click="wear(surprise())">
            <small>{{ say('New look') }}</small><span>{{ say('Surprise me') }}</span>
          </button>
          <button
            v-if="!exhibition.on"
            type="button"
            class="pick studio"
            data-testid="dt-studio"
            @click="act.open()"
          >
            <small>{{ say('Own music, free dance, a clip') }}</small><span>{{
              say('Studio')
            }}</span>
          </button>
        </div>
      </section>
    </div>

    <StudioPanel v-if="inStudio" :body="body" :where="where" :copying="hud.copying" />

    <template v-if="playing">
      <div class="bar lights" data-testid="dt-stars" :aria-label="hud.stars + ' of 3 stars'">
        <svg v-for="i in 3" :key="i" viewBox="0 0 24 24" :class="{ lit: i <= hud.stars }">
          <path
            d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"
          />
        </svg>
      </div>
      <div class="bar clock" :class="{ low: seconds <= 5 }" data-testid="dt-time">
        {{ seconds }}
      </div>
      <section v-if="hud.follows" class="moves" data-testid="dt-moves">
        <p class="now" data-testid="dt-move">{{ moveNow }}</p>
        <p class="beats" aria-hidden="true">
          <b v-for="i in 4" :key="i" :class="{ on: i === hud.count }">{{ i }}</b>
        </p>
        <p class="then">
          <template v-if="hud.next"
            >{{ inWords(words.next) }}:
            {{ hud.next === hud.move ? inWords(words.otherSide) : nameOf(hud.next) }}</template
          >
        </p>
        <p class="done" :aria-label="`${joinedMoves} / ${hud.marks.length}`">
          <i v-for="(m, i) in hud.marks" :key="i" :class="m" />
        </p>
      </section>
      <p v-if="body && !hud.copying && where" class="bar lost" role="status">{{ where }}</p>
    </template>

    <div v-if="waiting" class="away" data-testid="dt-paused" role="status">
      <h1 class="small">{{ say(hint === 'ok' ? 'HERE WE GO!' : 'COME BACK!') }}</h1>
      <p>{{ hint === 'ok' ? say('Your twin is ready') : where }}</p>
      <CameraHelp />
    </div>
  </div>
</template>

<style>
/* The kit's own timer and score are replaced by this overlay. */
[data-game='dance-twin'] .round-time {
  display: none;
}
[data-game='dance-twin'] .hud-toggle {
  background: #21164fdd;
  border: 2px solid #b79bff66;
  color: #f1eaff;
}
</style>

<style scoped>
@font-face {
  font-family: 'DT Lilita';
  src: url('./art/fonts/LilitaOne-Regular.ttf') format('truetype');
  font-display: swap;
}
@font-face {
  font-family: 'DT Anek';
  src: url('./art/fonts/AnekTamil-Bold-latin.woff2') format('woff2');
  font-weight: 700;
  font-display: swap;
}
.dt {
  --u: min(1vw, 1.78vh);
  --display: 'DT Lilita', 'Lilita One', 'MP Display Tamil', 'Arial Black', sans-serif;
  --coral: #ff6f61;
  --gold: #ffc145;
  --teal: #45e0d2;
  position: absolute;
  inset: 0;
  z-index: 2;
  overflow: hidden;
  pointer-events: none;
  color: #fff;
  font-family: 'DT Anek', 'MP Display Tamil', system-ui, sans-serif;
  font-weight: 700;
  line-height: 1.15;
}
.dt.menu {
  background: linear-gradient(
    90deg,
    rgba(24, 14, 62, 0.94) 0%,
    rgba(24, 14, 62, 0.8) 40%,
    rgba(24, 14, 62, 0) 64%
  );
}
.dt-fit {
  position: absolute;
  inset: 0;
}
h1,
p {
  margin: 0;
}
.sheet {
  position: absolute;
  left: 5%;
  top: 50%;
  translate: 0 -50%;
  width: min(92%, calc(52 * var(--u)));
  display: flex;
  flex-direction: column;
  gap: calc(2 * var(--u));
  pointer-events: auto;
}
h1 {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(8.6 * var(--u));
  line-height: 0.94;
  color: var(--gold);
  text-shadow: 0 calc(0.6 * var(--u)) 0 #7a3a00;
}
h1 span {
  color: var(--coral);
  text-shadow: 0 calc(0.6 * var(--u)) 0 #7a1f2a;
}
h1.small {
  font-size: calc(6.6 * var(--u));
}
.lead {
  font-size: calc(2.7 * var(--u));
}
.go {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: calc(1.8 * var(--u));
}
.play {
  display: inline-flex;
  align-items: center;
  gap: calc(1 * var(--u));
  min-height: 44px;
  padding: calc(1.1 * var(--u)) calc(3.4 * var(--u));
  border: 3px solid rgba(255, 255, 255, 0.85);
  border-radius: 999px;
  background: var(--coral);
  box-shadow: 0 calc(0.6 * var(--u)) 0 #8f2433;
  /* White on coral can't be read from a sofa (2.7:1). */
  color: #35081a;
  font-family: var(--display);
  font-size: calc(3.6 * var(--u));
  letter-spacing: 0.03em;
  cursor: pointer;
}
.play svg {
  width: 0.9em;
  height: 0.9em;
  fill: currentColor;
}
.play small {
  font-family: 'DT Anek', sans-serif;
  font-size: 0.45em;
}
.tip {
  font-size: calc(2.5 * var(--u));
  color: var(--gold);
}
.tip.ok {
  color: var(--teal);
}
.looks {
  display: flex;
  flex-wrap: wrap;
  gap: calc(1 * var(--u));
}
.pick {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: calc(0.2 * var(--u));
  min-width: calc(14 * var(--u));
  min-height: 44px;
  padding: calc(0.8 * var(--u)) calc(1.5 * var(--u));
  border: 2px solid rgba(255, 255, 255, 0.28);
  border-radius: calc(1.5 * var(--u));
  background: rgba(122, 92, 214, 0.38);
  color: #fff;
  font: inherit;
  font-size: calc(2.1 * var(--u));
  text-align: left;
  cursor: pointer;
}
.pick.studio {
  background: rgba(140, 42, 62, 0.86);
  border-color: var(--gold);
}
.pick small {
  font-size: max(0.76em, var(--tiny));
  color: #d9ccff;
}
.pick span {
  display: inline-flex;
  align-items: center;
  gap: 0.45em;
}
.pick i {
  width: 1em;
  height: 1em;
  border: 2px solid #fff;
  border-radius: 50%;
}
.play:focus-visible,
.pick:focus-visible {
  outline: 4px solid var(--gold);
  outline-offset: 4px;
}
.stars,
.lights {
  display: flex;
  gap: calc(0.7 * var(--u));
}
.stars svg,
.lights svg {
  width: calc(4.6 * var(--u));
  height: calc(4.6 * var(--u));
  fill: rgba(255, 255, 255, 0.16);
  stroke: rgba(255, 255, 255, 0.4);
  stroke-width: 1.3;
}
.stars svg {
  width: calc(8 * var(--u));
  height: calc(8 * var(--u));
}
svg.lit {
  fill: var(--gold);
  stroke: #7a3a00;
}
/* ---- The dance to follow: the move, its count and the one after it. */
.way {
  min-width: calc(17 * var(--u));
  border-color: var(--teal);
  background: rgba(20, 110, 120, 0.5);
}
.moves {
  position: absolute;
  left: calc(2 * var(--u));
  bottom: calc(2 * var(--u));
  box-sizing: border-box;
  width: calc(31 * var(--u));
  display: grid;
  gap: calc(1.1 * var(--u));
  padding: calc(1.6 * var(--u)) calc(2 * var(--u));
  border: 2px solid rgba(69, 224, 210, 0.6);
  border-radius: calc(2 * var(--u));
  background: rgba(24, 14, 62, 0.82);
}
.now {
  min-height: 2.1em;
  display: flex;
  align-items: center;
  font-size: calc(3.5 * var(--u));
  line-height: 1.05;
  color: var(--gold);
}
.beats {
  display: flex;
  gap: calc(1 * var(--u));
}
.beats b {
  width: 1.7em;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
  color: #d9ccff;
  font-size: calc(2.6 * var(--u));
  line-height: 1.7;
  text-align: center;
}
.beats .on {
  background: var(--teal);
  color: #10233a;
}
.then {
  min-height: 1.2em;
  font-size: calc(2.1 * var(--u));
  color: #d9ccff;
}
.done {
  display: flex;
  flex-wrap: wrap;
  gap: calc(0.5 * var(--u));
}
.done i {
  width: calc(1.5 * var(--u));
  height: calc(1.5 * var(--u));
  border: 2px solid rgba(255, 255, 255, 0.5);
  border-radius: 50%;
}
.done .joined {
  border-color: var(--gold);
  background: var(--gold);
}
.done .missed {
  border-style: dotted;
}
@media (max-aspect-ratio: 1/1) {
  /* A phone held upright: as wide as it is, or nobody can read it. */
  .sheet {
    --u: min(1.74vw, 0.95vh);
  }
  .moves {
    --u: min(1.8vw, 1vh);
  }
}
/* ---- While dancing: small, in the corners, so the twin has the screen. */
.bar {
  position: absolute;
  top: calc(2 * var(--u));
  padding: calc(0.8 * var(--u)) calc(1.6 * var(--u));
  border-radius: 999px;
  background: rgba(24, 14, 62, 0.72);
}
.lights {
  left: calc(2 * var(--u));
}
.clock {
  right: calc(2 * var(--u));
  min-width: 2.2em;
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(4.4 * var(--u));
  line-height: 1.05;
  text-align: center;
}
.clock.low {
  color: var(--gold);
}
.lost {
  top: auto;
  bottom: calc(3 * var(--u));
  left: 50%;
  translate: -50% 0;
  font-size: calc(2.8 * var(--u));
  color: var(--gold);
}
.away {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: calc(2.4 * var(--u));
  text-align: center;
  font-size: calc(3.2 * var(--u));
  background: linear-gradient(0deg, rgba(24, 14, 62, 0.92), rgba(24, 14, 62, 0.72));
}
</style>
