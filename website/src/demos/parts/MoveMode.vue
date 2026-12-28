<script setup lang="ts">
/** The whole screen, run by the visitor's body: lean for the next game, raise a hand to open it. */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { liveAct } from '../../body/live';
import { useCamera } from '../../body/useCamera';
import { gameIds, games } from '../../games';
import { MovePage, type Wish } from '../../lib/movePage';
import { useBook, useSite } from '../site';
import DrawnPlayer from './DrawnPlayer.vue';

const props = defineProps<{ camera: ReturnType<typeof useCamera> }>();
const emit = defineEmits<{ leave: [] }>();
const { t } = useSite();
const book = useBook();
const at = ref(0);
const opened = ref(false);
const hold = ref(0);
const side = ref(0);
const page = new MovePage();
const box = ref<HTMLElement | null>(null);
let frame = 0;
let last = 0;

function act(wish: Wish) {
  if (wish === 'back') opened.value = false;
  else if (wish === 'open') opened.value = true;
  else at.value = (at.value + (wish === 'next' ? 1 : gameIds.length - 1)) % gameIds.length;
}
const watch = computed(() => props.camera.watch.value);
const live = () => (watch.value ? liveAct(watch.value.state) : null);
const hint = ref<'no_body' | 'stand_still' | 'step_back' | 'come_closer' | 'ok'>('no_body');
function run(now: number) {
  frame = requestAnimationFrame(run);
  const dt = last ? Math.min(0.2, (now - last) / 1000) : 0;
  last = now;
  const s = watch.value?.state;
  if (!s) return;
  hint.value = s.hint;
  const wish = page.advance(dt, {
    here: s.hint === 'ok',
    aside: Math.abs(s.lean) * 1.6 > Math.abs(s.sideways) ? s.lean * 1.6 : s.sideways,
    hands: s.bothRaised ? 2 : s.raised ? 1 : 0,
  });
  hold.value = page.hold;
  side.value = page.side;
  if (wish) act(wish);
}
function key(e: KeyboardEvent) {
  const wish = { ArrowRight: 'next', ArrowLeft: 'previous', Enter: 'open', ArrowUp: 'open' }[
    e.key
  ] as Wish | undefined;
  if (e.key === 'Escape') {
    if (opened.value) opened.value = false;
    else emit('leave');
  } else if (wish && !(e.key === 'Enter' && e.target instanceof HTMLButtonElement)) act(wish);
  else return;
  e.preventDefault();
}
// A finger does the same as a lean.
let from: { x: number; y: number } | null = null;
const down = (e: PointerEvent) => (from = { x: e.clientX, y: e.clientY });
function up(e: PointerEvent) {
  if (!from) return;
  const dx = e.clientX - from.x;
  if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.clientY - from.y))
    act(dx < 0 ? 'next' : 'previous');
  from = null;
}
onMounted(() => {
  document.addEventListener('keydown', key);
  document.documentElement.style.overflow = 'hidden';
  box.value?.focus();
  frame = requestAnimationFrame(run);
});
onBeforeUnmount(() => {
  document.removeEventListener('keydown', key);
  document.documentElement.style.overflow = '';
  cancelAnimationFrame(frame);
});
const game = computed(() => games[gameIds[at.value]!]);
</script>

<template>
  <div
    ref="box"
    class="over move"
    role="dialog"
    aria-modal="true"
    :aria-label="t.moves.title"
    tabindex="-1"
    data-testid="move-mode"
    :data-game="game.id"
    :data-open="opened"
    @pointerdown="down"
    @pointerup="up"
  >
    <div class="shelf" :class="{ opened }">
      <figure
        v-for="(id, i) in gameIds"
        :key="id"
        :style="{ '--o': ((i - at + gameIds.length + 2) % gameIds.length) - 2 }"
        :class="{ now: i === at }"
        :aria-hidden="i !== at"
      >
        <video
          v-if="i === at"
          :src="games[id].clip"
          :poster="games[id].coverSmall"
          muted
          autoplay
          loop
          playsinline
        ></video>
        <img v-else :src="games[id].coverSmall" alt="" />
      </figure>
    </div>
    <div class="text" :class="{ opened }" aria-live="polite">
      <h2>{{ t.game[game.id].name }}</h2>
      <p class="lead">{{ opened ? t.game[game.id].about : t.game[game.id].line }}</p>
      <div v-if="opened" class="row">
        <button class="button" type="button" @click="book()">{{ t.menu.book }}</button>
        <button class="button quiet" type="button" @click="act('back')">{{ t.moves.back }}</button>
      </div>
      <div v-else class="row">
        <button class="button" type="button" @click="act('open')">{{ t.moves.open }}</button>
      </div>
    </div>
    <div class="me">
      <DrawnPlayer v-if="watch" :live="live" act="stand" />
      <DrawnPlayer v-else :act="opened ? 'raise' : 'lean'" />
      <svg v-if="hold > 0" class="ring" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="16" pathLength="1" :stroke-dasharray="`${hold} 1`" />
      </svg>
    </div>
    <p class="hint" role="status">
      <template v-if="watch && hint !== 'ok'">{{ t.camera[hint] }}</template>
      <template v-else-if="watch">{{
        opened ? t.moves.both : `${t.moves.lean}. ${t.moves.raise}.`
      }}</template>
      <template v-else
        >{{ camera.trouble.value ? t.camera[camera.trouble.value] : '' }}
        {{ t.moves.keys }}</template
      >
    </p>
    <div class="turn">
      <button
        type="button"
        :class="{ lit: side < 0 }"
        :aria-label="t.moves.previous"
        @click="act('previous')"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" /></svg>
      </button>
      <button
        type="button"
        :class="{ lit: side > 0 }"
        :aria-label="t.moves.next"
        @click="act('next')"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8" /></svg>
      </button>
    </div>
    <button class="leave button quiet" type="button" @click="emit('leave')">
      {{ t.moves.leave }}
    </button>
  </div>
</template>

<style scoped>
.move {
  outline: 0;
  touch-action: pan-y;
  user-select: none;
  background: linear-gradient(#0a0e1c 70%, #0f1530 70%);
}
.shelf {
  position: absolute;
  inset: 0;
  perspective: 1400px;
}
figure {
  position: absolute;
  top: 9%;
  left: 50%;
  width: min(74vw, 96vh);
  margin: 0;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border: 6px solid #04050a;
  border-radius: 12px;
  background: #04050a;
  opacity: calc(1 - max(var(--o), -1 * var(--o)) * 0.45);
  transform: translateX(calc(-50% + var(--o) * 82%)) rotateY(calc(var(--o) * -28deg))
    scale(calc(1 - max(var(--o), -1 * var(--o)) * 0.16));
  transition:
    transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1),
    opacity 0.45s;
}
figure > * {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.now {
  z-index: 2;
}
.opened .now {
  transform: translateX(-50%) scale(1.06);
}
.opened figure:not(.now) {
  opacity: 0;
}
.text {
  position: absolute;
  bottom: 13%;
  left: 50%;
  z-index: 3;
  display: grid;
  gap: 10px;
  width: min(46vw, 620px);
  transform: translateX(-20%);
}
.me {
  position: absolute;
  bottom: 3%;
  left: 4%;
  z-index: 4;
  width: min(30vw, 44vh);
  aspect-ratio: 2 / 2.32;
  filter: drop-shadow(0 0 16px rgb(34 211 238 / 50%));
}
.ring {
  position: absolute;
  top: -4%;
  right: 0;
  width: 30%;
  fill: none;
  stroke: var(--lime);
  stroke-width: 5;
  stroke-linecap: round;
  transform: rotate(-90deg);
}
.hint {
  position: absolute;
  bottom: 2.5%;
  left: 38%;
  z-index: 5;
  max-width: 56vw;
  font-weight: 600;
}
.turn {
  position: absolute;
  top: calc(9% + min(41.6vw, 54vh) / 2);
  right: 3%;
  left: 3%;
  z-index: 5;
  display: flex;
  justify-content: space-between;
  transform: translateY(-50%);
  pointer-events: none;
}
.turn > * {
  pointer-events: auto;
}
.turn > button {
  width: 58px;
  height: 58px;
  padding: 15px;
  border: 0;
  border-radius: 50%;
  background: rgb(8 11 22 / 72%);
  color: var(--white);
  cursor: pointer;
}
.turn > .lit {
  background: var(--lime) !important;
  color: var(--midnight) !important;
}
.turn svg {
  fill: none;
  stroke: currentcolor;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.leave {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 6;
  min-height: 44px;
  padding: 8px 18px;
  background: rgb(8 11 22 / 78%);
}
@media (max-aspect-ratio: 1/1) {
  figure {
    top: 68px;
    width: 92vw;
  }
  .text {
    inset: calc(68px + 52vw + 22px) var(--gap) auto;
    width: auto;
    transform: none;
  }
  .me {
    bottom: 92px;
    left: 50%;
    width: min(58vw, 34vh);
    transform: translateX(-50%);
  }
  .opened + .text + .me,
  .shelf.opened ~ .me {
    width: min(38vw, 22vh);
  }
  .turn {
    top: auto;
    bottom: 104px;
    transform: none;
    align-items: end;
  }
  .hint {
    right: var(--gap);
    bottom: 14px;
    left: var(--gap);
    max-width: none;
    font-size: 15px;
    line-height: 1.35;
    text-align: center;
  }
}
</style>
