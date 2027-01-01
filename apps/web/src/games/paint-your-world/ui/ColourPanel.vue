<script setup lang="ts">
import { computed, ref } from 'vue';
import { palettes, paletteOf, type PaletteDefinition } from '../core/palettes';
import { act, settings, tools } from '../state';
import { nameOf, t } from '../words';
import PwRows from './PwRows.vue';
import { css, strip, strokeMask } from './pictures';

/** With both hands painting, each can have colours of its own. */
const two = computed(() => settings.both && !settings.single && settings.activation !== 'one-hand');
const main = ref(true);
const other = computed(() => (settings.hand === 'left' ? 'right' : 'left'));
const now = computed(() => (main.value ? tools.palette : (tools.secondPalette ?? null)));
const mixes = computed<readonly PaletteDefinition[]>(() => [
  ...palettes.filter((p) => p.kind !== 'colour'),
  ...(tools.mode === 'celebration' ? [paletteOf('event')] : []),
]);
const singles = palettes.filter((p) => p.kind === 'colour');
const mask = `url(${strokeMask()})`;
function take(p: PaletteDefinition): void {
  tools.erase = false;
  if (main.value) tools.palette = p.id;
  else tools.secondPalette = p.id;
  if (!two.value) setTimeout(() => act.closeMenu(), 380);
}
const drop = (p: PaletteDefinition): string =>
  `radial-gradient(circle at 34% 28%, ${css(p.stops[1] ?? p.stops[0]!)}, ${css(p.stops[0]!)} 62%)`;
</script>

<template>
  <div class="panel" data-testid="pw-panel-colour">
    <div class="pw-glass">
      <header>
        <h2>{{ t('chooseColour') }}</h2>
        <div v-if="two" class="tabs" role="tablist" data-row>
          <button
            type="button"
            role="tab"
            data-hand
            :aria-selected="main"
            data-testid="pw-colour-main"
            @click="main = true"
          >
            {{ t(settings.hand === 'left' ? 'leftHand' : 'rightHand') }}
          </button>
          <button
            type="button"
            role="tab"
            data-hand
            :aria-selected="!main"
            data-testid="pw-colour-other"
            @click="main = false"
          >
            {{ t(other === 'left' ? 'leftHand' : 'rightHand') }}
          </button>
        </div>
      </header>
      <div class="mixes" role="radiogroup">
        <PwRows v-slot="{ item: p }" :items="mixes" :columns="5"
          ><button
            type="button"
            role="radio"
            class="mix"
            data-hand
            :aria-checked="now === p.id"
            :data-testid="`pw-palette-${p.id}`"
            @click="take(p)"
          >
            <i :style="{ background: strip(p), '--mask': mask }"></i>
            <span>{{ nameOf(p.name) }}</span>
          </button></PwRows
        >
      </div>
      <div class="singles" role="radiogroup" data-row>
        <button
          v-for="p in singles"
          :key="p.id"
          type="button"
          role="radio"
          class="drop"
          data-hand
          :aria-label="nameOf(p.name)"
          :aria-checked="now === p.id"
          :data-testid="`pw-palette-${p.id}`"
          @click="take(p)"
        >
          <i :style="{ background: drop(p) }"></i>
        </button>
        <button
          v-if="two && !main"
          type="button"
          class="pw-btn same"
          data-hand
          :aria-pressed="tools.secondPalette === null"
          data-testid="pw-colour-same"
          @click="tools.secondPalette = null"
        >
          {{ t('sameColours') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mixes {
  display: grid;
  grid-template-columns: repeat(5, auto);
  gap: calc(var(--u) * 0.45);
}
.pw .mix {
  width: calc(var(--u) * 7.4);
  padding: calc(var(--u) * 0.5) calc(var(--u) * 0.6) calc(var(--u) * 0.45);
  background: var(--raised);
  border: 1px solid transparent;
}
.mix i {
  display: block;
  height: min(calc(var(--u) * 2.7), 10vh);
  -webkit-mask: var(--mask) center / 100% 100% no-repeat;
  mask: var(--mask) center / 100% 100% no-repeat;
}
.mix span {
  display: block;
  margin-top: 0.2em;
  overflow: hidden;
  font-size: max(13px, calc(var(--u) * 0.82));
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pw .mix[aria-checked='true'],
.pw .drop[aria-checked='true'] {
  background: var(--gold-soft);
  border-color: var(--gold);
}
.singles {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: calc(var(--u) * 0.5);
  margin-top: calc(var(--u) * 0.7);
}
.pw .drop {
  width: calc(var(--u) * 4.4);
  height: min(calc(var(--u) * 4.4), 15vh);
  display: grid;
  place-items: center;
  border: 1px solid transparent;
}
.drop i {
  width: min(calc(var(--u) * 3), 10.5vh);
  height: min(calc(var(--u) * 3), 10.5vh);
  border-radius: 50%;
  box-shadow: inset 0 0 calc(var(--u) * 0.5) rgb(0 0 0 / 0.25);
}
@media (orientation: portrait) {
  .mixes {
    grid-template-columns: repeat(3, 1fr);
    gap: calc(var(--u) * 0.3);
  }
  .pw .mix {
    width: auto;
    padding: calc(var(--u) * 0.35);
  }
  .mix i {
    height: calc(var(--u) * 1.4);
  }
  .singles {
    flex-wrap: wrap;
    gap: 2px;
  }
  .pw .drop {
    width: calc(var(--u) * 3.4);
    height: calc(var(--u) * 3.4);
  }
  .drop i {
    width: calc(var(--u) * 2.5);
    height: calc(var(--u) * 2.5);
  }
}
</style>
