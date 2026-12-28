<script setup lang="ts">
/** The whole screen for the class: the question on top, three boards, and Moti who copies the child. */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import type { Lane } from '@games/brain-jump/choose';
import type { ClassNow, ClassStage } from '../../body/classStage';
import { useCamera } from '../../body/useCamera';
import { roundOf, type Quiz } from '../../lib/quiz';
import { useSite } from '../site';
import CameraHelp from './CameraHelp.vue';
import WholeScreen from './WholeScreen.vue';

const props = defineProps<{ quiz: Quiz; moves: boolean }>();
const emit = defineEmits<{ leave: [] }>();
const { t } = useSite();
const camera = useCamera();
const canvas = ref<HTMLCanvasElement | null>(null);
const stage = shallowRef<ClassStage | null>(null);
const now = shallowRef<ClassNow | null>(null);
const round = shallowRef(roundOf(props.quiz, Math.random));
const failed = ref(false);
const hint = ref<keyof typeof t.value.camera.hint>('ok');
let frame = 0;
let gone = false;

const watch = computed(() => camera.watch.value);
/** A new round, by body when the camera runs and by tapping when not. */
function play() {
  round.value = roundOf(props.quiz, Math.random);
  stage.value?.wake();
  stage.value?.play(round.value, watch.value ? () => watch.value?.state ?? null : null);
}
function run() {
  frame = requestAnimationFrame(run);
  now.value = stage.value?.now ?? null;
  if (watch.value) hint.value = watch.value.state.hint;
}
async function build() {
  try {
    const { createClassStage } = await import('../../body/classStage');
    if (gone) return;
    const made = await createClassStage(canvas.value!);
    if (gone) return made.dispose();
    stage.value = made;
  } catch (err) {
    if (gone) return;
    console.warn('[class]', err);
    failed.value = true;
    camera.stop();
  }
}
async function begin() {
  const asked = props.moves ? camera.start() : null;
  await Promise.all([build(), asked]);
  if (gone || !stage.value) return;
  run();
  if (!camera.trouble.value) play();
}
async function retry() {
  if ((await camera.start()) && !gone) play();
}
function byTaps() {
  camera.stop();
  camera.trouble.value = null;
  play();
}
function tap(lane: Lane) {
  stage.value?.wake();
  stage.value?.tap(lane);
}
const key = (e: KeyboardEvent) =>
  ['1', '2', '3'].includes(e.key) && tap((Number(e.key) - 2) as Lane);
onMounted(() => {
  document.addEventListener('keydown', key);
  void begin();
});
onBeforeUnmount(() => {
  gone = true;
  document.removeEventListener('keydown', key);
  cancelAnimationFrame(frame);
  stage.value?.dispose();
});
const asked = computed(() => round.value[Math.min(now.value?.at ?? 0, round.value.length - 1)]!);
const says = computed(() => {
  const s = now.value;
  if (!s) return '';
  if (s.step === 'practice') return t.value.class.game.practice;
  if (s.step === 'done') return t.value.class.game.done;
  const { say } = asked.value.question;
  return 'ask' in say ? say.ask.en : '';
});
const under = computed(() => {
  const s = now.value;
  if (!s) return '';
  if (watch.value && hint.value !== 'ok') return t.value.camera.hint[hint.value];
  if (s.step === 'done') return t.value.class.game.first(s.firstTry, round.value.length);
  if (s.step === 'right' || s.step === 'ready') return t.value.class.game.yes;
  if (s.showing) return t.value.class.game.show;
  if (s.step === 'wrong') return t.value.class.game.hint;
  return watch.value ? t.value.class.game.walk : t.value.class.game.tap;
});
const names = computed(() =>
  asked.value.boards.map((i) => (asked.value.question.answers[i] as { text: string }).text),
);
</script>

<template>
  <WholeScreen
    :label="quiz.title || t.class.title"
    data-testid="class-game"
    :data-step="now?.step"
    @leave="emit('leave')"
  >
    <canvas ref="canvas" aria-hidden="true"></canvas>
    <div v-if="now && !failed" class="ask" role="status">
      <h2>{{ says }}</h2>
      <p>{{ under }}</p>
      <p class="count" aria-hidden="true">
        <i
          v-for="(_, i) in round"
          :key="i"
          :class="{ on: i < now.at || now.step === 'done', now: i === now.at }"
        ></i>
      </p>
    </div>
    <div v-else class="load" role="status">
      <h2>{{ failed ? t.class.game.noStage : t.class.game.loading }}</h2>
      <p v-if="!failed" class="quiet">{{ t.camera.size(moves ? 25 : 4) }}</p>
    </div>
    <div v-if="now && !['done', 'practice', 'ready'].includes(now.step)" class="taps">
      <button
        v-for="(n, i) in names"
        :key="i"
        type="button"
        :aria-label="n"
        @click="tap((i - 1) as Lane)"
      ></button>
    </div>
    <button v-if="now?.step === 'done'" class="btn more" type="button" @click="play">
      {{ t.class.game.again }}
    </button>
    <CameraHelp
      v-if="camera.trouble.value"
      :trouble="camera.trouble.value"
      :without="t.class.taps"
      @retry="retry"
      @without="byTaps"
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
.ask {
  position: absolute;
  inset: 0 0 auto;
  z-index: 2;
  display: grid;
  gap: 8px;
  padding: 20px 170px 20px var(--gap);
  background: var(--ink);
}
.ask h2 {
  max-width: 30ch;
  font-size: clamp(24px, 3.4vw, 50px);
  line-height: 1.12;
}
.ask p:not(.count) {
  color: #d5dce6;
  font-size: clamp(17px, 1.6vw, 22px);
}
.count {
  display: flex;
  gap: 6px;
  margin-top: 6px;
}
.count i {
  width: 44px;
  height: 5px;
  background: #334155;
}
.count .now {
  background: #94a3b8;
}
.count .on {
  background: var(--sky);
}
.load {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  gap: 14px;
  align-content: center;
  padding: 84px var(--gap);
  background: var(--ink);
}
.taps {
  position: absolute;
  inset: 22% 0 0;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
}
.taps button {
  border: 0;
  background: none;
  cursor: pointer;
}
.taps button:focus-visible {
  outline-offset: -8px;
}
.more {
  position: absolute;
  bottom: 28px;
  left: var(--gap);
  z-index: 3;
  width: auto;
}
@media (max-width: 700px) {
  .ask {
    padding-right: 132px;
  }
  .count i {
    width: 24px;
  }
}
</style>
