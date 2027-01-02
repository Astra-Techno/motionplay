<script setup lang="ts">
/**
 * Motion Warriors overlay: renders entirely from the `ui` singleton (ui.ts)
 * and reports every press through ui.onAction. Absolute choices are also
 * applied to `ui` at once so controls answer instantly; game.ts writing the
 * same absolute value back is a no-op.
 *
 * Optimisations: this file is a lazy chunk (defineAsyncComponent in
 * game.ts); only the current screen is mounted (v-if chain); cue, combo
 * and subtitle are single reused DOM nodes, never per-popup objects;
 * render helpers return cached/frozen arrays (pips, tutorial dots, stat
 * rows, blank fighter states) instead of allocating per render; fight
 * bars animate with transform scaleX (compositor-only, no layout); the
 * round-clock ticker runs only on fight/pause screens. Career/training
 * are sections of this one SFC — splitting them into lazy panels needs
 * new component files, so the whole HUD is the lazy unit instead.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRemoteRows, vFitScreen } from '@mp/game-kit';
import {
  ARENAS,
  DIFFICULTIES,
  FIGHTERS,
  fighterById,
  type FighterDefinition,
  type FighterState,
  type GestureKind,
} from './types';
import {
  GESTURE_ORDER,
  difficultyNames,
  gestureNames,
  isMenuScreen,
  modeNames,
  text,
  ui,
  type Mode,
  type StringKey,
  type UiAction,
} from './ui';

const lang = computed(() => ui.language);
const other = computed(() => (ui.language === 'en' ? 'ta' : 'en'));
const t = (key: StringKey) => text(key, lang.value);
const tOther = (key: StringKey) => text(key, other.value);

const playerDef = computed(() => fighterById(ui.playerFighter));
const rivalDef = computed(() => fighterById(ui.rivalFighter));
const nameOf = (f: FighterDefinition) => (lang.value === 'ta' ? f.nameTa : f.nameEn);
const nameOther = (f: FighterDefinition) => (lang.value === 'ta' ? f.nameEn : f.nameTa);
const titleOf = (f: FighterDefinition) => (lang.value === 'ta' ? f.titleTa : f.titleEn);

function act(action: UiAction, apply?: () => void): void {
  apply?.();
  ui.onAction?.(action);
}
const chooseMode = (mode: Mode) => act({ type: 'mode', mode }, () => (ui.mode = mode));

type VolumeKey = 'musicVolume' | 'sfxVolume' | 'voiceVolume';
function setVolume(key: VolumeKey, event: Event): void {
  const value = Number((event.target as HTMLInputElement).value) / 100;
  act({ type: 'setting', key, value }, () => (ui[key] = value));
}
type ToggleKey = 'seated' | 'reducedFlash' | 'reducedMotion';
const toggle = (key: ToggleKey) =>
  act({ type: 'setting', key, value: !ui[key] }, () => (ui[key] = !ui[key]));

/** Reset is destructive: first press arms it, second press does it. */
const confirmReset = ref(false);
watch(
  () => ui.screen,
  () => (confirmReset.value = false),
);
function resetProgress(): void {
  if (!confirmReset.value) {
    confirmReset.value = true;
    return;
  }
  confirmReset.value = false;
  act({ type: 'reset-progress' });
}

// ---- Fight bars. Before the first match state arrives the bars sit full.
// Blank states are shared frozen constants, not rebuilt per render.
const blankState = (id: FighterState['id']): FighterState =>
  Object.freeze({
    id,
    health: 100,
    stamina: 100,
    guardMeter: 100,
    special: 0,
    action: 'idle' as const,
    actionUntilMs: 0,
    lastAttackMs: 0,
    roundsWon: 0,
    hitsLanded: 0,
    hitsBlocked: 0,
    perfectDodges: 0,
    combo: 0,
    bestCombo: 0,
  });
const BLANK: Readonly<Record<FighterState['id'], FighterState>> = {
  agni: blankState('agni'),
  cyber: blankState('cyber'),
  titan: blankState('titan'),
};
const sides = computed(() => [
  {
    key: 'player' as const,
    def: playerDef.value,
    state: ui.match?.player ?? BLANK[ui.playerFighter],
    flip: false,
  },
  {
    key: 'rival' as const,
    def: rivalDef.value,
    state: ui.match?.rival ?? BLANK[ui.rivalFighter],
    flip: true,
  },
]);
/** Bar fill as a scaleX fraction: transform-only, no layout per update. */
const frac = (v: number) => Math.max(0, Math.min(100, v)) / 100;
const healthTone = (v: number) => (v > 50 ? 'good' : v > 25 ? 'warn' : 'bad');
/** Round pips for 0/1/2 wins (best of three), precomputed and frozen. */
const PIPS: readonly (readonly boolean[])[] = [
  Object.freeze([false, false]),
  Object.freeze([true, false]),
  Object.freeze([true, true]),
];
const pips = (won: number): readonly boolean[] => PIPS[Math.max(0, Math.min(2, won))] ?? PIPS[0]!;
const comboShown = computed(() => Math.max(ui.combo, ui.match?.player.combo ?? 0));

/**
 * Seconds left in the round. roundEndsAtMs may be on a monotonic clock
 * (performance.now), wall clock (Date.now), or already a remaining duration;
 * take whichever reading lands in a plausible round length.
 */
const nowMs = ref(0);
let ticker: ReturnType<typeof setInterval> | undefined;
// The ticker exists only while a round clock is on screen.
watch(
  () => ui.screen,
  (screen) => {
    const wanted = screen === 'fight' || screen === 'pause';
    if (wanted && ticker === undefined) {
      nowMs.value = performance.now();
      ticker = setInterval(() => (nowMs.value = performance.now()), 200);
    } else if (!wanted && ticker !== undefined) {
      clearInterval(ticker);
      ticker = undefined;
    }
  },
  { immediate: true },
);
onBeforeUnmount(() => clearInterval(ticker));
const secondsLeft = computed(() => {
  const end = ui.match?.roundEndsAtMs;
  if (end === undefined) return null;
  void nowMs.value; // re-read as the ticker runs
  const plausible = (ms: number) => ms >= 0 && ms <= 180_000;
  const byMono = end - performance.now();
  if (plausible(byMono)) return Math.ceil(byMono / 1000);
  const byWall = end - Date.now();
  if (plausible(byWall)) return Math.ceil(byWall / 1000);
  return plausible(end) ? Math.ceil(end / 1000) : 0;
});

// ---- Results, derived from the final match state.
const results = computed(() => {
  const m = ui.match;
  const p = m?.player;
  let attempts = 0;
  if (m) {
    for (const e of m.events) {
      if (e.side === 'player' && (e.kind === 'attack' || e.kind === 'power')) attempts += 1;
    }
  }
  const hits = p?.hitsLanded ?? 0;
  const defence = (p?.hitsBlocked ?? 0) + (p?.perfectDodges ?? 0);
  return {
    heading:
      m?.winner === 'player' ? t('youWin') : m?.winner === 'rival' ? t('rivalWins') : t('draw'),
    winnerName:
      m?.winner === 'player'
        ? nameOf(playerDef.value)
        : m?.winner === 'rival'
          ? nameOf(rivalDef.value)
          : '',
    accuracy: attempts > 0 ? Math.round((100 * Math.min(hits, attempts)) / attempts) : 0,
    hits,
    defence,
    bestCombo: p?.bestCombo ?? 0,
    xp: ui.xpEarned,
  };
});

// ---- Tutorial / training gesture pictogram.
const arrows: Readonly<Record<GestureKind, string>> = {
  'punch-left': '←',
  'punch-right': '→',
  guard: '',
  'dodge-left': '⇐',
  'dodge-right': '⇒',
  duck: '↓',
  charge: '⇑',
  power: '★',
};
/** One frozen dot row per tutorial step, built once. */
const TUTORIAL_DOTS: readonly (readonly boolean[])[] = GESTURE_ORDER.map((_, step) =>
  Object.freeze(GESTURE_ORDER.map((_, i) => i === step)),
);
const tutorialDots = computed(
  () =>
    TUTORIAL_DOTS[Math.max(0, Math.min(GESTURE_ORDER.length - 1, ui.tutorialStep))] ??
    TUTORIAL_DOTS[0]!,
);
/** Stat rows cached per fighter + language; select screen re-renders often. */
const statCache = new Map<string, readonly { label: string; value: number }[]>();
const statRows = (f: FighterDefinition) => {
  const key = `${f.id}:${lang.value}`;
  const cached = statCache.get(key);
  if (cached) return cached;
  const rows = Object.freeze([
    { label: t('power'), value: f.power },
    { label: t('speed'), value: f.speed },
    { label: t('health'), value: f.health },
    { label: t('defence'), value: f.defence },
  ]);
  statCache.set(key, rows);
  return rows;
};

/** Settings rows, hoisted out of the template so renders allocate nothing. */
const TOGGLE_KEYS = ['seated', 'reducedFlash', 'reducedMotion'] as const;
const VOLUME_ROWS = [
  { key: 'musicVolume', label: 'music' },
  { key: 'sfxVolume', label: 'soundEffects' },
  { key: 'voiceVolume', label: 'voice' },
] as const;

// ---- TV remote: rows of real buttons on menu screens. During a fight or
// training the arrows belong to the game, so the remote stays out.
const root = ref<HTMLElement | null>(null);
const menuScreen = computed(() => isMenuScreen(ui.screen));
const remote = useRemoteRows(root, {
  active: () => menuScreen.value,
  // OK with nothing focused presses the main button; useRemoteRows takes the
  // key in the capture phase, so the kit does not also act on it.
  enterPresses: () => true,
});
watch(
  () => ui.screen,
  () => {
    if (menuScreen.value) remote.focusPrimary();
  },
  { immediate: true, flush: 'post' },
);
</script>

<template>
  <div
    ref="root"
    class="mw"
    :class="{ calm: ui.reducedMotion, 'no-flash': ui.reducedFlash }"
    :data-screen="ui.screen"
    :lang="ui.language"
    data-testid="mw-hud"
  >
    <!-- Attract / home -->
    <div v-if="ui.screen === 'attract' || ui.screen === 'home'" v-fit-screen class="fit">
      <section class="panel home" data-testid="mw-home">
        <h1>
          {{ t('title') }}<small v-if="lang === 'en'" lang="ta">{{ tOther('title') }}</small>
        </h1>
        <p class="tagline">{{ t('tagline') }}</p>
        <p v-if="ui.screen === 'attract'" class="step-in">{{ t('stepIn') }}</p>
        <div v-if="ui.screen === 'attract'" class="row" data-row>
          <button
            type="button"
            class="btn primary big"
            data-primary
            data-testid="mw-start"
            @click="act({ type: 'start' })"
          >
            {{ t('start') }}<small>{{ tOther('start') }}</small>
          </button>
        </div>
        <div class="row modes" data-row>
          <button
            type="button"
            class="btn mode"
            :class="{ selected: ui.mode === 'quick' }"
            :aria-pressed="ui.mode === 'quick'"
            :data-primary="ui.screen === 'home' || undefined"
            data-testid="mw-mode-quick"
            @click="chooseMode('quick')"
          >
            {{ modeNames.quick[lang] }}<small>{{ modeNames.quick[other] }}</small>
          </button>
          <button
            type="button"
            class="btn mode"
            :class="{ selected: ui.mode === 'training' }"
            :aria-pressed="ui.mode === 'training'"
            data-testid="mw-mode-training"
            @click="chooseMode('training')"
          >
            {{ modeNames.training[lang] }}<small>{{ modeNames.training[other] }}</small>
          </button>
          <button
            v-if="!ui.exhibition"
            type="button"
            class="btn mode"
            :class="{ selected: ui.mode === 'career' }"
            :aria-pressed="ui.mode === 'career'"
            data-testid="mw-mode-career"
            @click="chooseMode('career')"
          >
            {{ modeNames.career[lang] }}
            <small>{{ ui.careerRank }} · {{ ui.careerXp }} XP</small>
          </button>
        </div>
        <div class="row" data-row>
          <button
            type="button"
            class="btn"
            data-testid="mw-tutorial"
            @click="act({ type: 'tutorial' })"
          >
            {{ t('tutorial') }}<small>{{ tOther('tutorial') }}</small>
          </button>
          <button
            v-if="!ui.exhibition"
            type="button"
            class="btn"
            data-testid="mw-settings"
            @click="act({ type: 'settings' })"
          >
            {{ t('settings') }}<small>{{ tOther('settings') }}</small>
          </button>
        </div>
      </section>
    </div>

    <!-- Fighter / arena / difficulty select -->
    <div v-else-if="ui.screen === 'select'" v-fit-screen class="fit">
      <section class="panel select" data-testid="mw-select">
        <h2>
          {{ t('chooseFighter') }} <small>{{ tOther('chooseFighter') }}</small>
        </h2>
        <div class="cards" data-row>
          <button
            v-for="f in FIGHTERS"
            :key="f.id"
            type="button"
            class="card"
            :class="{ selected: ui.playerFighter === f.id }"
            :aria-pressed="ui.playerFighter === f.id"
            :data-row-here="ui.playerFighter === f.id || undefined"
            :data-testid="'mw-fighter-' + f.id"
            :style="{ '--fc': f.colours.primary, '--fa': f.colours.accent, '--fg': f.colours.glow }"
            @click="act({ type: 'fighter', id: f.id }, () => (ui.playerFighter = f.id))"
          >
            <span class="swatch" aria-hidden="true"><i class="head"></i><i class="body"></i></span>
            <strong
              >{{ nameOf(f) }} <small>{{ nameOther(f) }}</small></strong
            >
            <span class="fighter-title">{{ titleOf(f) }}</span>
            <span v-for="s in statRows(f)" :key="s.label" class="stat">
              <span class="stat-label">{{ s.label }}</span>
              <span class="segments" aria-hidden="true">
                <i v-for="n in 5" :key="n" :class="{ on: n <= s.value }"></i>
              </span>
              <span class="sr">{{ s.value }}/5</span>
            </span>
            <span v-if="ui.playerFighter === f.id" class="chosen" aria-hidden="true">✓</span>
          </button>
        </div>
        <p class="versus">
          {{ t('versus') }}: <strong>{{ nameOf(rivalDef) }}</strong> · {{ titleOf(rivalDef) }}
        </p>
        <div class="row labelled" data-row>
          <span class="row-label">{{ t('arena') }}</span>
          <button
            v-for="a in ARENAS"
            :key="a.id"
            type="button"
            class="btn chip"
            :class="{ selected: ui.arena === a.id }"
            :aria-pressed="ui.arena === a.id"
            :data-row-here="ui.arena === a.id || undefined"
            :data-testid="'mw-arena-' + a.id"
            @click="act({ type: 'arena', id: a.id }, () => (ui.arena = a.id))"
          >
            {{ lang === 'ta' ? a.nameTa : a.nameEn }}
          </button>
        </div>
        <div class="row labelled" data-row>
          <span class="row-label">{{ t('difficulty') }}</span>
          <button
            v-for="d in DIFFICULTIES"
            :key="d"
            type="button"
            class="btn chip"
            :class="{ selected: ui.difficulty === d }"
            :aria-pressed="ui.difficulty === d"
            :data-row-here="ui.difficulty === d || undefined"
            :data-testid="'mw-difficulty-' + d"
            @click="act({ type: 'difficulty', difficulty: d }, () => (ui.difficulty = d))"
          >
            {{ difficultyNames[d][lang] }}
          </button>
        </div>
        <div class="row" data-row>
          <button
            type="button"
            class="btn primary big"
            data-primary
            data-testid="mw-begin"
            @click="act({ type: 'begin-fight' })"
          >
            {{ t('beginFight') }}<small>{{ tOther('beginFight') }}</small>
          </button>
          <button
            type="button"
            class="btn"
            data-testid="mw-select-home"
            @click="act({ type: 'home' })"
          >
            {{ t('home') }}
          </button>
        </div>
      </section>
    </div>

    <!-- Tutorial -->
    <div v-else-if="ui.screen === 'tutorial'" v-fit-screen class="fit">
      <section class="panel tutorial" data-testid="mw-tutorial-screen">
        <p class="step-count">
          {{ t('step') }} {{ Math.min(ui.tutorialStep + 1, GESTURE_ORDER.length) }} /
          {{ GESTURE_ORDER.length }}
        </p>
        <div v-if="ui.tutorialGesture" class="picto" :class="ui.tutorialGesture" aria-hidden="true">
          <i class="p-head"></i><i class="p-body"></i><i class="p-arm left"></i
          ><i class="p-arm right"></i>
          <span v-if="ui.tutorialGesture === 'guard'" class="shield"></span>
          <span v-else class="arrow">{{ arrows[ui.tutorialGesture] }}</span>
        </div>
        <h2 v-if="ui.tutorialGesture">
          {{ gestureNames[ui.tutorialGesture][lang] }}
          <small>{{ gestureNames[ui.tutorialGesture][other] }}</small>
        </h2>
        <p class="tagline">{{ ui.message || t('tryIt') }}</p>
        <div class="dots" aria-hidden="true">
          <i v-for="(on, i) in tutorialDots" :key="i" :class="{ on }"></i>
        </div>
        <div class="row" data-row>
          <button
            type="button"
            class="btn primary"
            data-primary
            data-testid="mw-tutorial-skip"
            @click="act({ type: 'tutorial-skip' })"
          >
            {{ t('skip') }}<small>{{ tOther('skip') }}</small>
          </button>
          <button type="button" class="btn" @click="act({ type: 'home' })">{{ t('home') }}</button>
        </div>
      </section>
    </div>

    <!-- Fight (pause renders its panel over these bars) -->
    <template v-if="ui.screen === 'fight' || ui.screen === 'pause'">
      <div class="bars" data-testid="mw-bars">
        <div
          v-for="side in sides"
          :key="side.key"
          class="side"
          :class="{ flip: side.flip }"
          :style="{ '--fc': side.def.colours.primary, '--fg': side.def.colours.glow }"
        >
          <p class="fighter-name">
            <span class="name-swatch" aria-hidden="true"></span>{{ nameOf(side.def) }}
            <span class="pips" :aria-label="`${side.state.roundsWon}`">
              <i v-for="(won, i) in pips(side.state.roundsWon)" :key="i" :class="{ won }"></i>
            </span>
          </p>
          <div
            class="bar health"
            role="progressbar"
            :aria-label="`${nameOf(side.def)} ${t('health')}`"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="Math.round(side.state.health)"
          >
            <i
              :class="healthTone(side.state.health)"
              :style="{ transform: `scaleX(${frac(side.state.health)})` }"
            ></i>
          </div>
          <div class="bar stamina" :aria-label="t('stamina')">
            <i :style="{ transform: `scaleX(${frac(side.state.stamina)})` }"></i>
          </div>
          <div class="bar guard" :aria-label="t('guardMeter')">
            <i :style="{ transform: `scaleX(${frac(side.state.guardMeter)})` }"></i>
          </div>
          <div
            class="bar special"
            :class="{ full: side.state.special >= 100 }"
            :aria-label="t('special')"
          >
            <i :style="{ transform: `scaleX(${frac(side.state.special)})` }"></i>
          </div>
          <p class="meter-labels">
            <span>{{ t('stamina') }}</span><span>{{ t('guardMeter') }}</span
            ><span>{{ t('special') }}</span>
          </p>
        </div>
        <div class="centre-clock">
          <strong data-testid="mw-timer">{{ secondsLeft ?? '–' }}</strong>
          <span>{{ t('round') }} {{ ui.match?.round ?? 1 }}</span>
        </div>
      </div>

      <p v-if="ui.cue" class="cue" role="status" data-testid="mw-cue">{{ ui.cue }}</p>
      <p v-if="comboShown >= 2" class="combo" data-testid="mw-combo">
        {{ comboShown }}<small>{{ t('combo') }}</small>
      </p>
      <p v-if="ui.countdown !== null" class="countdown" data-testid="mw-countdown">
        {{ ui.countdown > 0 ? ui.countdown : t('fight') }}
      </p>
      <p v-else-if="ui.message" class="message" role="status" data-testid="mw-message">
        {{ ui.message }}
      </p>
      <p v-if="ui.trackingLost" class="lost" role="alert" data-testid="mw-tracking-lost">
        <i aria-hidden="true"></i>{{ t('trackingLost') }}
      </p>
      <p v-if="ui.subtitle" class="mw-subtitle" data-testid="mw-subtitle">{{ ui.subtitle }}</p>
      <button
        v-if="ui.screen === 'fight'"
        type="button"
        class="pause-btn"
        :aria-label="t('pause')"
        data-testid="mw-pause"
        @click="act({ type: 'pause' })"
      >
        <i aria-hidden="true"></i><i aria-hidden="true"></i>
      </button>
    </template>

    <!-- Pause -->
    <div v-if="ui.screen === 'pause'" v-fit-screen class="fit">
      <section class="panel narrow" data-remote-only data-testid="mw-pause-screen">
        <h2>
          {{ t('paused') }} <small>{{ tOther('paused') }}</small>
        </h2>
        <div class="col" data-row>
          <button
            type="button"
            class="btn primary big"
            data-primary
            data-testid="mw-resume"
            @click="act({ type: 'resume' })"
          >
            {{ t('resume') }}<small>{{ tOther('resume') }}</small>
          </button>
        </div>
        <div class="col" data-row>
          <button
            type="button"
            class="btn"
            data-testid="mw-pause-settings"
            @click="act({ type: 'settings' })"
          >
            {{ t('settings') }}
          </button>
        </div>
        <div class="col" data-row>
          <button
            type="button"
            class="btn"
            data-testid="mw-pause-home"
            @click="act({ type: 'home' })"
          >
            {{ t('home') }}
          </button>
        </div>
      </section>
    </div>

    <!-- Results -->
    <div v-else-if="ui.screen === 'results'" v-fit-screen class="fit">
      <section class="panel results" data-testid="mw-results">
        <h2>{{ results.heading }}</h2>
        <p v-if="results.winnerName" class="versus">
          {{ t('winner') }}: <strong>{{ results.winnerName }}</strong>
        </p>
        <div class="result-grid">
          <p>
            <strong>{{ results.accuracy }}%</strong><span>{{ t('accuracy') }}</span>
          </p>
          <p>
            <strong>{{ results.hits }}</strong><span>{{ t('hitsLanded') }}</span>
          </p>
          <p>
            <strong>{{ results.defence }}</strong><span>{{ t('blocksAndDodges') }}</span>
          </p>
          <p>
            <strong>{{ results.bestCombo }}</strong><span>{{ t('bestCombo') }}</span>
          </p>
        </div>
        <p class="xp">
          +{{ results.xp }} {{ t('xpEarned') }} · {{ t('rank') }} {{ ui.careerRank }} ·
          {{ ui.careerXp }} XP
        </p>
        <p v-if="ui.unlocked.length" class="unlocked">
          {{ t('unlocked') }}:
          <span v-for="item in ui.unlocked" :key="item" class="unlock-chip">{{ item }}</span>
        </p>
        <div class="row" data-row>
          <button
            type="button"
            class="btn primary big"
            data-primary
            data-testid="mw-rematch"
            @click="act({ type: 'rematch' })"
          >
            {{ t('rematch') }}<small>{{ tOther('rematch') }}</small>
          </button>
          <button
            type="button"
            class="btn"
            data-testid="mw-results-home"
            @click="act({ type: 'home' })"
          >
            {{ t('home') }}<small>{{ tOther('home') }}</small>
          </button>
        </div>
      </section>
    </div>

    <!-- Settings -->
    <div v-else-if="ui.screen === 'settings'" v-fit-screen class="fit">
      <section class="panel settings" data-remote-only data-testid="mw-settings-screen">
        <h2>
          {{ t('settings') }} <small>{{ tOther('settings') }}</small>
        </h2>
        <div class="settings-grid">
          <div class="setting" data-row>
            <span>{{ t('language') }}</span>
            <span class="pair">
              <button
                type="button"
                class="btn chip"
                :class="{ selected: lang === 'en' }"
                :aria-pressed="lang === 'en'"
                :data-primary="lang === 'en' || undefined"
                data-testid="mw-lang-en"
                @click="
                  act({ type: 'setting', key: 'language', value: 'en' }, () => (ui.language = 'en'))
                "
              >
                English
              </button>
              <button
                type="button"
                class="btn chip"
                :class="{ selected: lang === 'ta' }"
                :aria-pressed="lang === 'ta'"
                :data-primary="lang === 'ta' || undefined"
                data-testid="mw-lang-ta"
                @click="
                  act({ type: 'setting', key: 'language', value: 'ta' }, () => (ui.language = 'ta'))
                "
              >
                தமிழ்
              </button>
            </span>
          </div>
          <div v-for="key in TOGGLE_KEYS" :key="key" class="setting" data-row>
            <span>{{ t(key) }}</span>
            <button
              type="button"
              class="btn chip toggle"
              :class="{ selected: ui[key] }"
              :aria-pressed="ui[key]"
              :data-testid="'mw-setting-' + key"
              @click="toggle(key)"
            >
              {{ ui[key] ? t('on') : t('off') }}
            </button>
          </div>
          <div v-for="row in VOLUME_ROWS" :key="row.key" class="setting" data-row>
            <label :for="'mw-' + row.key">{{ t(row.label) }}</label>
            <span class="slider">
              <input
                :id="'mw-' + row.key"
                type="range"
                min="0"
                max="100"
                step="5"
                :value="Math.round(ui[row.key] * 100)"
                :data-testid="'mw-setting-' + row.key"
                @input="setVolume(row.key, $event)"
              />
              <strong>{{ Math.round(ui[row.key] * 100) }}%</strong>
            </span>
          </div>
          <div class="setting" data-row>
            <span>{{ t('resetProgress') }}</span>
            <button
              type="button"
              class="btn chip danger"
              :class="{ armed: confirmReset }"
              data-hands="off"
              data-testid="mw-reset-progress"
              @click="resetProgress"
            >
              {{ confirmReset ? t('resetSure') : t('resetProgress') }}
            </button>
          </div>
        </div>
        <div class="row" data-row>
          <button
            type="button"
            class="btn primary"
            data-testid="mw-settings-done"
            @click="act({ type: 'home' })"
          >
            {{ t('done') }}<small>{{ tOther('done') }}</small>
          </button>
        </div>
      </section>
    </div>

    <!-- Training -->
    <template v-else-if="ui.screen === 'training'">
      <div class="training-top">
        <p class="training-score" data-testid="mw-training-score">
          <small>{{ t('score') }}</small><strong>{{ ui.trainingScore }}</strong>
        </p>
        <p v-if="comboShown >= 2" class="training-combo">{{ comboShown }} {{ t('combo') }}</p>
      </div>
      <section class="training-prompt" data-testid="mw-training">
        <p class="step-count">{{ t('trainingTarget') }}</p>
        <div v-if="ui.tutorialGesture" class="picto" :class="ui.tutorialGesture" aria-hidden="true">
          <i class="p-head"></i><i class="p-body"></i><i class="p-arm left"></i
          ><i class="p-arm right"></i>
          <span v-if="ui.tutorialGesture === 'guard'" class="shield"></span>
          <span v-else class="arrow">{{ arrows[ui.tutorialGesture] }}</span>
        </div>
        <h2 v-if="ui.tutorialGesture">
          {{ gestureNames[ui.tutorialGesture][lang] }}
          <small>{{ gestureNames[ui.tutorialGesture][other] }}</small>
        </h2>
        <p v-if="ui.cue" class="training-cue" role="status">{{ ui.cue }}</p>
        <p v-else-if="ui.message" class="tagline">{{ ui.message }}</p>
        <div class="row" data-row>
          <button
            type="button"
            class="btn primary"
            data-testid="mw-training-start"
            @click="act({ type: 'training-start' })"
          >
            {{ t('trainingStart') }}<small>{{ tOther('trainingStart') }}</small>
          </button>
          <button
            type="button"
            class="btn"
            data-testid="mw-training-home"
            @click="act({ type: 'home' })"
          >
            {{ t('home') }}
          </button>
        </div>
      </section>
      <p v-if="ui.trackingLost" class="lost" role="alert">
        <i aria-hidden="true"></i>{{ t('trackingLost') }}
      </p>
      <p v-if="ui.subtitle" class="mw-subtitle">{{ ui.subtitle }}</p>
    </template>
  </div>
</template>

<style>
/* This HUD carries its own round clock; the kit's timer would duplicate it. */
[data-game='motion-warriors'] .round-time {
  display: none;
}
/* In a fight the top of the screen is the two fighters': the camera's corner goes below them. */
@media (orientation: landscape) {
  [data-game='motion-warriors']:is([data-session='paused'], [data-session='playing'])
    > :is(.camera-sink.setup-preview, .calibration.corner) {
    top: 31vh;
  }
}
[data-game='motion-warriors'] .hud-toggle {
  background: rgba(4, 47, 46, 0.92);
  border: 2px solid #ff9f1c;
  box-shadow: none;
  color: #fff8e7;
}
</style>

<style scoped>
.mw {
  --u: min(1vw, 1.78vh);
  --teal: #042f2e;
  --teal-2: #073b38;
  --marigold: #ff9f1c;
  --marigold-2: #ffb84d;
  --kolam: #fff8e7;
  --muted: #bfe3d8;
  position: absolute;
  inset: 0;
  z-index: 2;
  overflow: hidden;
  pointer-events: none;
  color: var(--kolam);
  font-family: 'Noto Sans Tamil', system-ui, 'Segoe UI', sans-serif;
  font-weight: 700;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.fit {
  position: absolute;
  inset: 0;
}
h1,
h2,
p {
  margin: 0;
}
.sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.panel {
  position: absolute;
  left: 50%;
  top: 50%;
  translate: -50% -50%;
  box-sizing: border-box;
  width: min(94vw, calc(88 * var(--u)));
  max-height: 96%;
  padding: calc(2.6 * var(--u)) calc(3 * var(--u));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(1.7 * var(--u));
  border: calc(0.35 * var(--u)) solid rgba(255, 159, 28, 0.75);
  border-radius: calc(2.4 * var(--u));
  background-color: rgba(4, 47, 46, 0.92);
  /* Kolam dots. */
  background-image: radial-gradient(circle, rgba(255, 248, 231, 0.13) 1.5px, transparent 1.7px);
  background-size: calc(2.4 * var(--u)) calc(2.4 * var(--u));
  box-shadow:
    inset 0 calc(0.7 * var(--u)) 0 var(--marigold),
    0 calc(1 * var(--u)) calc(3 * var(--u)) rgba(0, 0, 0, 0.45);
  pointer-events: auto;
  text-align: center;
}
.panel.narrow {
  width: min(92vw, calc(52 * var(--u)));
}
h1 {
  font-family: 'Arial Black', 'Noto Sans Tamil', system-ui, sans-serif;
  font-size: calc(6.6 * var(--u));
  letter-spacing: 0.02em;
  line-height: 1.02;
  color: var(--kolam);
  text-shadow: 0 calc(0.45 * var(--u)) 0 rgba(255, 106, 0, 0.65);
}
h1 small,
h2 small {
  display: block;
  font-family: 'Noto Sans Tamil', system-ui, sans-serif;
  font-size: 0.52em;
  color: var(--marigold-2);
  text-shadow: none;
}
h2 {
  font-size: calc(4.2 * var(--u));
  line-height: 1.12;
}
/* Wide screens: the name keeps clear of the corner with the camera's picture. */
@media (min-aspect-ratio: 4/3) {
  .panel.home > :is(h1, .tagline) {
    align-self: flex-start;
    text-align: left;
  }
}
.tagline {
  font-size: calc(2.6 * var(--u));
  color: var(--muted);
}
.step-in {
  padding: calc(0.9 * var(--u)) calc(1.8 * var(--u));
  border-radius: 999px;
  background: var(--marigold);
  color: #331a00;
  font-size: calc(2.7 * var(--u));
}
.row,
.col {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: calc(1.1 * var(--u));
  width: 100%;
}
.col .btn {
  width: min(100%, calc(38 * var(--u)));
}
.btn {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: calc(0.15 * var(--u));
  min-height: 44px;
  padding: calc(1 * var(--u)) calc(2.4 * var(--u));
  border: calc(0.3 * var(--u)) solid rgba(255, 248, 231, 0.45);
  border-radius: calc(1.6 * var(--u));
  background: rgba(7, 59, 56, 0.95);
  color: var(--kolam);
  font: inherit;
  font-size: calc(2.7 * var(--u));
  cursor: pointer;
  pointer-events: auto;
}
.btn small {
  font-size: 0.62em;
  font-weight: 600;
  color: var(--muted);
}
.btn.primary {
  background: var(--marigold);
  border-color: var(--marigold-2);
  color: #331a00;
  box-shadow: 0 calc(0.55 * var(--u)) 0 #9a5200;
}
.btn.primary small {
  color: #6b3a00;
}
.btn.big {
  font-size: calc(3.4 * var(--u));
  padding-inline: calc(3.6 * var(--u));
}
.btn.selected {
  border-color: var(--marigold);
  background: rgba(255, 159, 28, 0.22);
  box-shadow: inset 0 0 0 calc(0.25 * var(--u)) var(--marigold);
}
.btn.chip {
  flex-direction: row;
  font-size: calc(2.3 * var(--u));
  padding: calc(0.7 * var(--u)) calc(1.7 * var(--u));
  border-radius: 999px;
}
.btn.danger.armed {
  background: #b3261e;
  border-color: #ff8a80;
  color: #fff;
}
.btn:focus-visible,
.card:focus-visible,
input:focus-visible {
  outline: max(4px, calc(0.55 * var(--u))) solid var(--kolam);
  outline-offset: 3px;
  filter: brightness(1.18);
}
.modes .mode {
  flex: 1 1 0;
  font-size: calc(3.1 * var(--u));
  padding-block: calc(1.5 * var(--u));
}
.row-label {
  font-size: calc(2.3 * var(--u));
  color: var(--muted);
  min-width: calc(14 * var(--u));
  text-align: right;
}
.row.labelled {
  justify-content: flex-start;
}

/* ---- Select ---- */
.cards {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: calc(1.4 * var(--u));
  width: 100%;
}
.card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(0.55 * var(--u));
  min-height: 44px;
  padding: calc(1.4 * var(--u)) calc(1.2 * var(--u));
  border: calc(0.35 * var(--u)) solid rgba(255, 248, 231, 0.35);
  border-radius: calc(1.8 * var(--u));
  background: linear-gradient(180deg, rgba(255, 248, 231, 0.1), rgba(0, 0, 0, 0.25));
  color: var(--kolam);
  font: inherit;
  cursor: pointer;
  pointer-events: auto;
}
.card.selected {
  border-color: var(--marigold);
  box-shadow:
    inset 0 0 0 calc(0.3 * var(--u)) var(--marigold),
    0 0 calc(2.2 * var(--u)) var(--fg, var(--marigold));
}
.card strong {
  font-size: calc(3.4 * var(--u));
  line-height: 1.05;
}
.card strong small {
  font-size: 0.55em;
  color: var(--muted);
}
.fighter-title {
  font-size: calc(1.9 * var(--u));
  color: var(--marigold-2);
  min-height: 2.4em;
}
.chosen {
  position: absolute;
  top: calc(0.7 * var(--u));
  right: calc(0.9 * var(--u));
  width: calc(3.4 * var(--u));
  height: calc(3.4 * var(--u));
  border-radius: 50%;
  background: var(--marigold);
  color: #331a00;
  font-size: calc(2.4 * var(--u));
  line-height: calc(3.4 * var(--u));
}
.swatch {
  position: relative;
  width: calc(9 * var(--u));
  height: calc(9 * var(--u));
  border-radius: 50%;
  background: radial-gradient(
    circle at 50% 38%,
    var(--fa) 0 26%,
    var(--fc) 27% 68%,
    var(--fg) 100%
  );
  box-shadow: 0 0 calc(1.6 * var(--u)) var(--fg);
}
.swatch .head {
  position: absolute;
  left: 50%;
  top: 16%;
  translate: -50% 0;
  width: 34%;
  height: 34%;
  border-radius: 50%;
  background: var(--kolam);
}
.swatch .body {
  position: absolute;
  left: 50%;
  bottom: 8%;
  translate: -50% 0;
  width: 62%;
  height: 44%;
  border-radius: 50% 50% 18% 18%;
  background: var(--fc);
  border-top: calc(0.7 * var(--u)) solid var(--fa);
}
.stat {
  display: grid;
  grid-template-columns: calc(10 * var(--u)) 1fr;
  align-items: center;
  gap: calc(0.8 * var(--u));
  width: 100%;
  font-size: max(1.8 * var(--u), var(--tiny));
}
.stat-label {
  text-align: right;
  color: var(--muted);
}
.segments {
  display: flex;
  gap: calc(0.35 * var(--u));
}
.segments i {
  flex: 1;
  height: calc(1.15 * var(--u));
  border-radius: 999px;
  background: rgba(255, 248, 231, 0.18);
}
.segments i.on {
  background: var(--fa, var(--marigold));
}
.versus {
  font-size: calc(2.5 * var(--u));
  color: var(--muted);
}
.versus strong {
  color: var(--kolam);
}

/* ---- Gesture pictogram: a CSS figure, no emoji ---- */
.picto {
  position: relative;
  width: calc(20 * var(--u));
  height: calc(20 * var(--u));
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 159, 28, 0.28), rgba(4, 47, 46, 0.2) 70%);
  border: calc(0.35 * var(--u)) dashed rgba(255, 248, 231, 0.55);
}
.p-head {
  position: absolute;
  left: 50%;
  top: 14%;
  translate: -50% 0;
  width: 22%;
  height: 22%;
  border-radius: 50%;
  background: var(--kolam);
}
.p-body {
  position: absolute;
  left: 50%;
  top: 38%;
  translate: -50% 0;
  width: 30%;
  height: 42%;
  border-radius: 40% 40% 22% 22%;
  background: var(--marigold);
}
.p-arm {
  position: absolute;
  top: 44%;
  width: 34%;
  height: 9%;
  border-radius: 999px;
  background: var(--kolam);
  transform-origin: 12% 50%;
}
.p-arm.left {
  left: 14%;
  rotate: 38deg;
}
.p-arm.right {
  right: 14%;
  rotate: -38deg;
  transform-origin: 88% 50%;
}
.picto.punch-left .p-arm.left,
.picto.dodge-left .p-arm.left {
  rotate: 180deg;
}
.picto.punch-right .p-arm.right,
.picto.dodge-right .p-arm.right {
  rotate: 180deg;
}
.picto.guard .p-arm.left {
  left: 30%;
  rotate: -72deg;
}
.picto.guard .p-arm.right {
  right: 30%;
  rotate: 72deg;
}
.picto.duck .p-head {
  top: 34%;
}
.picto.duck .p-body {
  top: 56%;
  height: 28%;
}
.picto.charge .p-arm.left {
  rotate: 96deg;
}
.picto.charge .p-arm.right {
  rotate: -96deg;
}
.picto.power .p-arm.left {
  rotate: -130deg;
}
.picto.power .p-arm.right {
  rotate: 130deg;
}
.picto.dodge-left {
  translate: calc(-1.6 * var(--u)) 0;
}
.picto.dodge-right {
  translate: calc(1.6 * var(--u)) 0;
}
.arrow {
  position: absolute;
  inset-inline: 0;
  bottom: 2%;
  font-size: calc(6 * var(--u));
  line-height: 1;
  color: var(--marigold);
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.5);
}
.shield {
  position: absolute;
  left: 50%;
  top: 34%;
  translate: -50% 0;
  width: 44%;
  height: 52%;
  background: linear-gradient(180deg, var(--marigold-2), var(--marigold));
  clip-path: polygon(50% 0, 100% 14%, 100% 52%, 50% 100%, 0 52%, 0 14%);
  opacity: 0.92;
}
.step-count {
  font-size: calc(2.4 * var(--u));
  color: var(--muted);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.dots {
  display: flex;
  gap: calc(0.9 * var(--u));
}
.dots i {
  width: calc(1.7 * var(--u));
  height: calc(1.7 * var(--u));
  border-radius: 50%;
  background: rgba(255, 248, 231, 0.25);
}
.dots i.on {
  background: var(--marigold);
  box-shadow: 0 0 calc(1 * var(--u)) var(--marigold);
}

/* ---- Fight bars ---- */
.bars {
  position: absolute;
  inset-inline: calc(2.5 * var(--u));
  top: calc(2 * var(--u));
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: calc(2 * var(--u));
  align-items: start;
}
.side {
  display: flex;
  flex-direction: column;
  gap: calc(0.55 * var(--u));
  padding: calc(1 * var(--u)) calc(1.4 * var(--u));
  border-radius: calc(1.6 * var(--u));
  background: rgba(4, 47, 46, 0.78);
  border: 1px solid rgba(255, 248, 231, 0.25);
}
.side.flip {
  text-align: right;
}
.fighter-name {
  display: flex;
  align-items: center;
  gap: calc(1 * var(--u));
  font-size: calc(3 * var(--u));
  line-height: 1.05;
}
.side.flip .fighter-name {
  flex-direction: row-reverse;
}
.name-swatch {
  flex: none;
  width: calc(2.6 * var(--u));
  height: calc(2.6 * var(--u));
  border-radius: 50%;
  background: var(--fc);
  box-shadow: 0 0 calc(1 * var(--u)) var(--fg);
}
.pips {
  display: inline-flex;
  gap: calc(0.5 * var(--u));
  margin-inline-start: auto;
}
.side.flip .pips {
  margin-inline-start: 0;
  margin-inline-end: auto;
}
.pips i {
  width: calc(2.1 * var(--u));
  height: calc(2.1 * var(--u));
  border-radius: 50%;
  border: calc(0.3 * var(--u)) solid var(--marigold);
  background: transparent;
}
.pips i.won {
  background: var(--marigold);
}
.bar {
  height: calc(2.6 * var(--u));
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.55);
  border: 1px solid rgba(255, 248, 231, 0.35);
  overflow: hidden;
}
.bar i {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 999px;
  /* Fill is transform scaleX (see frac()): compositor-only updates. */
  transform-origin: left center;
  transition: transform 0.35s ease-out;
}
.side.flip .bar i {
  transform-origin: right center;
}
.bar.health i.good {
  background: linear-gradient(90deg, #2e9e5b, #57d977);
}
.bar.health i.warn {
  background: linear-gradient(90deg, #d97c06, var(--marigold));
}
.bar.health i.bad {
  background: linear-gradient(90deg, #b3261e, #ff5a3c);
}
.bar.stamina,
.bar.guard,
.bar.special {
  height: calc(1.25 * var(--u));
}
.bar.stamina i {
  background: #35c4b5;
}
.bar.guard i {
  background: #8ecae6;
}
.bar.special i {
  background: linear-gradient(90deg, #ff6a00, #ffd23c);
}
.bar.special.full {
  box-shadow: 0 0 calc(1.6 * var(--u)) var(--marigold);
  animation: mw-glow 0.9s ease-in-out infinite alternate;
}
.meter-labels {
  display: flex;
  justify-content: space-between;
  font-size: calc(1.55 * var(--u));
  color: var(--muted);
}
.side.flip .meter-labels {
  flex-direction: row-reverse;
}
/* The clock stands between the two, whatever its place in the page. */
.bars > * {
  grid-row: 1;
}
.bars > .centre-clock {
  grid-column: 2;
}
.bars > .flip {
  grid-column: 3;
}
.centre-clock {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: calc(13 * var(--u));
  padding: calc(0.7 * var(--u)) calc(1.2 * var(--u));
  border-radius: calc(1.6 * var(--u));
  background: rgba(4, 47, 46, 0.85);
  border: calc(0.3 * var(--u)) solid var(--marigold);
}
.centre-clock strong {
  font-size: calc(5.2 * var(--u));
  line-height: 1;
}
.centre-clock span {
  font-size: calc(2 * var(--u));
  color: var(--marigold-2);
}
.cue {
  position: absolute;
  left: 50%;
  top: 24%;
  translate: -50% 0;
  padding: calc(0.8 * var(--u)) calc(3 * var(--u));
  border-radius: 999px;
  background: #b3261e;
  color: #fff;
  font-size: calc(5.4 * var(--u));
  letter-spacing: 0.03em;
  box-shadow: 0 calc(0.8 * var(--u)) calc(2 * var(--u)) rgba(0, 0, 0, 0.45);
  animation: mw-pop 0.45s ease-out;
  white-space: nowrap;
}
.combo {
  position: absolute;
  left: calc(3.5 * var(--u));
  bottom: 22%;
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: calc(7 * var(--u));
  line-height: 0.95;
  color: var(--marigold);
  text-shadow: 0 calc(0.4 * var(--u)) 0 rgba(0, 0, 0, 0.55);
  animation: mw-pop 0.3s ease-out;
}
.combo small {
  font-size: calc(2.2 * var(--u));
  color: var(--kolam);
}
.countdown,
.message {
  position: absolute;
  left: 50%;
  top: 42%;
  translate: -50% -50%;
  max-width: 92vw;
  text-align: center;
  font-family: 'Arial Black', 'Noto Sans Tamil', system-ui, sans-serif;
  font-size: calc(11 * var(--u));
  line-height: 1.05;
  color: var(--kolam);
  text-shadow:
    0 calc(0.6 * var(--u)) 0 rgba(255, 106, 0, 0.8),
    0 calc(1.2 * var(--u)) calc(2.4 * var(--u)) rgba(0, 0, 0, 0.6);
  animation: mw-pop 0.4s ease-out;
}
.message {
  font-size: calc(8 * var(--u));
}
.lost {
  position: absolute;
  left: 50%;
  bottom: calc(11 * var(--u));
  translate: -50% 0;
  display: flex;
  align-items: center;
  gap: calc(1.2 * var(--u));
  max-width: 94vw;
  padding: calc(1 * var(--u)) calc(2.2 * var(--u));
  border-radius: 999px;
  background: rgba(179, 38, 30, 0.94);
  color: #fff;
  font-size: calc(2.8 * var(--u));
  text-align: center;
}
.lost i {
  flex: none;
  width: calc(2 * var(--u));
  height: calc(2 * var(--u));
  border-radius: 50%;
  background: #fff;
  animation: mw-blink 1s ease-in-out infinite alternate;
}
.mw-subtitle {
  position: absolute;
  left: 50%;
  bottom: calc(3 * var(--u));
  translate: -50% 0;
  max-width: 92vw;
  padding: calc(0.8 * var(--u)) calc(2.4 * var(--u));
  border-radius: calc(1.2 * var(--u));
  background: rgba(0, 0, 0, 0.72);
  font-size: calc(3 * var(--u));
  text-align: center;
}
.pause-btn {
  position: absolute;
  /* Beside the kit's own menu button, never under it. */
  right: max(3 * var(--u), var(--menu-room));
  bottom: calc(3 * var(--u));
  display: flex;
  align-items: center;
  justify-content: center;
  gap: calc(0.8 * var(--u));
  width: calc(7.5 * var(--u));
  height: calc(7.5 * var(--u));
  min-width: 44px;
  min-height: 44px;
  border-radius: 50%;
  border: calc(0.3 * var(--u)) solid var(--marigold);
  background: rgba(4, 47, 46, 0.88);
  cursor: pointer;
  pointer-events: auto;
}
.pause-btn i {
  width: calc(1.1 * var(--u));
  height: calc(3.4 * var(--u));
  border-radius: 999px;
  background: var(--kolam);
}
.pause-btn:focus-visible {
  outline: max(4px, calc(0.55 * var(--u))) solid var(--kolam);
  outline-offset: 3px;
}

/* ---- Results ---- */
.result-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: calc(1.2 * var(--u));
  width: 100%;
}
.result-grid p {
  display: flex;
  flex-direction: column;
  gap: calc(0.3 * var(--u));
  padding: calc(1.4 * var(--u)) calc(0.8 * var(--u));
  border-radius: calc(1.6 * var(--u));
  background: rgba(255, 248, 231, 0.09);
  border: 1px solid rgba(255, 248, 231, 0.25);
}
.result-grid strong {
  font-size: calc(4.6 * var(--u));
  color: var(--marigold-2);
  line-height: 1;
}
.result-grid span {
  font-size: calc(2 * var(--u));
  color: var(--muted);
}
.xp {
  font-size: calc(3 * var(--u));
  color: var(--marigold-2);
}
.unlocked {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: calc(0.8 * var(--u));
  font-size: calc(2.3 * var(--u));
  color: var(--muted);
}
.unlock-chip {
  padding: calc(0.4 * var(--u)) calc(1.4 * var(--u));
  border-radius: 999px;
  background: rgba(255, 159, 28, 0.25);
  border: 1px solid var(--marigold);
  color: var(--kolam);
}

/* ---- Settings ---- */
.settings-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: calc(1.1 * var(--u)) calc(2.6 * var(--u));
  width: 100%;
}
.setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: calc(1.4 * var(--u));
  min-height: 44px;
  padding: calc(0.7 * var(--u)) calc(1.4 * var(--u));
  border-radius: calc(1.4 * var(--u));
  background: rgba(255, 248, 231, 0.07);
  font-size: calc(2.4 * var(--u));
  text-align: left;
}
.pair {
  display: inline-flex;
  gap: calc(0.7 * var(--u));
}
.toggle {
  min-width: calc(11 * var(--u));
  justify-content: center;
}
.slider {
  display: inline-flex;
  align-items: center;
  gap: calc(1 * var(--u));
}
.slider input {
  width: calc(20 * var(--u));
  min-height: 44px;
  accent-color: var(--marigold);
  cursor: pointer;
  pointer-events: auto;
}
.slider strong {
  min-width: calc(7 * var(--u));
  text-align: right;
}

/* ---- Training ---- */
.training-top {
  position: absolute;
  inset-inline: calc(3 * var(--u));
  top: calc(2.5 * var(--u));
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}
.training-score {
  display: flex;
  flex-direction: column;
  padding: calc(0.9 * var(--u)) calc(2 * var(--u));
  border-radius: calc(1.6 * var(--u));
  background: rgba(4, 47, 46, 0.85);
  border: 1px solid rgba(255, 159, 28, 0.7);
}
.training-score small {
  font-size: calc(2 * var(--u));
  color: var(--muted);
}
.training-score strong {
  font-size: calc(5.4 * var(--u));
  line-height: 1;
  color: var(--marigold-2);
}
.training-combo {
  font-size: calc(3.4 * var(--u));
  color: var(--marigold);
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.5);
}
.training-prompt {
  position: absolute;
  left: 50%;
  top: 54%;
  translate: -50% -50%;
  width: min(94vw, calc(72 * var(--u)));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(1.4 * var(--u));
  padding: calc(2 * var(--u));
  box-sizing: border-box;
  border-radius: calc(2.4 * var(--u));
  background: rgba(4, 47, 46, 0.82);
  border: calc(0.3 * var(--u)) solid rgba(255, 159, 28, 0.65);
  pointer-events: auto;
  text-align: center;
}
.training-prompt .picto {
  width: calc(16 * var(--u));
  height: calc(16 * var(--u));
}
.training-cue {
  font-size: calc(4.6 * var(--u));
  color: var(--marigold-2);
}

@keyframes mw-pop {
  from {
    opacity: 0;
    scale: 0.7;
  }
}
@keyframes mw-glow {
  from {
    filter: brightness(1);
  }
  to {
    filter: brightness(1.45);
  }
}
@keyframes mw-blink {
  from {
    opacity: 0.35;
  }
  to {
    opacity: 1;
  }
}
/* Reduced motion / flashing: no pops, pulses or sliding bars. */
.mw.calm :deep(*),
.mw.no-flash .cue,
.mw.no-flash .countdown,
.mw.no-flash .message,
.mw.no-flash .combo,
.mw.no-flash .lost i,
.mw.no-flash .bar.special.full {
  animation: none !important;
}
.mw.calm :deep(*) {
  transition: none !important;
}
@media (prefers-reduced-motion: reduce) {
  .cue,
  .countdown,
  .message,
  .combo,
  .lost i,
  .bar.special.full {
    animation: none;
  }
  .bar i {
    transition: none;
  }
}

/* Upright phone (360x640): one column, larger unit. */
@media (max-aspect-ratio: 1/1) {
  .mw {
    --u: min(1.84vw, 0.98vh);
  }
  .panel {
    width: 96vw;
    padding: calc(2 * var(--u));
    gap: calc(1.3 * var(--u));
  }
  h1 {
    font-size: calc(5.6 * var(--u));
  }
  .modes {
    flex-direction: column;
  }
  .modes .mode {
    width: 100%;
  }
  .fighter-title {
    display: none;
  }
  .stat {
    grid-template-columns: 1fr;
    gap: calc(0.2 * var(--u));
  }
  .stat-label {
    text-align: left;
  }
  .row-label {
    min-width: 0;
    width: 100%;
    text-align: left;
  }
  .settings-grid {
    grid-template-columns: 1fr;
  }
  .result-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .bars {
    inset-inline: calc(1.2 * var(--u));
    gap: calc(1 * var(--u));
  }
  .centre-clock {
    min-width: calc(10 * var(--u));
  }
  .meter-labels {
    display: none;
  }
  .fighter-name {
    font-size: calc(2.6 * var(--u));
  }
}
/* Short landscape phone (640x360): tighten so every panel fits its height. */
@media (max-height: 500px) and (min-aspect-ratio: 1/1) {
  .panel {
    gap: calc(1.1 * var(--u));
    padding-block: calc(1.8 * var(--u));
  }
  .swatch {
    width: calc(6.5 * var(--u));
    height: calc(6.5 * var(--u));
  }
  .fighter-title {
    min-height: 0;
  }
  .picto {
    width: calc(14 * var(--u));
    height: calc(14 * var(--u));
  }
}
</style>
