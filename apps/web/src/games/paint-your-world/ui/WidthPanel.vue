<script setup lang="ts">
import { computed } from 'vue';
import { brushOf } from '../brushes';
import { colourAt, paletteOf } from '../core/palettes';
import { settings, tools } from '../state';
import { t } from '../words';
import { flow } from './flow';
import { css } from './pictures';
import { nearestWidth, widthsOf } from './widths';

const list = computed(() =>
  tools.erase ? [0.5, 0.8, 1.2, 1.8, 2.6] : widthsOf(brushOf(tools.brush)),
);
const now = computed(() => nearestWidth(list.value, tools.width));
const stops = computed(() => {
  const p = paletteOf(tools.palette);
  return tools.erase ? ['#fff', '#fff', '#fff'] : [0, 0.3, 0.6].map((u) => css(colourAt(p, u)));
});
/** Half as thick again for the eye: the sizes on the picture are far apart. */
const thick = (i: number): number => [2.5, 6, 11, 18, 28][i]!;
const canStretch = computed(() => flow.camera && settings.both && !settings.single);
</script>

<template>
  <div class="panel" data-testid="pw-panel-width">
    <div class="pw-glass">
      <header>
        <h2>{{ t(tools.erase ? 'eraserWidth' : 'chooseWidth') }}</h2>
        <div v-if="canStretch" data-row>
          <button
            type="button"
            class="pw-switch"
            role="switch"
            data-hand
            :aria-checked="settings.stretch"
            data-testid="pw-stretch"
            @click="settings.stretch = !settings.stretch"
          >
            <i></i>{{ t('stretch') }}
          </button>
        </div>
      </header>
      <svg width="0" height="0" class="defs" aria-hidden="true">
        <linearGradient id="pw-width" gradientUnits="userSpaceOnUse" x1="-46" x2="46">
          <stop v-for="(c, i) in stops" :key="i" :offset="i / 2" :stop-color="c" />
        </linearGradient>
      </svg>
      <div class="sizes" role="radiogroup" data-row>
        <button
          v-for="(w, i) in list"
          :key="i"
          type="button"
          role="radio"
          class="size"
          data-hand
          :aria-label="`${i + 1}`"
          :aria-checked="i === now"
          :data-testid="`pw-width-${i + 1}`"
          @click="tools.width = w"
        >
          <svg viewBox="-60 -40 120 80" aria-hidden="true">
            <path d="M-40 12C-20-26 14 28 40-12" stroke="url(#pw-width)" :stroke-width="thick(i)" />
          </svg>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.defs {
  position: absolute;
}
.sizes {
  display: flex;
  gap: calc(var(--u) * 0.55);
}
.pw .size {
  flex: 1 1 calc(var(--u) * 7.4);
  min-width: 0;
  height: min(calc(var(--u) * 6.4), 30vh);
  display: grid;
  place-items: center;
  background: var(--raised);
  border: 1px solid transparent;
}
.pw .size[aria-checked='true'] {
  background: var(--gold-soft);
  border-color: var(--gold);
}
.size svg {
  width: 88%;
  max-height: 88%;
}
.size path {
  fill: none;
  stroke-linecap: round;
}
</style>
