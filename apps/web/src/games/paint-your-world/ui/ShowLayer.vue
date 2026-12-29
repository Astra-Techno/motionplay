<script setup lang="ts">
/** What a session that runs by itself says to its visitor, and the organiser's own small menu. */
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { event } from '../exhibition/event';
import { act, tools, view } from '../state';
import { t, type WordKey } from '../words';
import { flow } from './flow';
import { savePicture } from './saver';
import PwIcon from './PwIcon.vue';

const show = view.show;
const painting = computed(() => view.screen === 'create' && !view.panel);
const lessons = computed<readonly WordKey[]>(() =>
  tools.mode === 'celebration'
    ? ['lessonPaint', 'lessonCircle', flow.camera ? 'lessonApart' : 'lessonPaint']
    : ['lessonPaint', 'lessonMenu'],
);
const line = computed<WordKey | null>(() => {
  if (!painting.value || show.keep !== null) return null;
  if (show.notice) return 'timeSoon';
  return show.lesson === null ? null : (lessons.value[show.lesson] ?? null);
});
/** Somebody's picture waits for them. */
const left = computed(() => show.keep !== null && !view.empty && view.screen === 'create');
const maySave = computed(() => !event.on || event.saving);

// ---- The organiser: a long press in the upper right corner, or a long OK on a remote.
const HOLD_MS = 1400;
let timer: ReturnType<typeof setTimeout> | undefined;
let opened = false;
const begin = (): void => {
  clearTimeout(timer);
  opened = false;
  timer = setTimeout(() => {
    opened = show.operator = true;
  }, HOLD_MS);
};
const end = (): void => clearTimeout(timer);
const inCorner = (e: PointerEvent): boolean => {
  const near = Math.min(window.innerWidth, window.innerHeight) * 0.16;
  return e.clientX > window.innerWidth - near && e.clientY < near;
};
const onDown = (e: PointerEvent): void => {
  if (show.on && !show.operator && inCorner(e)) begin();
};
/** Letting go after a long press is not a press on what lies there. */
const onClick = (e: MouseEvent): void => {
  if (!opened) return;
  opened = false;
  e.stopPropagation();
  e.preventDefault();
};
let keyDown = false;
const onKey = (e: KeyboardEvent): void => {
  if (e.key !== 'Enter' || !show.on || show.operator) return;
  if (!keyDown) begin();
  keyDown = true;
};
const onKeyUp = (e: KeyboardEvent): void => {
  if (e.key !== 'Enter') return;
  keyDown = false;
  end();
};
const list = [
  ['pointerdown', onDown],
  ['pointerup', end],
  ['pointercancel', end],
  ['click', onClick],
  ['keydown', onKey],
  ['keyup', onKeyUp],
] as const;
onMounted(() =>
  list.forEach(([n, f]) => window.addEventListener(n, f as (e: Event) => void, true)),
);
onBeforeUnmount(() => {
  clearTimeout(timer);
  list.forEach(([n, f]) => window.removeEventListener(n, f as (e: Event) => void, true));
});
const close = (): void => void (show.operator = false);
function next(): void {
  close();
  act.next();
}
function setUp(): void {
  next();
  act.go('event');
}
function stop(): void {
  close();
  act.endEvent();
}
</script>

<template>
  <div class="show" :data-state="show.state" data-testid="pw-show">
    <Transition name="pw-fade">
      <div
        v-if="painting && show.left !== null && show.keep === null"
        class="ring"
        :class="{ soon: show.notice }"
        role="timer"
        data-testid="pw-ring"
        :aria-label="t('seconds', { n: show.left })"
      >
        <svg viewBox="0 0 44 44" aria-hidden="true">
          <circle cx="22" cy="22" r="19" />
          <circle
            class="left"
            cx="22"
            cy="22"
            r="19"
            pathLength="1"
            :stroke-dashoffset="1 - show.share"
          />
          <!-- prettier-ignore -->
        </svg>
        <b v-if="show.notice">{{ show.left }}</b>
      </div>
    </Transition>
    <Transition name="pw-fade" mode="out-in">
      <div v-if="left" class="pw-glass left-card" role="status" data-testid="pw-left">
        <PwIcon name="hand" />
        <span>
          <strong>{{ t(flow.camera ? 'stepBackShow' : 'touchAgain') }}</strong>
          <small class="pw-small">{{ t('staysFor', { n: show.keep ?? 0 }) }}</small>
        </span>
        <div v-if="maySave" data-row>
          <button
            type="button"
            class="pw-btn"
            data-hand
            data-testid="pw-left-save"
            :disabled="view.saving"
            @click="savePicture('jpeg')"
          >
            <PwIcon name="save" />{{ t(view.saved ? 'saved' : 'savePicture') }}
          </button>
        </div>
      </div>
      <p v-else-if="line" :key="line" class="line" role="status" data-testid="pw-show-line">
        {{ t(line) }}
      </p>
    </Transition>
    <Transition name="pw-fade">
      <div v-if="show.held && !show.operator" class="pw-ask" data-testid="pw-held">
        <h2>{{ t('oneMoment') }}</h2>
      </div>
    </Transition>
    <div
      v-if="show.operator"
      class="pw-ask"
      data-remote-only
      role="dialog"
      data-testid="pw-operator"
    >
      <div class="pw-glass sheet">
        <h2>{{ t('operator') }}</h2>
        <p v-if="event.counts.sessions" class="pw-small">
          {{
            t('eventCounts', {
              sessions: event.counts.sessions,
              pictures: event.counts.pictures,
              minutes: Math.round(event.counts.seconds / 60),
            })
          }}
        </p>
        <div data-row>
          <button
            type="button"
            class="pw-btn gold"
            data-primary
            data-testid="pw-next-visitor"
            @click="next"
          >
            <!-- prettier-ignore -->
            <PwIcon name="again"/>{{ t('nextVisitor') }}
          </button>
        </div>
        <div v-if="!view.empty && show.state !== 'attract'" data-row>
          <button
            type="button"
            class="pw-btn"
            data-testid="pw-operator-save"
            :disabled="view.saving"
            @click="savePicture('png')"
          >
            <!-- prettier-ignore -->
            <PwIcon name="save"/>{{ t(view.saved ? 'saved' : 'savePicture') }}
          </button>
        </div>
        <div data-row>
          <button
            type="button"
            class="pw-btn"
            data-testid="pw-hold"
            @click="
              show.held = !show.held;
              close();
            "
          >
            <!-- prettier-ignore -->
            <PwIcon :name="show.held ? 'play' : 'stop'"/>{{ t(show.held ? 'goOn' : 'holdAll') }}
          </button>
        </div>
        <div data-row>
          <button type="button" class="pw-btn" data-testid="pw-operator-setup" @click="setUp">
            <PwIcon name="event" />{{ t('eventSetup') }}
          </button>
        </div>
        <div v-if="event.on" data-row>
          <button type="button" class="pw-btn" data-testid="pw-event-end" @click="stop">
            <PwIcon name="exit" />{{ t('endEvent') }}
          </button>
        </div>
        <div data-row>
          <button type="button" class="pw-btn quiet" data-testid="pw-operator-close" @click="close">
            {{ t('close') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ring {
  position: absolute;
  top: var(--edge);
  left: var(--edge);
  display: grid;
  place-items: center;
  width: calc(var(--u) * 2.5);
  height: calc(var(--u) * 2.5);
  opacity: 0.55;
  transition: opacity 0.8s;
}
.ring.soon {
  width: calc(var(--u) * 3.2);
  height: calc(var(--u) * 3.2);
  opacity: 1;
}
.ring svg {
  position: absolute;
  inset: 0;
  transform: rotate(-90deg);
}
.ring circle {
  fill: rgb(12 13 18 / 0.4);
  stroke: rgb(255 255 255 / 0.18);
  stroke-width: 2.4;
}
.ring .left {
  fill: none;
  stroke: var(--gold);
  stroke-linecap: round;
  stroke-dasharray: 1;
  transition: stroke-dashoffset 1s linear;
}
.ring b {
  position: relative;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
/* In a hall the platform's own menu stands in that corner. */
:global(.in-show > .pw .show .ring) {
  left: calc(var(--edge) + var(--u) * 3.4);
}
.line,
.left-card {
  position: absolute;
  bottom: calc(var(--edge) * 1.3);
  left: 50%;
  width: max-content;
  max-width: 86%;
  transform: translateX(-50%);
}
.line {
  font-size: calc(var(--u) * 1.35);
  text-align: center;
  text-shadow:
    0 1px 3px rgb(0 0 0 / 0.7),
    0 1px 18px rgb(0 0 0 / 0.9);
}
.left-card {
  display: flex;
  align-items: center;
  gap: 1em;
  padding: 0.8em 1.1em 0.8em 1.3em;
}
.left-card strong,
.left-card small {
  display: block;
}
.left-card strong {
  font-weight: 600;
}
.left-card .pw-icon {
  color: var(--gold);
}
.left-card > .pw-icon {
  width: 2em;
  height: 2em;
}
.pw .sheet {
  justify-items: stretch;
  gap: calc(var(--u) * 0.45);
  min-width: calc(var(--u) * 20);
}
.sheet .pw-btn {
  width: 100%;
}
.pw-ask {
  z-index: 9;
}
</style>
