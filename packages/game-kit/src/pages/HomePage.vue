<script setup lang="ts">
/** The menu: the chosen game fills the screen, all games in a row below. Arrow keys work too. */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useAppInfo } from '../game/registry';
import { setupRoute } from '../input/cameraSource';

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
  <main class="home menu-page" data-testid="home">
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
    <div class="menu-shade" aria-hidden="true"></div>

    <header class="top">
      <h1 class="brand" data-testid="home-title">{{ title }}</h1>
      <p class="tagline">{{ tagline }}</p>
    </header>

    <section v-if="chosen" class="chosen" aria-live="polite" data-testid="chosen-game">
      <h2 :key="chosen.id" class="rise">{{ chosen.title }}</h2>
      <p :key="`${chosen.id}-text`" class="rise late">{{ chosen.description }}</p>
      <RouterLink
        class="play"
        :to="chosen.titleMenu ? '/play/' + chosen.id : setupRoute(chosen.id)"
        data-testid="play-button"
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
  min-height: 100%;
  padding: clamp(1.2rem, 4vh, 3rem) 5vw clamp(0.8rem, 2.5vh, 2rem);
  background: linear-gradient(120deg, #2a1466, #0a0d20 60%, #7a2a7a);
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
  flex: none;
  width: clamp(11rem, 19vw, 24rem);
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
