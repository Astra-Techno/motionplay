<script setup lang="ts">
/**
 * Starting a business, as one way through: compare the six models, look at one closely, count it
 * with one's own figures, and ask about it. The chosen model goes along from part to part.
 */
import { computed, ref, shallowRef } from 'vue';
import { RouterLink } from 'vue-router';
import { business, businessIds, businessLinks, type BusinessId } from '../content/business';
import type { Calculation } from '../lib/enquiry';
import { picture } from '../media';
import { partnerPath } from '../nav';
import CompactCalculator from '../parts/CompactCalculator.vue';
import FaqList from '../parts/FaqList.vue';
import PageEnquiry from '../parts/pages/PageEnquiry.vue';
import SceneHero from '../parts/pages/SceneHero.vue';
import SpecList from '../parts/SpecList.vue';
import { named } from '../settings';
import { useSite } from '../site';

const { ui, to, words } = useSite();
const t = words(business);

const open = ref<BusinessId>('rental');
const link = computed(() => businessLinks[open.value]);
/** The visitor's own figures, once there are some: they go with the enquiry. */
const figures = shallowRef<Calculation>();
const chooser = ref<HTMLElement | null>(null);

function choose(id: BusinessId) {
  open.value = id;
  figures.value = undefined;
}
/** From the table to the closer look. */
function look(id: BusinessId) {
  choose(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  chooser.value?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  chooser.value?.querySelector<HTMLElement>(`[data-model=${id}]`)?.focus({ preventScroll: true });
}
const begin = (id: BusinessId) =>
  businessLinks[id].configs.map((c) => c[0]!.toUpperCase() + c.slice(1)).join(', ');
const whole = (s: string) => s.replace(/(\d) x (\d+) (?=\S)/g, '$1\u00a0x\u00a0$2\u00a0');
</script>

<template>
  <div>
    <SceneHero v-bind="t.hero" image="business" keep="100% 38%">
      <a class="btn" href="#compare">{{ t.hero.go }}</a>
      <a class="btn line" href="#calculate">{{ t.hero.calculate }}</a>
    </SceneHero>

    <section id="compare" class="sec on-white">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.compare.title }}</h2>
          <p class="end5 quiet">{{ t.compare.lead }}</p>
        </div>
        <table>
          <thead>
            <tr>
              <th v-for="h in t.compare.heads" :key="h" scope="col">{{ h }}</th>
            </tr>
          </thead>
          <tbody>
            <!-- A click on the button reaches the row too, so the row alone listens. -->
            <tr v-for="id in businessIds" :key="id" @click="look(id)">
              <th scope="row">
                <button type="button" :aria-label="`${t.of[id].name}: ${t.compare.open}`">
                  {{ t.of[id].name }}
                </button>
              </th>
              <td :data-head="t.compare.heads[1]">{{ t.of[id].short[0] }}</td>
              <td :data-head="t.compare.heads[2]">{{ begin(id) }}</td>
              <td :data-head="t.compare.heads[3]">{{ t.of[id].short[1] }}</td>
              <td class="fits" :data-head="t.compare.heads[4]">{{ t.of[id].short[2] }}</td>
            </tr>
          </tbody>
        </table>
        <p class="small beneath">{{ t.compare.note }}</p>
      </div>
    </section>

    <section class="sec">
      <div ref="chooser" class="wrap chooser">
        <h2 v-reveal>{{ t.models.title }}</h2>
        <div class="tabs rail" role="group" :aria-label="t.models.title">
          <button
            v-for="id in businessIds"
            :key="id"
            type="button"
            :data-model="id"
            :aria-pressed="open === id"
            @click="choose(id)"
          >
            {{ t.of[id].name }}
          </button>
        </div>

        <!-- All of them are in the finished page, so that a search engine reads them too. -->
        <article v-for="id in businessIds" v-show="open === id" :key="id">
          <div class="top">
            <img
              :src="picture(businessLinks[id].image)?.src"
              :srcset="picture(businessLinks[id].image)?.set"
              sizes="(min-width: 900px) 56vw, 100vw"
              alt=""
              loading="lazy"
              decoding="async"
              :style="{ objectPosition: businessLinks[id].keep }"
            />
            <div class="stack">
              <h3>{{ t.of[id].name }}</h3>
              <p class="lead">{{ t.of[id].lead }}</p>
              <div class="row">
                <a class="btn" href="#calculate">{{ t.models.calculate }}</a>
                <a class="btn line" href="#enquiry">{{ t.models.ask }}</a>
              </div>
              <p class="small">{{ ui.concept }}</p>
            </div>
          </div>
          <dl class="facts">
            <div v-for="(text, i) in t.of[id].row" :key="i">
              <dt>{{ t.models.heads[i] }}</dt>
              <dd>{{ whole(text) }}</dd>
            </div>
          </dl>
          <div class="work">
            <h4>{{ t.models.process }}</h4>
            <ol>
              <li v-for="(p, i) in t.of[id].process" :key="p.name">
                <span aria-hidden="true">{{ i + 1 }}</span>
                <b>{{ p.name }}</b>
                <p class="quiet">{{ p.text }}</p>
              </li>
            </ol>
          </div>
          <div class="ours">
            <h4>{{ t.models.support }}</h4>
            <p>{{ t.of[id].support }}</p>
            <RouterLink class="go" :to="to(partnerPath(businessLinks[id].page))">{{
              t.models.page
            }}</RouterLink>
          </div>
        </article>
      </div>
    </section>

    <section id="calculate" class="sec on-light">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.sum.title }}</h2>
          <p class="end5 quiet">{{ link.own ? t.sum.text : t.sum.theirs }}</p>
        </div>
        <div class="sum">
          <CompactCalculator :key="open" :model="link.model" @changed="(c) => (figures = c)">
            <a class="btn line" href="#enquiry">{{ t.sum.send }}</a>
          </CompactCalculator>
        </div>
        <h3 class="ask">{{ t.sum.ask }}</h3>
        <ul class="questions">
          <li v-for="q in t.sum.questions" :key="q">{{ q }}</li>
        </ul>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c7">{{ t.steps.title }}</h2>
          <p class="end5 quiet">{{ t.steps.lead }}</p>
        </div>
        <ol class="steps">
          <li v-for="(s, i) in t.steps.list" :key="s.name">
            <span aria-hidden="true">{{ i + 1 }}</span>
            <h3>{{ s.name }}</h3>
            <p class="quiet">{{ s.text }}</p>
          </li>
        </ol>
        <p class="abroad quiet">
          {{ t.steps.abroad }}{{ ' ' }}
          <RouterLink class="link" :to="to(partnerPath('international'))">{{
            ui.partner.international.name
          }}</RouterLink>
        </p>
      </div>
    </section>

    <section id="availability" class="sec on-white">
      <div class="wrap cols">
        <h2 v-reveal class="c4 state">{{ t.status.title }}</h2>
        <SpecList class="end7" :rows="t.status.list" />
      </div>
    </section>

    <FaqList :title="t.faq.title" :list="t.faq.list" />
    <PageEnquiry
      :title="named(t.form.title)"
      :lead="t.form.lead"
      kind="partnership"
      :category="link.category"
      :solution="link.solution"
      :calculator="figures"
    />
  </div>
</template>

<style scoped>
#compare,
#calculate,
#availability {
  scroll-margin-top: 0;
}
table {
  width: 100%;
  margin-top: clamp(28px, 3.4vw, 56px);
  border-collapse: collapse;
  text-align: left;
}
:is(th, td) {
  padding: clamp(16px, 1.5vw, 24px) clamp(14px, 1.8vw, 30px) clamp(16px, 1.5vw, 24px) 0;
  vertical-align: baseline;
}
thead th {
  padding-block: 0 12px;
  color: var(--mute);
  font-size: 15px;
  font-weight: 500;
}
tbody tr {
  border-top: 1px solid var(--line);
  cursor: pointer;
  transition: background-color 0.18s;
}
tbody tr:last-child {
  border-bottom: 1px solid var(--line);
}
tbody tr:hover {
  background: var(--paper);
}
tbody th {
  width: 32%;
}
@media (min-width: 761px) {
  /* A name on two lines keeps its row on the first one. */
  tbody :is(th, td) {
    vertical-align: top;
  }
  tbody td {
    padding-top: calc(clamp(16px, 1.5vw, 24px) + clamp(1px, 0.9vw - 8px, 9px));
  }
}
tbody button {
  display: inline;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: 500 clamp(21px, 2vw, 32px) / 1.15 var(--head);
  letter-spacing: -0.025em;
  text-align: left;
  cursor: pointer;
}
:lang(ta) tbody button {
  font-size: clamp(19px, 1.5vw, 24px);
  letter-spacing: 0;
  line-height: 1.3;
}
tr:hover button {
  color: var(--blue);
}
.fits {
  width: 28%;
  font-weight: 600;
}
.beneath {
  max-width: none;
  margin-top: 20px;
}

.chooser {
  scroll-margin-top: calc(var(--bar) + 24px);
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-block: clamp(22px, 2.4vw, 38px) clamp(24px, 2.6vw, 42px);
}
.tabs button {
  min-height: 48px;
  padding: 10px 18px;
  border: 1px solid rgb(148 163 184 / 40%);
  border-radius: var(--round);
  background: none;
  color: inherit;
  font: 600 16px/1.3 var(--body);
  cursor: pointer;
}
@media (min-width: 1200px) {
  .tabs {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  .tabs button {
    padding-inline: 12px;
  }
}
.tabs button:hover {
  border-color: #fff;
}
.tabs [aria-pressed='true'] {
  border-color: #fff;
  background: #fff;
  color: var(--ink);
}
.top {
  display: grid;
  grid-template-columns: minmax(0, 8fr) minmax(0, 5fr);
  gap: clamp(24px, 3.4vw, 64px);
  align-items: center;
}
.top img {
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  background: var(--deep);
}
.top h3 {
  font-size: clamp(28px, 3vw, 48px);
  font-weight: 500;
  letter-spacing: -0.03em;
}
:lang(ta) .top h3 {
  font-size: clamp(24px, 2.2vw, 34px);
  letter-spacing: 0;
}
.facts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 clamp(20px, 3vw, 56px);
  margin-top: clamp(28px, 3vw, 48px);
}
.facts div {
  display: grid;
  gap: 4px;
  align-content: start;
  padding-block: 16px 20px;
  border-top: 1px solid var(--line);
}
.facts dt {
  color: var(--mute);
  font-size: 15px;
}
.work {
  margin-top: 18px;
  padding-top: 24px;
  border-top: 1px solid var(--line);
}
.work ol {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px clamp(16px, 2.4vw, 40px);
  margin-top: 18px;
}
.work li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 4px 12px;
  align-content: start;
}
.work span {
  color: var(--sky);
  font: 600 17px/1.6 var(--head);
}
.work li p {
  grid-column: 2;
  font-size: 16px;
  line-height: 1.5;
}
.ours {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 12px clamp(20px, 3vw, 56px);
  align-items: baseline;
  margin-top: 30px;
  padding-top: 22px;
  border-top: 1px solid var(--line);
}
.sum {
  margin-top: clamp(28px, 3.4vw, 56px);
}
.ask {
  margin-top: clamp(40px, 4.4vw, 72px);
}
.questions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
  margin-top: 18px;
}
.questions li {
  padding-block: 18px;
  border-top: 1px solid var(--line);
  font: 500 clamp(18px, 1.4vw, 22px) / 1.35 var(--head);
}
.steps {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 28px clamp(16px, 2vw, 34px);
  margin-top: clamp(28px, 3.4vw, 56px);
}
.steps li {
  display: grid;
  gap: 8px;
  align-content: start;
}
.steps span {
  color: var(--sky);
  font: 500 clamp(44px, 4.4vw, 72px) / 1 var(--head);
  letter-spacing: -0.04em;
}
.steps h3 {
  font-size: clamp(19px, 1.5vw, 23px);
}
.steps p {
  font-size: 16px;
  line-height: 1.5;
}
.abroad {
  margin-top: 36px;
}
.state {
  font-size: clamp(30px, 3.3vw, 52px);
}
:lang(ta) .state {
  font-size: clamp(25px, 2.3vw, 36px);
}
@media (max-width: 900px) {
  thead {
    display: none;
  }
  :is(table, tbody, tr, tbody th, td) {
    display: block;
    width: auto;
    padding: 0;
  }
  tbody tr {
    position: relative;
    display: grid;
    gap: 6px;
    padding-block: 18px;
  }
  tbody td {
    color: var(--mute);
    font-size: 16px;
    font-weight: 400;
    line-height: 1.45;
  }
  /* On a phone only what decides: how it is paid, and what one should have. */
  tbody td:not(:nth-child(2), .fits) {
    display: none;
  }
  .fits {
    width: auto;
  }
  .fits::before {
    content: attr(data-head) ': ';
  }
  .top {
    grid-template-columns: minmax(0, 1fr);
  }
  .facts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .work ol {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .ours {
    grid-template-columns: minmax(0, 1fr);
  }
  .questions {
    grid-template-columns: minmax(0, 1fr);
  }
  .steps {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
  }
  .steps li {
    grid-template-columns: 52px minmax(0, 1fr);
    gap: 2px 8px;
  }
  .steps span {
    grid-row: span 2;
  }
}
@media (max-width: 760px) {
  /* The names in a row that is moved with the finger. */
  .tabs {
    display: flex;
    flex-wrap: nowrap;
    margin-inline: calc(-1 * var(--gap));
    padding-inline: var(--gap);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tabs button {
    flex: none;
  }
  .top img {
    width: calc(100% + 2 * var(--gap));
    max-width: none;
    margin-inline: calc(-1 * var(--gap));
  }
}
@media (max-width: 520px) {
  .facts,
  .work ol {
    grid-template-columns: minmax(0, 1fr);
  }
  .work ol {
    gap: 14px;
  }
}
</style>
