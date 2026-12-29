<script setup lang="ts">
/** The canvas is fitted to the player's arms: seated or standing, one hand or two. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Range } from '../core/hands';
import { act, settings, view } from '../state';
import { t, type WordKey } from '../words';
import { afterReach, flow } from './flow';
import PwIcon from './PwIcon.vue';

const emit = defineEmits<{ preview: [el: HTMLElement | null] }>();
/** What the camera sees, small: enough to step into the picture. It never leaves the device. */
const mirror = ref<HTMLElement | null>(null);
onMounted(() => emit('preview', mirror.value));
onBeforeUnmount(() => emit('preview', null));

const done = ref(false);
onMounted(() => act.findReach());
watch(
  () => view.reach,
  (r) => {
    if (r === 1 && !done.value) done.value = true;
  },
);
const line = computed<WordKey>(() => {
  if (done.value) return 'reachDone';
  if (view.lost) return 'reachWait';
  return settings.single || !settings.both ? 'reachOne' : 'reachLine';
});
const TURN = 2 * Math.PI * 92;
const seat = (seated: boolean): void => void (settings.seated = seated);
function hands(which: 'both' | 'left' | 'right'): void {
  settings.both = which === 'both';
  if (which !== 'both') settings.hand = which;
}
const handsNow = computed(() => (settings.both ? 'both' : settings.hand));
function size(range: Range): void {
  settings.reach = null;
  settings.range = range;
  afterReach();
}
const ranges: readonly Range[] = ['small', 'normal', 'wide'];
</script>

<template>
  <section class="pw-screen reach" :class="{ done }" data-testid="pw-reach">
    <div class="shade"></div>
    <header data-row>
      <button
        type="button"
        class="pw-round"
        data-hand
        data-testid="pw-back"
        :aria-label="t('back')"
        @click="act.go(flow.reachFrom)"
      >
        <PwIcon name="back" />
      </button>
      <h1 class="pw-title">{{ t('reachTitle') }}</h1>
      <button
        type="button"
        class="pw-btn plain skip"
        data-hand
        data-testid="pw-skip"
        @click="afterReach"
      >
        {{ t('skip') }}
      </button>
    </header>

    <div ref="mirror" class="mirror" :class="{ gone: done }" aria-hidden="true"></div>
    <div class="middle">
      <svg viewBox="-200 -120 400 240" aria-hidden="true">
        <g class="arcs">
          <path d="M-22-38C-60-92-150-84-158-14C-164 44-98 66-44 26" />
          <path d="M22-38C60-92 150-84 158-14C164 44 98 66 44 26" />
        </g>
        <circle class="track" r="92" />
        <circle
          class="turn"
          r="92"
          :stroke-dasharray="TURN"
          :stroke-dashoffset="TURN * (1 - (done ? 1 : (view.reach ?? 0)))"
        />
        <!-- Somebody with both arms open: lit as soon as the camera has them. -->
        <g class="figure" :class="{ seen: !view.lost }">
          <circle cy="-34" r="12" />
          <path
            d="M-15-12C-7-18 7-18 15-12L44-30M-15-12L-44-30M-13-11L-10 30M13-11L10 30M-10 30C-4 33 4 33 10 30"
          />
        </g>
        <path v-if="done" class="tick" d="M-24 70l16 15 32-34" />
      </svg>
      <p class="seen" role="status" data-testid="pw-reach-state">
        <i :class="{ on: !view.lost }"></i>{{ t(view.lost ? 'reachWait' : 'reachSeen') }}
      </p>
      <p v-if="!view.lost || done" class="what">{{ t(line) }}</p>
    </div>

    <footer class="pw-glass">
      <button
        v-if="done"
        type="button"
        class="pw-btn gold"
        data-hand
        data-primary
        data-row
        data-testid="pw-next"
        @click="afterReach"
      >
        {{ t('next') }}<PwIcon name="next" />
      </button>
      <template v-else>
        <div class="pw-row" role="radiogroup" data-row>
          <button
            v-for="s in [false, true]"
            :key="String(s)"
            type="button"
            role="radio"
            class="pw-btn quiet"
            data-hand
            :data-primary="!s || undefined"
            :aria-checked="settings.seated === s"
            @click="seat(s)"
          >
            {{ t(s ? 'seated' : 'standing') }}
          </button>
        </div>
        <div class="pw-row" role="radiogroup" data-row>
          <button
            v-for="h in ['left', 'both', 'right'] as const"
            :key="h"
            type="button"
            role="radio"
            class="pw-btn quiet"
            data-hand
            :aria-checked="handsNow === h"
            @click="hands(h)"
          >
            {{ t(h === 'both' ? 'bothHands' : h === 'left' ? 'leftHand' : 'rightHand') }}
          </button>
        </div>
        <div class="pw-row sizes" data-row>
          <span class="pw-small">{{ t('orChoose') }}</span>
          <button
            v-for="r in ranges"
            :key="r"
            type="button"
            class="pw-btn quiet"
            data-hand
            :data-testid="`pw-reach-${r}`"
            @click="size(r)"
          >
            {{ t(r) }}
          </button>
        </div>
      </template>
    </footer>
  </section>
</template>

<style scoped>
.shade {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% 45%, rgb(6 7 12 / 0.35), rgb(4 5 10 / 0.86));
}
header {
  position: absolute;
  inset: var(--edge) var(--edge) auto;
  display: flex;
  align-items: center;
  gap: calc(var(--u) * 1);
}
.skip {
  margin-left: auto;
}
.middle {
  position: absolute;
  inset: calc(var(--u) * 4.4) 0 calc(var(--u) * 8.4);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: calc(var(--u) * 0.5);
  text-align: center;
}
.mirror {
  position: absolute;
  top: calc(var(--edge) + var(--u) * 4.2);
  right: var(--edge);
  overflow: hidden;
  width: calc(var(--u) * 11);
  aspect-ratio: 4 / 3;
  background: rgb(0 0 0 / 0.5);
  border: 1px solid var(--line);
  border-radius: calc(var(--u) * 0.9);
  transition: opacity 0.5s;
}
.mirror.gone {
  opacity: 0;
}
svg {
  height: min(46vh, 100%);
  max-width: 92vw;
  min-height: 0;
  overflow: visible;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.middle p {
  padding: 0 1em;
}
.what {
  font-size: calc(var(--u) * 1.25);
}
.track {
  stroke: var(--faint);
  stroke-width: 2;
}
.turn {
  stroke: var(--gold);
  stroke-width: 4;
  transform: rotate(-90deg);
  transition: stroke-dashoffset 0.3s linear;
}
.arcs path {
  stroke: var(--gold);
  stroke-width: 3;
  stroke-dasharray: 90 400;
  animation: sweep 3.2s ease-in-out infinite;
  opacity: 0.85;
}
.done .arcs {
  opacity: 0;
}
@keyframes sweep {
  from {
    stroke-dashoffset: 90;
  }
  to {
    stroke-dashoffset: -400;
  }
}
.figure {
  stroke: rgb(244 241 234 / 0.4);
  stroke-width: 5;
  transition: stroke 0.5s;
}
.figure.seen {
  stroke: #fff;
  filter: drop-shadow(0 0 9px rgb(233 196 106 / 0.8));
}
.tick {
  stroke: var(--gold);
  stroke-width: 7;
}
.seen {
  display: flex;
  align-items: center;
  gap: 0.6em;
  color: var(--dim);
}
.seen i {
  width: 0.7em;
  height: 0.7em;
  background: var(--faint);
  border-radius: 50%;
}
.seen i.on {
  background: #7ee2a8;
  box-shadow: 0 0 0.8em rgb(126 226 168 / 0.8);
}
footer {
  position: absolute;
  bottom: var(--edge);
  left: 50%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: calc(var(--u) * 0.2) calc(var(--u) * 1.4);
  width: max-content;
  max-width: calc(100% - 2 * var(--edge));
  padding: calc(var(--u) * 0.45) calc(var(--u) * 0.7);
  border-radius: calc(var(--u) * 2);
  transform: translateX(-50%);
}
footer .pw-row {
  flex-wrap: nowrap;
  align-items: center;
  gap: calc(var(--u) * 0.25);
}
.pw footer .pw-btn {
  min-height: calc(var(--u) * 2.7);
  padding: 0.35em 1em;
}
@media (orientation: portrait) {
  .mirror {
    right: 50%;
    width: calc(var(--u) * 9);
    transform: translateX(50%);
  }
  .middle {
    bottom: calc(var(--u) * 13);
  }
  footer {
    width: calc(100% - 2 * var(--edge));
  }
  .sizes {
    flex-wrap: wrap !important;
    justify-content: center;
  }
}
</style>
