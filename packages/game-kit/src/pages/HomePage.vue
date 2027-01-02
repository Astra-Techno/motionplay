<script setup lang="ts">
/**
 * The launcher, made for a sofa: the chosen game fills the screen, the kinds of games stand on the
 * left and the games of one kind below, all on one page without scrolling. For a TV remote first
 * (arrows and OK), and for touch, a mouse and a hand. No game's own code is loaded here.
 */
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
  type Component,
} from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { useAppInfo } from '../game/registry';
import { recentGames } from '../game/recent';
import { shelvesOf, type AnyShelf } from '../game/shelves';
import type { GameEntry } from '../game/types';
import { vFitScreen } from '../composables/fitScreen';
import { useCameraState } from '../composables/useCameraState';
import { useRemoteRows } from '../composables/useRemoteRows';
import { useTvRemoteKeys } from '../composables/useTvRemoteKeys';
import { EXIT_CONFIRM_WORDS, exitTvApp } from '../input/tvRemote';
import { gameRoute, keyboardOffered, setupRoute } from '../input/cameraSource';
import { isNativeApp } from '../input/nativeApp';
import { accountsShown } from '../account/door';
import { talkToMoti } from '../assistant/live';
import { voiceOn } from '../assistant/settings';
import { assistantWords } from '../assistant/words';
import { commands } from '../commands';
import { returnIn } from '../exhibition/showReturn';
import { exhibition, inStudio } from '../exhibition/store';
import { chosenLanguage, inWords, language, t } from '../i18n';
import { playStyle } from '../player/style';
import { easierCount } from '../profiles/core';
import { currentPlayer, findPlayers, profiles } from '../profiles/store';
import { easierName, levelName, w } from '../profiles/words';
import { goalsHere } from '../progress/live';
import { wornColour } from '../progress/store';
import { askUpdate, useUpdate } from '../update/store';
import { updateNotice } from '../update/words';
import { desk } from '../venue/controller';
import ShelfMark from './ShelfMark.vue';
// A picture, not the drawing: lighter for the graphics of phones and TVs.
import logo from '../../assets/brand/logo.webp';
import { cameraWords, hw, shelfName } from './homeWords';
import { useOffered } from './offered';

/** Loaded only where there are accounts. */
const HomeAccount = defineAsyncComponent(() => import('../account/HomeAccount.vue'));
const AvatarPicture = defineAsyncComponent(() => import('../account/AvatarPicture.vue'));
const EasierPanel = defineAsyncComponent(() => import('../profiles/EasierPanel.vue'));
/**
 * Parts of their own: today's challenges, and the switch for playing the menu by hand. Wherever such
 * a file stands in the kit it is shown here; without it nothing is.
 */
const part = (found: Record<string, () => Promise<unknown>>): Component | null => {
  const load = Object.values(found)[0] as (() => Promise<Component>) | undefined;
  return load ? defineAsyncComponent(load) : null;
};
const HomeToday = part(import.meta.glob('../*/HomeToday.vue'));
const HandsSwitch = part(import.meta.glob('../*/HandsSwitch.vue'));

const { title, tagline, games: all } = useAppInfo();
const games = useOffered(all);
const { words: camera, quick } = useCameraState();
/** The app has one camera and no keyboard: nothing to choose. */
const otherControls = !isNativeApp();
const withKeyboard = keyboardOffered();

// What the last visitor played is not for the next one.
const recent = computed(() => (exhibition.on ? [] : recentGames()));
const shelves = computed(() =>
  shelvesOf(games.value, {
    recent: recent.value,
    challenges: HomeToday !== null && goalsHere(),
  }),
);

/** The game and the shelf looked at last stay chosen when coming back from a game. */
const LAST_KEY = 'motionplay.menuGame.v1';
const SHELF_KEY = 'motionplay.menuShelf.v1';
function read(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null; // storage blocked
  }
}
function keep(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    /* remembering is optional */
  }
}
const isOpen = (id: string | null | undefined): id is string =>
  games.value.some((g) => g.id === id);
const firstGame = (): string =>
  [
    read(LAST_KEY),
    recent.value[0],
    games.value.find((g) => g.featured)?.id,
    shelves.value[0]?.games[0]?.id,
  ].find(isOpen) ?? '';
/** The shelf of before where the game is on it, else the first one that has it. */
function shelfFor(id: string): AnyShelf {
  const last = read(SHELF_KEY);
  const has = shelves.value.filter((s) => s.games.some((g) => g.id === id));
  return (
    (has.find((s) => s.id === last) ?? has.find((s) => s.id !== 'recent') ?? has[0])?.id ?? 'quick'
  );
}
const chosenId = ref(firstGame());
const shelfId = ref<AnyShelf>(shelfFor(chosenId.value));
const chosen = computed(() => games.value.find((g) => g.id === chosenId.value));
const shelf = computed(
  () => shelves.value.find((s) => s.id === shelfId.value) ?? shelves.value[0] ?? null,
);
const inTamil = computed(() =>
  language.value === 'ta' || (chosenLanguage.value === null && navigator.language.startsWith('ta'))
    ? chosen.value?.descriptionTa
    : undefined,
);

/** The big picture follows once the focus rests: a TV should not decode every one on the way. */
const REST_MS = 140;
const shownId = ref(chosenId.value);
const before = ref('');
let rest: ReturnType<typeof setTimeout> | null = null;
/** Only the picture shown and the one it fades from are kept: each takes 8 MB on a TV. */
const pictures = computed(() =>
  games.value.filter((g) => g.cover && (g.id === shownId.value || g.id === before.value)),
);
/** Nothing moves for whoever asked for calm, on this device or for this player. */
const still = computed(
  () => playStyle.calmEffects || window.matchMedia('(prefers-reduced-motion: reduce)').matches,
);
const clip = computed(() =>
  still.value ? undefined : games.value.find((g) => g.id === shownId.value)?.clip,
);

function choose(id: string): void {
  if (chosenId.value === id) return;
  chosenId.value = id;
  keep(LAST_KEY, id);
  if (rest) clearTimeout(rest);
  rest = setTimeout(() => {
    before.value = shownId.value;
    shownId.value = id;
  }, REST_MS);
}
/** The game on the screen is always one of the shelf below it. */
function show(id: AnyShelf): void {
  shelfId.value = id;
  keep(SHELF_KEY, id);
  const on = shelf.value?.games ?? [];
  if (on[0] && !on.some((g) => g.id === chosenId.value)) choose(on[0].id);
}
// A game was closed or opened while the menu stands there.
watch(games, () => {
  if (isOpen(chosenId.value)) return;
  const id = firstGame();
  if (id) {
    choose(id);
    shelfId.value = shelfFor(id);
  } else chosenId.value = '';
});

/** Straight into the game when its camera is known; else the camera is chosen first. */
const quickRoute = (g: GameEntry): string =>
  g.titleMenu ? `/play/${g.id}` : quick.value ? gameRoute(g.id, quick.value) : setupRoute(g.id);

/** By voice or from the phone; a hall's menu is the organiser's. */
const router = useRouter();
const byWord = (to: GameEntry | undefined): boolean => {
  if (!to || exhibition.on) return false;
  void router.push(quickRoute(to));
  return true;
};
function beside(by: 1 | -1): boolean {
  const at = games.value.findIndex((g) => g.id === chosenId.value);
  const next = games.value[(at + by + games.value.length) % games.value.length];
  if (at < 0 || !next) return false;
  choose(next.id);
  shelfId.value = shelfFor(next.id);
  return true;
}
const stopCommands = commands.register({
  START_GAME: () => byWord(chosen.value),
  OPEN_GAME: ({ game }) => byWord(games.value.find((g) => g.id === game)),
  NEXT_GAME: () => beside(1),
  PREVIOUS_GAME: () => beside(-1),
  SHOW_GAMES: () => undefined,
  SHOW_INSTRUCTIONS: () =>
    chosen.value !== undefined && {
      en: chosen.value.description,
      ta: chosen.value.descriptionTa ?? chosen.value.description,
    },
});

/** A game belongs to whoever has a session from the desk: this screen leads there. */
const studioOpen = computed(inStudio);
/** What to go on with: a studio's session that runs, or at home the game played last. */
const goOn = computed(() => {
  if (studioOpen.value) {
    void desk().state.value; // the desk writes down what changes
    const s = desk().session();
    const g = games.value.find((x) => x.id === s?.games.at(-1));
    if (!s || !g) return null;
    const left = s.budgetMs === null ? null : Math.max(0, s.budgetMs - s.playedMs);
    return {
      game: g,
      text: left === null ? hw('session') : hw('minutes', Math.ceil(left / 60_000)),
    };
  }
  const g = games.value.find((x) => x.id === recent.value[0]);
  return g && g.id !== chosenId.value ? { game: g, text: hw('again') } : null;
});

/** Never in exhibition mode: visitors stand before this screen. */
const update = useUpdate();
const newVersion = computed(() => (exhibition.on ? null : updateNotice(update.value)));

/** How hard, in a few words, for whoever plays now. */
const easing = ref(false);
const hardness = computed(() => {
  const n = easierCount(playStyle);
  const one = (['seated', 'slower', 'noJump', 'noSquat'] as const).find((e) => playStyle[e]);
  return {
    level: levelName(playStyle.level),
    more: n ? (one ? easierName(one) : w('easier')) : '',
  };
});
function closeEasing(): void {
  easing.value = false;
  void nextTick(() =>
    root.value?.querySelector<HTMLElement>('[data-hardness]')?.focus({ preventScroll: true }),
  );
}

/** On an upright screen the kinds stand in lines above the games, not in a column beside them. */
const uprightNow = window.matchMedia('(orientation: portrait)');
const upright = ref(uprightNow.matches);
const turned = (): void => void (upright.value = uprightNow.matches);

/** An earned ring around the player's picture. */
const frame = computed(() => wornColour('frame') ?? undefined);

const root = ref<HTMLElement | null>(null);
const remote = useRemoteRows(root, { active: () => true, enterPresses: () => true });
/** OK on a kind of games goes on to its games. */
function enter(id: AnyShelf): void {
  show(id);
  void nextTick(() =>
    root.value
      ?.querySelector<HTMLElement>('.cards [data-row-here]')
      ?.focus({ preventScroll: true }),
  );
}
/** The 3D engine is not needed here, but always next: it comes while the menu stands still. */
let engine: ReturnType<typeof setTimeout> | undefined;

/** Back at the root screen asks before leaving (Samsung Return policy). */
const exitAsk = ref(false);
const exitWords = computed(() => EXIT_CONFIRM_WORDS[language.value]);
useTvRemoteKeys({
  isAtRoot: () => true,
  onBack: () => {
    if (!exitAsk.value) return false;
    exitAsk.value = false;
    remote.focusPrimary();
    return true;
  },
  onExitRequest: () => {
    if (exhibition.on || inStudio()) return; // visitors do not close the hall's app
    exitAsk.value = true;
    void nextTick(() => document.querySelector<HTMLElement>('[data-testid="exit-stay"]')?.focus());
  },
});
function stayInApp(): void {
  exitAsk.value = false;
  remote.focusPrimary();
}
onMounted(() => {
  remote.focusPrimary();
  engine = setTimeout(() => void import('./GamePage.vue').catch(() => undefined), 2500);
  if (!exhibition.on) askUpdate('look');
  void findPlayers();
  uprightNow.addEventListener?.('change', turned);
});
onBeforeUnmount(() => {
  stopCommands();
  if (rest) clearTimeout(rest);
  clearTimeout(engine);
  uprightNow.removeEventListener?.('change', turned);
});
</script>

<template>
  <main ref="root" v-fit-screen class="home menu-page" :class="{ still }" data-testid="home">
    <div class="covers" data-fit-ignore aria-hidden="true">
      <img
        v-for="g in pictures"
        :key="g.id"
        class="menu-backdrop cover"
        :class="{ shown: g.id === shownId }"
        :src="g.cover"
        alt=""
        decoding="async"
      />
      <video
        v-if="clip"
        :key="clip"
        class="menu-backdrop cover shown"
        :src="clip"
        muted
        loop
        autoplay
        playsinline
        data-testid="menu-clip"
      ></video>
    </div>
    <div class="menu-shade" aria-hidden="true" data-fit-ignore></div>

    <header class="top" data-row>
      <h1 class="brand" data-testid="home-title">
        <img :src="logo" :alt="title" width="191" height="34" />
      </h1>
      <p v-if="language === 'en'" class="tagline">{{ tagline }}</p>
      <div class="chips">
        <slot name="hands"><component :is="HandsSwitch" v-if="HandsSwitch" /></slot>
        <RouterLink
          v-if="!exhibition.on && !profiles.byAccount"
          class="chip who"
          to="/players"
          :aria-label="`${w('title')} ${currentPlayer.name || w('guest')}`"
          data-testid="player-chip"
        >
          <span class="face" :class="{ framed: frame }" :style="{ '--frame': frame }"
            ><AvatarPicture :avatar="currentPlayer.avatar"
          /></span>
          {{ currentPlayer.name || w('guest') }}
        </RouterLink>
        <HomeAccount v-if="accountsShown" :game="chosenId" :title="chosen?.title ?? ''" />
        <button
          v-if="voiceOn"
          type="button"
          class="chip talk"
          data-testid="talk-chip"
          @click="talkToMoti"
        >
          {{ inWords(assistantWords.talk) }}
        </button>
        <RouterLink
          class="chip camera"
          :data-mark="camera.mark"
          to="/settings#camera"
          data-testid="camera-state"
        >
          <i aria-hidden="true"></i>{{ cameraWords(camera.text) }}
        </RouterLink>
        <RouterLink
          class="chip"
          :class="{ on: exhibition.on }"
          :to="studioOpen ? '/desk' : '/exhibition'"
          data-testid="exhibition-link"
        >
          {{
            !exhibition.on
              ? hw('exhibition')
              : returnIn !== null
                ? hw('showIn', returnIn)
                : studioOpen
                  ? t('studio.homeChip')
                  : hw('exhibitionOn')
          }}
        </RouterLink>
        <RouterLink
          class="chip"
          to="/settings"
          data-testid="settings-link"
          :data-row-here="newVersion ? undefined : ''"
        >
          {{ t('menu.settings') }}
        </RouterLink>
        <RouterLink
          v-if="newVersion"
          class="chip on"
          to="/update"
          data-testid="update-link"
          data-row-here
        >
          {{ newVersion }}
        </RouterLink>
      </div>
    </header>

    <nav
      v-if="shelf"
      class="kinds"
      :aria-label="hw('kinds')"
      :data-side="upright ? undefined : 'column'"
      :data-row="upright ? '' : undefined"
    >
      <div v-for="s in shelves" :key="s.id" :data-row="upright ? undefined : ''">
        <button
          type="button"
          class="kind"
          :aria-pressed="s.id === shelf.id"
          :data-side-here="s.id === shelf.id ? '' : undefined"
          :data-row-here="s.id === shelf.id ? '' : undefined"
          :data-testid="`kind-${s.id}`"
          @focus="show(s.id)"
          @click="enter(s.id)"
        >
          <ShelfMark :id="s.id" /><span>{{ shelfName(s.id) }}</span>
        </button>
      </div>
    </nav>

    <div class="stage" :data-side="upright ? undefined : 'column'">
      <section v-if="chosen" class="chosen" data-testid="chosen-game">
        <div aria-live="polite">
          <h2 :key="chosen.id" class="rise">{{ chosen.title }}</h2>
          <p :key="`${chosen.id}-text`" class="rise late" :lang="inTamil ? 'ta' : undefined">
            {{ inTamil ?? chosen.description }}
          </p>
        </div>
        <div class="actions" data-row>
          <RouterLink
            class="play"
            :to="quickRoute(chosen)"
            data-testid="play-button"
            data-primary
            data-row-here
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg>
            {{ t('home.play') }}
          </RouterLink>
          <button
            v-if="!exhibition.on"
            type="button"
            class="chip hardness"
            data-hardness
            data-testid="hardness"
            @click="easing = true"
          >
            <small>{{ w('howHard') }}</small>
            <span
              >{{ hardness.level }}<template v-if="hardness.more"> · {{ hardness.more }}</template>
            </span>
          </button>
          <RouterLink
            v-if="quick && otherControls"
            class="chip other"
            :to="setupRoute(chosen.id, true)"
            data-testid="other-camera"
          >
            {{ t(withKeyboard ? 'home.controls' : 'menu.changeCamera') }}
          </RouterLink>
          <RouterLink
            v-if="goOn"
            class="go-on"
            :to="quickRoute(goOn.game)"
            :data-game="goOn.game.id"
            data-testid="go-on"
            @click="choose(goOn.game.id)"
          >
            <img
              :src="goOn.game.coverSmall ?? goOn.game.cover"
              alt=""
              width="640"
              height="360"
              decoding="async"
            />
            <span
              ><small>{{ goOn.text }}</small
              >{{ goOn.game.title }}</span
            >
          </RouterLink>
        </div>
      </section>
      <p v-else class="none" data-testid="no-game">{{ hw('none') }}</p>

      <section
        v-if="shelf"
        :key="shelf.id"
        class="shelf"
        :aria-label="shelfName(shelf.id)"
        :data-testid="`shelf-${shelf.id}`"
      >
        <component :is="HomeToday" v-if="shelf.id === 'challenges' && HomeToday" :games="games" />
        <nav v-else class="cards" :style="{ '--n': shelf.games.length }" data-row>
          <RouterLink
            v-for="g in shelf.games"
            :key="g.id"
            class="game"
            :class="{ picked: g.id === chosenId }"
            :to="quickRoute(g)"
            :data-testid="`game-${g.id}`"
            :data-row-here="g.id === chosenId ? '' : undefined"
            :data-side-here="g.id === chosenId ? '' : undefined"
            @focus="choose(g.id)"
            @pointerenter="choose(g.id)"
            @click="choose(g.id)"
          >
            <img
              v-if="g.coverSmall ?? g.cover"
              :src="g.coverSmall ?? g.cover"
              alt=""
              width="640"
              height="360"
              loading="lazy"
              decoding="async"
            />
            <strong>{{ g.title }}</strong>
          </RouterLink>
        </nav>
      </section>
    </div>
    <p class="privacy" data-testid="privacy-note">{{ hw('privacy') }}</p>
    <EasierPanel v-if="easing" @close="closeEasing" />
    <div v-if="exitAsk" class="exit-ask" data-remote-only role="alertdialog" aria-modal="true">
      <p>{{ exitWords.title }}</p>
      <div data-row>
        <button type="button" data-testid="exit-stay" data-primary @click="stayInApp">
          {{ exitWords.stay }}
        </button>
        <button type="button" data-testid="exit-close" @click="exitTvApp()">
          {{ exitWords.exit }}
        </button>
      </div>
    </div>
  </main>
</template>

<style scoped src="./home.css"></style>

<style scoped>
.framed {
  border-radius: 50%;
  box-shadow: 0 0 0 0.16em var(--frame);
}
.exit-ask {
  position: fixed;
  inset: 0;
  display: grid;
  place-content: center;
  gap: 1.2rem;
  text-align: center;
  background: rgb(4 6 24 / 0.82);
  z-index: 20;
}
.exit-ask p {
  margin: 0;
  font: 800 clamp(1.6rem, 3vw, 2.6rem) / 1.15 var(--display);
}
.exit-ask [data-row] {
  display: flex;
  gap: 1rem;
  justify-content: center;
}
.exit-ask button {
  padding: 0.7em 1.6em;
  font: 700 clamp(1.1rem, 1.6vw, 1.5rem) var(--text);
  color: var(--ink);
  background: rgb(8 6 32 / 0.85);
  border: 0;
  border-radius: 999px;
  outline: 3px solid transparent;
  outline-offset: 3px;
  cursor: pointer;
}
.exit-ask button:focus-visible {
  outline-color: #ffd23f;
}
</style>
