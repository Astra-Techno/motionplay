<script setup lang="ts">
/**
 * Twenty seconds of Dance Twin with the visitor's own camera, over the whole screen. Without a
 * camera the character moves by itself. The 3D scene and the tracker load only now.
 */
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { track } from '../../analytics/base';
import type { TwinStage } from '../../body/twinStage';
import { useCamera } from '../../body/useCamera';
import { useSite } from '../site';
import CameraHelp from './CameraHelp.vue';
import WholeScreen from './WholeScreen.vue';

const seconds = 20;
const props = defineProps<{ moves: boolean }>();
const emit = defineEmits<{ leave: []; save: [lit: number] }>();
const { t } = useSite();
const camera = useCamera();
const canvas = ref<HTMLCanvasElement | null>(null);
const mirror = ref<HTMLElement | null>(null);
const stage = shallowRef<TwinStage | null>(null);
const step = ref<'loading' | 'find' | 'dance' | 'done' | 'alone' | 'noStage'>('loading');
const left = ref(seconds);
const lit = ref(0);
const hint = ref<keyof typeof t.value.camera.hint>('no_body');
const slow = ref(false);
let frame = 0;
let last = 0;
let steady = 0;
let time = 0;
let gone = false;

/** Built once; it stays when the camera is tried again. */
let building: Promise<TwinStage | null> | null = null;
const build = () =>
  (building ??= import('../../body/twinStage')
    .then(async (m) => {
      const made = await m.createTwinStage(canvas.value!);
      if (gone) return (made.dispose(), null);
      return (stage.value = made);
    })
    .catch((err: unknown) => {
      if (!gone) console.warn('[twin]', err);
      return null;
    }));

async function begin(moves: boolean) {
  step.value = 'loading';
  steady = time = lit.value = 0;
  stage.value?.wake();
  // Both at once: asking for the camera follows the press, and the scene takes a moment to load.
  const asked = moves ? camera.start() : null;
  if (!moves) {
    camera.stop();
    camera.trouble.value = null;
  }
  const [watch, twin] = await Promise.all([asked, build()]);
  if (gone || step.value !== 'loading') return;
  if (!twin) {
    camera.stop();
    step.value = 'noStage';
    return;
  }
  if (moves && !watch) return; // CameraHelp says why
  if (watch) twin.follow(() => camera.watch.value?.state ?? null);
  else twin.show();
  if (watch?.video && mirror.value) {
    watch.video.setAttribute('aria-hidden', 'true');
    mirror.value.replaceChildren(watch.video);
    // A video that is moved in the page is stopped by some browsers.
    void watch.video.play().catch(() => undefined);
  }
  step.value = watch ? 'find' : 'alone';
}
function run(now: number) {
  frame = requestAnimationFrame(run);
  const dt = last ? Math.min(0.2, (now - last) / 1000) : 0;
  last = now;
  const twin = stage.value;
  const watch = camera.watch.value;
  if (!twin || !watch) return;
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
    lit.value = twin.stars;
    slow.value = time > 4 && watch.rate > 0 && watch.rate < 9;
    if (time >= seconds) {
      twin.finish();
      twin.follow(null);
      step.value = 'done';
      camera.stop();
      track('demo_complete', { demo: 'dance' });
    }
  }
}
onMounted(() => {
  frame = requestAnimationFrame(run);
  void begin(props.moves);
});
onBeforeUnmount(() => {
  gone = true;
  cancelAnimationFrame(frame);
  stage.value?.dispose();
});
</script>

<template>
  <WholeScreen :label="t.dance.title" data-testid="twin" :data-step="step" @leave="emit('leave')">
    <canvas ref="canvas" aria-hidden="true"></canvas>
    <div v-show="camera.watch.value" ref="mirror" class="mirror"></div>
    <div v-if="step === 'loading'" class="load">
      <h2 role="status">{{ t.dance.loading }}</h2>
      <p class="quiet">{{ t.camera.size(moves ? 25 : 4) }}</p>
    </div>
    <div v-else-if="step === 'find' || step === 'dance'" class="says">
      <p class="big" role="status">
        {{ hint === 'ok' && step === 'dance' ? t.dance.go : t.camera.hint[hint] }}
      </p>
      <p v-if="step === 'dance'" class="facts">
        <b>{{ t.dance.left(left) }}</b><span>{{ t.dance.lit(lit) }}</span>
      </p>
      <p v-if="slow" class="small">{{ t.dance.slow }}</p>
    </div>
    <div v-else-if="step === 'alone'" class="says">
      <p class="big" role="status">{{ t.dance.alone }}</p>
      <button class="btn" type="button" @click="begin(true)">{{ t.dance.start }}</button>
    </div>
    <div v-else-if="step === 'done'" class="says end" data-testid="twin-done">
      <h2 role="status">{{ t.dance.lit(lit) }}</h2>
      <p>{{ t.dance.done }} {{ t.dance.doneText }}</p>
      <div class="row">
        <button class="btn" type="button" @click="begin(true)">{{ t.dance.again }}</button>
        <button class="btn line" type="button" @click="emit('save', lit)">
          {{ t.dance.save }}
        </button>
      </div>
    </div>
    <div v-else class="load" role="alert">
      <h2>{{ t.class.game.noStage }}</h2>
    </div>
    <CameraHelp
      v-if="camera.trouble.value && step !== 'done' && step !== 'noStage'"
      :trouble="camera.trouble.value"
      :without="t.dance.without"
      @retry="begin(true)"
      @without="begin(false)"
    />
  </WholeScreen>
</template>

<style scoped>
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.mirror {
  position: absolute;
  right: 20px;
  bottom: 20px;
  z-index: 2;
  width: clamp(108px, 16vw, 260px);
  border: 1px solid rgb(255 255 255 / 40%);
  background: #000;
}
.mirror :deep(video) {
  width: 100%;
  height: auto;
  transform: scaleX(-1);
}
.load {
  position: absolute;
  inset: 0;
  display: grid;
  gap: 14px;
  align-content: center;
  padding: 84px var(--gap);
  background: var(--ink);
}
.says {
  position: absolute;
  inset: 0 auto auto 0;
  z-index: 2;
  display: grid;
  gap: 14px;
  justify-items: start;
  width: min(100%, 860px);
  padding: clamp(24px, 4vh, 48px) 150px clamp(24px, 4vh, 48px) var(--gap);
}
.says::before {
  position: absolute;
  inset: 0 auto -70% 0;
  z-index: -1;
  width: 100vw;
  background: linear-gradient(rgb(23 32 51 / 84%), rgb(23 32 51 / 0%));
  content: '';
}
.says.end {
  inset: auto auto 0 0;
  padding-right: var(--gap);
}
.says.end::before {
  inset: -70% auto 0 0;
  background: linear-gradient(rgb(23 32 51 / 0%), rgb(23 32 51 / 92%) 60%);
}
.big {
  font: 600 clamp(23px, 2.8vw, 42px) / 1.15 var(--head);
}
.facts {
  display: flex;
  gap: 24px;
  align-items: baseline;
}
.facts b {
  min-width: 2.6ch;
  font: 600 clamp(34px, 4vw, 60px) / 1 var(--head);
}
.says :is(.small, .quiet) {
  color: #dbe3ee;
}
</style>
