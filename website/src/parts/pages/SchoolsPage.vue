<script setup lang="ts">
/** Schools: a question to answer, the teacher's own round, a morning at the school. */
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { frameWords, offerWords } from '../../content/solution';
import { boardQuestions, schools } from '../../content/solutions/schools';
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

const { to, words, lang } = useSite();
const t = words(schools);
const o = words(offerWords);
const w = words(frameWords);

const age = ref(1);
const chosen = ref<number | null>(null);
const question = computed(() => boardQuestions[age.value]!);
const right = computed(() => chosen.value === question.value.right);
function turn(to: number) {
  age.value = to;
  chosen.value = null;
}
</script>

<template>
  <div>
    <SceneHero v-bind="t.hero" image="scene-schools" keep="50% 34%">
      <a class="btn" href="#enquiry">{{ t.form.title }}</a>
    </SceneHero>
    <NeedList v-bind="t.needs" />

    <section class="sec on-white">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.boards.title }}</h2>
          <p class="end5 quiet">{{ t.boards.text }}</p>
        </div>
        <div class="class">
          <div class="ages" role="group" :aria-label="t.boards.choose">
            <span>{{ t.boards.choose }}</span>
            <button
              v-for="(a, i) in t.boards.ages"
              :key="a"
              type="button"
              :aria-pressed="age === i"
              @click="turn(i)"
            >
              {{ a }}
            </button>
          </div>
          <p class="ask">{{ question.ask[lang] }}</p>
          <div class="boards">
            <button
              v-for="(answer, i) in question.answers"
              :key="answer"
              type="button"
              :aria-label="question.names?.[lang][i]"
              :class="{ yes: chosen === i && right, no: chosen === i && !right }"
              @click="chosen = i"
            >
              {{ answer }}
            </button>
          </div>
          <p class="say" role="status">
            {{ chosen === null ? t.boards.hint : right ? t.boards.right : t.boards.wrong }}
          </p>
        </div>
        <dl class="how">
          <div v-for="h in t.boards.how" :key="h.name">
            <dt>{{ h.name }}</dt>
            <dd class="quiet">{{ h.text }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap cols mid">
        <div class="c5 stack">
          <h2 v-reveal>{{ t.teacher.title }}</h2>
          <p class="lead">{{ t.teacher.text }}</p>
          <ul class="rules full">
            <li v-for="p in t.teacher.points" :key="p">{{ p }}</li>
          </ul>
          <RouterLink class="btn line" :to="to(demoPath('class'))">{{ t.teacher.go }}</RouterLink>
        </div>
        <FilmView
          class="end6"
          :src="filmOf('brain-jump')"
          :poster="posterOf('brain-jump')"
          :alt="t.teacher.film"
          sizes="(min-width: 900px) 48vw, 100vw"
        />
      </div>
    </section>

    <section class="sec">
      <div class="wrap cols">
        <div class="c5 stack">
          <h2 v-reveal>{{ t.visit.title }}</h2>
          <p class="quiet">{{ t.visit.text }}</p>
          <a class="go" href="#enquiry">{{ t.form.title }}</a>
        </div>
        <div class="end6">
          <ol class="visit">
            <li v-for="[time, name, text] in t.visit.steps" :key="name">
              <span>{{ time }}</span>
              <h3>{{ name }}</h3>
              <p class="quiet">{{ text }}</p>
            </li>
          </ol>
          <p class="small">{{ t.visit.note }}</p>
        </div>
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap">
        <h2 v-reveal class="more-title">{{ t.more.title }}</h2>
        <div class="more">
          <GameFilm id="wall-volley" :text="t.more.volley" />
          <GameFilm id="dance-twin" :text="t.more.dance" />
        </div>
        <AlsoGames :list="t.also" />
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal class="offers-title">{{ t.offers.title }}</h2>
        <OfferList :rows="t.offers.rows" :note="o.note" :go="o.go" />
        <div class="room">
          <h3>{{ t.room.title }}</h3>
          <FactGrid :rows="t.room.rows" />
          <RouterLink class="go" :to="to('/hardware/')">{{ w.hardware }}</RouterLink>
        </div>
      </div>
    </section>

    <RunPart v-bind="t.run" />

    <FaqList :title="t.faq.title" :list="t.faq.list" />
    <RelatedPages :links="t.related" :guides="t.guides" />
    <PageEnquiry v-bind="t.form" kind="demo" category="school" solution="schools" />
  </div>
</template>

<style scoped>
.class {
  display: grid;
  gap: clamp(18px, 2vw, 30px);
  margin-top: clamp(28px, 3.4vw, 56px);
  padding: clamp(20px, 3vw, 52px);
  background: var(--ink);
  color: var(--white);
}
.ages {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  font-size: 15px;
}
.ages span {
  margin-right: 10px;
  color: #94a3b8;
}
.ages button {
  min-height: 44px;
  padding: 8px 18px;
  border: 1px solid rgb(148 163 184 / 40%);
  border-radius: var(--round);
  background: none;
  color: inherit;
  font: 600 15px/1.3 var(--body);
  cursor: pointer;
}
.ages [aria-pressed='true'] {
  border-color: #fff;
  background: #fff;
  color: var(--ink);
}
.ask {
  max-width: none;
  padding-block: clamp(8px, 1.4vw, 24px);
  font: 500 clamp(34px, 6vw, 96px) / 1.05 var(--head);
  letter-spacing: -0.03em;
}
.boards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(10px, 1.4vw, 22px);
}
.boards button {
  padding: clamp(20px, 3.2vw, 56px) 8px;
  border: 1px solid rgb(148 163 184 / 40%);
  border-radius: var(--round);
  background: var(--deep);
  color: inherit;
  font: 500 clamp(40px, 6vw, 92px) / 1 var(--head);
  cursor: pointer;
  transition:
    background-color 0.2s,
    border-color 0.2s;
}
.boards button:hover {
  border-color: #fff;
}
.boards .yes {
  border-color: var(--blue);
  background: var(--blue);
}
.boards .no {
  background: transparent;
  color: #94a3b8;
}
.class :focus-visible {
  outline-color: var(--sky);
}
.say {
  min-height: 1.6em;
  max-width: none;
  color: #dbe3ee;
}
.how {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px clamp(20px, 3vw, 56px);
  margin-top: clamp(28px, 3vw, 48px);
}
.how div {
  display: grid;
  gap: 8px;
  align-content: start;
}
.how dt {
  font: 600 20px/1.3 var(--head);
}
.mid {
  align-items: center;
}
.full {
  width: 100%;
}
.full > * {
  padding-block: 13px;
}
.visit {
  border-bottom: 1px solid var(--line);
}
.visit li {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 4fr) minmax(0, 6fr);
  gap: 4px clamp(16px, 2vw, 32px);
  align-items: baseline;
  padding-block: 24px;
  border-top: 1px solid var(--line);
}
.visit span {
  color: var(--sky);
  font: 500 clamp(20px, 1.7vw, 28px) / 1.2 var(--head);
}
.visit + .small {
  margin-top: 16px;
}
.more-title,
.offers-title {
  max-width: 20em;
  margin-bottom: clamp(26px, 3vw, 48px);
}
.more {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: clamp(20px, 2.4vw, 40px);
  align-items: end;
}
.room {
  display: grid;
  gap: 18px;
  justify-items: start;
  margin-top: clamp(44px, 5vw, 84px);
}
.room dl {
  width: 100%;
}
@media (max-width: 900px) {
  .how {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }
  .more {
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
  }
}
@media (max-width: 620px) {
  .class {
    margin-inline: calc(-1 * var(--gap));
  }
  .visit li {
    grid-template-columns: minmax(0, 1fr);
    padding-block: 16px;
  }
}
</style>
