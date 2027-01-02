<script setup lang="ts">
/**
 * What the player of this device has reached: today's challenges, every game's path and goals, the
 * extras, and a few numbers, which can be deleted here. For a remote, a finger or a hand.
 */
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { vFitScreen } from '../composables/fitScreen';
import { useRemoteRows } from '../composables/useRemoteRows';
import { useAppInfo } from '../game/registry';
import { inWords, language } from '../i18n';
import {
  bestsOf,
  counted,
  gotOf,
  hasGameExtra,
  hasKitExtra,
  isDone,
  pathOf,
} from '../progress/book';
import { KIT_EXTRAS } from '../progress/extras';
import { goalsHere } from '../progress/live';
import OfferCard from '../progress/OfferCard.vue';
import { bookOf, forgetGoals, switchGoals, wear, wornColour, wornOf } from '../progress/store';
import type { Goal } from '../progress/types';
import { useGoals } from '../progress/useGoals';
import { playerNow } from '../progress/who';
import { g, levelName, type GoalText } from '../progress/words';
import MenuBackdrop from './MenuBackdrop.vue';

const { games } = useAppInfo();
const { list, today, week, playRoute } = useGoals(() => games);
const on = computed(goalsHere);
const book = computed(() => bookOf());

const TABS = ['today', 'games', 'extras', 'numbers'] as const;
type Tab = (typeof TABS)[number];
const TAB_NAMES: Readonly<Record<Tab, GoalText>> = {
  today: 'tabToday',
  games: 'tabGames',
  extras: 'tabExtras',
  numbers: 'tabNumbers',
};
const tab = ref<Tab>('today');

// ---- One game at a time.
function readLast(): string | null {
  try {
    return sessionStorage.getItem('motionplay.menuGame.v1');
  } catch {
    return null; // storage blocked
  }
}
const last = readLast();
const chosenId = ref(games.some((x) => x.id === last) ? last! : (games[0]?.id ?? ''));
const chosen = computed(() => {
  const game = games.find((x) => x.id === chosenId.value);
  const goals = list.value?.find((x) => x.id === chosenId.value)?.goals ?? null;
  if (!game) return null;
  const row = (goal: Goal, name = goal.text) => ({
    id: goal.id,
    name: inWords(name),
    text: name === goal.text ? '' : inWords(goal.text),
    done: isDone(book.value, game.id, goal),
    got: gotOf(book.value, game.id, goal),
    of: goal.need.n,
    counts: !goal.need.once && goal.need.n > 1,
  });
  const path = goals ? pathOf(book.value, game.id, goals) : [];
  return {
    game,
    goals,
    path: path.map(({ step, ...state }) => ({ id: step.id, text: inWords(step.text), ...state })),
    /** The idea of the last step walked, until the next one is done. */
    idea: inWords(path.filter((p) => p.done).at(-1)?.step.next ?? { en: '', ta: '' }),
    achievements: (goals?.achievements ?? []).map((a) => row(a, a.name)),
    missions: (goals?.missions ?? []).map((m) => row(m)),
    bests: bestLines(game.id).slice(0, 4),
  };
});

function bestLines(game: string) {
  const goals = list.value?.find((x) => x.id === game)?.goals ?? null;
  return bestsOf(book.value, game)
    .map((b) => {
      const way = goals?.ways?.[b.mode];
      return {
        key: b.name,
        value: b.value,
        unit: goals?.best ? inWords(goals.best.unit) : '',
        kind: [
          way ? inWords(way) : '',
          levelName(b.level),
          b.apart.some((a) => a === 'gentle' || a === 'assist') ? g('helped') : '',
        ]
          .filter(Boolean)
          .join(' · '),
      };
    })
    .sort((a, b) => b.value - a.value);
}

// ---- Extras.
const kitExtras = computed(() =>
  (['menu', 'frame'] as const).map((kind) => ({
    kind,
    worn: wornOf(kind),
    list: KIT_EXTRAS.filter((x) => x.kind === kind).map((x) => ({
      ...x,
      open: hasKitExtra(book.value, x.id),
    })),
  })),
);
const gameExtras = computed(() =>
  (list.value ?? []).flatMap((x) =>
    (x.goals?.extras ?? []).map((e) => ({
      id: `${x.id}:${e.id}`,
      game: x.title,
      name: inWords(e.name),
      colour: e.colour,
      open: hasGameExtra(book.value, x.id, e),
      how: inWords(x.goals!.achievements.find((a) => a.id === e.after)?.text ?? e.name),
    })),
  ),
);

// ---- Numbers.
const numbers = computed(() =>
  games
    .map(({ id, title, coverSmall, cover }) => ({
      id,
      title,
      cover: coverSmall ?? cover,
      rounds: counted(book.value, id, 'n.rounds'),
      practice: counted(book.value, id, 'n.practice'),
      minutes: Math.round(counted(book.value, id, 'n.seconds') / 60),
      best: bestLines(id)[0] ?? null,
    }))
    .filter((n) => n.rounds + n.practice > 0),
);
const sum = (of: 'rounds' | 'practice' | 'minutes'): number =>
  numbers.value.reduce((n, x) => n + x[of], 0);
const forget = ref<'forget' | 'forgetSure' | 'forgotten'>('forget');
function onForget(): void {
  if (forget.value === 'forget') forget.value = 'forgetSure';
  else if (forget.value === 'forgetSure') {
    forgetGoals(playerNow.value);
    forget.value = 'forgotten';
  }
}
watch(tab, () => (forget.value = 'forget'));

const root = ref<HTMLElement | null>(null);
const remote = useRemoteRows(root, { active: () => true, enterPresses: () => true });
onMounted(() => remote.focusPrimary());
</script>

<template>
  <main
    ref="root"
    v-fit-screen
    class="progress-page menu-page"
    :lang="language"
    data-testid="progress"
  >
    <MenuBackdrop />
    <header data-row>
      <span
        class="me"
        :class="{ framed: wornColour('frame') }"
        :style="{ '--frame': wornColour('frame') ?? 'transparent' }"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="8.6" r="4" />
          <path d="M4.2 21c.6-4.6 3.7-7 7.8-7s7.2 2.4 7.8 7z" />
        </svg>
      </span>
      <h1>{{ g('title') }}</h1>
      <div v-if="on" class="tabs">
        <button
          v-for="id in TABS"
          :key="id"
          type="button"
          :aria-pressed="tab === id"
          :data-testid="`goals-tab-${id}`"
          @click="tab = id"
        >
          {{ g(TAB_NAMES[id]) }}
        </button>
      </div>
      <RouterLink class="ready" to="/" data-testid="goals-done" data-primary>
        {{ g('ready') }}
      </RouterLink>
    </header>

    <section v-if="!on" class="off" data-testid="goals-off">
      <h2>{{ g('off') }}</h2>
      <p>{{ g('offNote') }}</p>
      <div data-row>
        <button type="button" class="pill" @click="switchGoals(true)">{{ g('turnOn') }}</button>
      </div>
    </section>

    <section v-else-if="tab === 'today'" class="today">
      <template v-if="list">
        <h2>{{ g('today') }}</h2>
        <div v-if="today.length" class="offers" data-row>
          <OfferCard v-for="c in today" :key="c.offer.key" :card="c" />
        </div>
        <p v-else>{{ g('noneToday') }}</p>
        <template v-if="week.length">
          <h2>{{ g('week') }}</h2>
          <div class="offers" data-row>
            <OfferCard v-for="c in week" :key="c.offer.key" :card="c" />
          </div>
        </template>
        <p class="note">{{ g('todayNote') }}</p>
      </template>
    </section>

    <section v-else-if="tab === 'games'" class="games">
      <div class="picks" data-row>
        <button
          v-for="x in games"
          :key="x.id"
          type="button"
          :aria-label="x.title"
          :aria-pressed="x.id === chosenId"
          :data-row-here="x.id === chosenId ? '' : undefined"
          :data-testid="`goals-of-${x.id}`"
          @click="chosenId = x.id"
          @focus="chosenId = x.id"
        >
          <img v-if="x.coverSmall ?? x.cover" :src="x.coverSmall ?? x.cover" alt="" />
          <span v-else>{{ x.title }}</span>
        </button>
      </div>
      <div v-if="chosen" class="of-game" data-testid="goals-of-game">
        <div class="name" data-row>
          <h2>{{ chosen.game.title }}</h2>
          <RouterLink class="pill" :to="playRoute(chosen.game.id)">{{ g('play') }}</RouterLink>
          <p v-if="chosen.idea" class="idea" data-testid="goals-idea">{{ chosen.idea }}</p>
        </div>
        <p v-if="list && !chosen.goals">{{ g('noGoals') }}</p>
        <ol v-if="chosen.path.length" class="path" :aria-label="g('path')">
          <li
            v-for="p in chosen.path"
            :key="p.id"
            :class="{ done: p.done, now: p.now }"
            :data-testid="`step-${p.id}`"
          >
            <i aria-hidden="true"></i>{{ p.text }}
          </li>
        </ol>
        <div class="lists">
          <div v-if="chosen.achievements.length" class="wide">
            <h3>{{ g('achievements') }}</h3>
            <ul class="marks">
              <li
                v-for="a in chosen.achievements"
                :key="a.id"
                :class="{ done: a.done }"
                :data-testid="`achievement-${a.id}`"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    d="M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.5L12 16.9l-5.8 3.3 1.4-6.5L2.7 9.3l6.5-.7z"
                  />
                </svg>
                <span>
                  <strong>{{ a.name }}</strong>
                  <small>
                    {{ a.text
                    }}<template v-if="a.counts && !a.done && a.got">
                      · {{ g('count', { n: a.got, of: a.of }) }}</template
                    >
                  </small>
                </span>
              </li>
            </ul>
          </div>
          <div v-if="chosen.missions.length">
            <h3>{{ g('missions') }}</h3>
            <ul class="small-goals">
              <li v-for="m in chosen.missions" :key="m.id" :class="{ done: m.done }">
                <i aria-hidden="true"></i>{{ m.name }}
              </li>
            </ul>
          </div>
          <div v-if="chosen.bests.length">
            <h3>{{ g('bests') }}</h3>
            <dl class="bests" data-testid="goals-bests">
              <div v-for="b in chosen.bests" :key="b.key">
                <dt>{{ b.kind }}</dt>
                <dd>
                  <b>{{ b.value }}</b> {{ b.unit }}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>

    <section v-else-if="tab === 'extras'" class="extras">
      <div v-for="k in kitExtras" :key="k.kind">
        <h2>{{ g(k.kind === 'menu' ? 'menuColour' : 'frame') }}</h2>
        <div class="swatches" data-row>
          <button
            type="button"
            :aria-pressed="k.worn === ''"
            :data-row-here="k.worn === '' ? '' : undefined"
            :data-testid="`extra-${k.kind}-plain`"
            @click="wear(k.kind, '')"
          >
            <i :class="k.kind" style="--c: #4a4674" aria-hidden="true"></i>
            <span
              >{{ g('plain') }} <small>{{ k.worn === '' ? g('inUse') : '' }}</small></span
            >
          </button>
          <button
            v-for="x in k.list"
            :key="x.id"
            type="button"
            :disabled="!x.open"
            :aria-pressed="k.worn === x.id"
            :data-row-here="k.worn === x.id ? '' : undefined"
            :data-testid="`extra-${x.id}`"
            @click="wear(k.kind, x.id)"
          >
            <i :class="k.kind" :style="{ '--c': x.colour }" aria-hidden="true"></i>
            <span
              >{{ inWords(x.name) }}
              <small>{{
                k.worn === x.id
                  ? g('inUse')
                  : x.open
                    ? ''
                    : x.from === 1
                      ? g('fromOne')
                      : g('from', { n: x.from })
              }}</small></span
            >
          </button>
        </div>
      </div>
      <div v-if="gameExtras.length">
        <h2>{{ g('inGames') }}</h2>
        <ul class="swatches still">
          <li v-for="x in gameExtras" :key="x.id" :class="{ open: x.open }">
            <i class="menu" :style="{ '--c': x.colour }" aria-hidden="true"></i>
            <span
              >{{ x.name }}
              <small>{{ x.game }}</small>
              <small>{{ x.open ? g('chooseInGame') : x.how }}</small></span
            >
          </li>
        </ul>
      </div>
      <p class="note">{{ g('extrasNote') }}</p>
    </section>

    <section v-else class="numbers">
      <p v-if="!numbers.length">{{ g('nothingYet') }}</p>
      <table v-else data-testid="goals-numbers">
        <thead>
          <tr>
            <th></th>
            <th>{{ g('rounds') }}</th>
            <th>{{ g('practice') }}</th>
            <th>{{ g('minutes') }}</th>
            <th class="left">{{ g('bests') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="n in numbers" :key="n.id">
            <th scope="row">{{ n.title }}</th>
            <td>{{ n.rounds }}</td>
            <td>{{ n.practice }}</td>
            <td>{{ n.minutes }}</td>
            <td class="left">
              <template v-if="n.best">
                <b>{{ n.best.value }}</b> {{ n.best.unit }} <small>{{ n.best.kind }}</small>
              </template>
            </td>
          </tr>
          <tr v-if="numbers.length > 1" class="all">
            <th scope="row">{{ g('all') }}</th>
            <td>{{ sum('rounds') }}</td>
            <td>{{ sum('practice') }}</td>
            <td>{{ sum('minutes') }}</td>
            <td></td>
          </tr>
        </tbody>
      </table>
      <div class="delete" data-row>
        <button
          v-if="numbers.length || forget === 'forgotten'"
          type="button"
          class="pill"
          data-testid="goals-forget"
          @click="onForget"
        >
          {{ g(forget) }}
        </button>
        <p class="note">{{ g('numbersNote') }}</p>
      </div>
    </section>
  </main>
</template>

<style scoped>
.progress-page {
  display: grid;
  grid-template-rows: auto 1fr;
  gap: clamp(0.7rem, 2.6vh, 2.2rem);
  height: 100%;
  overflow: hidden;
  padding: max(clamp(0.9rem, 3.4vh, 2.6rem), env(safe-area-inset-top))
    max(4.5vw, env(safe-area-inset-right))
    calc(max(clamp(0.8rem, 2.6vh, 2rem), env(safe-area-inset-bottom)) + var(--app-buttons, 0px))
    max(4.5vw, env(safe-area-inset-left));
  font: 600 clamp(0.95rem, 1.5vw, 2rem) / 1.3 var(--text);
}
/* Much to read here: the picture behind it steps back further than on the other pages. */
.progress-page :deep(.menu-backdrop) {
  opacity: 0.45;
}
header {
  display: flex;
  gap: 0.6rem 1.2em;
  align-items: center;
}
h1 {
  margin: 0;
  font: 800 clamp(1.6rem, 3.1vw, 3.8rem) / 1 var(--display);
  letter-spacing: -0.02em;
}
h2,
h3 {
  margin: 0;
  font: 800 1.15em / 1.15 var(--text);
}
h3 {
  font-size: 1em;
  opacity: 0.85;
}
p,
ul,
ol,
dl,
dd {
  margin: 0;
  padding: 0;
  list-style: none;
}
.note {
  font-size: max(0.86em, 2.6vmin);
  opacity: 0.85;
}
.me {
  display: grid;
  flex: none;
  place-items: end center;
  width: 2.5em;
  height: 2.5em;
  overflow: hidden;
  background: #4a4674;
  border: 0.24em solid var(--frame);
  border-radius: 50%;
}
.me svg {
  width: 88%;
  fill: #f4f6ff;
}
.tabs {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 0.3em;
}
.tabs button,
.ready,
.pill {
  padding: 0.4em 1em 0.35em;
  font: inherit;
  font-weight: 800;
  color: var(--ink);
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 999px;
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 3px;
}
.tabs button[aria-pressed='true'] {
  background: rgb(255 255 255 / 0.2);
}
.pill {
  background: rgb(255 255 255 / 0.16);
}
.ready {
  margin-left: auto;
  color: #1c0b3d;
  background: #ffd23f;
}
button:focus-visible,
a:focus-visible {
  outline-color: #fff;
}
.off {
  display: grid;
  gap: 1em;
  align-content: center;
  justify-items: start;
}

/* Today. */
.today {
  display: grid;
  gap: clamp(0.5rem, 1.9vh, 1.4rem);
  align-content: center;
}
.offers {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1em;
}
.offers > * {
  min-height: clamp(6.2rem, 23vh, 17rem);
}

/* One game. */
.games {
  display: grid;
  grid-template-rows: auto 1fr;
  gap: clamp(0.6rem, 2.2vh, 1.6rem);
  min-height: 0;
}
.picks {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(4.6em, 1fr));
  gap: 0.7em;
}
.picks button {
  aspect-ratio: 16 / 9;
  padding: 0;
  overflow: hidden;
  font: inherit;
  font-size: 0.7em;
  color: var(--ink);
  cursor: pointer;
  background: #2a2358;
  border: 0;
  border-radius: 0.8em;
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 3px;
}
.picks img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.picks button:not([aria-pressed='true']) img {
  opacity: 0.6;
}
.picks button[aria-pressed='true'] {
  box-shadow: 0 0 0 0.25em #ffd23f;
}
.picks button:focus-visible {
  outline-color: #fff;
}
.of-game {
  display: grid;
  gap: clamp(0.6rem, 2.2vh, 1.7rem);
  align-content: start;
}
.name {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4em 1em;
  align-items: center;
}
.name h2 {
  font: 800 1.6em / 1.05 var(--display);
}
.idea {
  color: #ffe38a;
}
.path {
  display: grid;
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
  gap: 0.8em;
}
.path li {
  position: relative;
  padding-top: 1.5em;
  font-size: max(0.9em, 2.6vmin);
  line-height: 1.2;
  opacity: 0.85;
}
.path li::before {
  position: absolute;
  top: 0.42em;
  right: -0.8em;
  left: 0;
  height: 0.2em;
  content: '';
  background: rgb(255 255 255 / 0.25);
}
.path li:last-child::before {
  right: auto;
  width: 0;
}
.path i,
.small-goals i {
  box-sizing: border-box;
  width: 1.05em;
  height: 1.05em;
  background: #1b1540;
  border: 0.18em solid rgb(255 255 255 / 0.55);
  border-radius: 50%;
}
.path i {
  position: absolute;
  top: 0;
  left: 0;
}
.path .done,
.path .now {
  opacity: 1;
}
.path .done i,
.small-goals .done i {
  background: #a5f0b4;
  border-color: #a5f0b4;
}
/* A tick, so that it does not take the colour to see it. */
.path .done i::after,
.small-goals .done i::after {
  display: block;
  width: 0.2em;
  height: 0.42em;
  margin: -0.02em auto 0;
  content: '';
  border: solid #123a1d;
  border-width: 0 0.14em 0.14em 0;
  transform: rotate(42deg);
}
.path .done::before {
  background: #a5f0b4;
}
.path .now i {
  background: #ffd23f;
  border-color: #ffd23f;
}
.lists {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  gap: 1em 2em;
}
.lists > div {
  display: grid;
  gap: 0.6em;
  align-content: start;
}
.marks {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.7em 1.2em;
}
.marks li {
  display: flex;
  gap: 0.6em;
  align-items: flex-start;
  line-height: 1.2;
}
.marks svg {
  flex: none;
  width: 1.7em;
  fill: none;
  stroke: rgb(255 255 255 / 0.6);
  stroke-width: 1.6;
}
.marks .done svg {
  fill: #ffd23f;
  stroke: #ffd23f;
}
.marks strong,
.marks small {
  display: block;
}
.marks small {
  font-size: max(0.8em, 2.6vmin);
  opacity: 0.85;
}
.small-goals {
  display: grid;
  gap: 0.55em;
}
.small-goals li {
  display: flex;
  gap: 0.6em;
  font-size: max(0.9em, 2.6vmin);
  line-height: 1.2;
}
.small-goals i {
  flex: none;
}
.bests {
  display: grid;
  gap: 0.5em;
  font-size: max(0.9em, 2.6vmin);
  line-height: 1.2;
}
.bests dt {
  font-size: max(0.88em, 2.6vmin);
  opacity: 0.85;
}
.bests b {
  font-size: 1.25em;
}

/* Extras. */
.extras {
  display: grid;
  gap: clamp(0.8rem, 3vh, 2.2rem);
  align-content: center;
}
.extras > div {
  display: grid;
  gap: 0.6em;
}
.swatches {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.8em;
}
.swatches button,
.swatches li {
  display: flex;
  gap: 0.7em;
  align-items: center;
  min-height: 3.6em;
  padding: 0.5em 0.9em;
  font: inherit;
  line-height: 1.2;
  color: var(--ink);
  text-align: left;
  background: rgb(8 6 32 / 0.5);
  border: 0;
  border-radius: 1em;
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 3px;
}
.swatches button:not(:disabled) {
  cursor: pointer;
}
.swatches button[aria-pressed='true'] {
  box-shadow: 0 0 0 0.2em #ffd23f;
}
.swatches small {
  display: block;
  font-size: max(0.8em, 2.6vmin);
  opacity: 0.85;
}
.swatches i {
  box-sizing: border-box;
  flex: none;
  width: 2em;
  height: 2em;
  background: var(--c);
  border: 0.12em solid rgb(255 255 255 / 0.55);
  border-radius: 0.5em;
}
.swatches i.frame {
  background: #4a4674;
  border: 0.32em solid var(--c);
  border-radius: 50%;
}
.swatches button:disabled i,
.still li:not(.open) i {
  opacity: 0.45;
}

/* Numbers. */
.numbers {
  display: grid;
  gap: clamp(0.8rem, 3vh, 2rem);
  align-content: center;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th,
td {
  padding: 0.38em 0.8em 0.38em 0;
  text-align: right;
}
thead th {
  font-size: max(0.84em, 2.6vmin);
  opacity: 0.85;
}
tbody th,
.left {
  text-align: left;
}
tbody tr {
  border-top: 1px solid rgb(255 255 255 / 0.16);
}
td.left,
th.left {
  padding-left: 2em;
}
td small {
  font-size: max(0.82em, 2.6vmin);
  opacity: 0.85;
}
.delete {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6em 1.2em;
  align-items: center;
}

@media (orientation: portrait) {
  header {
    flex-wrap: wrap;
  }
  .tabs {
    flex-basis: 100%;
    order: 2;
  }
  .tabs {
    gap: 0;
    font-size: 0.9em;
  }
  .tabs button {
    padding-inline: 0.6em;
  }
  .offers {
    grid-template-columns: 1fr;
  }
  .offers > * {
    min-height: 5.4rem;
  }
  .picks {
    grid-template-columns: repeat(4, 1fr);
  }
  .path {
    grid-auto-flow: row;
    gap: 0.4em;
  }
  .path li {
    padding: 0 0 0 1.7em;
  }
  .path li::before {
    display: none;
  }
  .lists,
  .marks {
    grid-template-columns: 1fr;
  }
  .swatches {
    grid-template-columns: 1fr 1fr;
  }
  td.left,
  th.left {
    padding-left: 0.6em;
  }
}
@media (orientation: landscape) and (max-height: 32rem) {
  .progress-page {
    font-size: 0.82rem;
  }
}
</style>
