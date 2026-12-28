<script setup lang="ts">
/** The visitor's own photo with the TV in it. The photo never leaves the page. */
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef } from 'vue';
import { gameIds, games, type GameId } from '../../games';
import { givePicture } from '../../lib/save';
import { paintRoom, place, start, type Placed } from '../../lib/room';
import BookCall from '../parts/BookCall.vue';
import { useSite } from '../site';

const { t } = useSite();
const canvas = ref<HTMLCanvasElement | null>(null);
const input = ref<HTMLInputElement | null>(null);
const film = ref<HTMLVideoElement | null>(null);
const own = shallowRef<HTMLCanvasElement | null>(null);
const wrong = ref(false);
const game = ref<GameId>('cricket');
const tv = reactive({ ...start, x: 0.56, y: 0.4, size: 0.4 });
const size = reactive({ w: 1600, h: 1000 });
let sample: HTMLCanvasElement | null = null;
let still: HTMLCanvasElement | null = null;
let filmed = false;
let frame = 0;

/** A drawn living room, so that nobody meets an empty page. */
function drawSample(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 1000;
  const g = c.getContext('2d')!;
  const wall = g.createLinearGradient(0, 0, 1600, 700);
  wall.addColorStop(0, '#e9dcc6');
  wall.addColorStop(1, '#cdb999');
  g.fillStyle = wall;
  g.fillRect(0, 0, 1600, 690);
  g.fillStyle = '#a87e58';
  g.fillRect(0, 690, 1600, 310);
  g.fillStyle = '#f3ead9';
  g.fillRect(0, 672, 1600, 22);
  g.strokeStyle = 'rgb(60 35 15 / 22%)';
  g.lineWidth = 3;
  for (let i = -8; i < 17; i++) {
    g.beginPath();
    g.moveTo(800 + (i - 4) * 110, 694);
    g.lineTo(800 + (i - 4) * 260, 1000);
    g.stroke();
  }
  const light = g.createLinearGradient(0, 0, 0, 560);
  light.addColorStop(0, '#bfe3f2');
  light.addColorStop(1, '#e8f4ee');
  g.fillStyle = '#fbf6ec';
  g.fillRect(90, 90, 300, 430);
  g.fillStyle = light;
  g.fillRect(110, 110, 125, 390);
  g.fillRect(245, 110, 125, 390);
  g.fillStyle = '#d98a55';
  g.fillRect(50, 70, 66, 520);
  g.fillRect(364, 70, 66, 520);
  g.fillStyle = 'rgb(70 40 90 / 55%)';
  g.beginPath();
  g.ellipse(880, 890, 560, 92, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#4f7a72';
  g.beginPath();
  g.roundRect(-60, 560, 380, 300, 46);
  g.fill();
  g.fillStyle = '#5f8e85';
  g.beginPath();
  g.roundRect(-60, 700, 430, 170, 40);
  g.fill();
  g.fillStyle = '#8c4a2f';
  g.beginPath();
  g.moveTo(1400, 720);
  g.lineTo(1530, 720);
  g.lineTo(1508, 860);
  g.lineTo(1422, 860);
  g.fill();
  g.fillStyle = '#3c7a45';
  for (let i = -3; i <= 3; i++) {
    g.save();
    g.translate(1465, 725);
    g.rotate(i * 0.34);
    g.beginPath();
    g.ellipse(0, -120 + Math.abs(i) * 12, 26, 125, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  return c;
}
async function choose(e: Event) {
  const [file] = (e.target as HTMLInputElement).files ?? [];
  if (!file) return;
  wrong.value = false;
  try {
    // Turned the right way up, as the phone held it.
    const whole = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, 1800 / Math.max(whole.width, whole.height));
    size.w = Math.round(whole.width * k);
    size.h = Math.round(whole.height * k);
    // Made smaller once: a phone's photo is far too large to draw again and again.
    const less = document.createElement('canvas');
    less.width = size.w;
    less.height = size.h;
    const g = less.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(whole, 0, 0, size.w, size.h);
    whole.close();
    own.value = less;
    Object.assign(tv, start);
  } catch {
    wrong.value = true;
  }
  (e.target as HTMLInputElement).value = '';
}
function paint(sharp = false) {
  const c = canvas.value;
  const photo = own.value ?? sample;
  if (!c || !photo) return;
  const v = film.value;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = sharp ? 'high' : 'medium';
  // The film's picture is taken once; the slanted TV is then cut from that, not from the film.
  if (v && v.readyState >= 2 && still) {
    still.getContext('2d')!.drawImage(v, 0, 0, 960, 540);
    filmed = true;
  }
  paintRoom(ctx, size.w, size.h, photo, filmed ? still : null, tv as Placed);
}
let painted = 0;
function run(now: number) {
  frame = requestAnimationFrame(run);
  // As often as the film has a new picture; while the TV is moved, every time.
  if (!held && now - painted < 40) return;
  painted = now;
  paint();
}
let held: { x: number; y: number } | null = null;
const at = (e: PointerEvent) => {
  const box = canvas.value!.getBoundingClientRect();
  return { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
};
function down(e: PointerEvent) {
  const p = at(e);
  const high = ((tv.size * size.w) / size.h) * 0.5625;
  // Beside the TV the finger scrolls the page as always.
  if (Math.abs(p.x - tv.x) > tv.size / 2 + 0.05 || Math.abs(p.y - tv.y) > high / 2 + 0.05) return;
  held = { x: p.x - tv.x, y: p.y - tv.y };
  canvas.value!.setPointerCapture(e.pointerId);
}
function move(e: PointerEvent) {
  if (!held) return;
  const p = at(e);
  Object.assign(tv, place({ ...tv, x: p.x - held.x, y: p.y - held.y }));
}
function key(e: KeyboardEvent) {
  const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!by) return;
  e.preventDefault();
  Object.assign(tv, place({ ...tv, x: tv.x + by[0]! * 0.015, y: tv.y + by[1]! * 0.015 }));
}
/** On an iPhone a touch that began on the TV must not also scroll. */
const noScroll = (e: TouchEvent) => held && e.preventDefault();
function save() {
  paint(true);
  canvas.value?.toBlob((b) => b && void givePicture(b, 'my-room.jpg'), 'image/jpeg', 0.92);
}
onMounted(() => {
  sample = drawSample();
  still = document.createElement('canvas');
  still.width = 960;
  still.height = 540;
  frame = requestAnimationFrame(run);
});
onBeforeUnmount(() => cancelAnimationFrame(frame));
const isOwn = computed(() => own.value !== null);
</script>

<template>
  <div>
    <div class="wrap page-top stack">
      <h1>{{ t.room.title }}</h1>
      <p class="lead">{{ t.room.lead }}</p>
    </div>
    <div class="wrap work">
      <div class="view">
        <canvas
          ref="canvas"
          :key="`${size.w}x${size.h}`"
          :width="size.w"
          :height="size.h"
          tabindex="0"
          role="img"
          :aria-label="t.room.drag"
          data-testid="room"
          @pointerdown="down"
          @pointermove="move"
          @pointerup="held = null"
          @pointercancel="held = null"
          @keydown="key"
          @touchmove="noScroll"
        ></canvas>
        <video
          ref="film"
          :key="game"
          class="hide"
          :src="games[game].clip"
          muted
          autoplay
          loop
          playsinline
        ></video>
      </div>
      <div class="tools">
        <input
          ref="input"
          class="hide"
          type="file"
          accept="image/*"
          tabindex="-1"
          @change="choose"
        />
        <button class="button" type="button" @click="input?.click()">
          {{ isOwn ? t.room.another : t.room.choose }}
        </button>
        <p class="small">{{ t.room.private }}</p>
        <p v-if="wrong" class="note" role="alert">{{ t.room.bad }}</p>
        <p v-else-if="!isOwn">{{ t.room.sample }}</p>
        <p>{{ t.room.drag }}</p>
        <label
          >{{ t.room.size
          }}<input v-model.number="tv.size" type="range" min="0.12" max="0.95" step="0.005"
        /></label>
        <label
          >{{ t.room.turn
          }}<input v-model.number="tv.turn" type="range" min="-1" max="1" step="0.02"
        /></label>
        <label>
          {{ t.room.game }}
          <select v-model="game">
            <option v-for="g in gameIds" :key="g" :value="g">{{ t.game[g].name }}</option>
          </select>
        </label>
        <label class="tick"><input v-model="tv.stand" type="checkbox" />{{ t.room.stand }}</label>
        <button class="button quiet" type="button" @click="save">{{ t.room.save }}</button>
        <p class="small">{{ t.room.guess }}</p>
      </div>
    </div>
    <BookCall />
  </div>
</template>

<style scoped>
.work {
  display: grid;
  grid-template-columns: minmax(0, 8fr) minmax(250px, 3fr);
  gap: clamp(20px, 3vw, 44px);
  align-items: start;
  padding-bottom: clamp(56px, 8vw, 110px);
}
canvas {
  width: auto;
  max-width: 100%;
  height: auto;
  max-height: 78svh;
  margin-inline: auto;
  border-radius: 16px;
  cursor: grab;
}
canvas:active {
  cursor: grabbing;
}
.tools {
  display: grid;
  gap: 14px;
}
.tick {
  display: flex;
  align-items: center;
  gap: 12px;
}
@media (max-width: 860px) {
  .work {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
