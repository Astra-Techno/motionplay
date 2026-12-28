<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { games, placeGames, type PlaceId } from '../games';
import BookCall from '../parts/BookCall.vue';
import HowTo from '../parts/HowTo.vue';
import { useBook, useSite } from '../site';

const { t, to } = useSite();
const book = useBook();
const id = useRoute().params.id as PlaceId;
const place = computed(() => t.value.place[id]);
</script>

<template>
  <article>
    <div class="top">
      <img :src="games[placeGames[id][0]!].cover" alt="" width="1280" height="720" />
      <div class="wrap stack">
        <h1>{{ place.title }}</h1>
        <p class="lead">{{ place.about }}</p>
        <button class="button" type="button" @click="book({ what: place.book })">
          {{ t.hero.book }}
        </button>
      </div>
    </div>
    <section class="on-light band">
      <div class="wrap two">
        <ul class="good">
          <li v-for="g in place.good" :key="g">{{ g }}</li>
        </ul>
        <div class="stack">
          <h2>{{ t.places.needs }}</h2>
          <ul class="needs">
            <li v-for="n in t.places.room" :key="n">{{ n }}.</li>
          </ul>
          <p>{{ t.places.one }}</p>
          <div class="row">
            <RouterLink class="link" :to="to('/room')">{{ t.places.see }}</RouterLink>
            <RouterLink v-if="id === 'party'" class="link" :to="to('/plan')">{{
              t.menu.plan
            }}</RouterLink>
            <RouterLink v-if="id === 'school'" class="link" :to="to('/teachers')">{{
              t.teacher.title
            }}</RouterLink>
          </div>
        </div>
      </div>
    </section>
    <section class="band">
      <div class="wrap">
        <h2>{{ t.places.games }}</h2>
        <div class="games">
          <RouterLink v-for="g in placeGames[id]" :key="g" :to="to('/games/' + g)">
            <img :src="games[g].coverSmall" alt="" width="640" height="360" loading="lazy" />
            <h3>{{ t.game[g].name }}</h3>
            <p>{{ t.game[g].line }}</p>
          </RouterLink>
        </div>
      </div>
    </section>
    <section class="band how">
      <div class="wrap block">
        <h2>{{ t.how.title }}</h2>
        <HowTo short />
      </div>
    </section>
    <BookCall :known="{ what: place.book }" />
  </article>
</template>

<style scoped>
.top {
  position: relative;
  isolation: isolate;
  display: grid;
  align-items: center;
  min-height: min(76svh, 720px);
  padding-block: 110px clamp(36px, 5vw, 72px);
}
.top img {
  position: absolute;
  inset: 0 0 0 auto;
  z-index: -1;
  width: 64%;
  height: 100%;
  object-fit: cover;
  object-position: 70% 30%;
  mask: linear-gradient(90deg, transparent, #000 52%);
}
.top h1 {
  max-width: 13ch;
}
.top .lead {
  color: var(--white);
  max-width: 38ch;
}
.two {
  display: grid;
  grid-template-columns: minmax(0, 6fr) minmax(0, 5fr);
  gap: clamp(32px, 6vw, 96px);
}
.good {
  display: grid;
  gap: 18px;
  align-content: start;
  font: 700 clamp(22px, 2.6vw, 32px) / 1.2 var(--head);
  letter-spacing: -0.01em;
}
.good li {
  padding-left: 24px;
  border-left: 7px solid var(--violet);
}
.needs {
  display: grid;
  gap: 8px;
}
.games {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 22px;
  margin-top: 28px;
}
.games a {
  display: grid;
  gap: 8px;
  align-content: start;
  text-decoration: none;
}
.games img {
  width: 100%;
  height: auto;
  border-radius: 14px;
}
.games p {
  color: var(--soft);
  font-size: 16px;
}
.how {
  background: var(--night);
}
.block {
  display: grid;
  gap: 40px;
}
@media (max-width: 860px) {
  .top {
    min-height: 0;
    padding-top: calc(64px + 52vw);
  }
  .top img {
    inset: 64px 0 auto;
    width: 100%;
    height: 62vw;
    mask: linear-gradient(#000 62%, transparent);
  }
  .two {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
