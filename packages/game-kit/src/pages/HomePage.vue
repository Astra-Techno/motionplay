<script setup lang="ts">
/**
 * The launcher: the chosen game fills the screen, all games on shelves by category below. Made for
 * a TV remote first (arrows and OK), and for touch and a mouse.
 */
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useAppInfo } from '../game/registry';
import { recentGames } from '../game/recent';
import { shelvesOf } from '../game/shelves';
import type { GameEntry } from '../game/types';
import { vFitScreen } from '../composables/fitScreen';
import { useCameraState } from '../composables/useCameraState';
import { useRemoteRows } from '../composables/useRemoteRows';
import { useTvRemoteKeys } from '../composables/useTvRemoteKeys';
import { EXIT_CONFIRM_WORDS, exitTvApp } from '../input/tvRemote';
import { gameRoute, keyboardOffered, setupRoute } from '../input/cameraSource';
import { isNativeApp } from '../input/nativeApp';
import { accountsShown, lookForAccounts } from '../account/door';
import { exhibition } from '../exhibition/store';
import { askUpdate, useUpdate } from '../update/store';
import { updateNotice } from '../update/words';
// A picture, not the drawing: lighter for the graphics of phones and TVs.
import logo from '../../assets/brand/logo.webp';

/** Loaded only where there are accounts. */
const HomeAccount = defineAsyncComponent(() => import('../account/HomeAccount.vue'));

const { title, tagline, games } = useAppInfo();
const shelves = shelvesOf(games);
const inOrder = shelves.flatMap((s) => s.games);
const { words: camera, quick } = useCameraState();
/** The app has one camera and no keyboard: nothing to choose. */
const otherControls = !isNativeApp();
const withKeyboard = keyboardOffered();

/** The game looked at last stays chosen when coming back from a game. */
const LAST_KEY = 'motionplay.menuGame.v1';
function readLast(): string | null {
  try {
    return sessionStorage.getItem(LAST_KEY);
  } catch {
    return null; // storage blocked
  }
}
const recent = recentGames()
  .map((id) => games.find((g) => g.id === id))
  .filter((g): g is GameEntry => !!g)
  .slice(0, 3);
const start =
  [readLast(), recent[0]?.id, games.find((g) => g.featured)?.id, inOrder[0]?.id].find((id) =>
    games.some((g) => g.id === id),
  ) ?? '';
const chosenId = ref(start);
const chosen = computed(() => games.find((g) => g.id === chosenId.value));
const inTamil = computed(() =>
  navigator.language.startsWith('ta') ? chosen.value?.descriptionTa : undefined,
);

/** The big picture follows once the focus rests: a TV should not decode every one on the way. */
const REST_MS = 140;
const shownId = ref(start);
const before = ref('');
let rest: ReturnType<typeof setTimeout> | null = null;
/** Only the picture shown and the one it fades from are kept: each takes 8 MB on a TV. */
const pictures = computed(() =>
  games.filter((g) => g.cover && (g.id === shownId.value || g.id === before.value)),
);

function choose(id: string): void {
  if (chosenId.value === id) return;
  chosenId.value = id;
  try {
    sessionStorage.setItem(LAST_KEY, id);
  } catch {
    /* remembering is optional */
  }
  if (rest) clearTimeout(rest);
  rest = setTimeout(() => {
    before.value = shownId.value;
    shownId.value = id;
  }, REST_MS);
}

/** Straight into the game when its camera is known; else the camera is chosen first. */
const quickRoute = (g: GameEntry): string =>
  g.titleMenu ? `/play/${g.id}` : quick.value ? gameRoute(g.id, quick.value) : setupRoute(g.id);

/** Never in exhibition mode: visitors stand before this screen. */
const update = useUpdate();
const newVersion = computed(() => (exhibition.on ? null : updateNotice(update.value)));

const root = ref<HTMLElement | null>(null);
const remote = useRemoteRows(root, { active: () => true, enterPresses: () => true });

/** Back at the root screen asks before leaving (Samsung Return policy). */
const exitAsk = ref(false);
const exitWords = EXIT_CONFIRM_WORDS[navigator.language.startsWith('ta') ? 'ta' : 'en'];
useTvRemoteKeys({
  isAtRoot: () => true,
  onBack: () => {
    if (!exitAsk.value) return false;
    exitAsk.value = false;
    remote.focusPrimary();
    return true;
  },
  onExitRequest: () => {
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
  if (!exhibition.on) askUpdate('look');
  void lookForAccounts();
});
onBeforeUnmount(() => {
  if (rest) clearTimeout(rest);
});
</script>

<template>
  <main ref="root" v-fit-screen class="home menu-page" data-testid="home">
    <div class="covers" data-fit-ignore aria-hidden="true">
      <img
        v-for="g in pictures"
        :key="g.id"
        class="menu-backdrop cover"
        :class="{ shown: g.id === shownId }"
        :src="g.cover"
        alt=""
      />
    </div>
    <div class="menu-shade" aria-hidden="true" data-fit-ignore></div>

    <header class="top" data-row>
      <h1 class="brand" data-testid="home-title">
        <img :src="logo" :alt="title" width="191" height="34" />
      </h1>
      <p class="tagline">{{ tagline }}</p>
      <RouterLink
        class="chip camera"
        :data-mark="camera.mark"
        to="/settings#camera"
        data-testid="camera-state"
      >
        <i aria-hidden="true"></i>{{ camera.text }}
      </RouterLink>
      <RouterLink
        class="chip"
        :class="{ on: exhibition.on }"
        to="/exhibition"
        data-testid="exhibition-link"
      >
        {{ exhibition.on ? 'Exhibition is on' : 'Exhibition' }}
      </RouterLink>
      <RouterLink
        class="chip"
        to="/settings"
        data-testid="settings-link"
        :data-row-here="newVersion ? undefined : ''"
      >
        Settings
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
      <HomeAccount v-if="accountsShown" :game="chosenId" :title="chosen?.title ?? ''" />
    </header>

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
          Play
        </RouterLink>
        <RouterLink
          v-if="quick && otherControls"
          class="chip other"
          :to="setupRoute(chosen.id, true)"
          data-testid="other-camera"
        >
          {{ withKeyboard ? 'Camera or keyboard' : 'Change camera' }}
        </RouterLink>
        <div v-if="recent.length" class="recents">
          <span class="recent-label" aria-hidden="true">Played last</span>
          <RouterLink
            v-for="g in recent"
            :key="g.id"
            class="recent"
            :to="quickRoute(g)"
            :aria-label="`Play ${g.title} again`"
            :data-testid="`recent-${g.id}`"
            @click="choose(g.id)"
          >
            <img :src="g.coverSmall ?? g.cover" alt="" width="640" height="360" />
          </RouterLink>
        </div>
      </div>
    </section>

    <nav class="shelves" aria-label="Games" data-row>
      <section
        v-for="s in shelves"
        :key="s.id"
        class="shelf"
        :style="{ '--n': s.games.length }"
        :data-testid="`shelf-${s.id}`"
      >
        <h3>{{ s.label }}</h3>
        <div class="games">
          <RouterLink
            v-for="g in s.games"
            :key="g.id"
            class="game"
            :class="{ picked: g.id === chosenId }"
            :to="quickRoute(g)"
            :data-testid="`game-${g.id}`"
            :data-row-here="g.id === chosenId ? '' : undefined"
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
            />
            <strong>{{ g.title }}</strong>
          </RouterLink>
        </div>
      </section>
    </nav>
    <p class="privacy" data-testid="privacy-note">Camera stays on this device</p>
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

<style scoped>
.home {
  --pad: max(4.6vw, env(safe-area-inset-left), env(safe-area-inset-right));
  display: grid;
  grid-template-rows: auto 1fr auto auto;
  gap: clamp(0.6rem, 1.8vh, 1.5rem);
  height: 100%;
  overflow: hidden;
  padding: max(clamp(1rem, 3.6vh, 2.8rem), env(safe-area-inset-top)) var(--pad)
    calc(max(clamp(0.6rem, 2vh, 1.6rem), env(safe-area-inset-bottom)) + var(--app-buttons, 0px));
  font-family: var(--text);
  background: #0a0d20;
}
/* Clips the slightly enlarged covers, which would otherwise count as spilling and shrink the menu. */
.covers {
  position: absolute;
  inset: 0;
  z-index: -2;
  overflow: hidden;
}
/* Only opacity and transform move, which a TV's chip does without painting again. */
.cover {
  opacity: 0;
  view-transition-name: none;
  transition: opacity 0.45s ease;
}
.cover.shown {
  opacity: 1;
  animation: drift 14s ease-out both;
  view-transition-name: menu-backdrop;
}
@keyframes drift {
  from {
    transform: scale(1.07) translateX(-1%);
  }
}

.top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.7rem;
}
.brand {
  margin: 0;
  font: 800 clamp(1.5rem, 2.5vw, 2.8rem) / 1.1 var(--display);
  letter-spacing: -0.01em;
}
/* The logo with the name, a little higher than the letters it took the place of. */
.brand img {
  display: block;
  width: auto;
  height: 1.3em;
}
.tagline {
  margin: 0 auto 0 0.6rem;
  font-size: clamp(0.95rem, 1.3vw, 1.6rem);
  opacity: 0.85;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.5em;
  padding: 0.4em 1em 0.35em;
  font-size: clamp(0.9rem, 1.2vw, 1.5rem);
  font-weight: 700;
  color: var(--ink);
  text-decoration: none;
  white-space: nowrap;
  background: rgb(8 6 32 / 0.62);
  border-radius: 999px;
  outline: 3px solid transparent;
  outline-offset: 3px;
}
.chip.on {
  color: #1c0b3d;
  background: #ffd23f;
}
.camera i {
  width: 0.62em;
  height: 0.62em;
  border-radius: 50%;
  background: #9aa3c7;
}
.camera[data-mark='ready'] i {
  background: #3ddc84;
}
.camera[data-mark='needed'] i {
  background: #ff9d3c;
}

.chosen {
  align-self: center;
  min-width: 0;
}
.chosen h2 {
  max-width: 62vw;
  margin: 0;
  font: 800 clamp(2.6rem, 6.8vw, 9.4rem) / 0.95 var(--display);
  letter-spacing: -0.025em;
  text-wrap: balance;
  text-shadow: 0 0.06em 0.3em rgb(8 6 32 / 0.6);
}
.chosen p {
  max-width: 48vw;
  margin: 0.9rem 0 1.4rem;
  font-size: clamp(1.1rem, 1.85vw, 2.5rem);
  line-height: 1.35;
  text-wrap: pretty;
  text-shadow: 0 0.05em 0.4em rgb(8 6 32 / 0.8);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.8rem 1rem;
}
.play {
  display: inline-flex;
  align-items: center;
  gap: 0.45em;
  padding: 0.5em 1.5em 0.45em 1.2em;
  font: 800 clamp(1.4rem, 2.2vw, 2.9rem) / 1.2 var(--display);
  color: #1c0b3d;
  text-decoration: none;
  background: #ffd23f;
  border-radius: 999px;
  outline: 4px solid transparent;
  outline-offset: 5px;
  transition: transform 0.14s ease;
}
.play svg {
  width: 1em;
  fill: currentcolor;
}
.play:hover,
.play:focus-visible {
  transform: scale(1.05);
}
.play:active {
  transform: scale(0.97);
}
.recents {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-left: 1rem;
}
.recent-label {
  font-size: clamp(0.85rem, 1.1vw, 1.4rem);
  opacity: 0.85;
}
.recent {
  flex: none;
  width: clamp(4.4rem, 6.4vw, 8.5rem);
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 0.6rem;
  outline: 3px solid transparent;
  outline-offset: 3px;
  transition: transform 0.14s ease;
}
.recent img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.recent:focus-visible {
  transform: scale(1.12);
}

.shelves {
  display: flex;
  gap: clamp(1rem, 2.2vw, 2.6rem);
}
.shelf {
  flex: var(--n) 1 0;
  min-width: 0;
}
.shelf h3 {
  margin: 0 0 0.5rem;
  font-size: clamp(0.95rem, 1.25vw, 1.6rem);
  font-weight: 700;
}
.games {
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  gap: clamp(0.7rem, 1.2vw, 1.5rem);
}
.game {
  position: relative;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  color: var(--ink);
  text-decoration: none;
  background: #26306b;
  border-radius: 1rem;
  outline: 4px solid transparent;
  outline-offset: 3px;
  transition: transform 0.18s ease;
}
.game img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.game strong {
  position: absolute;
  inset: auto 0 0;
  padding: 1.8rem 0.9rem 0.5rem;
  font-size: clamp(1rem, 1.5vw, 1.9rem);
  font-weight: 700;
  line-height: 1.1;
  background: linear-gradient(transparent, rgb(8 6 32 / 0.88));
}
.game.picked {
  outline-color: rgb(255 210 63 / 0.75);
}
.game:focus-visible {
  transform: scale(1.045);
}
.chip:focus-visible,
.play:focus-visible,
.recent:focus-visible,
.game:focus-visible {
  outline-color: #fff;
}
.privacy {
  font-size: clamp(0.8rem, 1vw, 1.2rem);
  opacity: 0.85;
}
.rise {
  animation: rise 0.28s ease-out backwards;
}
.late {
  animation-delay: 0.05s;
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(0.8rem);
  }
}

/* Upright: Gaming's three cards, then the other shelves side by side. */
@media (orientation: portrait) {
  .cover {
    object-position: 78% 50%; /* the hero, not the empty side */
  }
  .chosen {
    align-self: end;
  }
  .chosen h2,
  .chosen p {
    max-width: none;
  }
  .shelves {
    flex-wrap: wrap;
  }
  .shelf {
    flex: 1 1 40%;
  }
  .shelf:first-child {
    flex-basis: 100%;
  }
}
@media (orientation: portrait) and (max-width: 32rem) {
  .home {
    gap: 0.7rem;
  }
  .tagline {
    display: none;
  }
  .brand {
    flex: 1 0 100%;
  }
  .chosen h2 {
    font-size: min(12vw, 7vh);
  }
  .chosen p {
    margin: 0.5rem 0 0.8rem;
    font-size: min(4.6vw, 2.4vh);
  }
  .recents {
    gap: 0.7rem;
    margin-left: 0;
  }
  .shelves {
    gap: 0.7rem;
  }
  .shelf h3 {
    margin-bottom: 0.3rem;
  }
  .games {
    gap: 0.5rem;
  }
  .game {
    border-radius: 0.7rem;
  }
  .game strong {
    padding: 1rem 0.45rem 0.3rem;
    font-size: 0.85rem;
  }
}
/* A phone on its side: the games move beside the chosen game, and everything gets smaller. */
@media (orientation: landscape) and (max-height: 32rem) {
  .home {
    grid-template:
      'top top' auto
      'chosen shelves' 1fr
      'privacy privacy' auto / minmax(0, 1fr) auto;
    gap: 0.3rem 1.2rem;
    padding-block: max(0.6rem, env(safe-area-inset-top))
      calc(max(0.75rem, env(safe-area-inset-bottom)) + var(--app-buttons, 0px));
  }
  .top {
    grid-area: top;
  }
  .brand {
    font-size: 1.35rem;
  }
  .chip {
    font-size: 0.82rem;
  }
  .tagline {
    font-size: 0.85rem;
  }
  .chosen {
    grid-area: chosen;
    align-self: end;
  }
  .chosen h2 {
    max-width: none;
    font-size: min(14vh, 6.4vw);
  }
  .chosen p {
    max-width: 30rem;
    margin: 0.4rem 0 0.7rem;
    font-size: min(4.6vh, 1.1rem);
  }
  .actions {
    gap: 0.5rem 0.7rem;
  }
  .play {
    font-size: min(6.6vh, 1.4rem);
  }
  .recents {
    gap: 0.7rem;
    margin-left: 0;
  }
  .recent {
    width: 3.8rem;
  }
  .shelves {
    display: grid;
    grid-area: shelves;
    grid-template-columns: repeat(3, min(14.5vw, 20vh * 16 / 9));
    gap: 0.5rem 0.6rem;
    align-items: end;
    align-self: end;
  }
  .shelf:first-child {
    grid-column: 1 / -1;
  }
  .shelf:first-child .games {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .shelf h3 {
    margin: 0 0 0.15rem;
    font-size: 0.75rem;
  }
  .games {
    gap: 0.5rem 0.6rem;
  }
  .game {
    border-radius: 0.7rem;
  }
  .game strong {
    padding: 0.9rem 0.5rem 0.25rem;
    font-size: 0.85rem;
  }
  .privacy {
    grid-area: privacy;
    margin: 0;
    font-size: 0.72rem;
  }
}
/* Very short: no room for the label beside the name. */
@media (orientation: landscape) and (max-height: 23rem) {
  .tagline {
    visibility: hidden;
  }
}
@media (prefers-reduced-motion: reduce) {
  .cover,
  .game,
  .recent,
  .play {
    transition: none;
  }
  .cover.shown,
  .rise {
    animation: none;
  }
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
