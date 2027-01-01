<script setup lang="ts">
/**
 * Where the player stands in the camera picture: the picture's width as a strip (or, with
 * `variant="frame"`, laid over a camera picture), the lanes around their standing spot, a dot for
 * them and a plain warning before they leave the picture. Camera play only.
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import type { BodyPlacement } from '@mp/motion-core';
import { inLanguage } from '../i18n';
import { guideView } from './positionGuide';

const props = withDefaults(
  defineProps<{
    placement: BodyPlacement | null;
    laneEdge: number;
    variant?: 'strip' | 'frame';
  }>(),
  { variant: 'strip' },
);

const last = shallowRef<BodyPlacement | null>(null);
watch(
  () => props.placement,
  (p) => {
    if (p) last.value = p;
  },
  { immediate: true },
);
const view = computed(() => guideView(props.placement, last.value, props.laneEdge));

/** A warning shows once it has held for a moment, so a quick jump or wave does not flash it. */
const HOLD_MS = 250;
const warning = ref('');
let timer: ReturnType<typeof setTimeout> | null = null;
watch(
  () => view.value.warning,
  (text) => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (!text) warning.value = '';
    else if (view.value.level === 'out' && !props.placement) warning.value = text;
    else timer = setTimeout(() => (warning.value = text), HOLD_MS);
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
});
const pct = (v: number): string => `${(v * 100).toFixed(2)}%`;
</script>

<template>
  <div
    class="position-guide"
    :class="[variant, view.level]"
    data-testid="position-guide"
    :data-level="view.level"
  >
    <div class="pg-track" aria-hidden="true">
      <template v-if="view.lanes">
        <span class="pg-lane" :style="{ left: 0, width: pct(view.lanes[0]) }"></span>
        <span
          class="pg-lane middle"
          :style="{ left: pct(view.lanes[0]), width: pct(view.lanes[1] - view.lanes[0]) }"
        ></span>
        <span
          class="pg-lane"
          :style="{ left: pct(view.lanes[1]), width: pct(1 - view.lanes[1]) }"
        ></span>
      </template>
      <i v-if="view.dot !== null" class="pg-dot" :style="{ left: pct(view.dot) }"></i>
    </div>
    <p v-if="warning" class="pg-warning" role="status" data-testid="position-warning">
      {{ inLanguage(warning) }}
    </p>
  </div>
</template>

<style scoped>
.position-guide {
  --pg-ok: #fff3c4;
  --pg-near: #ffb21f;
  --pg-out: #ff4b3a;
  pointer-events: none;
  font-family: system-ui, sans-serif;
}
.strip {
  position: fixed;
  left: 50%;
  bottom: 2.4vh;
  translate: -50% 0;
  width: min(42vw, 520px);
  z-index: 6;
  display: grid;
  justify-items: center;
  gap: 0.5rem;
}
.strip .pg-track {
  position: relative;
  width: 100%;
  height: 0.85rem;
  border-radius: 1rem;
  background: #04161bb8;
  border: 1px solid #fff3c45c;
  overflow: visible;
}
.frame {
  position: absolute;
  inset: 0;
}
.frame .pg-track {
  position: absolute;
  inset: 0;
}
.pg-lane {
  position: absolute;
  top: 0;
  bottom: 0;
}
.pg-lane.middle {
  background: #fff3c41f;
  border-left: 2px dashed #fff3c480;
  border-right: 2px dashed #fff3c480;
}
.pg-dot {
  position: absolute;
  top: 50%;
  width: 1.35rem;
  height: 1.35rem;
  translate: -50% -50%;
  border-radius: 50%;
  background: var(--pg-ok);
  border: 3px solid #04161b;
  box-shadow: 0 0 0.6rem #0008;
  transition:
    left 60ms linear,
    background 120ms;
}
.frame .pg-dot {
  top: auto;
  bottom: 6%;
  translate: -50% 0;
}
.near .pg-dot {
  background: var(--pg-near);
}
.out .pg-dot {
  background: var(--pg-out);
}
.near .pg-track {
  border-color: var(--pg-near);
}
.out .pg-track {
  border-color: var(--pg-out);
}
.pg-warning {
  margin: 0;
  padding: 0.45rem 1.1rem;
  border-radius: 2rem;
  background: #04161be6;
  color: var(--pg-near);
  font-weight: 800;
  font-size: clamp(0.9rem, 1.9vh, 1.35rem);
  white-space: nowrap;
  text-shadow: 0 1px 3px #000a;
}
.out .pg-warning {
  color: #ff8a7d;
}
.frame .pg-warning {
  position: absolute;
  left: 50%;
  top: 6%;
  translate: -50% 0;
}
@media (prefers-reduced-motion: reduce) {
  .pg-dot {
    transition: none;
  }
}
</style>
