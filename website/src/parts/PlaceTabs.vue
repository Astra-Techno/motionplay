<script setup lang="ts">
/** Choose your place: each one shows the games that suit it and what it needs. */
import { ref } from 'vue';
import { RouterLink } from 'vue-router';
import { placeGames, placeIds, games, type PlaceId } from '../games';
import { useBook, useSite } from '../site';

const { t, to } = useSite();
const book = useBook();
const now = ref<PlaceId>('party');
function turn(e: KeyboardEvent, by: number) {
  const i = (placeIds.indexOf(now.value) + by + placeIds.length) % placeIds.length;
  now.value = placeIds[i]!;
  ((e.currentTarget as HTMLElement).children[i] as HTMLElement | undefined)?.focus();
}
</script>

<template>
  <div class="places">
    <div
      class="tabs"
      role="tablist"
      :aria-label="t.places.title"
      @keydown.left.prevent="turn($event, -1)"
      @keydown.up.prevent="turn($event, -1)"
      @keydown.right.prevent="turn($event, 1)"
      @keydown.down.prevent="turn($event, 1)"
    >
      <button
        v-for="p in placeIds"
        :id="'tab-' + p"
        :key="p"
        role="tab"
        type="button"
        :aria-selected="p === now"
        :tabindex="p === now ? 0 : -1"
        aria-controls="place"
        @click="now = p"
      >
        {{ t.place[p].name }}
      </button>
    </div>
    <div id="place" role="tabpanel" :aria-labelledby="'tab-' + now" class="panel">
      <div class="stack">
        <h3>{{ t.place[now].title }}</h3>
        <p>{{ t.place[now].about }}</p>
        <ul class="good">
          <li v-for="g in t.place[now].good" :key="g">{{ g }}</li>
        </ul>
        <div class="row">
          <button class="button" type="button" @click="book({ what: t.place[now].book })">
            {{ t.hero.book }}
          </button>
          <RouterLink class="link" :to="to('/for/' + now)">{{ t.places.more }}</RouterLink>
        </div>
      </div>
      <div class="fit">
        <RouterLink
          v-for="g in placeGames[now].slice(0, 3)"
          :key="g"
          :to="to('/games/' + g)"
          class="game"
        >
          <img :src="games[g].coverSmall" alt="" width="640" height="360" loading="lazy" />
          <span>{{ t.game[g].name }}</span>
        </RouterLink>
      </div>
    </div>
  </div>
</template>

<style scoped>
.places {
  display: grid;
  gap: clamp(24px, 3vw, 40px);
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px clamp(18px, 3.4vw, 48px);
}
.tabs button {
  padding: 4px 0 8px;
  border: 0;
  border-bottom: 5px solid transparent;
  background: none;
  color: #5d6880;
  font: 700 clamp(26px, 4.4vw, 54px) / 1.1 var(--head);
  letter-spacing: -0.02em;
  cursor: pointer;
}
:lang(ta) .tabs button {
  font-size: clamp(23px, 3.6vw, 44px);
  letter-spacing: 0;
  line-height: 1.25;
}
.tabs button:hover {
  color: var(--midnight);
}
.tabs button[aria-selected='true'] {
  border-color: var(--violet);
  color: var(--midnight);
}
.panel {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: clamp(24px, 4vw, 64px);
}
.good {
  display: grid;
  gap: 8px;
}
.good li {
  padding-left: 26px;
  background: radial-gradient(circle at 7px 0.72em, var(--violet) 6px, transparent 6.6px);
}
.fit {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.game {
  position: relative;
  overflow: hidden;
  border-radius: 14px;
  color: var(--white);
  text-decoration: none;
}
.game:first-child {
  grid-column: 1 / -1;
}
.game img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.4s;
}
.game:first-child img {
  aspect-ratio: 2 / 1;
}
.game:hover img {
  transform: scale(1.04);
}
.game span {
  position: absolute;
  inset: auto 0 0;
  padding: 40px 14px 10px;
  background: linear-gradient(transparent, rgb(8 11 22 / 86%));
  font: 700 18px/1.2 var(--head);
}
@media (max-width: 860px) {
  .panel {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
