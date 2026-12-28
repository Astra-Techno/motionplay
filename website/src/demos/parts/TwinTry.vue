<script setup lang="ts">
/** Twenty seconds of Dance Twin with the visitor's own camera; without one, a film of it. */
import { computed, nextTick, onBeforeUnmount, ref, shallowRef } from 'vue';
import { actAt } from '../../body/acts';
import type { TwinStage } from '../../body/twinStage';
import { useCamera } from '../../body/useCamera';
import { games } from '../../games';
import { useSite } from '../site';
import ShareSheet from './ShareSheet.vue';

const seconds = 20;
const { t } = useSite();
const camera = useCamera();
const canvas = ref<HTMLCanvasElement | null>(null);
const small = ref<HTMLDivElement | null>(null);
const stage = shallowRef<TwinStage | null>(null);
const step = ref<'rest' | 'loading' | 'find' | 'dance' | 'done' | 'film'>('rest');
const left = ref(seconds);
const stars = ref(0);
const hint = ref<keyof typeof t.value.camera>('no_body');
const slow = ref(false);
const share = ref<InstanceType<typeof ShareSheet> | null>(null);
let frame = 0;
let last = 0;
let steady = 0;
let time = 0;

async function begin() {
  end();
  step.value = 'loading';
  // Both at once: asking for the camera must follow the press, and she takes a moment to load.
  const asked = camera.start();
  await nextTick();
  canvas.value?.parentElement?.scrollIntoView({ block: 'center' });
  const built = import('../../body/twinStage').then((m) => m.createTwinStage(canvas.value!));
  const [watch, twin] = await Promise.all([
    asked,
    built.catch((err: unknown) => {
      console.warn('[twin]', err);
      return null;
    }),
  ]);
  if (step.value !== 'loading') {
    twin?.dispose();
    camera.stop();
    return;
  }
  if (!watch || !twin) {
    twin?.dispose();
    if (!twin) camera.trouble.value ??= 'failed';
    camera.stop();
    step.value = 'film';
    return;
  }
  stage.value = twin;
  if (watch.video) {
    watch.video.setAttribute('aria-hidden', 'true');
    small.value?.replaceChildren(watch.video);
    void watch.video.play().catch(() => undefined);
  }
  twin.follow(() => watch.state);
  step.value = 'find';
  steady = time = last = 0;
  frame = requestAnimationFrame(run);
}
function run(now: number) {
  frame = requestAnimationFrame(run);
  const dt = last ? Math.min(0.2, (now - last) / 1000) : 0;
  last = now;
  const twin = stage.value;
  const watch = camera.watch.value;
  if (!twin) return;
  if (!watch) return end(); // the camera went off, for example in the background
  hint.value = twin.copying ? 'ok' : watch.state.hint;
  if (step.value === 'find') {
    steady = twin.copying ? steady + dt : 0;
    if (steady > 1) {
      left.value = seconds;
      time = 0;
      twin.begin(seconds);
      step.value = 'dance';
    }
  } else if (step.value === 'dance') {
    // The clock waits while nobody is there.
    if (twin.copying) time += dt;
    left.value = Math.max(0, Math.ceil(seconds - time));
    stars.value = twin.stars;
    slow.value = time > 4 && watch.rate > 0 && watch.rate < 9;
    if (time >= seconds) {
      twin.finish();
      step.value = 'done';
      twin.follow(null);
      camera.stop();
      cancelAnimationFrame(frame);
    }
  }
}
function again() {
  void begin();
}
function end() {
  cancelAnimationFrame(frame);
  camera.stop();
  stage.value?.dispose();
  stage.value = null;
  step.value = 'rest';
  stars.value = 0;
}
onBeforeUnmount(end);
defineExpose({ begin });

const running = computed(() => ['loading', 'find', 'dance'].includes(step.value));
function send() {
  share.value?.open({
    game: 'dance-twin',
    points: '★'.repeat(stars.value) || '★',
    line: t.value.game['dance-twin'].name,
    act: actAt('dance', 3.7),
  });
}
</script>

<template>
  <div class="try" :class="{ running }">
    <div class="stage">
      <video
        v-if="step === 'rest' || step === 'film'"
        :src="games['dance-twin'].clip"
        :poster="games['dance-twin'].cover"
        :aria-label="t.game['dance-twin'].name"
        muted
        loop
        playsinline
        autoplay
      ></video>
      <canvas v-else ref="canvas" data-testid="twin-canvas"></canvas>
      <div v-if="running" ref="small" class="mirror"></div>
      <p v-if="step === 'loading'" class="say" role="status">
        <b>{{ t.try.loading }}</b><span>{{ t.try.size }}</span>
      </p>
      <p v-else-if="step === 'find'" class="say" role="status">
        <b>{{ t.camera[hint] }}</b>
      </p>
      <p v-else-if="step === 'dance'" class="say top" role="status">
        <b>{{ hint === 'ok' ? t.try.dance : t.camera[hint] }}</b><span class="time">{{
          t.try.left(left)
        }}</span
        ><span v-if="slow">{{ t.camera.tooSlow }}</span>
      </p>
      <div v-else-if="step === 'done'" class="say end" data-testid="twin-done">
        <span class="stars" :aria-label="`${stars} / 3`">{{
          '★'.repeat(stars) + '☆'.repeat(3 - stars)
        }}</span>
        <b>{{ t.try.done[stars] }}</b>
        <span class="row">
          <button v-if="stars" class="button" type="button" @click="send">{{ t.try.share }}</button>
          <button class="button quiet" type="button" @click="again">{{ t.try.again }}</button>
        </span>
      </div>
      <button v-if="running" class="stop button quiet" type="button" @click="end">
        {{ t.try.stop }}
      </button>
    </div>
    <div v-if="!running && step !== 'done'" class="ask stack">
      <slot />
      <p v-if="camera.trouble.value" class="note" role="status">
        {{ t.camera[camera.trouble.value] }} {{ t.camera.film }}
      </p>
      <button class="button" type="button" data-testid="twin-start" @click="begin">
        {{ camera.trouble.value ? t.camera.retry : t.try.start }}
      </button>
      <p class="small">{{ t.try.private }}</p>
    </div>
    <ShareSheet ref="share" />
  </div>
</template>

<style scoped>
.try {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 4fr);
  gap: clamp(24px, 4vw, 64px);
  align-items: center;
}
.try.running,
.try:has(.end) {
  grid-template-columns: minmax(0, 1fr);
}
.stage {
  position: relative;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 22px;
  background: var(--stage);
}
.running .stage,
.stage:has(.end) {
  aspect-ratio: auto;
  height: min(78svh, 720px);
}
.stage > :is(video, canvas) {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.mirror {
  position: absolute;
  right: 12px;
  bottom: 12px;
  width: clamp(92px, 18%, 190px);
  overflow: hidden;
  border-radius: 12px;
  background: #000;
}
.mirror :deep(video) {
  width: 100%;
  height: auto;
  transform: scaleX(-1);
}
.say {
  position: absolute;
  inset: auto 0 0;
  display: grid;
  gap: 8px;
  justify-items: center;
  max-width: none;
  padding: 90px 20px 34px;
  background: linear-gradient(transparent, rgb(20 12 52 / 88%));
  text-align: center;
}
.say b {
  font: 700 clamp(24px, 4vw, 44px) / 1.1 var(--head);
}
.say.top {
  inset: 0 0 auto;
  justify-items: start;
  padding: 22px 110px 60px 28px;
  text-align: left;
  background: linear-gradient(rgb(20 12 52 / 72%), transparent);
}
.time {
  font: 700 20px/1 var(--head);
  color: var(--yellow);
}
.stars {
  color: var(--yellow);
  font-size: clamp(44px, 8vw, 84px);
  line-height: 1;
  letter-spacing: 0.08em;
}
.end .row {
  justify-content: center;
}
.stop {
  position: absolute;
  top: 12px;
  right: 12px;
  min-height: 44px;
  padding: 8px 18px;
  font-size: 16px;
}
@media (max-width: 860px) {
  .try {
    grid-template-columns: minmax(0, 1fr);
  }
  .stage {
    border-radius: 16px;
  }
  .ask {
    order: -1;
  }
  .say.top {
    padding-inline: 18px 100px;
  }
}
</style>
