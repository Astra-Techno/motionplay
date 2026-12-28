<script setup lang="ts">
/** The whole screen for the class: the question on top, three boards, and Moti who copies the child. */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import type { Lane } from '@games/brain-jump/choose';
import type { ClassNow, ClassStage } from '../../body/classStage';
import type { useCamera } from '../../body/useCamera';
import { roundOf, type Quiz } from '../../lib/quiz';
import { useSite } from '../site';

const props = defineProps<{ quiz: Quiz; camera: ReturnType<typeof useCamera>; moves: boolean }>();
const emit = defineEmits<{ leave: [] }>();
const { t } = useSite();
const canvas = ref<HTMLCanvasElement | null>(null);
const box = ref<HTMLElement | null>(null);
const stage = shallowRef<ClassStage | null>(null);
const now = shallowRef<ClassNow | null>(null);
const round = shallowRef(roundOf(props.quiz, Math.random));
const failed = ref(false);
const hint = ref<'no_body' | 'stand_still' | 'step_back' | 'come_closer' | 'ok'>('ok');
let frame = 0;
let gone = false;

const watch = computed(() => props.camera.watch.value);
function play() {
  round.value = roundOf(props.quiz, Math.random);
  stage.value?.play(round.value, watch.value ? () => watch.value?.state ?? null : null);
}
function run() {
  frame = requestAnimationFrame(run);
  now.value = stage.value?.now ?? null;
  if (watch.value) hint.value = watch.value.state.hint;
}
onMounted(async () => {
  document.documentElement.style.overflow = 'hidden';
  document.addEventListener('keydown', key);
  box.value?.focus();
  try {
    const { createClassStage } = await import('../../body/classStage');
    const [made] = await Promise.all([
      createClassStage(canvas.value!),
      props.moves ? ready() : null,
    ]);
    if (gone) return made.dispose();
    stage.value = made;
    play();
    run();
  } catch (err) {
    console.warn('[class]', err);
    failed.value = true;
  }
});
/** The camera was asked for by the press that opened this; wait for its answer. */
const ready = () =>
  new Promise<void>((done) => {
    const look = () =>
      props.camera.state.value === 'starting' && !gone ? setTimeout(look, 80) : done();
    look();
  });
onBeforeUnmount(() => {
  gone = true;
  document.documentElement.style.overflow = '';
  document.removeEventListener('keydown', key);
  cancelAnimationFrame(frame);
  stage.value?.dispose();
});
function key(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('leave');
  if (['1', '2', '3'].includes(e.key)) stage.value?.tap((Number(e.key) - 2) as Lane);
}
const asked = computed(() => round.value[Math.min(now.value?.at ?? 0, round.value.length - 1)]!);
const says = computed(() => {
  const s = now.value;
  if (!s) return '';
  if (s.step === 'practice') return t.value.teacher.practice;
  if (s.step === 'done') return t.value.teacher.done;
  const { say } = asked.value.question;
  return 'ask' in say ? say.ask.en : '';
});
const under = computed(() => {
  const s = now.value;
  if (!s) return '';
  if (watch.value && hint.value !== 'ok') return t.value.camera[hint.value];
  if (s.step === 'done') return t.value.teacher.first(s.firstTry, round.value.length);
  if (s.step === 'right' || s.step === 'ready') return t.value.teacher.yes;
  if (s.showing) return t.value.teacher.show;
  if (s.step === 'wrong') return t.value.teacher.hint;
  return watch.value ? t.value.teacher.walk : t.value.teacher.tap;
});
const names = computed(() =>
  asked.value.boards.map((i) => (asked.value.question.answers[i] as { text: string }).text),
);
</script>

<template>
  <div
    ref="box"
    class="over class"
    role="dialog"
    aria-modal="true"
    :aria-label="quiz.title || t.teacher.title"
    tabindex="-1"
    data-testid="class-game"
    :data-step="now?.step"
  >
    <canvas ref="canvas"></canvas>
    <div class="ask" role="status">
      <p class="count" aria-hidden="true">
        <i
          v-for="(_, i) in round"
          :key="i"
          :class="{ on: i < (now?.at ?? 0) || now?.step === 'done', now: i === now?.at }"
        ></i>
      </p>
      <template v-if="failed"
        ><h2>{{ t.teacher.noStage }}</h2></template
      >
      <template v-else-if="!now"
        ><h2>{{ t.teacher.loading }}</h2>
        <p>{{ t.try.size }}</p></template
      >
      <template v-else>
        <h2>{{ says }}</h2>
        <p>{{ under }}</p>
      </template>
      <p v-if="moves && camera.trouble.value" class="note">
        {{ t.camera[camera.trouble.value] }} {{ t.teacher.tap }}.
      </p>
    </div>
    <div v-if="now && !['done', 'practice', 'ready'].includes(now.step)" class="taps">
      <button
        v-for="(n, i) in names"
        :key="i"
        type="button"
        :aria-label="n"
        @click="stage?.tap((i - 1) as Lane)"
      ></button>
    </div>
    <div class="buttons">
      <button v-if="now?.step === 'done'" class="button" type="button" @click="play">
        {{ t.teacher.again }}
      </button>
      <button class="button quiet" type="button" @click="emit('leave')">
        {{ t.teacher.leave }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.class {
  outline: 0;
  background: #5ca1bd;
}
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
  gap: 6px;
  justify-items: center;
  padding: 14px 130px 18px;
  background: #fff7e0;
  color: #2a2300;
  text-align: center;
}
.ask h2 {
  font-size: clamp(22px, 3.6vw, 46px);
}
.ask p:not(.count) {
  font-size: clamp(16px, 1.7vw, 22px);
  font-weight: 600;
}
.count {
  display: flex;
  gap: 8px;
}
.count i {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: #dccd9f;
}
.count .now {
  outline: 3px solid #1e6a45;
  outline-offset: 2px;
}
.count .on {
  background: #1e6a45;
}
.taps {
  position: absolute;
  inset: 20% 0 0;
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
.buttons {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 3;
  display: grid;
  gap: 8px;
}
.buttons .button {
  min-height: 44px;
  padding: 8px 18px;
}
.buttons .quiet {
  background: rgb(8 11 22 / 78%);
}
@media (max-width: 700px) {
  .ask {
    justify-items: start;
    padding: 16px 104px 16px 16px;
    text-align: left;
  }
}
</style>
