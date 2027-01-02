<script setup lang="ts">
/**
 * One kind of partner: for whom, who does what, and what only this kind needs. Which parts a page
 * has is decided by its texts, so nothing is said in two of them.
 */
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { partnerLooks, partners, partnerWords } from '../content/partners';
import { hasPicture } from '../media';
import type { PartnerId } from '../nav';
import FaqList from '../parts/FaqList.vue';
import PageHero from '../parts/PageHero.vue';
import PageEnquiry from '../parts/pages/PageEnquiry.vue';
import RelatedPages from '../parts/pages/RelatedPages.vue';
import SceneHero from '../parts/pages/SceneHero.vue';
import { waysTo } from '../parts/pages/ways';
import PicView from '../parts/PicView.vue';
import SpecList from '../parts/SpecList.vue';
import { useSite } from '../site';

const { ui, to, words } = useSite();
// The page is made anew for each address, so the id stays what it is.
const id = useRoute().params.id as PartnerId;
const look = partnerLooks[id];
const all = words(partners);
const t = computed(() => all.value[id]);
const w = words(partnerWords);
</script>

<template>
  <div>
    <SceneHero
      v-if="look.image"
      :title="t.hero.title"
      :lead="t.hero.lead"
      :image="look.image"
      :alt="t.hero.alt"
    >
      <a class="btn" href="#enquiry">{{ t.form.title }}</a>
    </SceneHero>
    <PageHero v-else :title="t.hero.title" :lead="t.hero.lead">
      <a class="btn" href="#enquiry">{{ t.form.title }}</a>
    </PageHero>

    <section class="sec on-white">
      <div class="wrap cols">
        <h2 v-reveal class="c8">{{ t.fit.title }}</h2>
        <div class="c6 fits">
          <h3>{{ w.yes }}</h3>
          <ul class="rules">
            <li v-for="f in t.fit.yes" :key="f">{{ f }}</li>
          </ul>
        </div>
        <div class="end6 fits not">
          <h3>{{ w.no }}</h3>
          <ul class="rules">
            <li v-for="f in t.fit.no" :key="f">{{ f }}</li>
          </ul>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ w.roles }}</h2>
          <p class="lead end4">{{ t.roles.lead }}</p>
        </div>
        <table>
          <thead>
            <tr>
              <th scope="col">{{ w.phase }}</th>
              <th scope="col">{{ w.you }}</th>
              <th scope="col">{{ w.we }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in t.roles.rows" :key="r[0]">
              <th scope="row">{{ r[0] }}</th>
              <td :data-head="w.you">{{ r[1] }}</td>
              <td :data-head="w.we">{{ r[2] }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-if="t.own" class="sec" :class="t.decide ? 'on-light' : 'on-deep'">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.own.title }}</h2>
          <p class="lead end4">{{ t.own.lead }}</p>
        </div>
        <table v-if="look.own === 'table'" class="long">
          <thead>
            <tr>
              <th v-for="h in t.own.heads" :key="h" scope="col">{{ h }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in t.own.rows" :key="r[0]">
              <th scope="row">{{ r[0] }}</th>
              <td :data-head="t.own.heads?.[1]">{{ r[1] }}</td>
              <td :data-head="t.own.heads?.[2]">{{ r[2] }}</td>
            </tr>
          </tbody>
        </table>
        <ol v-else class="phases">
          <li v-for="r in t.own.rows" :key="r[0]">
            <h3>{{ r[0] }}</h3>
            <p class="quiet">{{ r[1] }}</p>
          </li>
        </ol>
        <RouterLink v-if="look.link === '/hardware/'" class="btn line go" :to="to(look.link)">{{
          ui.menu.hardware
        }}</RouterLink>
      </div>
    </section>

    <section v-if="t.need" class="sec on-deep">
      <!-- The floor plans have their place on the hardware page: without a picture only words. -->
      <div v-if="look.config && hasPicture(`config-${look.config}`)" class="wrap cols">
        <div class="end6 stack needs">
          <h2 v-reveal>{{ w.need }}</h2>
          <SpecList class="full" :rows="t.need.rows" />
        </div>
        <PicView
          class="c5 seen"
          :name="`config-${look.config}`"
          :alt="t.need.alt"
          :wide="1600"
          concept
          sizes="(min-width: 900px) 40vw, 100vw"
          shape="4 / 3"
        />
      </div>
      <div v-else class="wrap cols">
        <h2 v-reveal class="c4 slim">{{ w.need }}</h2>
        <SpecList class="end7" :rows="t.need.rows" />
      </div>
    </section>

    <section v-if="t.decide" class="sec on-white">
      <div class="wrap">
        <h2 v-reveal>{{ w.decide }}</h2>
        <ol class="decide">
          <li v-for="(d, i) in t.decide" :key="d.name">
            <span aria-hidden="true">{{ i + 1 }}</span>
            <h3>{{ d.name }}</h3>
            <p class="quiet">{{ d.text }}</p>
          </li>
        </ol>
        <RouterLink
          v-if="look.link === '/business/calculator/'"
          class="btn line go"
          :to="to(look.link)"
          >{{ ui.menu.calculator.name }}</RouterLink
        >
      </div>
    </section>

    <FaqList :title="w.faq" :list="t.faq" />
    <RelatedPages :links="waysTo(ui, ...look.related)" />
    <PageEnquiry
      :title="t.form.title"
      :lead="t.form.lead"
      kind="partnership"
      :category="look.category"
      :solution="id"
    />
  </div>
</template>

<style scoped>
.fits .rules {
  margin-top: 16px;
}
.fits li {
  padding-block: 14px;
}
.not :is(li, h3) {
  color: var(--mute);
}
.fits .rules > :first-child {
  border-top: 2px solid var(--blue);
}
.not .rules > :first-child {
  border-top-color: #9aa7b8;
}

table {
  width: 100%;
  margin-top: clamp(32px, 4vw, 64px);
  border-collapse: collapse;
  text-align: left;
}
:is(th, td) {
  width: 38%;
  padding: 24px clamp(16px, 3vw, 56px) 24px 0;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
:is(th, td):first-child {
  width: 24%;
}
thead th {
  padding-block: 12px;
  border-bottom-color: var(--mute);
  font: 600 clamp(19px, 1.5vw, 23px) / 1.3 var(--head);
}
thead th:first-child {
  color: var(--mute);
  font: 500 15px/1.6 var(--body);
  vertical-align: bottom;
}
tbody th {
  font: 600 clamp(19px, 1.5vw, 23px) / 1.3 var(--head);
}
td:last-child {
  color: var(--mute);
}
.go {
  margin-top: clamp(32px, 3vw, 48px);
}

/* One line of time from left to right. */
.phases {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin-top: clamp(44px, 5vw, 88px);
}
.phases li {
  position: relative;
  display: grid;
  gap: 10px;
  align-content: start;
  padding: 32px clamp(18px, 2.4vw, 40px) 0 0;
  border-top: 2px solid var(--blue);
}
.phases li::before {
  position: absolute;
  top: -8px;
  left: 0;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--blue);
  content: '';
}
/* The words come first on a phone, the picture stands at the left on a wide screen. */
@media (min-width: 900px) {
  .needs {
    grid-row: 1;
  }
  .seen {
    grid-row: 1;
    align-self: start;
  }
}
.full {
  width: 100%;
}
/* A narrow column: long words have to fit. */
.slim {
  font-size: clamp(30px, 3.3vw, 52px);
}
:lang(ta) .slim {
  font-size: clamp(25px, 2.3vw, 36px);
}
.decide {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 40px clamp(24px, 4vw, 72px);
  margin-top: clamp(32px, 4vw, 64px);
}
.decide li {
  display: grid;
  gap: 10px;
  align-content: start;
}
.decide span {
  color: var(--blue);
  font: 500 clamp(44px, 4.4vw, 76px) / 1 var(--head);
}

/* Half of a narrow screen is too little for a name beside its text. */
@media (min-width: 900px) and (max-width: 1200px) {
  .full :deep(div) {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 1100px) {
  .phases {
    grid-template-columns: minmax(0, 1fr);
    border-left: 2px solid var(--blue);
  }
  .phases li {
    padding: 0 0 36px 28px;
    border: 0;
  }
  .phases li:last-child {
    padding-bottom: 0;
  }
  .phases li::before {
    top: 6px;
    left: -8px;
  }
}
@media (max-width: 899px) {
  .decide {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .decide li {
    grid-template-columns: 44px minmax(0, 1fr);
    gap: 4px 0;
    padding-block: 16px;
    border-top: 1px solid var(--line);
  }
  .decide li:last-child {
    border-bottom: 1px solid var(--line);
  }
  .decide span {
    grid-row: 1 / span 2;
    font-size: 32px;
  }
}
@media (max-width: 760px) {
  .phases li {
    padding-bottom: 24px;
  }
  thead {
    display: none;
  }
  tr {
    display: grid;
    gap: 8px;
    padding-block: 18px;
    border-top: 1px solid var(--line);
  }
  :is(th, td),
  :is(th, td):first-child {
    width: auto;
    padding: 0;
    border: 0;
  }
  tbody th {
    font-size: 20px;
  }
  td {
    display: grid;
    grid-template-columns: 44px minmax(0, 1fr);
    gap: 14px;
    line-height: 1.45;
  }
  :lang(ta) td {
    grid-template-columns: 68px minmax(0, 1fr);
  }
  td::before {
    color: var(--mute);
    font-size: 15px;
    line-height: 1.65;
    content: attr(data-head);
  }
  /* Longer heads than "You" and "We": they stand above. */
  .long td,
  :lang(ta) .long td {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .long td:nth-of-type(1)::before {
    content: none;
  }
}
</style>
