<script setup lang="ts">
/**
 * Everything a studio's players read around the games: the strip with the name, the time and what
 * comes next, and the calm screens before, between and after the rounds.
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import type { SessionPhase } from '@mp/motion-core';
import { BRAND } from '../brand';
import { vFitScreen } from '../composables/fitScreen';
import { useRemoteRows } from '../composables/useRemoteRows';
import { exhibition } from '../exhibition/store';
import { useAppInfo } from '../game/registry';
import type { GameEntry } from '../game/types';
import { inWords, language, t, type TextKey } from '../i18n';
import { playStyle } from '../player/style';
import { loadGoals } from '../progress/live';
import { challengesOf } from '../progress/challenges';
import { g } from '../progress/words';
import { slideAt, timeSign } from './attract';
import type { BoardOf, BoardRow } from './boards';
import { changeComfort, comfort, COMFORTS } from './comfort';
import { desk } from './controller';
import StudioFeast from './StudioFeast.vue';
import { PRIVACY, SAFE_PLAY, SPECTATORS } from './safety';
import type { StudioShow } from './useStudio';

const props = defineProps<{
  studio: StudioShow;
  entry: GameEntry;
  phase: SessionPhase;
  /** What the camera needs right now, or ''. */
  hint: string;
  /** Somebody stands in the picture. */
  present: boolean;
  keyboard: boolean;
  /** Anybody may play now, as in an exhibition: its own strip is there. */
  walkUp: boolean;
  /** Nobody plays, and the game shows itself. */
  empty: boolean;
}>();

const station = desk();
/** Behind a PIN; the way back leads to this game. */
const route = useRoute();
const staffDoor = computed(() => ({ name: 'desk', query: { back: route.fullPath } }));
const { games } = useAppInfo();
const { view } = props.studio;
const v = computed(() => view.value);
const name = computed(() => station.settings.studioName || exhibition.eventName || BRAND.name);
const titleOf = (id: string): string => games.find((g) => g.id === id)?.title ?? id;
const howOf = (g: GameEntry): string =>
  (language.value === 'ta' ? g.descriptionTa : undefined) ?? g.description;
const calm = computed(() => playStyle.calmEffects);

// ---- Which screen covers the game. Only one at a time.
const panel = computed(() => {
  const now = v.value;
  if (now.stopped !== 'no') return now.stopped;
  if (now.stage === 'welcome' || now.stage === 'choose' || now.stage === 'done') return now.stage;
  return null;
});

// ---- The strip.
const sign = computed(() =>
  v.value.secondsLeft === null
    ? null
    : timeSign(v.value.secondsLeft, (n) => t('studio.minutes', { n })),
);
const inSession = computed(() => v.value.stage !== 'idle');
const nextLine = computed(() => {
  const { next } = v.value;
  if (!next) return '';
  return next.alias ? t('studio.next', { name: next.alias }) : t('studio.nextNobody');
});
const playing = computed(() => props.phase === 'playing' || props.phase === 'countdown');
const say = computed(() => {
  const now = v.value;
  if (now.stopped !== 'no' || now.stage === 'welcome') return '';
  if (now.stage === 'idle') {
    return nextLine.value || t('studio.ask');
  }
  if (now.stage === 'choose') return now.greeting;
  if (now.stage === 'done') return nextLine.value;
  if (now.crowded && playing.value) return t('studio.standBack');
  if (now.closing) return t(playing.value ? 'studio.lastRoundLong' : 'studio.lastRound');
  if (playing.value) return '';
  if (props.present && props.hint) return props.hint;
  if (props.phase === 'paused') return ''; // the game's own screen says what to do
  if (props.phase === 'finished' && nextLine.value) return nextLine.value;
  return props.keyboard
    ? t('studio.enterAgain')
    : t(props.phase === 'finished' ? 'studio.again' : 'studio.raise');
});
/** The time stands still although the session goes on: said only when they might wonder. */
const still = computed(
  () =>
    v.value.stage === 'play' &&
    !v.value.closing &&
    props.phase === 'paused' &&
    v.value.budgetMs !== null,
);

// ---- The slides of an empty game.
const shown = ref(0);
const best = ref<{ of: BoardOf; day: readonly BoardRow[]; week: readonly BoardRow[] } | null>(null);
function readBoard(): void {
  const of = props.studio.board();
  best.value = of && { of, day: props.studio.rows(of, 'day'), week: props.studio.rows(of, 'week') };
}
watch([() => v.value.stage, () => props.phase], readBoard, { immediate: true });
const attract = computed(() => v.value.stage === 'idle' && v.value.stopped === 'no' && props.empty);
watch(attract, () => (shown.value = 0));
const ticking = setInterval(() => {
  if (attract.value) shown.value++;
}, 1000);
/** The same for every visitor of the day; it is not counted, and nothing is kept of anybody. */
const challenge = ref('');
watch(
  attract,
  async (on) => {
    if (!on || !station.settings.dayChallengeOn) return void (challenge.value = '');
    const anybody = { level: null, noJump: false, noSquat: false, seated: false, slower: false };
    const one = challengesOf('day', Date.now(), await loadGoals([props.entry]), anybody)[0];
    challenge.value = one ? inWords(one.text) : '';
  },
  { immediate: true },
);
const slide = computed(() =>
  attract.value ? slideAt(shown.value, best.value ? [] : ['best'], !!challenge.value) : null,
);
const packages = computed(() =>
  station.settings.packages
    .filter((p) => p.active && !p.demo && p.pricePaise > 0)
    .map((p) => ({
      id: p.id,
      name: p.name,
      price: exhibition.showPrices
        ? `₹${(p.pricePaise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
        : '',
    })),
);
const LEVELS = ['easy', 'normal', 'advanced', 'adaptive'];
function levelText(level: string): string {
  const [hard = '', easier] = level.split('+');
  const words = LEVELS.includes(hard) ? [t(`studio.level.${hard}` as TextKey)] : [];
  if (easier) words.push(t('studio.level.comfort'));
  return words.join(', ');
}
const rowName = (r: BoardRow): string => r.alias || t('studio.someone');

// ---- The thank-you.
function placeText(m: { readonly day: number | null; readonly week: number | null }): string {
  if (m.week !== null && (m.day === null || m.week <= m.day))
    return t('studio.placeWeek', { place: m.week });
  return m.day === null ? '' : t('studio.placeDay', { place: m.day });
}
const thanks = computed(() =>
  v.value.alias ? t('studio.thanksName', { name: v.value.alias }) : t('studio.thanks'),
);
const welcome = computed(() =>
  v.value.alias ? t('studio.welcomeName', { name: v.value.alias }) : t('studio.welcome'),
);
const yourTime = computed(() => {
  const { budgetMs } = v.value;
  return budgetMs === null
    ? t('studio.noEnd')
    : t('studio.yourTime', { time: t('studio.minutes', { n: Math.round(budgetMs / 60_000) }) });
});

// ---- The remote. The covering screen has it alone, also when a game's own screen wants it.
const root = ref<HTMLElement | null>(null);
const remote = useRemoteRows(root, {
  active: () => panel.value !== null,
  enterPresses: () => true,
});
watch(panel, (now) => now && remote.focusPrimary(), { immediate: true });
/** The bright card and the ring are one and the same. */
const cardsBox = ref<HTMLElement | null>(null);
watch(
  () => [v.value.card, panel.value] as const,
  () => {
    if (panel.value !== 'choose') return;
    void nextTick(() => {
      const card = cardsBox.value?.querySelectorAll<HTMLElement>('button')[v.value.card];
      const at = document.activeElement;
      // Somebody at the switches below keeps the ring.
      if (at && at !== card && root.value?.contains(at) && !cardsBox.value?.contains(at)) return;
      byItself = true;
      card?.focus({ preventScroll: true });
      byItself = false;
    });
  },
);
let byItself = false;
function onCard(index: number): void {
  if (!byItself) props.studio.move(index);
}
/** Something else on the page took the ring: back, as long as this screen is open. */
function onFocusIn(e: FocusEvent): void {
  const to = e.target as HTMLElement;
  // The kit's own menu is above this screen, except when everything is stopped.
  const menu = v.value.stopped === 'no' && to.closest('.hud, .hud-toggle') !== null;
  if (!panel.value || root.value?.contains(to) || menu) return;
  remote.focusPrimary();
}
window.addEventListener('focusin', onFocusIn);
onBeforeUnmount(() => {
  clearInterval(ticking);
  window.removeEventListener('focusin', onFocusIn);
});

const HOW = ['studio.how1', 'studio.how2', 'studio.how3'] as const;
</script>

<template>
  <div ref="root" class="studio" :class="{ calm }" :data-stage="v.stage" data-testid="studio">
    <!-- An empty game: what it is called, and the slides between its own show. -->
    <template v-if="attract">
      <section v-if="slide === 'game' && !walkUp" class="showing" data-testid="attract-game">
        <h1>{{ entry.title }}</h1>
        <p>{{ howOf(entry) }}</p>
      </section>
      <Transition name="calm">
        <section
          v-fit-screen="0.6"
          v-if="slide && slide !== 'game'"
          :key="slide"
          class="cover"
          :data-slide="slide"
          data-testid="attract-slide"
        >
          <template v-if="slide === 'studio'">
            <img v-if="exhibition.logo" class="logo" :src="exhibition.logo" alt="" />
            <h1>{{ name }}</h1>
            <template v-if="packages.length">
              <p class="lead">{{ t('studio.packages') }}</p>
              <ul class="packages" data-testid="attract-packages">
                <li v-for="p in packages" :key="p.id">
                  <b>{{ p.name }}</b> <span v-if="p.price">{{ p.price }}</span>
                </li>
              </ul>
            </template>
            <p class="ask">{{ t('studio.ask') }}</p>
          </template>
          <template v-else-if="slide === 'best' && best">
            <h2>{{ entry.title }}</h2>
            <p class="lead">{{ levelText(best.of.level) }}</p>
            <div class="boards">
              <div v-for="span in ['day', 'week'] as const" :key="span" :data-span="span">
                <h3>{{ t(span === 'day' ? 'studio.bestToday' : 'studio.bestWeek') }}</h3>
                <ol v-if="best[span].length">
                  <li v-for="(r, i) in best[span]" :key="i">
                    <i>{{ i + 1 }}</i> <span>{{ rowName(r) }}</span> <b>{{ r.score }}</b>
                  </li>
                </ol>
                <p v-else>{{ t('studio.nobodyYet') }}</p>
              </div>
            </div>
          </template>
          <template v-else-if="slide === 'today'">
            <h2>{{ entry.title }}</h2>
            <p class="lead">{{ g('studioToday') }}</p>
            <p class="ask" data-testid="attract-challenge">{{ challenge }}</p>
          </template>
          <template v-else-if="slide === 'how'">
            <h2>{{ t('studio.how') }}</h2>
            <ul class="pictures">
              <li v-for="(key, i) in HOW" :key="key">
                <svg viewBox="0 0 120 120" aria-hidden="true">
                  <circle cx="60" cy="26" r="11" />
                  <path
                    v-if="i === 0"
                    d="M60 42v34M60 76l-12 30M60 76l12 30M60 50l-18 20M60 50l18 20"
                  />
                  <path
                    v-else-if="i === 1"
                    d="M60 42v34M60 76l-12 30M60 76l12 30M60 50l-18 20M60 50l16-16 3-26"
                  />
                  <path
                    v-else
                    d="M60 42l-4 32M56 74l-22 22M56 74l20 14-4 20M59 50l-26 2M59 50l26-10"
                  />
                  <path v-if="i === 0" class="thin" d="M30 112h60" />
                </svg>
                <span>{{ t(key) }}</span>
              </li>
            </ul>
          </template>
          <template v-else>
            <h2>{{ t('studio.safe') }}</h2>
            <ol class="safe">
              <li v-for="rule in SAFE_PLAY" :key="rule.en">{{ inWords(rule) }}</li>
            </ol>
            <p class="lead">{{ inWords(SPECTATORS) }}</p>
          </template>
        </section>
      </Transition>
    </template>

    <Transition name="calm">
      <section
        v-fit-screen="0.6"
        v-if="panel === 'welcome'"
        key="welcome"
        class="cover welcome"
        data-testid="studio-welcome"
      >
        <StudioFeast v-if="v.greeting" :calm="calm" />
        <h1>{{ welcome }}</h1>
        <p v-if="v.greeting" class="greeting" data-testid="studio-greeting">{{ v.greeting }}</p>
        <p class="lead">{{ yourTime }}</p>
        <ol class="safe small">
          <li v-for="rule in SAFE_PLAY" :key="rule.en">{{ inWords(rule) }}</li>
          <li data-testid="studio-privacy">{{ inWords(PRIVACY) }}</li>
        </ol>
        <div data-row>
          <button type="button" data-primary data-testid="studio-begin" @click="studio.begin()">
            {{ t('menu.goOn') }}
          </button>
        </div>
      </section>

      <section
        v-fit-screen="0.6"
        v-else-if="panel === 'choose'"
        key="choose"
        class="cover choose"
        data-testid="studio-choose"
      >
        <h2>{{ t('studio.choose') }}</h2>
        <p v-if="studio.cards.value.length" class="lead">
          {{ t(keyboard ? 'studio.chooseKeys' : 'studio.chooseHand') }}
        </p>
        <p v-else class="lead" data-testid="studio-no-games">{{ t('studio.noGames') }}</p>
        <div
          ref="cardsBox"
          class="cards"
          data-row
          :style="{ '--n': Math.min(4, studio.cards.value.length) }"
          :data-many="studio.cards.value.length > 4"
        >
          <button
            v-for="(g, i) in studio.cards.value"
            :key="g.id"
            type="button"
            class="card"
            :class="{ bright: i === v.card }"
            :data-primary="i === v.card ? '' : undefined"
            :data-row-here="i === v.card ? '' : undefined"
            :data-testid="`choose-${g.id}`"
            @focus="onCard(i)"
            @pointerenter="onCard(i)"
            @click="studio.choose(g.id)"
          >
            <img v-if="g.coverSmall ?? g.cover" :src="g.coverSmall ?? g.cover" alt="" />
            <strong>{{ g.title }}</strong>
            <span
              class="take"
              :style="{ transform: `scaleX(${i === v.card ? v.hold : 0})` }"
            ></span>
          </button>
        </div>
        <div class="comfort" data-row data-testid="studio-comfort">
          <span>{{ t('studio.comfort') }}</span>
          <button
            v-for="c in COMFORTS"
            :key="c"
            type="button"
            :aria-pressed="comfort[c]"
            :data-testid="`comfort-${c}`"
            @click="changeComfort({ [c]: !comfort[c] })"
          >
            {{ t(`studio.${c}`) }}
          </button>
        </div>
      </section>

      <section
        v-fit-screen="0.6"
        v-else-if="panel === 'done'"
        key="done"
        class="cover"
        data-testid="studio-done"
      >
        <StudioFeast :calm="calm" :quiet="!v.greeting" />
        <h1>{{ thanks }}</h1>
        <p v-if="v.greeting" class="greeting">{{ v.greeting }}</p>
        <template v-if="v.moments.length">
          <p class="lead">{{ t('studio.moments') }}</p>
          <ul class="moments" data-testid="studio-moments">
            <li v-for="m in v.moments" :key="m.game" :data-game="m.game">
              <span>{{ titleOf(m.game) }}</span>
              <b>{{ m.score > 0 ? m.score : t('studio.played') }}</b>
              <small v-if="placeText(m)">{{ placeText(m) }}</small>
            </li>
          </ul>
        </template>
        <p v-if="v.canGoOn" class="more" data-testid="studio-more">{{ t('studio.more') }}</p>
      </section>

      <section
        v-fit-screen="0.6"
        v-else-if="panel === 'paused'"
        key="paused"
        class="cover stopped"
        role="alertdialog"
        :aria-label="t('studio.paused')"
        data-testid="studio-paused"
        data-remote-only
      >
        <h1>{{ t('studio.paused') }}</h1>
        <p class="lead">{{ t('studio.pausedNote') }}</p>
        <div data-row>
          <button
            v-if="v.ownPause"
            type="button"
            data-primary
            data-testid="studio-go-on"
            @click="studio.resume()"
          >
            {{ t('menu.goOn') }}
          </button>
          <p v-else class="lead">{{ t('studio.staffGoesOn') }}</p>
          <RouterLink class="staff" :to="staffDoor" data-testid="studio-staff">{{
            t('studio.desk')
          }}</RouterLink>
        </div>
      </section>

      <section
        v-fit-screen="0.6"
        v-else-if="panel === 'emergency'"
        key="emergency"
        class="cover stopped"
        role="alertdialog"
        :aria-label="t('studio.stop')"
        data-testid="studio-emergency"
        data-remote-only
      >
        <h1>{{ t('studio.stop') }}</h1>
        <p class="lead">{{ t('studio.stopNote') }}</p>
        <div data-row>
          <RouterLink class="staff" :to="staffDoor" data-primary data-testid="studio-staff">{{
            t('studio.stopStaff')
          }}</RouterLink>
        </div>
      </section>
    </Transition>

    <!-- Under a result: another game, for the remote, a finger and the mouse. -->
    <div
      v-if="
        !panel &&
        v.stage === 'play' &&
        phase === 'finished' &&
        !v.closing &&
        studio.cards.value.length > 1
      "
      class="other"
    >
      <button type="button" data-testid="studio-other" @click="studio.otherGame()">
        {{ t('studio.other') }}
      </button>
    </div>

    <aside v-if="!walkUp" class="strip" data-testid="show-strip" :data-mode="v.stage">
      <div class="who">
        <img v-if="exhibition.logo" :src="exhibition.logo" alt="" />
        <span class="studio-name" data-testid="studio-name">{{ name }}</span>
        <strong v-if="inSession && v.alias" data-testid="studio-alias">{{ v.alias }}</strong>
      </div>
      <p class="say" role="status" data-testid="show-say">{{ say }}</p>
      <p
        v-if="inSession && v.stage !== 'done'"
        class="time"
        :data-level="sign?.level ?? 'calm'"
        data-testid="time-left"
      >
        <small>{{ still ? t('studio.still') : sign ? t('studio.left') : '' }}</small>
        <b>{{ sign ? sign.text : t('studio.noEnd') }}</b>
      </p>
      <p v-else-if="best?.day.length" class="time" data-testid="show-best">
        <small>{{ t('studio.bestToday') }}</small>
        <b>{{ best.day[0]!.score }}</b>
      </p>
      <span v-else></span>
    </aside>
  </div>
</template>

<style scoped src="./studio.css"></style>
