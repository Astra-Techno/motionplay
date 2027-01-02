<script setup lang="ts">
/** Play areas: what an hour can hold, three short games, a birthday to the minute, the corner. */
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { plans } from '../../content/hardware';
import { frameWords, offerWords } from '../../content/solution';
import { playAreas } from '../../content/solutions/play-areas';
import { demoPath } from '../../nav';
import { named, settings } from '../../settings';
import { useSite } from '../../site';
import FaqList from '../FaqList.vue';
import FloorPlan from '../FloorPlan.vue';
import AlsoGames from './AlsoGames.vue';
import GameFilm from './GameFilm.vue';
import NeedList from './NeedList.vue';
import OfferList from './OfferList.vue';
import PageEnquiry from './PageEnquiry.vue';
import RelatedPages from './RelatedPages.vue';
import RunPart from './RunPart.vue';
import SceneHero from './SceneHero.vue';

const { to, words } = useSite();
const t = words(playAreas);
const o = words(offerWords);
const w = words(frameWords);

/** Thirty places in the strip; the turns of the day stand among them, always the same ones. */
const places = 30;
const day = ref(1);
const turns = computed(() => t.value.hour.days[day.value]!.turns);
const taken = (i: number) =>
  Math.floor((i * turns.value) / places) !== Math.floor(((i - 1) * turns.value) / places);
const width = (i: number) => {
  const { parts, end } = t.value.party;
  return `${((parts[i + 1]?.[0] ?? end) - parts[i]![0]) / 5}fr`;
};
const calculator = computed(() => ({
  path: to('/business/calculator/'),
  hash: `#model=gaming-centre&currency=${settings.currency}`,
}));
</script>

<template>
  <div>
    <SceneHero v-bind="t.hero" image="scene-play-areas" keep="50% 45%">
      <a class="btn" href="#enquiry">{{ t.form.title }}</a>
    </SceneHero>
    <NeedList v-bind="t.needs" />

    <section class="sec on-white">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.hour.title }}</h2>
          <p class="end5 quiet">{{ t.hour.text }}</p>
        </div>
        <div class="hour">
          <div class="days" role="group" :aria-label="t.hour.choose">
            <button
              v-for="(d, i) in t.hour.days"
              :key="d.name"
              type="button"
              :aria-pressed="day === i"
              @click="day = i"
            >
              {{ d.name }}
            </button>
          </div>
          <div class="strip" aria-hidden="true">
            <i v-for="i in places" :key="i" :class="{ paid: taken(i) }"></i>
          </div>
          <div class="under">
            <p class="turns" role="status">
              <b>{{ turns }}</b> {{ t.hour.turns }}
            </p>
            <RouterLink class="btn" :to="calculator">{{ t.hour.go }}</RouterLink>
          </div>
          <p class="small">{{ t.hour.note }}</p>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <h2 v-reveal>{{ t.games.title }}</h2>
        <div class="games">
          <GameFilm
            v-for="(g, i) in t.games.of"
            :id="g.id"
            :key="g.id"
            :text="g.text"
            :sizes="i ? '(min-width: 900px) 34vw, 100vw' : '(min-width: 900px) 62vw, 100vw'"
          />
        </div>
        <AlsoGames :list="t.also" />
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.party.title }}</h2>
          <p class="end5 quiet">{{ t.party.text }}</p>
        </div>
        <ol class="party" :style="{ '--parts': t.party.parts.map((_, i) => width(i)).join(' ') }">
          <li v-for="[from, name, text] in t.party.parts" :key="name">
            <span>{{ from }} {{ t.party.minutes }}</span>
            <h3>{{ name }}</h3>
            <p class="quiet">{{ text }}</p>
          </li>
        </ol>
        <p class="small beneath">
          {{ t.party.note }}{{ ' '
          }}<RouterLink class="link" :to="to(demoPath('planner'))">{{ t.party.go }}</RouterLink>
        </p>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap cols mid">
        <div class="c5 plan">
          <FloorPlan :plan="plans.station" metre="m" :label="t.corner.alt" plain />
        </div>
        <div class="end6 stack">
          <h2 v-reveal>{{ t.corner.title }}</h2>
          <p class="lead">{{ named(t.corner.text) }}</p>
          <dl class="corner">
            <div v-for="[name, text] in t.corner.rows" :key="name">
              <dt>{{ name }}</dt>
              <dd class="quiet">{{ text }}</dd>
            </div>
          </dl>
          <RouterLink class="go" :to="to('/hardware/')">{{ w.hardware }}</RouterLink>
        </div>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <div class="cols keep">
          <h2 v-reveal class="c5">{{ t.keep.title }}</h2>
          <ul class="end6 rules">
            <li v-for="[name, text] in t.keep.list" :key="name">
              <h3>{{ name }}</h3>
              <p class="quiet">{{ text }}</p>
            </li>
          </ul>
        </div>
        <h2 class="offers-title">{{ t.offers.title }}</h2>
        <OfferList :rows="t.offers.rows" :note="o.note" :go="o.go" />
      </div>
    </section>

    <RunPart v-bind="t.run" />

    <FaqList :title="t.faq.title" :list="t.faq.list" />
    <RelatedPages :links="t.related" :guides="t.guides" />
    <PageEnquiry v-bind="t.form" kind="demo" category="play_area" solution="play-areas" />
  </div>
</template>

<style scoped>
.hour {
  display: grid;
  gap: clamp(20px, 2vw, 32px);
  margin-top: clamp(28px, 3.4vw, 56px);
}
.days {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.days button {
  min-height: 44px;
  padding: 8px 18px;
  border: 1px solid #9aa7b8;
  border-radius: var(--round);
  background: none;
  color: inherit;
  font: 600 16px/1.3 var(--body);
  cursor: pointer;
}
.days [aria-pressed='true'] {
  border-color: var(--ink);
  background: var(--ink);
  color: #fff;
}
.strip {
  display: grid;
  grid-template-columns: repeat(30, minmax(0, 1fr));
  gap: clamp(2px, 0.4vw, 7px);
  height: clamp(110px, 15vw, 230px);
}
.strip i {
  align-self: end;
  height: 14%;
  background: #cfd8e5;
  transition:
    height 0.45s cubic-bezier(0.2, 0.7, 0.2, 1),
    background-color 0.3s;
}
.strip .paid {
  height: 100%;
  background: var(--blue);
}
.under {
  display: flex;
  flex-wrap: wrap;
  gap: 18px 40px;
  align-items: center;
  justify-content: space-between;
}
.turns {
  font-size: 18px;
}
.turns b {
  margin-right: 10px;
  font: 500 clamp(52px, 6vw, 96px) / 1 var(--head);
  letter-spacing: -0.04em;
}
.games {
  display: grid;
  grid-template-columns: minmax(0, 13fr) minmax(0, 7fr);
  gap: clamp(28px, 3vw, 48px) clamp(16px, 2.4vw, 40px);
  margin-top: clamp(28px, 3.4vw, 56px);
}
.games > :first-child {
  grid-row: span 2;
}
.party {
  display: grid;
  grid-template-columns: var(--parts);
  margin-top: clamp(32px, 4vw, 64px);
}
.party li {
  position: relative;
  display: grid;
  gap: 8px;
  align-content: start;
  padding: 26px clamp(12px, 1.4vw, 24px) 0 0;
  border-top: 3px solid var(--blue);
}
.party li::before {
  position: absolute;
  top: -9px;
  left: 0;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: var(--blue);
  content: '';
}
.party span {
  color: var(--mute);
  font-weight: 600;
  font-size: 16px;
}
.party p {
  font-size: 16px;
  line-height: 1.45;
}
.beneath {
  margin-top: 30px;
}
.mid {
  align-items: center;
}
.plan {
  display: grid;
  place-items: center;
}
.corner {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
  width: 100%;
}
.corner div {
  padding-block: 16px;
  border-top: 1px solid var(--line);
}
.corner dt {
  font: 600 18px/1.35 var(--head);
}
.corner dd {
  font-size: 16px;
  line-height: 1.5;
}
.keep h3 {
  margin-bottom: 6px;
}
.offers-title {
  margin-block: clamp(56px, 6.4vw, 110px) clamp(24px, 3vw, 44px);
}
@media (max-width: 1240px) {
  .party {
    grid-template-columns: minmax(0, 1fr);
    margin-left: 7px;
  }
  .party li {
    gap: 2px;
    padding: 0 0 24px 26px;
    border-top: 0;
    border-left: 3px solid var(--blue);
  }
  .party li:last-child {
    padding-bottom: 0;
  }
  .party li::before {
    top: 4px;
    left: -9px;
  }
}
@media (max-width: 900px) {
  .games {
    grid-template-columns: minmax(0, 1fr);
  }
  .plan :deep(svg) {
    max-width: 380px;
  }
}
@media (max-width: 620px) {
  .corner {
    grid-template-columns: minmax(0, 1fr);
  }
  .days {
    display: grid;
  }
}
</style>
