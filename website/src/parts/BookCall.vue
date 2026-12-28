<script setup lang="ts">
/** The last thing on a page: bring the games to your place. */
import { useBook, useSite, type Booking } from '../site';
import DrawnPlayer from './DrawnPlayer.vue';
defineProps<{ known?: Booking }>();
const { t } = useSite();
const book = useBook();
</script>

<template>
  <section class="call">
    <div class="wrap inside">
      <div class="stack">
        <h2>{{ t.end.title }}</h2>
        <p class="lead">{{ t.end.lead }}</p>
        <button class="button" type="button" @click="book(known)">{{ t.hero.book }}</button>
      </div>
      <div class="crowd" aria-hidden="true">
        <DrawnPlayer act="jump" /><DrawnPlayer act="dance" /><DrawnPlayer act="raise" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.call {
  overflow: hidden;
  background: var(--stage);
}
.inside {
  display: grid;
  grid-template-columns: minmax(0, 6fr) minmax(0, 5fr);
  gap: 32px;
  align-items: center;
  padding-block: clamp(48px, 7vw, 96px);
}
.lead {
  color: #d9d3ff;
}
.crowd {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
@media (max-width: 760px) {
  .inside {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
