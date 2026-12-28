<script setup lang="ts">
/** A screen that is run by leaning and raised hands, for places where nobody should touch it. */
import { defineAsyncComponent, ref } from 'vue';
import { filmOf, posterOf } from '../../experiences';
import EndCall from '../../parts/EndCall.vue';
import FilmView from '../../parts/FilmView.vue';
import PageHero from '../../parts/PageHero.vue';
import CameraNote from '../parts/CameraNote.vue';
import DemoNotes from '../parts/DemoNotes.vue';
import { useSite } from '../site';
const MoveMode = defineAsyncComponent(() => import('../parts/MoveMode.vue'));

const { t } = useSite();
const playing = ref<{ moves: boolean } | null>(null);
</script>

<template>
  <div>
    <PageHero :title="t.gestures.title" :lead="t.gestures.lead">
      <button
        class="btn"
        type="button"
        data-testid="moves-start"
        @click="playing = { moves: true }"
      >
        {{ t.gestures.start }}
      </button>
      <button
        class="btn line"
        type="button"
        data-testid="moves-keys"
        @click="playing = { moves: false }"
      >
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
    <DemoNotes :around="t.gestures" camera />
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
