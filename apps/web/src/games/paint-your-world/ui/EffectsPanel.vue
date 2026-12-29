<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { settings, tools, view } from '../state';
import { t } from '../words';
import { cellPictures, wantCells } from './pictures';

/** The places of the other modes are deep already. */
const flatModes = ['free', 'symmetry', 'celebration'];
const canDeep = computed(() => view.canDeep && flatModes.includes(tools.mode));
onMounted(() => wantCells([1, 2, 63]));
</script>

<template>
  <div class="panel" data-testid="pw-panel-effects">
    <div class="pw-glass effects">
      <div data-row>
        <button
          type="button"
          class="beauty"
          role="switch"
          data-hand
          data-row-here
          :disabled="settings.fewerEffects"
          :aria-checked="tools.effects && !settings.fewerEffects"
          data-testid="pw-beauty"
          @click="tools.effects = !tools.effects"
        >
          <span class="sky">
            <template v-for="(c, i) in [2, 1, 63, 1, 2]" :key="i">
              <img v-if="cellPictures[c]" :src="cellPictures[c]" alt="" />
            </template>
          </span>
          <span class="words">
            <strong>{{ t('beauty') }}</strong>
            <span class="pw-small">{{ t('beautyLine') }}</span>
          </span>
          <span class="pw-switch" :aria-checked="tools.effects && !settings.fewerEffects"
            ><i></i
          ></span>
        </button>
      </div>
      <template v-if="canDeep">
        <div class="pw-row" data-row>
          <button
            v-for="c in ['flat', 'immersive'] as const"
            :key="c"
            type="button"
            class="pw-btn"
            data-hand
            :aria-pressed="tools.canvas === c"
            :data-testid="`pw-canvas-${c}`"
            @click="tools.canvas = c"
          >
            {{ t(c === 'flat' ? 'flat' : 'deep') }}
          </button>
        </div>
        <div v-if="tools.canvas === 'immersive'" class="pw-row" data-row>
          <button
            v-for="d in ['near', 'middle', 'far'] as const"
            :key="d"
            type="button"
            class="pw-btn"
            data-hand
            :aria-pressed="tools.depth === d"
            :data-testid="`pw-depth-${d}`"
            @click="tools.depth = d"
          >
            {{ t(d) }}
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.effects {
  display: grid;
  gap: calc(var(--u) * 0.8);
}
.pw .beauty {
  display: flex;
  align-items: center;
  gap: calc(var(--u) * 1.2);
  max-width: calc(var(--u) * 38);
  padding: calc(var(--u) * 0.8) calc(var(--u) * 1);
}
.sky {
  position: relative;
  flex: none;
  width: calc(var(--u) * 7.5);
  height: calc(var(--u) * 4.4);
}
.sky img {
  position: absolute;
  mix-blend-mode: screen;
  transition: opacity 0.4s;
}
.sky img:nth-child(1) {
  inset: -8% auto auto 28%;
  height: 100%;
}
.sky img:nth-child(2) {
  inset: 0 auto auto 0;
  height: 62%;
}
.sky img:nth-child(3) {
  inset: 38% auto auto 46%;
  height: 74%;
}
.sky img:nth-child(4) {
  inset: 34% auto auto 74%;
  height: 46%;
}
.sky img:nth-child(5) {
  inset: 56% auto auto 14%;
  height: 48%;
}
.beauty[aria-checked='false'] .sky img {
  opacity: 0.22;
}
.words {
  flex: 1;
}
.words strong {
  display: block;
  font-size: calc(var(--u) * 1.2);
  font-weight: 600;
}
.words .pw-small {
  display: block;
}
@media (orientation: portrait) {
  .sky {
    display: none;
  }
}
</style>
