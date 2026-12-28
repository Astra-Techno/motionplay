<script setup lang="ts">
/** Opens the page that is run by moves, camera or not. */
import { defineAsyncComponent, ref } from 'vue';
import { useCamera } from '../../body/useCamera';
import { useSite } from '../site';
import DrawnPlayer from './DrawnPlayer.vue';
const MoveMode = defineAsyncComponent(() => import('./MoveMode.vue'));

const { t } = useSite();
const camera = useCamera();
const on = ref(false);
const button = ref<HTMLButtonElement | null>(null);
function start() {
  on.value = true;
  void camera.start();
}
function leave() {
  on.value = false;
  camera.stop();
  button.value?.focus();
}
</script>

<template>
  <section class="moves">
    <div class="wrap inside">
      <div class="shows" aria-hidden="true">
        <DrawnPlayer act="lean" /><DrawnPlayer act="raise" />
      </div>
      <div class="stack">
        <h2>{{ t.moves.title }}</h2>
        <p class="lead">{{ t.moves.lead }}</p>
        <button ref="button" class="button" type="button" data-testid="moves-start" @click="start">
          {{ t.moves.start }}
        </button>
        <p class="small">{{ t.try.private }}</p>
      </div>
    </div>
    <Teleport v-if="on" to="body"><MoveMode :camera="camera" @leave="leave" /></Teleport>
  </section>
</template>

<style scoped>
.moves {
  background: #0d3b4a;
}
.inside {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  gap: clamp(20px, 5vw, 80px);
  align-items: center;
  padding-block: clamp(40px, 6vw, 80px);
}
.moves :is(.lead, .small) {
  color: #d3eef4;
}
.shows {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
@media (max-width: 760px) {
  .inside {
    grid-template-columns: minmax(0, 1fr);
  }
  .shows {
    width: 82%;
    margin-inline: auto;
  }
}
</style>
