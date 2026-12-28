<script setup lang="ts">
/** The first screen: a dark room, the TV with a game on it, and in front of it a player who moves. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { site } from '../../site.config';
import { gameIds, games, type GameId } from '../games';
import { useBook, useSite } from '../site';
import DrawnPlayer from './DrawnPlayer.vue';

const emit = defineEmits<{ try: [] }>();
const { t, to } = useSite();
const book = useBook();

const now = ref<GameId>('skybound');
const clip = ref(site.clips.length ? 0 : -1);
const game = computed(() => games[now.value]);
const real = computed(() => (clip.value >= 0 ? site.clips[clip.value] : undefined));
const film = ref<HTMLVideoElement | null>(null);
const playing = ref(true);
const ready = ref(false);
const base = import.meta.env.BASE_URL;

function choose(id: GameId) {
  clip.value = -1;
  now.value = id;
}
/** After each film the next one, so that everybody sees all five. */
function next() {
  if (clip.value >= 0 && clip.value + 1 < site.clips.length) clip.value++;
  else if (clip.value >= 0) choose('skybound');
  else choose(gameIds[(gameIds.indexOf(now.value) + 1) % gameIds.length]!);
}
function toggle() {
  playing.value = !playing.value;
  const v = film.value;
  if (!v) return;
  if (playing.value) void v.play().catch(() => (playing.value = false));
  else v.pause();
}
function run() {
  const v = film.value;
  if (!v || !playing.value) return;
  v.muted = true; // the attribute alone does not count everywhere
  // Saving power or data, a phone does not play it by itself: the picture stays.
  v.play().catch(() => (playing.value = false));
}
watch([now, clip], () => (ready.value = false));
let look: IntersectionObserver | undefined;
onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) playing.value = false;
  look = new IntersectionObserver(([e]) => (e?.isIntersecting ? run() : film.value?.pause()));
  if (film.value) look.observe(film.value.parentElement!);
});
onBeforeUnmount(() => look?.disconnect());
</script>

<template>
  <section class="hero" :style="{ '--glow': `url(${game.coverSmall})` }">
    <div class="glow" aria-hidden="true"></div>
    <div class="wrap room">
      <div class="words">
        <h1>{{ t.hero.title }}</h1>
        <p class="lead">{{ t.hero.lead }}</p>
        <div class="row">
          <button class="button" type="button" data-testid="hero-try" @click="emit('try')">
            {{ t.hero.try }}
          </button>
          <button class="button quiet" type="button" @click="book()">{{ t.hero.book }}</button>
        </div>
      </div>
      <div class="scene">
        <div class="tv">
          <video
            ref="film"
            :key="real?.file ?? now"
            :src="real ? `${base}clips/${real.file}` : game.clip"
            :poster="real ? `${base}clips/${real.poster}` : game.coverSmall"
            :aria-label="real?.words ?? t.game[now].name"
            muted
            playsinline
            preload="metadata"
            @loadeddata="run"
            @playing="ready = true"
            @ended="next"
          ></video>
        </div>
        <div class="foot" aria-hidden="true"></div>
        <div class="you"><DrawnPlayer :act="real ? 'dance' : game.act" /></div>
      </div>
    </div>
    <div id="games" class="wrap pick" role="group" :aria-label="t.hero.pick">
      <button
        v-for="id in gameIds"
        :key="id"
        type="button"
        :aria-pressed="!real && id === now"
        :data-game="id"
        @click="choose(id)"
      >
        <img :src="games[id].coverSmall" alt="" width="640" height="360" />
        <span>{{ t.game[id].name }}</span>
      </button>
    </div>
    <div class="wrap about">
      <p>
        <b>{{ real?.words ?? t.game[now].line }}</b>
        <template v-if="!real"
          >{{ ' ' }}<span class="small">{{ t.game[now].turn }}.</span></template
        >
      </p>
      <div class="row">
        <RouterLink v-if="!real" class="link" :to="to('/games/' + now)">{{
          t.hero.more
        }}</RouterLink>
        <button class="link plain" type="button" @click="toggle">
          {{ playing ? t.hero.pause : t.hero.play }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding-block: clamp(84px, 9vw, 116px) clamp(36px, 5vw, 64px);
  background: linear-gradient(#0a0e1c 62%, #0d1224 62%);
}
/* The light of the TV on the walls and the floor: the game's own picture, far out of focus. */
.glow {
  position: absolute;
  inset: -10% -10% 0 20%;
  z-index: -1;
  background: var(--glow) center / cover;
  filter: blur(70px) saturate(1.5);
  opacity: 0.55;
  transition: background-image 0.8s;
  mask: radial-gradient(closest-side, #000 20%, transparent);
}
.room {
  display: grid;
  grid-template-columns: minmax(0, 6fr) minmax(0, 8fr);
  gap: clamp(20px, 3vw, 48px);
  align-items: center;
}
.words {
  display: grid;
  gap: 22px;
}
.words h1 {
  font-size: clamp(38px, 4.7vw, 66px);
}
:lang(ta) .words h1 {
  font-size: clamp(32px, 3.9vw, 54px);
}
.scene {
  position: relative;
  padding-bottom: 13%;
}
.tv {
  position: relative;
  aspect-ratio: 16 / 9;
  border: clamp(5px, 0.7vw, 9px) solid #04050a;
  border-radius: 10px;
  background: #04050a;
  box-shadow:
    0 0 0 1px #2a3150,
    0 34px 60px rgb(0 0 0 / 55%);
}
.tv video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 3px;
}
.foot {
  position: absolute;
  bottom: 5%;
  left: 50%;
  z-index: -1;
  width: 5%;
  height: 14%;
  background: #04050a;
  transform: translateX(-50%);
}
.foot::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 50%;
  width: 620%;
  height: 14%;
  border-radius: 50%;
  background: #04050a;
  transform: translateX(-50%);
}
.you {
  position: absolute;
  bottom: -3%;
  left: 3%;
  width: 34%;
  aspect-ratio: 2 / 2.32;
  filter: drop-shadow(0 0 14px rgb(34 211 238 / 45%)) drop-shadow(0 3px 2px rgb(0 0 0 / 60%));
}
.pick {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: clamp(8px, 1.4vw, 18px);
  margin-top: clamp(22px, 3vw, 40px);
}
.pick button {
  display: grid;
  gap: 8px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--soft);
  font: 600 16px/1.2 var(--head);
  text-align: left;
  cursor: pointer;
}
.pick img {
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 10px;
  opacity: 0.62;
  transition: opacity 0.2s;
}
.pick button:hover img {
  opacity: 1;
}
.pick button[aria-pressed='true'] {
  color: var(--white);
}
.pick button[aria-pressed='true'] img {
  opacity: 1;
  box-shadow: 0 0 0 3px var(--lime);
}
.about {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 28px;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 18px;
}
.about .row {
  gap: 8px 24px;
}
.plain {
  color: var(--soft);
  font-weight: 500;
  text-decoration-color: transparent;
}
@media (max-width: 860px) {
  .hero {
    padding-top: 78px;
    background: linear-gradient(#0a0e1c 300px, #0d1224 300px);
  }
  .room {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }
  .scene {
    order: -1;
    padding-bottom: 17%;
  }
  .you {
    left: 0;
    width: 40%;
  }
  .glow {
    inset: -40px -30% 45%;
  }
  .words .button {
    flex: 1 1 auto;
  }
  .pick {
    display: flex;
    width: 100%;
    margin-top: 28px;
    padding: 4px var(--gap) 6px;
    overflow-x: auto;
    scroll-padding-inline: var(--gap);
    scroll-snap-type: x proximity;
    scrollbar-width: none;
  }
  .pick button {
    flex: 0 0 41%;
    scroll-snap-align: start;
  }
}
</style>
