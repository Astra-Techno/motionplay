<script setup lang="ts">
/** Live body tracking: the visitor in front of the camera, a character that does the same. */
import { nextTick, ref } from 'vue';
import { track } from '../../analytics/base';
import { filmOf, posterOf } from '../../experiences';
import EndCall from '../../parts/EndCall.vue';
import FilmView from '../../parts/FilmView.vue';
import PageHero from '../../parts/PageHero.vue';
import CameraNote from '../parts/CameraNote.vue';
import { later } from '../parts/later';
import ShareSheet from '../parts/ShareSheet.vue';
import { useSite } from '../site';
const TwinTry = later(() => import('../parts/TwinTry.vue'));

const { t } = useSite();
const playing = ref<{ moves: boolean } | null>(null);
const sheet = ref<InstanceType<typeof ShareSheet> | null>(null);
function play(moves: boolean) {
  playing.value = { moves };
  track('demo_start', { demo: 'dance' });
}
async function save(lit: number) {
  playing.value = null;
  await nextTick(); // so that the focus comes back to the page, not to a button that is gone
  void sheet.value?.open({
    cover: 'dance-twin',
    title: 'Dance Twin',
    points: `${lit} / 3`,
    line: t.value.dance.line,
  });
}
</script>

<template>
  <div>
    <PageHero :title="t.dance.title" :lead="t.dance.lead">
      <button class="btn" type="button" data-testid="twin-start" @click="play(true)">
        {{ t.dance.start }}
      </button>
    </PageHero>
    <section class="tool on-deep">
      <FilmView
        class="film"
        :src="filmOf('dance-twin')"
        :poster="posterOf('dance-twin')"
        :alt="t.dance.film"
        sizes="(min-width: 900px) 66vw, 100vw"
        first
      />
      <div class="side stack">
        <CameraNote :mb="25" />
        <button class="btn line" type="button" data-testid="twin-alone" @click="play(false)">
          {{ t.dance.without }}
        </button>
      </div>
    </section>
    <EndCall :title="t.dance.end.title" :lead="t.dance.end.lead" solution="events" />
    <TwinTry v-if="playing" :moves="playing.moves" @leave="playing = null" @save="save" />
    <ShareSheet ref="sheet" />
  </div>
</template>

<style scoped>
.tool {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
}
.film {
  /* Both: else a side column taller than 16 : 9 makes the film wider than its place. */
  width: 100%;
  height: 100%;
}
.side {
  align-content: center;
  padding: clamp(36px, 4vw, 72px) var(--gap) clamp(36px, 4vw, 72px) clamp(24px, 3.4vw, 60px);
}
@media (max-width: 1100px) {
  .tool {
    grid-template-columns: minmax(0, 1fr);
  }
  .film {
    height: auto;
  }
  .side {
    padding-inline: var(--gap);
  }
}
</style>
