<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { gameIds, games, placeGames, placeIds, type GameId } from '../games';
import BookCall from '../parts/BookCall.vue';
import DrawnPlayer from '../parts/DrawnPlayer.vue';
import TwinTry from '../parts/TwinTry.vue';
import { useSite } from '../site';

const { t, to } = useSite();
const route = useRoute();
const id = route.params.id as GameId;
const game = games[id];
const says = computed(() => t.value.game[id]);
const suits = placeIds.filter((p) => placeGames[p].includes(id));
</script>

<template>
  <article>
    <div class="wrap page-top head">
      <div class="stack">
        <h1>{{ says.name }}</h1>
        <p class="lead">{{ says.line }}</p>
      </div>
      <video
        :src="game.clip"
        :poster="game.cover"
        :aria-label="says.name"
        autoplay
        muted
        loop
        playsinline
        controls
      ></video>
    </div>
    <section class="on-light band">
      <div class="wrap two">
        <div class="stack">
          <p class="about">{{ says.about }}</p>
          <p>
            <b>{{ says.turn }}.</b> {{ t.places.one }}
          </p>
          <p>
            <b>{{ t.games.suits }}:</b>{{ ' ' }}
            <template v-for="(p, i) in suits" :key="p"
              ><template v-if="i">, </template
              ><RouterLink class="link" :to="to('/for/' + p)">{{
                t.place[p].name
              }}</RouterLink></template
            >
          </p>
        </div>
        <div>
          <h2>{{ t.games.how }}</h2>
          <ul class="moves">
            <li v-for="(m, i) in says.moves" :key="m">
              <span class="pit"><DrawnPlayer :act="game.moves[i] ?? game.act" /></span>
              <p>{{ m }}</p>
            </li>
          </ul>
        </div>
      </div>
    </section>
    <section v-if="id === 'dance-twin'" class="band dance">
      <div class="wrap">
        <TwinTry>
          <h2>{{ t.try.title }}</h2>
          <p class="lead">{{ t.try.lead }}</p>
        </TwinTry>
      </div>
    </section>
    <section v-if="id === 'brain-jump'" class="band teach">
      <div class="wrap stack">
        <h2>{{ t.teacher.title }}</h2>
        <p>{{ t.teacher.lead }}</p>
        <RouterLink class="button" :to="to('/teachers')">{{ t.menu.teachers }}</RouterLink>
      </div>
    </section>
    <section class="band">
      <div class="wrap">
        <h2>{{ t.games.others }}</h2>
        <div class="others">
          <RouterLink v-for="g in gameIds.filter((x) => x !== id)" :key="g" :to="to('/games/' + g)">
            <img :src="games[g].coverSmall" alt="" width="640" height="360" loading="lazy" />
            <b>{{ t.game[g].name }}</b>
          </RouterLink>
        </div>
      </div>
    </section>
    <BookCall />
  </article>
</template>

<style scoped>
.head {
  display: grid;
  gap: clamp(22px, 3vw, 40px);
}
video {
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 18px;
  background: #000;
}
.two {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  gap: clamp(32px, 6vw, 96px);
}
.about {
  font-size: clamp(20px, 2vw, 25px);
  line-height: 1.45;
}
.moves {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-top: 26px;
}
.moves li {
  display: grid;
  gap: 10px;
  align-content: start;
}
.pit {
  display: block;
  padding: 14px 8px 4px;
  border-radius: 16px;
  background: var(--stage);
}
.moves p {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.35;
}
.dance {
  background: var(--violet);
}
.dance :deep(:is(.lead, .small)) {
  color: #fff;
}
.teach {
  background: #1e6a45;
}
.others {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-top: 28px;
}
.others a {
  display: grid;
  gap: 10px;
  text-decoration: none;
  font-family: var(--head);
}
.others img {
  width: 100%;
  height: auto;
  border-radius: 12px;
}
.others a:hover b {
  color: var(--lime);
}
@media (max-width: 860px) {
  .two {
    grid-template-columns: minmax(0, 1fr);
  }
  .others {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 480px) {
  .moves {
    gap: 10px;
  }
  .moves p {
    font-size: 15px;
  }
}
</style>
