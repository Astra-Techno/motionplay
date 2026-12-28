<script setup lang="ts">
/** The room from the side: TV, phone and player, with the three steps beneath their places. */
import { settings } from '../../settings';
import { useSite } from '../site';
import DrawnPlayer from './DrawnPlayer.vue';
defineProps<{ short?: boolean }>();
const { t } = useSite();
</script>

<template>
  <div class="how">
    <div class="side" aria-hidden="true">
      <svg viewBox="0 0 1000 330" preserveAspectRatio="xMidYMax meet">
        <path class="beam" d="M150 262 L760 62 L760 318 Z" />
        <rect class="tv" x="44" y="52" width="26" height="150" rx="5" />
        <rect class="glass" x="70" y="58" width="5" height="138" />
        <path class="table" d="M30 274h150M52 274v44M158 274v44" />
        <rect class="phone" x="136" y="238" width="13" height="36" rx="3" />
        <circle class="lens" cx="150" cy="247" r="4" />
        <path class="long" d="M170 300h530M170 292v16M700 292v16" />
        <text x="435" y="290">2.5 m</text>
      </svg>
      <div class="person"><DrawnPlayer act="raise" /></div>
    </div>
    <ol>
      <li v-for="s in t.how.steps" :key="s.title">
        <h3>{{ s.title }}</h3>
        <p>{{ s.text }}</p>
      </li>
    </ol>
    <div v-if="settings.download.url && !short" class="app">
      <a class="link" :href="settings.download.url">{{ t.how.app }}</a>
      <p class="small">{{ t.how.appNote }}</p>
    </div>
  </div>
</template>

<style scoped>
.how {
  display: grid;
  gap: clamp(24px, 3vw, 44px);
}
.side {
  position: relative;
  border-bottom: 3px solid #2c3658;
}
svg {
  display: block;
  width: 100%;
  overflow: visible;
}
.beam {
  fill: rgb(34 211 238 / 13%);
}
.tv {
  fill: #2c3658;
}
.glass {
  fill: var(--lime);
}
.table {
  fill: none;
  stroke: #2c3658;
  stroke-width: 7;
  stroke-linecap: round;
}
.phone {
  fill: var(--white);
}
.lens {
  fill: var(--cyan);
}
.long {
  fill: none;
  stroke: var(--soft);
  stroke-width: 2.5;
}
text {
  fill: var(--white);
  font: 700 30px var(--head);
  text-anchor: middle;
}
.person {
  position: absolute;
  bottom: -1%;
  left: 64%;
  width: 25%;
  aspect-ratio: 2 / 2.32;
}
ol {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(20px, 4vw, 56px);
}
li {
  display: grid;
  gap: 8px;
  align-content: start;
}
li p {
  color: var(--soft);
}
.app {
  display: grid;
  gap: 8px;
}
@media (max-width: 760px) {
  ol {
    grid-template-columns: minmax(0, 1fr);
  }
  text {
    font-size: 44px;
  }
  .person {
    left: 60%;
    width: 34%;
  }
}
</style>
