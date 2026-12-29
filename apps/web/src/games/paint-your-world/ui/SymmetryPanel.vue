<script setup lang="ts">
import { symmetryKinds } from '../core/symmetry';
import { tools } from '../state';
import { nameOf, t } from '../words';
import { symmetryNames } from './names';
import PwRows from './PwRows.vue';
import SymmetryIcon from './SymmetryIcon.vue';
</script>

<template>
  <div class="panel" data-testid="pw-panel-symmetry">
    <div class="pw-glass">
      <header>
        <h2>{{ t('chooseSymmetry') }}</h2>
        <div data-row>
          <button
            type="button"
            class="pw-switch"
            role="switch"
            data-hand
            :aria-checked="tools.guides"
            data-testid="pw-guides"
            @click="tools.guides = !tools.guides"
          >
            <i></i>{{ t('guides') }}
          </button>
        </div>
      </header>
      <div class="grid kinds" role="radiogroup">
        <PwRows v-slot="{ item: k }" :items="symmetryKinds" :columns="5"
          ><button
            type="button"
            role="radio"
            class="kind"
            data-hand
            :aria-checked="tools.symmetry === k"
            :data-testid="`pw-symmetry-${k}`"
            @click="tools.symmetry = k"
          >
            <SymmetryIcon :kind="k" />
            <span>{{ nameOf(symmetryNames[k]) }}</span>
          </button></PwRows
        >
      </div>
    </div>
  </div>
</template>

<style scoped>
.kinds {
  grid-template-columns: repeat(5, auto);
}
.pw .kind {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: calc(var(--u) * 0.35);
  width: calc(var(--u) * 7.4);
  height: min(calc(var(--u) * 6.6), 27vh);
  background: var(--raised);
  border: 1px solid transparent;
}
.pw .kind[aria-checked='true'] {
  color: var(--gold);
  background: var(--gold-soft);
  border-color: var(--gold);
}
.kind .symmetry {
  width: min(calc(var(--u) * 3.6), 13vh);
  height: min(calc(var(--u) * 3.6), 13vh);
}
.kind span {
  font-size: max(13px, calc(var(--u) * 0.82));
  text-align: center;
  line-height: 1.25;
}
@media (orientation: portrait) {
  .pw .kind {
    width: auto;
    height: calc(var(--u) * 5.2);
  }
}
</style>
