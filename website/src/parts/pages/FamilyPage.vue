<script setup lang="ts">
/** Homes: what to play first, three steps to the first round, and that nothing leaves the room. */
import { RouterLink } from 'vue-router';
import { offerWords } from '../../content/solution';
import { homeSolution } from '../../content/solutions/home';
import { useSite } from '../../site';
import FaqList from '../FaqList.vue';
import AlsoGames from './AlsoGames.vue';
import FactGrid from './FactGrid.vue';
import GameFilm from './GameFilm.vue';
import NeedList from './NeedList.vue';
import OfferList from './OfferList.vue';
import PageEnquiry from './PageEnquiry.vue';
import RelatedPages from './RelatedPages.vue';
import RunPart from './RunPart.vue';
import SceneHero from './SceneHero.vue';

const { ui, to, words } = useSite();
const t = words(homeSolution);
const o = words(offerWords);
</script>

<template>
  <div>
    <SceneHero v-bind="t.hero" image="scene-home" keep="50% 55%">
      <RouterLink class="btn" :to="to('/download/')">{{ ui.menu.download }}</RouterLink>
      <a class="btn line" href="#enquiry">{{ t.form.title }}</a>
    </SceneHero>
    <NeedList v-bind="t.needs" />

    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal>{{ t.start.title }}</h2>
        <ol class="steps">
          <li v-for="([name, text], i) in t.start.steps" :key="name">
            <span aria-hidden="true">{{ i + 1 }}</span>
            <h3>{{ name }}</h3>
            <p class="quiet">{{ text }}</p>
          </li>
        </ol>
        <RouterLink class="go" :to="to('/download/')">{{ t.start.go }}</RouterLink>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.play.title }}</h2>
          <p class="end4 lead">{{ t.play.text }}</p>
        </div>
        <div class="three">
          <GameFilm
            v-for="g in t.play.of"
            :id="g.id"
            :key="g.id"
            :text="g.text"
            sizes="(min-width: 900px) 32vw, 100vw"
            shape="4 / 3"
          />
        </div>
        <AlsoGames :list="t.also" />
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap cols">
        <h2 v-reveal class="c7">{{ t.private.title }}</h2>
        <div class="end5 stack">
          <p class="lead">{{ t.private.text }}</p>
          <RouterLink class="go" :to="to('/camera-privacy/')">{{ t.private.go }}</RouterLink>
        </div>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal class="offers-title">{{ t.offers.title }}</h2>
        <OfferList :rows="t.offers.rows" :note="o.note" :go="o.go" />
        <h3 class="room">{{ t.room.title }}</h3>
        <FactGrid :rows="t.room.rows" two />
      </div>
    </section>

    <RunPart v-bind="t.run" />

    <FaqList :title="t.faq.title" :list="t.faq.list" />
    <RelatedPages :links="t.related" :guides="t.guides" />
    <PageEnquiry v-bind="t.form" kind="contact" category="home" solution="home" />
  </div>
</template>

<style scoped>
.steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(20px, 3vw, 56px);
  margin-block: clamp(28px, 3.4vw, 56px) 32px;
}
.steps li {
  display: grid;
  gap: 10px;
  align-content: start;
}
.steps span {
  color: var(--blue);
  font: 500 clamp(72px, 9vw, 150px) / 0.85 var(--head);
  letter-spacing: -0.05em;
}
.steps h3 {
  margin-top: 14px;
}
.three {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(16px, 2vw, 32px);
  margin-top: clamp(28px, 3.4vw, 56px);
}
.offers-title {
  margin-bottom: clamp(24px, 3vw, 44px);
}
.room {
  margin-block: clamp(44px, 5vw, 80px) 18px;
}
@media (max-width: 900px) {
  .three {
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
  }
}
@media (max-width: 700px) {
  .steps {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
  .steps li {
    grid-template-columns: 58px minmax(0, 1fr);
    gap: 4px 12px;
  }
  .steps span {
    grid-row: span 2;
    font-size: 64px;
  }
  .steps h3 {
    margin: 0;
  }
}
</style>
