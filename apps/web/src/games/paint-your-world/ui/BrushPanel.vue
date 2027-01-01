<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { brushes } from '../brushes';
import type { BrushId } from '../core/types';
import { modeOf } from '../modes';
import { act, tools, view } from '../state';
import { nameOf, t } from '../words';
import { cellPictures, wantCells } from './pictures';
import PwRows from './PwRows.vue';

const mode = modeOf(tools.mode);
const things = mode.elements ?? [];
const list = brushes.filter((b) => !mode.brushes || mode.brushes.includes(b.id));
const tab = ref<'things' | 'brushes'>(
  things.length && (tools.element || tools.erase) ? 'things' : 'brushes',
);
const columns = computed(() => {
  const n = tab.value === 'things' ? things.length : list.length;
  return n <= 4 ? n : n <= 6 ? 3 : n <= 8 ? 4 : 5;
});
onMounted(() => wantCells(things.map((e) => e.cell)));
/** Chosen: the picture shows it for a moment, and the hand paints on. */
const paintOn = (): void => void setTimeout(() => act.closeMenu(), 380);
function take(id: BrushId): void {
  Object.assign(tools, { brush: id, element: null, erase: false });
  paintOn();
}
function grow(id: string): void {
  Object.assign(tools, { element: id, erase: false });
  paintOn();
}
</script>

<template>
  <div class="panel" data-testid="pw-panel-brush">
    <div class="pw-glass">
      <header>
        <h2>{{ t('chooseBrush') }}</h2>
        <div v-if="things.length" class="tabs" role="tablist" data-row>
          <button
            v-for="k in ['things', 'brushes'] as const"
            :key="k"
            type="button"
            role="tab"
            data-hand
            :aria-selected="tab === k"
            :data-testid="`pw-tab-${k}`"
            @click="tab = k"
          >
            {{ t(k === 'things' ? 'grow' : 'brushes') }}
          </button>
        </div>
      </header>
      <div
        class="grid"
        role="radiogroup"
        :style="{ gridTemplateColumns: `repeat(${columns}, auto)` }"
      >
        <template v-if="tab === 'things'">
          <PwRows v-slot="{ item: e }" :items="things" :columns="columns"
            ><button
              type="button"
              role="radio"
              class="pick thing"
              data-hand
              :aria-checked="tools.element === e.id && !tools.erase"
              :data-testid="`pw-element-${e.id}`"
              @click="grow(e.id)"
            >
              <img
                v-if="e.picture ?? cellPictures[e.cell]"
                :src="e.picture ?? cellPictures[e.cell]"
                alt=""
              />
              <span class="name">{{ nameOf(e.name) }}</span>
            </button></PwRows
          >
        </template>
        <template v-else>
          <PwRows v-slot="{ item: b }" :items="list" :columns="columns"
            ><button
              type="button"
              role="radio"
              class="pick"
              data-hand
              :aria-checked="tools.brush === b.id && !tools.element && !tools.erase"
              :data-testid="`pw-brush-${b.id}`"
              @click="take(b.id)"
            >
              <img v-if="view.previews[b.id]" :src="view.previews[b.id]" alt="" />
              <span class="name">{{ nameOf(b.name) }}</span>
            </button></PwRows
          >
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pw .thing img {
  inset: 6% 0 auto;
  height: 72%;
  object-fit: contain;
}
.pw .thing .name {
  text-align: center;
  background: none;
}
</style>
