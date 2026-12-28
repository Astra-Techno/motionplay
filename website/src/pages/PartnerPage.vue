<script setup lang="ts">
/** One kind of partner: for whom, who does what, what is needed and how both sides decide. */
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { partnerLooks, partners, partnerWords } from '../content/partners';
import { filmOf, posterOf } from '../experiences';
import { partnerIds, partnerPath, type PartnerId } from '../nav';
import EnquirySection from '../parts/EnquirySection.vue';
import FaqList from '../parts/FaqList.vue';
import PageHero from '../parts/PageHero.vue';
import PicView from '../parts/PicView.vue';
import SpecList from '../parts/SpecList.vue';
import { named } from '../settings';
import { useSite } from '../site';

const { ui, to, words } = useSite();
// The page is made anew for each address, so the id stays what it is.
const id = useRoute().params.id as PartnerId;
const look = partnerLooks[id];
const all = words(partners);
const t = computed(() => all.value[id]);
const w = words(partnerWords);
const instead = { station: 'wall-volley', arena: 'cricket', mega: 'skybound' } as const;
const others = partnerIds.filter((p) => p !== id);
</script>

<template>
  <div>
    <PageHero
      :title="t.hero.title"
      :lead="t.hero.lead"
      :image="look.image"
      :instead="look.instead"
      :film="look.image ? undefined : filmOf(look.instead)"
      :poster="look.image ? undefined : posterOf(look.instead)"
      :alt="t.hero.alt"
    >
      <a class="btn" href="#enquiry">{{ t.form.title }}</a>
    </PageHero>

    <section class="sec on-white">
      <div class="wrap cols">
        <h2 v-reveal class="c6">{{ t.fit.title }}</h2>
        <p class="end5 says">{{ named(t.fit.text) }}</p>
        <div class="c6 fits">
          <h3>{{ w.yes }}</h3>
          <ul class="rules">
            <li v-for="f in t.fit.yes" :key="f">{{ f }}</li>
          </ul>
        </div>
        <div class="end5 fits not">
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
          <h2 v-reveal class="c8">{{ t.roles.title }}</h2>
          <p class="lead end4">{{ t.roles.lead }}</p>
        </div>
        <table class="roles">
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

    <section class="sec on-light">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.own.title }}</h2>
          <p class="lead end4">{{ t.own.lead }}</p>
        </div>
        <table v-if="look.own === 'table'" class="roles">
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
        <ol v-else :class="look.own">
          <li v-for="r in t.own.rows" :key="r[0]">
            <h3>{{ r[0] }}</h3>
            <p class="quiet">{{ r[1] }}</p>
          </li>
        </ol>
        <RouterLink v-if="look.link" class="btn line go" :to="to(look.link)">{{
          look.link === '/hardware/' ? ui.menu.hardware : ui.menu.calculator.name
        }}</RouterLink>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap cols">
        <div class="c6">
          <PicView
            :name="`config-${look.config}`"
            :instead="instead[look.config]"
            :alt="t.need.alt"
            :wide="1600"
            concept
            sizes="(min-width: 900px) 48vw, 100vw"
            shape="4 / 3"
          />
        </div>
        <div class="end5 stack">
          <h2 v-reveal>{{ t.need.title }}</h2>
          <SpecList class="full" :rows="t.need.rows" />
        </div>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal>{{ t.decide.title }}</h2>
        <ol class="decide">
          <li v-for="(d, i) in t.decide.list" :key="d.name">
            <span aria-hidden="true">{{ i + 1 }}</span>
            <h3>{{ d.name }}</h3>
            <p class="quiet">{{ d.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <FaqList :title="t.faq.title" :list="t.faq.list" />
    <EnquirySection
      :title="t.form.title"
      :lead="t.form.lead"
      kind="partnership"
      :category="look.category"
      :solution="id"
    />
    <nav class="others" :aria-label="ui.foot.business">
      <ul class="wrap">
        <li v-for="p in others" :key="p">
          <RouterLink :to="to(partnerPath(p))">{{ ui.partner[p].name }}</RouterLink>
        </li>
        <li>
          <RouterLink :to="to('/business/')">{{ ui.menu.start.name }}</RouterLink>
        </li>
      </ul>
    </nav>
  </div>
</template>

<style scoped>
.says {
  font-size: clamp(18px, 1.4vw, 21px);
}
.fits {
  margin-top: clamp(12px, 2vw, 36px);
}
.fits .rules {
  margin-top: 16px;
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

.roles {
  width: 100%;
  margin-top: clamp(40px, 5vw, 80px);
  border-collapse: collapse;
  text-align: left;
}
.roles :is(th, td) {
  width: 38%;
  padding: 24px clamp(16px, 3vw, 56px) 24px 0;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
.roles :is(th, td):first-child {
  width: 24%;
}
.roles thead th {
  padding-block: 12px;
  border-bottom-color: var(--mute);
  font: 600 clamp(19px, 1.5vw, 23px) / 1.3 var(--head);
}
.roles thead th:first-child {
  color: var(--mute);
  font: 500 15px/1.6 var(--body);
  vertical-align: bottom;
}
.roles tbody th {
  font: 600 clamp(19px, 1.5vw, 23px) / 1.3 var(--head);
}
.roles td:last-child {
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
.points {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 clamp(24px, 5vw, 96px);
  margin-top: clamp(40px, 5vw, 80px);
}
.points li {
  display: grid;
  gap: 8px;
  align-content: start;
  padding-block: 28px 40px;
  border-top: 1px solid var(--line);
}
.points h3 {
  font-size: clamp(24px, 2.3vw, 36px);
}
:lang(ta) .points h3 {
  font-size: clamp(21px, 1.8vw, 28px);
}
.full {
  width: 100%;
  margin-top: 12px;
}
.decide {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 40px clamp(24px, 4vw, 72px);
  margin-top: clamp(40px, 5vw, 80px);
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

.others {
  padding-block: 40px;
  border-top: 1px solid var(--line);
}
.others ul {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 40px;
}
.others a {
  display: inline-block;
  padding-block: 8px;
  color: var(--mute);
  font-weight: 600;
  text-decoration: none;
}
.others a:hover {
  color: var(--white);
  text-decoration: underline;
  text-underline-offset: 6px;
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
  }
}
@media (max-width: 760px) {
  .points {
    grid-template-columns: minmax(0, 1fr);
  }
  .points li {
    padding-block: 22px 26px;
  }
  .roles thead {
    display: none;
  }
  .roles tr {
    display: grid;
    gap: 12px;
    padding-block: 24px;
    border-top: 1px solid var(--line);
  }
  .roles :is(th, td),
  .roles :is(th, td):first-child {
    width: auto;
    padding: 0;
    border: 0;
  }
  .roles tbody th {
    font-size: 22px;
  }
  .roles td::before {
    display: block;
    color: var(--mute);
    font-size: 14px;
    font-weight: 600;
    content: attr(data-head);
  }
}
</style>
