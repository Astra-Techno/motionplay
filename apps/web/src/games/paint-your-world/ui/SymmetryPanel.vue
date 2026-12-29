<script setup lang="ts">
import { symmetryKinds } from '../core/symmetry';
import { templateIds, templateOf, type TemplateId } from '../core/templates';
import { tools } from '../state';
import { nameOf, t } from '../words';
import { symmetryNames, templateNames } from './names';
import PwRows from './PwRows.vue';
import SymmetryIcon from './SymmetryIcon.vue';

/** With its symmetry, so that one traced petal becomes all of them; once more takes it away. */
function trace(id: TemplateId): void {
  tools.template = tools.template === id ? null : id;
  if (tools.template) tools.symmetry = templateOf(id).symmetry;
}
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
      <div class="grid kinds" :class="{ tight: tools.mode === 'symmetry' }" role="radiogroup">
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
      <template v-if="tools.mode === 'symmetry'">
        <h3>{{ t('trace') }}</h3>
        <div class="grid kinds tight" data-row>
          <button
            v-for="id in templateIds"
            :key="id"
            type="button"
            class="kind template"
            data-hand
            :aria-pressed="tools.template === id"
            :data-testid="`pw-template-${id}`"
            @click="trace(id)"
          >
            <svg viewBox="-3.8 -3.8 7.6 7.6" aria-hidden="true">
              <path :d="templateOf(id).path" />
            </svg>
            <span>{{ nameOf(templateNames[id]) }}</span>
          </button>
        </div>
      </template>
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
.pw .tight .kind {
  height: min(calc(var(--u) * 4.8), 15.4vh);
}
.pw .tight .symmetry {
  width: min(calc(var(--u) * 2.7), 9vh);
  height: min(calc(var(--u) * 2.7), 9vh);
}
.pw h3 {
  margin: calc(var(--u) * 0.6) 0 calc(var(--u) * 0.4);
  font-size: calc(var(--u) * 1.05);
  font-weight: 600;
}
.pw .template {
  height: min(calc(var(--u) * 5.8), 18.4vh);
}
.template svg {
  width: min(calc(var(--u) * 3.6), 11.6vh);
  height: min(calc(var(--u) * 3.6), 11.6vh);
  fill: none;
  stroke: currentColor;
  stroke-width: 0.1;
}
.pw .kind[aria-pressed='true'],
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
  /* Everything of Magic Symmetry has to fit above the dock. */
  .pw .panel .grid.tight {
    grid-template-columns: repeat(5, 1fr) !important;
  }
  .pw .tight .kind {
    height: calc(var(--u) * 5.6);
    padding: 0;
  }
  .pw .template svg {
    width: calc(var(--u) * 2.9);
    height: calc(var(--u) * 2.9);
  }
  .pw .tight .kind span {
    font-size: calc(var(--u) * 0.74);
  }
}
</style>
