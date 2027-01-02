<script setup lang="ts">
/** A screen that is run by leaning and raised hands, for places where nobody should touch it. */
import { ref } from 'vue';
import { track } from '../../analytics/base';
import { filmOf, posterOf } from '../../experiences';
import EndCall from '../../parts/EndCall.vue';
import FilmView from '../../parts/FilmView.vue';
import PageHero from '../../parts/PageHero.vue';
import CameraNote from '../parts/CameraNote.vue';
import { later } from '../parts/later';
import { useSite } from '../site';
const MoveMode = later(() => import('../parts/MoveMode.vue'));

const { t } = useSite();
const playing = ref<{ moves: boolean } | null>(null);
/** It has no end of its own, so none is counted. */
function play(moves: boolean) {
  playing.value = { moves };
  track('demo_start', { demo: 'gestures' });
}
</script>

<template>
  <div>
    <PageHero :title="t.gestures.title" :lead="t.gestures.lead">
      <button class="btn" type="button" data-testid="moves-start" @click="play(true)">
        {{ t.gestures.start }}
      </button>
      <button class="btn line" type="button" data-testid="moves-keys" @click="play(false)">
        {{ t.gestures.without }}
      </button>
    </PageHero>
    <FilmView
      :src="filmOf('skybound')"
      :poster="posterOf('skybound')"
      :alt="t.gestures.film"
      shape="21 / 9"
      first
    />
    <section class="sec on-deep">
      <div class="wrap cols">
        <div class="c7 stack big">
          <h2>{{ t.gestures.how }}</h2>
          <ol class="rules">
            <li v-for="g in t.gestures.list" :key="g.name">
              <h3>{{ g.name }}</h3>
              <p class="quiet">{{ g.text }}</p>
            </li>
          </ol>
        </div>
        <CameraNote class="end4" :mb="21" />
      </div>
    </section>
    <EndCall :title="t.gestures.end.title" :lead="t.gestures.end.lead" solution="malls" />
    <MoveMode v-if="playing" :moves="playing.moves" @leave="playing = null" />
  </div>
</template>

<style scoped>
ol {
  width: 100%;
}
li {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 24px;
}
@media (max-width: 620px) {
  li {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
