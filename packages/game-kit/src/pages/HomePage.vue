<script setup lang="ts">
/** The menu: the chosen game fills the screen, all games in a row below. Arrow keys work too. */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useAppInfo } from '../game/registry';
import { vFitScreen } from '../composables/fitScreen';
import { setupRoute } from '../input/cameraSource';
import {
  GRAPHICS_MODES,
  loadGraphicsMode,
  resolveGraphics,
  saveGraphicsMode,
  type GraphicsMode,
} from '../stage/graphics';

const { title, tagline, games } = useAppInfo();

/** The game looked at last stays chosen when coming back from a game. */
const LAST_KEY = 'motionplay.menuGame.v1';
function readLast(): string | null {
  try {
    return sessionStorage.getItem(LAST_KEY);
  } catch {
    return null; // storage blocked
  }
}
const last = readLast();
const start =
  games.find((g) => g.id === last)?.id ?? (games.find((g) => g.featured) ?? games[0])?.id ?? '';
const chosenId = ref(start);
const chosen = computed(() => games.find((g) => g.id === chosenId.value));

function choose(id: string): void {
  chosenId.value = id;
  try {
    sessionStorage.setItem(LAST_KEY, id);
  } catch {
    /* remembering is optional */
  }
}

/** Graphics setting, remembered on this device; games read it when they start. */
const graphicsMode = ref<GraphicsMode>(loadGraphicsMode());
const tvDetected = resolveGraphics('auto', navigator.userAgent).tvDetected;
const GRAPHICS_LABEL: Record<GraphicsMode, string> = {
  auto: 'Auto',
  tv: 'TV (smooth)',
  full: 'Full detail',
};
const graphicsNote = computed(() => {
  switch (graphicsMode.value) {
    case 'tv':
      return 'Fewer effects and a lower resolution, so the game stays smooth on a TV.';
    case 'full':
      return 'Every effect, all the time. It can stutter on a TV.';
    default:
      return tvDetected
        ? 'This looks like a TV, so games start with the smooth TV look.'
        : 'Full detail, and lighter by itself if a game slows down.';
  }
});
function pickGraphics(mode: GraphicsMode): void {
  graphicsMode.value = mode;
  saveGraphicsMode(mode);
}
const graphicsGroup = ref<HTMLElement | null>(null);
/** Remote: left and right move between the options, down goes to Play. */
function onGraphicsKey(e: KeyboardEvent): void {
  const buttons = [...(graphicsGroup.value?.querySelectorAll<HTMLElement>('button') ?? [])];
  const at = buttons.indexOf(document.activeElement as HTMLElement);
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    document.querySelector<HTMLElement>('[data-testid="play-button"]')?.focus();
    return;
  }
  const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  const next = buttons[at + step];
  if (!step || at < 0 || !next) return;
  e.preventDefault();
  next.focus();
}
/** Remote: up from Play reaches the graphics setting. */
function onPlayKey(e: KeyboardEvent): void {
  if (e.key !== 'ArrowUp') return;
  e.preventDefault();
  graphicsGroup.value?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
}

const row = ref<HTMLElement | null>(null);
/** Left and right walk along the games, also when nothing has the focus yet (TV remote). */
function onKey(e: KeyboardEvent): void {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!step) return;
  const cards = [...(row.value?.querySelectorAll<HTMLElement>('a') ?? [])];
  const focused = cards.indexOf(document.activeElement as HTMLElement);
  if (focused < 0 && document.activeElement !== document.body) return;
  const from = focused < 0 ? games.findIndex((g) => g.id === chosenId.value) : focused;
  const next = cards[from + step];
  if (!next) return;
  e.preventDefault();
  next.focus();
  next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <main v-fit-screen class="home menu-page" data-testid="home">
    <div class="covers" data-fit-ignore>
      <template v-for="g in games" :key="g.id">
        <img
          v-if="g.cover"
          class="menu-backdrop cover"
          :class="{ shown: g.id === chosenId }"
          :src="g.cover"
          alt=""
          :fetchpriority="g.id === start ? 'high' : 'low'"
        />
      </template>
    </div>
    <div class="menu-shade" aria-hidden="true" data-fit-ignore></div>

    <header class="top">
      <h1 class="brand" data-testid="home-title">{{ title }}</h1>
      <p class="tagline">{{ tagline }}</p>
      <div class="graphics" data-testid="graphics-setting">
        <div
          ref="graphicsGroup"
          class="graphics-options"
          role="group"
          aria-label="Graphics"
          aria-describedby="graphics-note"
          @keydown="onGraphicsKey"
        >
          <span class="graphics-label" aria-hidden="true">Graphics</span>
          <button
            v-for="m in GRAPHICS_MODES"
            :key="m"
            type="button"
            :aria-pressed="graphicsMode === m"
            :data-testid="`graphics-${m}`"
            @click="pickGraphics(m)"
          >
            {{ GRAPHICS_LABEL[m] }}
          </button>
        </div>
        <p id="graphics-note" class="graphics-note" data-testid="graphics-note">
          {{ graphicsNote }}
        </p>
      </div>
    </header>

    <section v-if="chosen" class="chosen" aria-live="polite" data-testid="chosen-game">
      <h2 :key="chosen.id" class="rise">{{ chosen.title }}</h2>
      <p :key="`${chosen.id}-text`" class="rise late">{{ chosen.description }}</p>
      <RouterLink
        class="play"
        :to="chosen.titleMenu ? '/play/' + chosen.id : setupRoute(chosen.id)"
        data-testid="play-button"
        @keydown="onPlayKey"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg>
        Play
      </RouterLink>
    </section>

    <nav ref="row" class="games" aria-label="Games">
      <RouterLink
        v-for="g in games"
        :key="g.id"
        class="game"
        :class="{ chosen: g.id === chosenId }"
        :to="g.titleMenu ? '/play/' + g.id : setupRoute(g.id)"
        :data-testid="`game-${g.id}`"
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
    </nav>
    <p class="privacy" data-testid="privacy-note">Camera stays on this device</p>
  </main>
</template>

<style scoped>
.home {
  display: grid;
  grid-template-rows: auto 1fr auto auto;
  gap: clamp(0.8rem, 2vh, 1.6rem);
  height: 100%;
  overflow: hidden;
  padding: max(clamp(1.2rem, 4vh, 3rem), env(safe-area-inset-top))
    max(5vw, env(safe-area-inset-right))
    max(clamp(0.8rem, 2.5vh, 2rem), env(safe-area-inset-bottom)) max(5vw, env(safe-area-inset-left));
  background: linear-gradient(120deg, #2a1466, #0a0d20 60%, #7a2a7a);
}
/* Clips the slightly enlarged covers, which would otherwise count as spilling and shrink the menu. */
.covers {
  position: absolute;
  inset: 0;
  z-index: -2;
  overflow: hidden;
}
.cover {
  opacity: 0;
  transform: scale(1.06);
  view-transition-name: none;
  transition:
    opacity 0.5s ease,
    transform 6s ease-out;
}
.cover.shown {
  opacity: 1;
  transform: none;
  view-transition-name: menu-backdrop;
}
.top {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.3rem 1.4rem;
}
.brand {
  margin: 0;
  font-size: clamp(1.5rem, 2.6vw, 2.6rem);
  font-weight: 900;
  color: var(--cyan);
}
.tagline {
  margin: 0;
  font-size: clamp(1rem, 1.4vw, 1.8rem);
}
.graphics {
  margin-left: auto;
  text-align: right;
}
.graphics-options {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.4rem;
}
.graphics-label {
  margin-right: 0.3rem;
  font-size: clamp(0.95rem, 1.2vw, 1.5rem);
  opacity: 0.85;
}
.graphics button {
  padding: 0.3em 0.9em;
  font: inherit;
  font-size: clamp(0.95rem, 1.2vw, 1.5rem);
  font-weight: 700;
  color: var(--ink);
  cursor: pointer;
  background: rgb(8 6 32 / 0.55);
  border: 2px solid rgb(255 255 255 / 0.35);
  border-radius: 999px;
}
.graphics button[aria-pressed='true'] {
  color: #1c0b3d;
  background: var(--cyan);
  border-color: var(--cyan);
}
.graphics button:focus-visible {
  outline: 4px solid #fff;
  outline-offset: 3px;
}
.graphics-note {
  max-width: 28rem;
  margin: 0.4rem 0 0 auto;
  font-size: clamp(0.85rem, 1vw, 1.25rem);
  opacity: 0.85;
}
.chosen {
  align-self: center;
  max-width: 50vw;
}
.chosen h2 {
  margin: 0;
  font-size: clamp(3rem, 8vw, 11rem);
  font-weight: 900;
  line-height: 0.95;
  letter-spacing: -0.02em;
  text-wrap: balance;
  text-shadow: 0 0.06em 0.3em rgb(8 6 32 / 0.6);
}
.chosen p {
  margin: 1.2rem 0 1.8rem;
  font-size: clamp(1.2rem, 2vw, 2.8rem);
  line-height: 1.35;
  text-wrap: pretty;
}
.play {
  display: inline-flex;
  align-items: center;
  gap: 0.5em;
  padding: 0.55em 1.5em 0.55em 1.2em;
  font-size: clamp(1.5rem, 2.4vw, 3rem);
  font-weight: 900;
  color: #1c0b3d;
  text-decoration: none;
  background: #ffd23f;
  border-radius: 999px;
  box-shadow: 0 0.22em 0 #d98a00;
  transition:
    transform 0.12s ease,
    box-shadow 0.12s ease;
}
.play svg {
  width: 1.1em;
  fill: currentcolor;
}
.play:hover {
  transform: translateY(-0.08em);
  box-shadow: 0 0.3em 0 #d98a00;
}
.play:active {
  transform: translateY(0.18em);
  box-shadow: 0 0.04em 0 #d98a00;
}
.play:focus-visible {
  outline: 4px solid #fff;
  outline-offset: 6px;
}
.games {
  display: flex;
  gap: clamp(0.8rem, 1.6vw, 1.8rem);
  /* Room for the raised card and its ring. */
  margin: 0 -5vw;
  padding: 0.9rem 5vw 0.6rem;
  overflow-x: auto;
  scrollbar-width: none;
}
.game {
  position: relative;
  /* Cards share the row, so one more game makes them a little smaller, never cut off. */
  flex: 0 1 clamp(11rem, 19vw, 24rem);
  min-width: 0;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  color: var(--ink);
  text-decoration: none;
  background: linear-gradient(140deg, #4a2a9a, #19648f);
  border-radius: 1.1rem;
  outline: 4px solid transparent;
  outline-offset: 3px;
  transition:
    transform 0.2s ease,
    outline-color 0.2s ease;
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
  padding: 1.8rem 1rem 0.6rem;
  font-size: clamp(1.1rem, 1.6vw, 1.7rem);
  font-weight: 800;
  background: linear-gradient(transparent, rgb(8 6 32 / 0.85));
}
.game.chosen {
  outline-color: var(--cyan);
  transform: translateY(-0.4rem);
}
.game:focus-visible {
  outline-color: #fff;
}
.privacy {
  font-size: 1rem;
  opacity: 0.85;
}
.rise {
  animation: rise 0.35s ease-out backwards;
}
.late {
  animation-delay: 0.06s;
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(1rem);
  }
}
@media (max-width: 45rem) {
  .cover {
    object-position: 78% 50%; /* the hero, not the empty side */
  }
  .chosen {
    align-self: end;
    max-width: none;
  }
}
/* A phone on its side: the game list moves beside the chosen game, and everything gets smaller. */
@media (orientation: landscape) and (max-height: 32rem) {
  .home {
    grid-template:
      'top top' auto
      'chosen games' 1fr
      'privacy privacy' auto / minmax(0, 1fr) auto;
    gap: 0.4rem 1rem;
    padding-block: max(0.7rem, env(safe-area-inset-top)) max(0.5rem, env(safe-area-inset-bottom));
  }
  .top {
    grid-area: top;
    align-items: center;
    gap: 0.2rem 1rem;
  }
  .brand {
    font-size: 1.4rem;
  }
  .tagline {
    font-size: 0.95rem;
  }
  .graphics {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }
  .graphics-label,
  .graphics button {
    font-size: 0.85rem;
  }
  .graphics-note {
    max-width: 13rem;
    margin: 0;
    font-size: 0.72rem;
    text-align: left;
  }
  .chosen {
    grid-area: chosen;
    align-self: end;
    max-width: none;
  }
  .chosen h2 {
    font-size: min(16vh, 9vw);
  }
  .chosen p {
    max-width: 34rem;
    margin: 0.4rem 0 0.8rem;
    font-size: min(5vh, 1.2rem);
  }
  .play {
    font-size: min(7.5vh, 1.6rem);
  }
  .games {
    display: grid;
    grid-area: games;
    grid-template-columns: repeat(2, min(20vw, 21vh * 16 / 9));
    gap: 0.6rem;
    align-self: end;
    margin: 0;
    padding: 0.5rem 0.4rem;
  }
  .game {
    grid-area: auto; /* the chosen card shares its class name with the chosen game's text */
  }
  .game strong {
    padding: 1rem 0.6rem 0.4rem;
    font-size: 0.95rem;
  }
  .game.chosen {
    transform: none;
  }
  .privacy {
    grid-area: privacy;
    margin: 0;
    font-size: 0.8rem;
  }
}
/* Any upright screen: three cards in a row, then the next row. */
@media (orientation: portrait) {
  .games {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
/* A small phone upright: tighter spacing so the list and Play stay on screen. */
@media (orientation: portrait) and (max-width: 30rem) {
  .home {
    gap: 0.6rem;
    padding-top: max(1rem, env(safe-area-inset-top));
  }
  .graphics {
    margin-left: 0;
    text-align: left;
  }
  .graphics-options {
    justify-content: flex-start;
  }
  .graphics-note {
    margin-left: 0;
  }
  .chosen h2 {
    font-size: min(14vw, 8vh);
  }
  .chosen p {
    margin: 0.6rem 0 1rem;
    font-size: min(5vw, 2.6vh);
  }
  .games {
    gap: 0.6rem;
  }
  .game strong {
    padding: 1rem 0.5rem 0.3rem;
    font-size: 0.9rem;
  }
}
@media (prefers-reduced-motion: reduce) {
  .cover,
  .game,
  .play {
    transition: none;
  }
  .cover {
    transform: none;
  }
  .rise {
    animation: none;
  }
}
</style>
