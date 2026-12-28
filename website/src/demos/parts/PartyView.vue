<script setup lang="ts">
/** What the guests see: the birthday, the scores and a thank-you. */
import { computed } from 'vue';
import { games } from '../../games';
import type { Party } from '../../lib/party';
import { day, useSite } from '../site';
import DrawnPlayer from './DrawnPlayer.vue';

const props = defineProps<{ party: Party; level?: 'h1' | 'h2' }>();
const { t, lang } = useSite();
const best = computed(() => props.party.scores[0]?.points ?? 0);
// Down both sides, so that nothing lies on the words.
const bits = Array.from({ length: 26 }, (_, i) => ({
  left: i % 2 ? (i * 7.7) % 9 : 90 + ((i * 7.7) % 9),
  top: 3 + ((i * 3.7) % 88),
  turn: (i * 47) % 180,
  colour: ['#fde047', '#22d3ee', '#a3e635', '#fb7185', '#fff'][i % 5],
}));
</script>

<template>
  <div class="party" data-testid="party">
    <div class="top">
      <i
        v-for="(b, i) in bits"
        :key="i"
        :style="{
          left: b.left + '%',
          top: b.top + '%',
          background: b.colour,
          rotate: b.turn + 'deg',
        }"
        aria-hidden="true"
      ></i>
      <component :is="level ?? 'h2'">{{ t.party.turns(party.child, party.age) }}</component>
      <p v-if="party.date">{{ day(party.date, lang) }}</p>
      <div class="who" aria-hidden="true">
        <DrawnPlayer act="dance" /><DrawnPlayer act="jump" /><DrawnPlayer act="raise" />
      </div>
    </div>
    <div class="paper">
      <div class="scores">
        <h3>{{ t.party.best }}</h3>
        <ol v-if="party.scores.length">
          <li v-for="(s, i) in party.scores" :key="i">
            <span class="place">{{ i + 1 }}</span>
            <span class="name">{{ s.name }}</span>
            <b>{{ s.points }}</b>
            <span class="bar"
              ><i :style="{ width: (best ? (s.points / best) * 100 : 0) + '%' }"></i
            ></span>
          </li>
        </ol>
      </div>
      <div class="stack">
        <figure>
          <img :src="games[party.game].coverSmall" alt="" width="640" height="360" />
          <figcaption>{{ t.party.played }} {{ t.game[party.game].name }}</figcaption>
        </figure>
        <blockquote v-if="party.thanks">{{ party.thanks }}</blockquote>
        <p v-if="party.thanks" class="from">{{ party.child }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.party {
  overflow: hidden;
  background: #fff7e0;
  color: #2a1230;
}
.top {
  position: relative;
  isolation: isolate;
  display: grid;
  gap: 10px;
  justify-items: center;
  padding: clamp(40px, 8vw, 90px) 11% 0;
  background: #7b2f6b;
  color: #fff;
  text-align: center;
}
.top > i {
  position: absolute;
  z-index: -1;
  width: 9px;
  height: 17px;
  border-radius: 2px;
}
.top > :is(h1, h2) {
  font-size: clamp(40px, 7vw, 84px);
}
.top p {
  font-size: 19px;
  font-weight: 600;
}
.who {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 150px));
}
.paper {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 290px), 1fr));
  gap: clamp(28px, 5vw, 64px);
  max-width: 1000px;
  margin-inline: auto;
  padding: clamp(28px, 5vw, 60px) clamp(18px, 4vw, 40px) clamp(40px, 6vw, 80px);
}
.scores {
  display: grid;
  gap: 16px;
  align-content: start;
}
ol {
  display: grid;
  gap: 12px;
}
li {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  gap: 2px 10px;
  align-items: baseline;
  font: 700 21px/1.2 var(--head);
}
.place {
  color: #a0457f;
}
.name {
  overflow-wrap: anywhere;
}
.bar {
  grid-column: 2 / -1;
  height: 8px;
  border-radius: 4px;
  background: #f1dfb8;
}
.bar i {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: #a0457f;
}
li:first-child {
  font-size: 30px;
}
li:first-child .bar i {
  background: #e0a100;
}
figure {
  margin: 0;
  width: 100%;
}
figure img {
  width: 100%;
  height: auto;
  border-radius: 14px;
}
figcaption {
  margin-top: 8px;
  font-weight: 600;
}
blockquote {
  margin: 0;
  font: 500 clamp(21px, 2.6vw, 27px) / 1.35 var(--head);
}
.from {
  font-weight: 700;
}
</style>
