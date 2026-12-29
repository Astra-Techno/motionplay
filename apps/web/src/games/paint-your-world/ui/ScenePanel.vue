<script setup lang="ts">
import { computed, ref } from 'vue';
import type { BackgroundId } from '../core/types';
import { modeOf } from '../modes';
import { backgroundIds, backgroundLooks } from '../render/backgrounds';
import { tools } from '../state';
import { nameOf, t } from '../words';
import { placeArt } from './placeArt';
import { placePictures } from './places';
import { scenePicture } from './pictures';
import PwRows from './PwRows.vue';

const mode = modeOf(tools.mode);
const places = mode.places ?? [];
const tab = ref<'places' | 'looks'>(places.length ? 'places' : 'looks');
const looks = computed(() =>
  backgroundIds.filter((id) => id !== 'event' || tools.mode === 'celebration'),
);
const here = computed(() => tools.place ?? places[0]?.id);
/** Choosing a place also leaves a plain background that was chosen before. */
const settle = (id: string): void =>
  void Object.assign(tools, { place: id, background: mode.start.background });
const take = (id: BackgroundId): void => void (tools.background = id);
</script>

<template>
  <div class="panel" data-testid="pw-panel-background">
    <div class="pw-glass">
      <header>
        <h2>{{ t('chooseBackground') }}</h2>
        <div v-if="places.length" class="tabs" role="tablist" data-row>
          <button
            v-for="k in ['places', 'looks'] as const"
            :key="k"
            type="button"
            role="tab"
            data-hand
            :aria-selected="tab === k"
            :data-testid="`pw-tab-${k}`"
            @click="tab = k"
          >
            {{ t(k) }}
          </button>
        </div>
      </header>
      <div
        class="grid"
        role="radiogroup"
        :style="{
          gridTemplateColumns: `repeat(${tab === 'places' && places.length < 7 ? 3 : 4}, auto)`,
        }"
      >
        <template v-if="tab === 'places'">
          <PwRows v-slot="{ item: p }" :items="places" :columns="3"
            ><button
              type="button"
              role="radio"
              class="pick wide"
              data-hand
              :aria-checked="here === p.id"
              :data-testid="`pw-place-${p.id}`"
              @click="settle(p.id)"
            >
              <img
                :src="
                  p.picture ??
                  placeArt[p.id] ??
                  placePictures[p.id] ??
                  scenePicture(tools.background)
                "
                alt=""
              />
              <span class="name">{{ nameOf(p.name) }}</span>
            </button></PwRows
          >
        </template>
        <template v-else>
          <PwRows v-slot="{ item: id }" :items="looks" :columns="4"
            ><button
              type="button"
              role="radio"
              class="pick wide"
              data-hand
              :aria-checked="tools.background === id"
              :data-testid="`pw-background-${id}`"
              @click="take(id)"
            >
              <img :src="scenePicture(id)" alt="" />
              <span class="name">{{ nameOf(backgroundLooks[id].name) }}</span>
            </button></PwRows
          >
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pw .wide {
  width: calc(var(--u) * 9.2);
}
@media (orientation: portrait) {
  .pw .wide {
    width: auto;
  }
}
</style>
