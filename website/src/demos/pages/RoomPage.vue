<script setup lang="ts">
/** A photo of the visitor's space with a screen in it. The photo never leaves the page. */
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue';
import { track } from '../../analytics/base';
import { filmOf, posterOf, shownIds, type ExperienceId } from '../../experiences';
import { edgeAt, paintRoom, place, start, type Placed, type Strip } from '../../lib/room';
import { givePicture } from '../../lib/save';
import EndCall from '../../parts/EndCall.vue';
import PageHero from '../../parts/PageHero.vue';
import DemoNotes from '../parts/DemoNotes.vue';
import { drawHall } from '../parts/roomSample';
import { useBook, useSite } from '../site';

const { t, ui } = useSite();
const book = useBook();
const canvas = ref<HTMLCanvasElement | null>(null);
const input = ref<HTMLInputElement | null>(null);
const film = ref<HTMLVideoElement | null>(null);
const own = shallowRef<HTMLCanvasElement | null>(null);
const wrong = ref(false);
const game = ref<ExperienceId>('cricket');
const tv = reactive({ ...start, x: 0.54, y: 0.42, size: 0.34 });
const size = reactive({ w: 1600, h: 1000 });
/** The film runs only while the canvas is on the screen, and never with reduced motion. */
const runs = ref(false);
let calm = false;
let near = false;
let sample: HTMLCanvasElement | null = null;
/** The game's picture; the slanted screen is cut from this, not from the film itself. */
let still: HTMLCanvasElement | null = null;
let poster: HTMLImageElement | null = null;
let frame = 0;
let painted = 0;
let before = 0;
/** Milliseconds between two pictures of the film; longer on a device that falls behind. */
let pace = 40;
let due = true;
let held: { x: number; y: number } | null = null;
let watcher: IntersectionObserver | null = null;
/** That somebody began to try it, once; never what they do with it. */
let begun = false;
function began() {
  if (!begun) track('demo_start', { demo: 'room' });
  begun = true;
}

async function choose(e: Event) {
  const field = e.target as HTMLInputElement;
  const [file] = field.files ?? [];
  field.value = '';
  if (!file) return;
  wrong.value = false;
  const url = URL.createObjectURL(file);
  try {
    // An image element turns the photo the right way up, as the phone held it.
    const whole = new Image();
    whole.src = url;
    await whole.decode();
    const [w, h] = [whole.naturalWidth, whole.naturalHeight];
    const k = Math.min(1, 1800 / Math.max(w, h));
    // Made smaller once: a phone's photo is far too large to draw again and again.
    const less = document.createElement('canvas');
    less.width = Math.round(w * k);
    less.height = Math.round(h * k);
    const g = less.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(whole, 0, 0, less.width, less.height);
    Object.assign(size, { w: less.width, h: less.height });
    own.value = less;
    began();
    Object.assign(tv, start);
  } catch {
    wrong.value = true;
  } finally {
    URL.revokeObjectURL(url);
  }
}
function paint({ sharp = false, whole = true } = {}) {
  const c = canvas.value;
  const photo = own.value ?? sample;
  if (!c || !photo || !still) return;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = sharp ? 'high' : 'medium';
  const v = film.value;
  const from = v && v.readyState >= 2 && v.currentTime > 0 ? v : poster;
  if (from) still.getContext('2d')!.drawImage(from, 0, 0, still.width, still.height);
  ctx.save();
  // While only the film goes on, nothing but the screen is drawn again.
  if (!whole) {
    const [l, r] = [0, 1].map((side) => edgeAt(tv as Placed, size.w, size.h, side)) as [
      Strip,
      Strip,
    ];
    const top = Math.floor(Math.min(l.top, r.top));
    const end = Math.ceil(Math.max(l.top + l.height, r.top + r.height));
    ctx.beginPath();
    ctx.rect(Math.floor(l.x), top, Math.ceil(r.x - l.x) + 1, end - top);
    ctx.clip();
  }
  paintRoom(ctx, size.w, size.h, photo, from ? still : null, tv as Placed, sharp ? 240 : 90);
  ctx.restore();
}
function run(now: number) {
  frame = 0;
  const late = now - before;
  before = now;
  if (late < 500) pace = late > 50 ? Math.min(1000, pace * 1.3) : Math.max(40, pace * 0.97);
  // As often as the film has a new picture; at once when something was moved.
  if (due || (runs.value && now - painted > pace)) {
    paint({ whole: due });
    painted = now;
    due = false;
  }
  if (near && runs.value) next();
}
const next = () => (frame ||= requestAnimationFrame(run));
function change() {
  due = true;
  next();
}
watch([tv, size, own], change, { flush: 'post' });
async function look() {
  const image = new Image();
  image.src = posterOf(game.value).src;
  await image.decode().catch(() => undefined);
  poster = image.naturalWidth ? image : null;
  change();
}
watch(game, look);

const at = (e: PointerEvent) => {
  const box = canvas.value!.getBoundingClientRect();
  return { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
};
function down(e: PointerEvent) {
  const p = at(e);
  const high = ((tv.size * size.w) / size.h) * 0.5625;
  // Beside the screen the finger scrolls the page as always.
  if (Math.abs(p.x - tv.x) > tv.size / 2 + 0.05 || Math.abs(p.y - tv.y) > high / 2 + 0.05) return;
  began();
  held = { x: p.x - tv.x, y: p.y - tv.y };
  canvas.value!.setPointerCapture(e.pointerId);
}
function move(e: PointerEvent) {
  if (!held) return;
  const p = at(e);
  Object.assign(tv, place({ ...tv, x: p.x - held.x, y: p.y - held.y }));
}
/** On an iPhone a touch that began on the screen must not also scroll. */
const noScroll = (e: TouchEvent) => held && e.cancelable && e.preventDefault();
function save() {
  paint({ sharp: true });
  canvas.value?.toBlob((b) => b && void givePicture(b, 'my-space.jpg'), 'image/jpeg', 0.92);
  track('demo_complete', { demo: 'room' });
}
function ask() {
  track('demo_complete', { demo: 'room' });
  book({ message: t.value.room.message(ui.value.experience[game.value].name, tv.stand) });
}
onMounted(() => {
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saver = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  sample = drawHall();
  still = document.createElement('canvas');
  still.width = 960;
  still.height = 540;
  void look();
  watcher = new IntersectionObserver(([e]) => {
    near = e!.isIntersecting;
    runs.value = near && !calm && !saver;
    if (runs.value) void film.value?.play().catch(() => undefined);
    else film.value?.pause();
    change();
  });
  watcher.observe(canvas.value!);
});
onBeforeUnmount(() => {
  watcher?.disconnect();
  cancelAnimationFrame(frame);
});
const isOwn = computed(() => own.value !== null);
</script>

<template>
  <div>
    <PageHero :title="t.room.title" :lead="t.room.lead">
      <button class="btn" type="button" data-testid="room-choose" @click="input?.click()">
        {{ isOwn ? t.room.another : t.room.start }}
      </button>
      <p class="small">{{ t.room.private }}</p>
      <p v-if="wrong" class="note" role="alert">{{ t.room.bad }}</p>
      <input
        ref="input"
        class="hide"
        type="file"
        accept="image/*"
        tabindex="-1"
        :aria-label="t.room.start"
        @change="choose"
      />
    </PageHero>
    <section class="tool on-deep">
      <div class="view">
        <canvas
          ref="canvas"
          :width="size.w"
          :height="size.h"
          role="img"
          :aria-label="t.room.label"
          data-testid="room"
          @pointerdown="down"
          @pointermove="move"
          @pointerup="held = null"
          @pointercancel="held = null"
          @touchmove="noScroll"
        ></canvas>
        <video
          ref="film"
          class="hide"
          :src="runs ? filmOf(game) : undefined"
          muted
          autoplay
          loop
          playsinline
          disablepictureinpicture
          aria-hidden="true"
          tabindex="-1"
          @loadeddata="change"
        ></video>
      </div>
      <form class="tools" @submit.prevent @input="began">
        <p class="wide">{{ t.room.drag }}</p>
        <label class="wide">
          {{ t.room.game }}
          <select v-model="game" data-testid="room-game">
            <option v-for="g in shownIds" :key="g" :value="g">
              {{ ui.experience[g].name }}
            </option>
          </select>
        </label>
        <label
          >{{ t.room.size
          }}<input v-model.number="tv.size" type="range" min="0.12" max="0.95" step="0.005"
        /></label>
        <label
          >{{ t.room.turn
          }}<input v-model.number="tv.turn" type="range" min="-1" max="1" step="0.02"
        /></label>
        <label
          >{{ t.room.across
          }}<input v-model.number="tv.x" type="range" min="0" max="1" step="0.005"
        /></label>
        <label
          >{{ t.room.height
          }}<input v-model.number="tv.y" type="range" min="0" max="1" step="0.005"
        /></label>
        <label class="tick wide"
          ><input v-model="tv.stand" type="checkbox" />{{ t.room.stand }}</label
        >
        <div class="wide stack">
          <div class="row">
            <button class="btn" type="button" data-testid="room-ask" @click="ask">
              {{ t.room.ask }}
            </button>
            <button class="link" type="button" data-testid="room-save" @click="save">
              {{ t.room.save }}
            </button>
          </div>
          <p class="small">{{ isOwn ? t.room.askNote : t.room.sample }}</p>
        </div>
      </form>
    </section>
    <DemoNotes :title="t.room.shows.title" :list="t.room.shows.list" />
    <EndCall :title="t.room.end.title" :lead="t.room.end.lead" />
  </div>
</template>

<style scoped>
.tool {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(320px, 27vw);
  align-items: stretch;
}
.view {
  position: relative;
  display: grid;
  place-items: center;
}
canvas {
  width: auto;
  max-width: 100%;
  height: auto;
  max-height: calc(100svh - var(--bar));
  cursor: grab;
}
canvas:active {
  cursor: grabbing;
}
.tools {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 20px;
  align-content: center;
  padding: clamp(28px, 3vw, 56px) clamp(24px, 3vw, 56px);
}
.wide {
  grid-column: 1 / -1;
}
.tick {
  display: flex;
  gap: 12px;
  align-items: center;
}
.tools .stack {
  margin-top: 8px;
}
@media (max-width: 1023px) {
  .tool {
    grid-template-columns: minmax(0, 1fr);
  }
  .tools {
    padding-inline: var(--gap);
  }
}
</style>
