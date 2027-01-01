<script setup lang="ts">
/** A short tour on the real canvas. Every step sees by itself that it was done, and moves on. */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { brushes } from '../brushes';
import { pointers, settings, tools, view } from '../state';
import { nameOf, t, type WordKey } from '../words';
import { endTour, flow } from './flow';
import PwIcon from './PwIcon.vue';

interface Lesson {
  id: 'move' | 'hold' | 'both' | 'menu' | 'undo' | 'save';
  title: WordKey;
  line?: WordKey;
}
const cam = flow.camera;
const palms = cam && !settings.single;
const lessons: readonly Lesson[] = [
  { id: 'move', title: cam ? 'lessonMove' : 'lessonMoveTouch', line: 'lessonMoveLine' },
  cam
    ? { id: 'hold', title: 'lessonHold', line: 'lessonHoldLine' }
    : { id: 'hold', title: 'lessonHoldTouch' },
  ...(palms && settings.both && settings.activation !== 'one-hand'
    ? [{ id: 'both', title: 'lessonBoth', line: 'lessonBothLine' } as const]
    : []),
  palms
    ? { id: 'menu', title: 'lessonMenu', line: 'lessonMenuLine' }
    : { id: 'menu', title: 'lessonMenuTouch' },
  { id: 'undo', title: 'lessonUndo', line: 'lessonUndoLine' },
  { id: 'save', title: 'lessonSave', line: 'lessonSaveLine' },
];
const at = ref(0);
const well = ref(false);
const over = computed(() => at.value >= lessons.length);
const lesson = computed(() => lessons[at.value] ?? null);
const choices = (['rainbow', 'gold', 'flower'] as const)
  .map((id) => brushes.find((b) => b.id === id))
  .filter((b) => b !== undefined);

/** Seconds of what the step asks for. */
const spent = reactive({ one: 0, two: 0 });
let timer: ReturnType<typeof setTimeout> | undefined;
function passed(id: Lesson['id']): void {
  if (well.value || lesson.value?.id !== id) return;
  well.value = true;
  timer = setTimeout(() => {
    well.value = false;
    at.value++;
    spent.one = spent.two = 0;
    // Somebody was faster than the tour.
    if (lesson.value?.id === 'menu' && view.panel) passed('menu');
    if (over.value) timer = setTimeout(endTour, settings.calmMotion ? 2600 : 2200);
  }, 1000);
}
let ticks: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  ticks = setInterval(() => {
    const [l, r] = [pointers.left.painting, pointers.right.painting];
    if (l || r || (!cam && view.unsaved)) spent.one += 0.1;
    if (l && r) spent.two += 0.1;
    if (spent.one > 2.2) passed('move');
    if (spent.two > 1.6) passed('both');
  }, 100);
});
onBeforeUnmount(() => {
  clearInterval(ticks);
  clearTimeout(timer);
});
function choose(id: (typeof choices)[number]['id']): void {
  tools.brush = id;
  tools.palette = 'auto';
  passed('hold');
}
watch(
  () => view.panel,
  (p) => {
    if (p) passed('menu');
    if (p === 'save') passed('save');
  },
);
watch(
  () => view.canRedo,
  (on) => {
    if (on) passed('undo');
  },
);
/** The step needs the tools and they were closed. */
const needsTools = computed(
  () => !view.panel && !well.value && (lesson.value?.id === 'undo' || lesson.value?.id === 'save'),
);
</script>

<template>
  <section class="pw-screen tour" data-testid="pw-tour-screen">
    <Transition name="pw-panel" mode="out-in">
      <div :key="well ? 'well' : at" class="pw-glass card" role="status" data-testid="pw-lesson">
        <svg v-if="lesson && !well" viewBox="-60 -34 120 68" aria-hidden="true" :class="lesson.id">
          <path v-if="lesson.id === 'move'" class="trail" d="M-46 12C-26-30-8 26 10-4S38-16 46 2" />
          <template v-if="lesson.id === 'both'">
            <path class="trail" d="M-8 8C-20-26-48-16-44 8" />
            <path class="trail" d="M8 8C20-26 48-16 44 8" />
          </template>
          <circle v-if="lesson.id === 'hold'" class="ring" r="24" />
          <template v-if="lesson.id === 'menu' && palms">
            <path class="palm a" d="M-3 20C-12 14-14 4-12-6L-6-24" />
            <path class="palm b" d="M3 20C12 14 14 4 12-6L6-24" />
          </template>
          <circle v-if="lesson.id === 'menu' && !palms" class="ring" r="18" />
          <path
            v-if="lesson.id === 'undo'"
            class="still"
            d="M-12-14L-22-4l10 10M-22-4H8a13 13 0 0 1 0 26H-6"
          />
          <path
            v-if="lesson.id === 'save'"
            class="still"
            d="M0-22V8M-11-2L0 9 11-2M-20 12v10H20V12"
          />
          <circle v-if="lesson.id === 'move' || lesson.id === 'hold'" class="tip" r="7" />
        </svg>
        <PwIcon v-else name="finish" class="tick" />
        <div>
          <h2>{{ t(over ? 'lessonDone' : well ? 'wellDone' : lesson!.title) }}</h2>
          <p v-if="lesson && !well">
            {{
              t(
                needsTools
                  ? palms
                    ? 'lessonMenu'
                    : 'lessonMenuTouch'
                  : (lesson.line ?? lesson.title),
              )
            }}
          </p>
        </div>
      </div>
    </Transition>
    <div v-if="lesson?.id === 'hold' && !well && !view.panel" class="brushes" data-row>
      <button
        v-for="b in choices"
        :key="b.id"
        type="button"
        class="pick"
        data-hand
        :data-testid="`pw-try-${b.id}`"
        @click="choose(b.id)"
      >
        <img v-if="view.previews[b.id]" :src="view.previews[b.id]" alt="" />
        <span class="name">{{ nameOf(b.name) }}</span>
      </button>
    </div>
    <div v-if="!view.panel" class="foot" data-row>
      <span class="dots" aria-hidden="true">
        <i v-for="(l, i) in lessons" :key="l.id" :class="{ on: i <= at }"></i>
      </span>
      <button
        type="button"
        class="pw-btn plain"
        data-hand
        data-primary
        data-testid="pw-skip"
        @click="endTour"
      >
        {{ t('skipTutorial') }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.tour {
  z-index: 5;
}
.card {
  position: absolute;
  top: var(--edge);
  left: 50%;
  display: flex;
  align-items: center;
  gap: calc(var(--u) * 1.1);
  width: max-content;
  max-width: calc(100% - var(--edge) * 2 - var(--u) * 10);
  min-height: calc(var(--u) * 5.6);
  padding: calc(var(--u) * 0.7) calc(var(--u) * 1.7) calc(var(--u) * 0.7) calc(var(--u) * 1.1);
  transform: translateX(-50%);
}
.pw-panel-enter-from.card,
.pw-panel-leave-to.card {
  transform: translate(-50%, calc(var(--u) * -0.7));
}
h2 {
  font-size: calc(var(--u) * 1.4);
}
.card p {
  margin-top: 0.2em;
  color: var(--dim);
}
svg {
  flex: none;
  width: calc(var(--u) * 7);
  height: calc(var(--u) * 4);
  fill: none;
  stroke: var(--gold);
  stroke-width: 4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.trail {
  stroke-dasharray: 160;
  animation: draw 2.6s ease-in-out infinite;
}
@keyframes draw {
  0% {
    stroke-dashoffset: 160;
  }
  60%,
  85% {
    stroke-dashoffset: 0;
    opacity: 1;
  }
  100% {
    stroke-dashoffset: 0;
    opacity: 0;
  }
}
.move .tip {
  display: none;
}
.tip {
  fill: #fff;
  stroke: none;
}
.ring {
  stroke-dasharray: 151;
  transform: rotate(-90deg);
  animation: fill 2.4s linear infinite;
}
@keyframes fill {
  from {
    stroke-dashoffset: 151;
  }
  75%,
  to {
    stroke-dashoffset: 0;
  }
}
.palm {
  stroke: #fff;
  animation: join 2.4s ease-in-out infinite;
}
.palm.a {
  --from: -34px;
}
.palm.b {
  --from: 34px;
}
@keyframes join {
  0%,
  10% {
    transform: translateX(var(--from));
  }
  50%,
  90% {
    transform: none;
  }
}
.tick {
  width: calc(var(--u) * 2.6);
  height: calc(var(--u) * 2.6);
  margin: 0 calc(var(--u) * 0.6);
  color: var(--gold);
}
.brushes {
  position: absolute;
  top: 50%;
  left: 50%;
  display: flex;
  gap: calc(var(--u) * 2);
  transform: translate(-50%, -36%);
}
.pw .brushes .pick {
  width: calc(var(--u) * 11);
  height: calc(var(--u) * 7.6);
}
.foot {
  position: absolute;
  right: var(--edge);
  bottom: var(--edge);
  display: flex;
  align-items: center;
  gap: calc(var(--u) * 1.1);
}
.dots {
  display: flex;
  gap: 0.45em;
}
.dots i {
  width: 0.5em;
  height: 0.5em;
  background: rgb(255 255 255 / 0.28);
  border-radius: 50%;
}
.dots i.on {
  background: var(--gold);
}
@media (orientation: portrait) {
  .card {
    top: calc(var(--edge) * 1.6 + var(--u) * 3.6);
    width: calc(100% - var(--edge) * 2);
    max-width: none;
  }
  .brushes {
    flex-direction: column;
    gap: calc(var(--u) * 0.8);
  }
}
</style>
