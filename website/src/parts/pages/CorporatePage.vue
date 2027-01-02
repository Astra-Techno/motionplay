<script setup lang="ts">
/** Companies: three formats beside each other, two teams and their points, the booth, the desk. */
import { RouterLink } from 'vue-router';
import { offerWords } from '../../content/solution';
import { battleRounds, corporate } from '../../content/solutions/corporate';
import { filmOf, posterOf } from '../../experiences';
import { demoPath } from '../../nav';
import { useSite } from '../../site';
import FaqList from '../FaqList.vue';
import FilmView from '../FilmView.vue';
import AlsoGames from './AlsoGames.vue';
import FactGrid from './FactGrid.vue';
import GameFilm from './GameFilm.vue';
import NeedList from './NeedList.vue';
import OfferList from './OfferList.vue';
import PageEnquiry from './PageEnquiry.vue';
import RelatedPages from './RelatedPages.vue';
import RunPart from './RunPart.vue';
import SceneHero from './SceneHero.vue';

const { to, words } = useSite();
const t = words(corporate);
const o = words(offerWords);
const total = (team: 0 | 1) => battleRounds.reduce((sum, r) => sum + r[team], 0);
const whole = (s: string) => s.replace(/(\d) x (\d) /g, '$1\u00a0x\u00a0$2\u00a0');
</script>

<template>
  <div>
    <SceneHero v-bind="t.hero" image="scene-corporate" keep="60% 45%">
      <a class="btn" href="#enquiry">{{ t.form.title }}</a>
    </SceneHero>
    <NeedList v-bind="t.needs" />

    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal class="wide">{{ t.formats.title }}</h2>
        <ul class="formats">
          <li v-for="f in t.formats.of" :key="f.name">
            <h3>{{ f.name }}</h3>
            <p>{{ f.text }}</p>
            <dl>
              <div v-for="(x, i) in f.facts" :key="x">
                <dt>{{ t.formats.lines[i] }}</dt>
                <dd>{{ whole(x) }}</dd>
              </div>
            </dl>
          </li>
        </ul>
      </div>
    </section>

    <section class="battle on-deep">
      <FilmView
        class="film-of"
        :src="filmOf('wall-volley')"
        :poster="posterOf('wall-volley')"
        :alt="t.battle.alt"
        sizes="(min-width: 900px) 50vw, 100vw"
      />
      <div class="stack says">
        <h2 v-reveal>{{ t.battle.title }}</h2>
        <p class="quiet">{{ t.battle.text }}</p>
        <table>
          <thead>
            <tr>
              <th scope="col">
                <span class="hide">{{ t.battle.round }}</span>
              </th>
              <th v-for="team in t.battle.teams" :key="team" scope="col">{{ team }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in battleRounds" :key="i">
              <th scope="row">{{ t.battle.round }} {{ i + 1 }}</th>
              <td v-for="(points, team) in r" :key="team">{{ points }}</td>
            </tr>
            <tr class="total">
              <th scope="row">{{ t.battle.total }}</th>
              <td :class="{ won: total(0) > total(1) }">{{ total(0) }}</td>
              <td :class="{ won: total(1) > total(0) }">{{ total(1) }}</td>
            </tr>
          </tbody>
        </table>
        <p class="small">{{ t.battle.note }}</p>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.booth.title }}</h2>
          <div class="end5 stack">
            <p class="quiet">{{ t.booth.text }}</p>
            <RouterLink class="go" :to="{ path: to('/technology/'), hash: '#exhibition' }">{{
              t.booth.go
            }}</RouterLink>
          </div>
        </div>
        <ol class="loop">
          <li v-for="[name, text] in t.booth.steps" :key="name">
            <h3>{{ name }}</h3>
            <p class="quiet">{{ text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap">
        <h2 v-reveal class="wide">{{ t.more.title }}</h2>
        <div class="more">
          <GameFilm id="cricket" :text="t.more.cricket" sizes="(min-width: 900px) 32vw, 100vw" />
          <GameFilm id="dance-twin" :text="t.more.dance" sizes="(min-width: 900px) 32vw, 100vw" />
          <div class="quiz">
            <h3>{{ t.more.quiz.name }}</h3>
            <p>{{ t.more.quiz.text }}</p>
            <RouterLink class="go" :to="to(demoPath('class'))">{{ t.more.quiz.go }}</RouterLink>
          </div>
        </div>
        <AlsoGames :list="t.also" />
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal class="offers-title">{{ t.offers.title }}</h2>
        <OfferList :rows="t.offers.rows" :note="o.note" :go="o.go" />
        <h3 class="desk">{{ t.desk.title }}</h3>
        <FactGrid :rows="t.desk.rows" two />
      </div>
    </section>

    <RunPart v-bind="t.run" />

    <FaqList :title="t.faq.title" :list="t.faq.list" />
    <RelatedPages :links="t.related" :guides="t.guides" />
    <PageEnquiry v-bind="t.form" kind="demo" category="corporate" solution="corporate" />
  </div>
</template>

<style scoped>
.wide {
  max-width: 17em;
}
.formats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: clamp(28px, 3.4vw, 56px);
  border-block: 1px solid var(--line);
}
.formats > li {
  display: grid;
  grid-template-rows: subgrid;
  grid-row: span 3;
  gap: 14px;
  align-content: start;
  padding: clamp(20px, 2.4vw, 40px);
  border-left: 1px solid var(--line);
}
.formats > li:first-child {
  padding-left: 0;
  border-left: 0;
}
.formats > li:last-child {
  padding-right: 0;
}
.formats h3 {
  font-size: clamp(25px, 2.5vw, 40px);
  font-weight: 500;
  letter-spacing: -0.03em;
}
:lang(ta) .formats h3 {
  font-size: clamp(22px, 1.8vw, 28px);
  letter-spacing: 0;
}
.formats dl {
  margin-top: 12px;
}
.formats dl div {
  padding-block: 12px;
  border-top: 1px solid var(--line);
}
.formats dt {
  color: var(--mute);
  font-size: 15px;
}
.formats dd {
  font-weight: 600;
}

/* The film to the edge of the screen, the points beside it. */
.battle {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.battle .film-of {
  height: 100%;
  min-height: 560px;
  aspect-ratio: auto !important;
}
.says {
  gap: 20px;
  align-content: center;
  padding: clamp(48px, 5vw, 96px) var(--gap) clamp(48px, 5vw, 96px) clamp(28px, 5vw, 96px);
}
table {
  width: 100%;
  max-width: 560px;
  border-collapse: collapse;
}
:is(th, td) {
  padding: 11px 0;
  border-bottom: 1px solid var(--line);
  text-align: right;
}
th {
  color: #dbe3ee;
  font: 600 16px/1.3 var(--body);
}
:is(th, td):first-child {
  width: 34%;
  text-align: left;
}
td {
  font: 500 22px/1.2 var(--head);
}
.total td {
  font-size: clamp(38px, 4vw, 62px);
  letter-spacing: -0.03em;
}
.total > * {
  border: 0;
}
.won {
  color: var(--sky);
}

.loop {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin-top: clamp(32px, 4vw, 64px);
}
.loop li {
  position: relative;
  display: grid;
  gap: 8px;
  align-content: start;
  padding: 28px clamp(16px, 2vw, 32px) 0 0;
  border-top: 1px solid var(--mute);
}
/* The line leads on from one to the next. */
.loop li::before {
  position: absolute;
  top: -5px;
  right: 14px;
  width: 9px;
  height: 9px;
  border: solid var(--sky);
  border-width: 2px 2px 0 0;
  transform: rotate(45deg);
  content: '';
}
.more {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(20px, 2.4vw, 40px);
  margin-top: clamp(28px, 3.4vw, 56px);
}
.quiz {
  display: grid;
  gap: 14px;
  align-content: end;
  justify-items: start;
  padding: clamp(20px, 2.2vw, 36px);
  background: var(--ink);
  color: #fff;
}
.quiz p {
  color: #dbe3ee;
}
.offers-title {
  margin-bottom: clamp(24px, 3vw, 44px);
}
.desk {
  margin-block: clamp(44px, 5vw, 80px) 18px;
}
@media (max-width: 900px) {
  .formats {
    grid-template-columns: minmax(0, 1fr);
  }
  .formats > li {
    grid-template-rows: none;
    grid-row: auto;
    padding: 26px 0;
    border-top: 1px solid var(--line);
    border-left: 0;
  }
  .formats > li:first-child {
    border-top: 0;
  }
  .formats dl {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 20px;
  }
  .battle {
    grid-template-columns: minmax(0, 1fr);
  }
  .battle .film-of {
    height: auto;
    min-height: 0;
    aspect-ratio: 16 / 9 !important;
  }
  .says {
    padding-inline: var(--gap);
  }
  .loop {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 28px;
  }
  .more {
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
  }
}
@media (max-width: 620px) {
  .loop {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 0;
  }
  .loop li {
    gap: 4px;
    padding-block: 16px;
    border-color: var(--line);
  }
  .loop li::before {
    display: none;
  }
}
</style>
