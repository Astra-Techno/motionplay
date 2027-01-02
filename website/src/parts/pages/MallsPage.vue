<script setup lang="ts">
/** Malls: a tournament, a year in the atrium, the sponsor's screen, from a weekend to an LED wall. */
import { RouterLink } from 'vue-router';
import { frameWords, offerWords } from '../../content/solution';
import { malls } from '../../content/solutions/malls';
import { experiencePath, filmOf, posterOf } from '../../experiences';
import { demoPath } from '../../nav';
import { useSite } from '../../site';
import FaqList from '../FaqList.vue';
import FilmView from '../FilmView.vue';
import AlsoGames from './AlsoGames.vue';
import FactGrid from './FactGrid.vue';
import FloorScale from './FloorScale.vue';
import GameFilm from './GameFilm.vue';
import NeedList from './NeedList.vue';
import OfferList from './OfferList.vue';
import PageEnquiry from './PageEnquiry.vue';
import RelatedPages from './RelatedPages.vue';
import RunPart from './RunPart.vue';
import SceneHero from './SceneHero.vue';

const { ui, to, words } = useSite();
const t = words(malls);
const o = words(offerWords);
const w = words(frameWords);
</script>

<template>
  <div>
    <SceneHero v-bind="t.hero" image="scene-malls" keep="50% 42%">
      <a class="btn" href="#enquiry">{{ t.form.title }}</a>
    </SceneHero>
    <NeedList v-bind="t.needs" />

    <section class="sec on-white">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.year.title }}</h2>
          <p class="end5 quiet">{{ t.year.text }}</p>
        </div>
        <div class="year">
          <ol class="months" aria-hidden="true">
            <li v-for="m in t.year.months" :key="m">{{ m }}</li>
          </ol>
          <ul class="plan">
            <li
              v-for="[from, till, name, text] in t.year.plan"
              :key="name"
              :style="{ '--from': from, '--till': till + 1 }"
            >
              <span>
                {{ t.year.months[from - 1]
                }}<template v-if="till > from"> – {{ t.year.months[till - 1] }}</template>
              </span>
              <h3>{{ name }}</h3>
              <p>{{ text }}</p>
            </li>
          </ul>
        </div>
        <p class="small">{{ t.year.note }}</p>
      </div>
    </section>

    <section class="cup">
      <FilmView
        :src="filmOf('cricket')"
        :poster="posterOf('cricket')"
        :alt="t.tournament.alt"
        fill
      />
      <div class="shade"></div>
      <div class="wrap says">
        <h2 v-reveal>{{ t.tournament.title }}</h2>
        <ol>
          <li v-for="[name, text] in t.tournament.steps" :key="name">
            <h3>{{ name }}</h3>
            <p>{{ text }}</p>
          </li>
        </ol>
        <RouterLink class="go" :to="to(experiencePath('cricket'))">{{
          t.tournament.go
        }}</RouterLink>
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap cols mid">
        <div class="c5 stack">
          <h2 v-reveal>{{ t.sponsor.title }}</h2>
          <p>{{ t.sponsor.text }}</p>
        </div>
        <div class="end6">
          <div class="screen" aria-hidden="true">
            <b>{{ t.sponsor.screen.event }}</b>
            <span class="logo">{{ t.sponsor.screen.logo }}</span>
            <span class="best"
              ><small>{{ t.sponsor.screen.line }}</small
              >28</span
            >
          </div>
          <div class="two">
            <div>
              <h3>{{ t.sponsor.now }}</h3>
              <ul>
                <li v-for="x in t.sponsor.nowList" :key="x">{{ x }}</li>
              </ul>
            </div>
            <div>
              <h3>{{ t.sponsor.extra }}</h3>
              <ul>
                <li v-for="x in t.sponsor.extraList" :key="x">{{ x }}</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.grow.title }}</h2>
          <p class="end5 quiet">{{ t.grow.text }}</p>
        </div>
        <ol class="grow">
          <li v-for="g in t.grow.of" :key="g.id">
            <FloorScale :id="g.id" :label="g.size" />
            <h3>{{ g.name }}</h3>
            <p class="time">{{ g.time }}<br />{{ g.size.replaceAll(' ', '\u00a0') }}</p>
            <p class="quiet">{{ g.text }}</p>
          </li>
        </ol>
        <p class="small ways">
          {{ t.grow.scale }}.
          <RouterLink class="link" :to="to(demoPath('room'))">{{ ui.demo.room.name }}</RouterLink>
          <RouterLink class="link" :to="to('/hardware/')">{{ w.hardware }}</RouterLink>
        </p>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal class="offers-title">{{ t.offers.title }}</h2>
        <OfferList :rows="t.offers.rows" :note="o.note" :go="o.go" />
        <h3 class="building">{{ t.building.title }}</h3>
        <FactGrid :rows="t.building.rows" />
      </div>
    </section>

    <RunPart v-bind="t.run" />

    <section class="sec on-deep">
      <div class="wrap cols evening">
        <h2 v-reveal class="c4">{{ t.evening.title }}</h2>
        <GameFilm id="dance-twin" class="four" :text="t.evening.dance" />
        <GameFilm id="skybound" class="four" :text="t.evening.run" />
      </div>
      <div class="wrap">
        <AlsoGames :list="t.also" />
      </div>
    </section>

    <FaqList :title="t.faq.title" :list="t.faq.list" />
    <RelatedPages :links="t.related" :guides="t.guides" />
    <PageEnquiry v-bind="t.form" kind="demo" category="mall" solution="malls" />
  </div>
</template>

<style scoped>
/* Twelve months; what stands in the atrium lies across them. */
.year + .small {
  max-width: none;
}
.year {
  margin-block: clamp(30px, 3.6vw, 60px) 24px;
}
.months,
.plan {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 0 6px;
}
.months li {
  padding-bottom: 12px;
  color: var(--mute);
  font-weight: 600;
  font-size: 16px;
}
.plan li {
  display: grid;
  grid-column: var(--from) / var(--till);
  gap: 6px;
  align-content: end;
  min-height: clamp(170px, 15vw, 230px);
  padding: 16px;
  background: var(--ink);
  color: #fff;
}
.plan li:nth-child(even) {
  background: var(--blue);
}
.plan h3 {
  overflow-wrap: anywhere;
  font-size: clamp(17px, 1.45vw, 24px);
}
.plan p {
  overflow-wrap: anywhere;
  font-size: 15px;
  line-height: 1.4;
}
.plan span {
  display: none;
}

.cup {
  position: relative;
  display: grid;
  align-items: end;
  min-height: min(86svh, 56vw);
  background: var(--ink);
}
.cup > * {
  grid-area: 1 / 1;
}
.shade {
  position: absolute;
  inset: 0;
  background: var(--shade-foot);
  pointer-events: none;
}
.says {
  z-index: 1;
  display: grid;
  gap: clamp(24px, 2.6vw, 44px);
  padding-block: clamp(120px, 20vw, 320px) clamp(48px, 5vw, 84px);
  pointer-events: none;
}
.says .go {
  justify-self: start;
  pointer-events: auto;
}
.says h2 {
  max-width: 12em;
}
.says ol {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px clamp(16px, 2.4vw, 40px);
}
.says li {
  display: grid;
  gap: 8px;
  align-content: start;
  padding-top: 18px;
  border-top: 1px solid rgb(255 255 255 / 45%);
}
.says p {
  max-width: 38ch;
  color: #dbe3ee;
}

.mid {
  align-items: center;
}
.screen {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  aspect-ratio: 16 / 7;
  padding: clamp(18px, 2.4vw, 40px);
  border: 10px solid #05070d;
  background: var(--deep);
  color: #fff;
}
.screen b {
  align-self: start;
  font: 500 clamp(24px, 3vw, 50px) / 1.05 var(--head);
  letter-spacing: -0.03em;
}
.logo {
  align-self: start;
  padding: 10px 16px;
  border: 1px dashed rgb(255 255 255 / 60%);
  color: #dbe3ee;
  font-size: clamp(12px, 1vw, 15px);
}
.best {
  display: grid;
  gap: 4px;
  color: var(--sky);
  font: 500 clamp(44px, 6vw, 100px) / 0.9 var(--head);
  letter-spacing: -0.04em;
}
.best small {
  color: #dbe3ee;
  font: 400 15px/1.3 var(--body);
  letter-spacing: 0;
}
.two {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px clamp(16px, 2.4vw, 40px);
  margin-top: 26px;
}
.two h3 {
  margin-bottom: 8px;
  font-size: 19px;
}
.two li {
  padding-block: 7px;
  color: var(--mute);
  font-size: 16px;
  line-height: 1.45;
}

.grow {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(20px, 3vw, 56px);
  margin-top: clamp(24px, 2vw, 40px);
}
.grow li {
  display: grid;
  gap: 8px;
  align-content: start;
}
.grow :deep(svg) {
  max-width: 320px;
  margin-bottom: 14px;
}
.grow h3 {
  font-size: clamp(24px, 2.4vw, 38px);
}
.time {
  color: var(--sky);
}
.ways {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 28px;
  align-items: baseline;
  max-width: none;
  margin-top: 34px;
}
.ways .link {
  color: var(--white);
}
.offers-title {
  margin-bottom: clamp(24px, 3vw, 44px);
}
.building {
  margin-block: clamp(44px, 5vw, 80px) 18px;
}
@media (min-width: 900px) {
  .four {
    grid-column: span 4;
  }
  .evening h2 {
    font-size: clamp(28px, 2.9vw, 46px);
  }
  .evening:lang(ta) h2 {
    font-size: clamp(22px, 2.1vw, 38px);
  }
}
/* A month is too narrow for its words: a list then. */
@media (max-width: 1240px) {
  .months {
    display: none;
  }
  .plan {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .plan li,
  .plan li:nth-child(even) {
    grid-template-columns: minmax(84px, 2fr) minmax(0, 5fr);
    grid-column: 1;
    gap: 2px 16px;
    min-height: 0;
    padding: 14px 0;
    border-top: 1px solid var(--line);
    background: none;
    color: inherit;
  }
  .plan span {
    display: block;
    grid-row: span 2;
    color: var(--blue);
    font-weight: 600;
    font-size: 16px;
  }
  .plan h3 {
    font-size: 20px;
  }
  .plan p {
    color: var(--mute);
  }
  /* The film above, the words beneath it. */
  .cup {
    display: block;
  }
  .cup :deep(.film.fill) {
    position: relative;
    aspect-ratio: 16 / 9;
  }
  .shade {
    display: none;
  }
  .says {
    padding-block: 32px var(--space);
  }
}
@media (max-width: 900px) {
  .grow {
    grid-template-columns: minmax(0, 1fr);
    gap: 34px;
  }
  .grow li {
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
    gap: 4px 20px;
  }
  .grow :deep(svg) {
    grid-row: span 4;
    margin: 0;
  }
  .says ol {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
  .says li {
    gap: 4px;
    padding-top: 14px;
  }
}
</style>
