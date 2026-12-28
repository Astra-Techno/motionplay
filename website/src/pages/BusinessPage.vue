<script setup lang="ts">
/**
 * Starting a business. The table holds what is compared between the six models; a row opens and
 * shows what is not in it: the working day and the support.
 */
import { ref } from 'vue';
import { RouterLink } from 'vue-router';
import { business, businessIds, businessLinks, type BusinessId } from '../content/business';
import { partnerPath } from '../nav';
import EnquirySection from '../parts/EnquirySection.vue';
import FaqList from '../parts/FaqList.vue';
import PageHero from '../parts/PageHero.vue';
import SpecList from '../parts/SpecList.vue';
import { named, settings } from '../settings';
import { useSite } from '../site';

const { ui, to, words } = useSite();
const t = words(business);
const open = ref<BusinessId | null>(null);
</script>

<template>
  <div>
    <PageHero :title="t.hero.title" :lead="named(t.hero.lead)" image="business" :alt="t.hero.alt">
      <a class="btn" href="#enquiry">{{ t.hero.go }}</a>
    </PageHero>

    <section class="sec on-white">
      <div class="wrap cols">
        <div class="c6 stack">
          <h2 v-reveal>{{ t.what.title }}</h2>
          <p>{{ t.what.text }}</p>
        </div>
        <div class="end5 stack ask">
          <h3>{{ t.what.ask }}</h3>
          <ul class="rules">
            <li v-for="q in t.what.questions" :key="q">{{ q }}</li>
          </ul>
          <RouterLink class="btn line" :to="to('/business/calculator/')">{{
            t.what.go
          }}</RouterLink>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.compare.title }}</h2>
          <p class="lead end4">{{ t.compare.lead }}</p>
        </div>
        <table>
          <thead>
            <tr>
              <th v-for="h in t.compare.heads" :key="h" scope="col">{{ h }}</th>
            </tr>
          </thead>
          <tbody v-for="id in businessIds" :key="id" :class="{ open: open === id }">
            <!-- A click on the button reaches the row too, so the row alone listens. -->
            <tr class="row-of" @click="open = open === id ? null : id">
              <th scope="row">
                <button type="button" :aria-expanded="open === id" :aria-controls="`model-${id}`">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg>
                  {{ t.of[id].name }}
                </button>
              </th>
              <td v-for="(s, i) in t.of[id].row" :key="i" :data-head="t.compare.heads[i + 1]">
                {{ s }}
              </td>
            </tr>
            <!-- All of them are in the finished page, so that a search engine reads them too. -->
            <tr v-show="open === id" :id="`model-${id}`" class="more">
              <td colspan="5">
                <p class="lead">{{ t.of[id].lead }}</p>
                <ol :aria-label="t.compare.process">
                  <li v-for="(p, i) in t.of[id].process" :key="p.name">
                    <span aria-hidden="true">{{ i + 1 }}</span>
                    <h3>{{ p.name }}</h3>
                    <p class="quiet">{{ p.text }}</p>
                  </li>
                </ol>
                <p class="support">
                  <b>{{ t.compare.support }}</b> {{ t.of[id].support }}
                </p>
                <div class="row on">
                  <RouterLink class="link" :to="to(partnerPath(businessLinks[id].page))">{{
                    t.compare.page
                  }}</RouterLink>
                  <RouterLink
                    v-if="businessLinks[id].model"
                    class="link"
                    :to="{
                      path: to('/business/calculator/'),
                      hash: `#model=${businessLinks[id].model}&currency=${settings.currency}`,
                    }"
                    >{{ t.compare.calculate }}</RouterLink
                  >
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <p class="abroad quiet">
          {{ t.compare.abroad }}{{ ' ' }}
          <RouterLink class="link" :to="to(partnerPath('international'))">{{
            ui.partner.international.name
          }}</RouterLink>
        </p>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.steps.title }}</h2>
          <p class="lead end4">{{ t.steps.lead }}</p>
        </div>
        <ol class="steps">
          <li v-for="(s, i) in t.steps.list" :key="s.name">
            <span aria-hidden="true">{{ i + 1 }}</span>
            <h3>{{ s.name }}</h3>
            <p class="quiet">{{ s.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap cols">
        <h2 v-reveal class="c4 state">{{ t.status.title }}</h2>
        <SpecList class="end7" :rows="t.status.list" />
      </div>
    </section>

    <FaqList :title="t.faq.title" :list="t.faq.list" />
    <EnquirySection
      :title="t.form.title"
      :lead="t.form.lead"
      kind="partnership"
      category="entrepreneur"
      solution="start-business"
    />
  </div>
</template>

<style scoped>
.ask {
  gap: 16px;
}
.ask .rules {
  width: 100%;
}
.ask .rules > * {
  padding-block: 14px;
}
.ask .btn {
  margin-top: 12px;
}

table {
  width: 100%;
  margin-top: clamp(32px, 4vw, 64px);
  border-collapse: collapse;
  text-align: left;
}
:is(th, td) {
  width: 19%;
  padding: 22px clamp(14px, 2vw, 32px) 22px 0;
  vertical-align: top;
}
:is(th, td):first-child {
  width: 26%;
}
thead th {
  padding-block: 12px;
  color: var(--mute);
  font-size: 15px;
  font-weight: 500;
}
thead th:first-child {
  padding-left: 40px;
}
.row-of {
  border-top: 1px solid var(--line);
  cursor: pointer;
}
tbody:last-child {
  border-bottom: 1px solid var(--line);
}
.row-of td {
  color: #cbd5e1;
  font-size: 16px;
  line-height: 1.45;
}
button {
  display: flex;
  gap: 16px;
  align-items: start;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: 600 clamp(19px, 1.5vw, 23px) / 1.25 var(--head);
  text-align: left;
  cursor: pointer;
}
button svg {
  flex: none;
  width: 24px;
  margin-top: 2px;
  fill: none;
  stroke: var(--sky);
  stroke-width: 2.2;
  transition: transform 0.2s;
}
.open svg {
  transform: rotate(45deg);
}
.row-of:hover button {
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-decoration-thickness: 2px;
  text-underline-offset: 6px;
}
.more td {
  padding: 8px 0 clamp(36px, 4vw, 56px) 40px;
}
.more ol {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 24px clamp(20px, 2.4vw, 40px);
  margin-block: clamp(28px, 2.6vw, 40px);
}
.more li {
  display: grid;
  gap: 6px;
  align-content: start;
}
.more li span {
  color: var(--sky);
  font: 500 26px/1 var(--head);
}
.more h3 {
  font-size: 19px;
  line-height: 1.3;
}
.more li p {
  font-size: 16px;
  line-height: 1.5;
}
.support {
  max-width: 80ch;
}
.support b {
  margin-right: 0.4em;
}
.on {
  gap: 10px 36px;
  margin-top: 22px;
}
.abroad {
  margin-top: 28px;
}
.abroad .link {
  color: var(--white);
}

.steps {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 32px clamp(18px, 2.4vw, 40px);
  margin-top: clamp(36px, 4.5vw, 72px);
}
.steps li {
  display: grid;
  gap: 10px;
  align-content: start;
  padding-top: 20px;
  border-top: 1px solid var(--line);
}
.steps span {
  color: var(--blue);
  font: 500 clamp(34px, 3vw, 48px) / 1 var(--head);
}
.steps h3 {
  font-size: clamp(20px, 1.5vw, 23px);
}

/* A narrow column: long words have to fit. */
.state {
  font-size: clamp(30px, 3.3vw, 52px);
}
:lang(ta) .state {
  font-size: clamp(25px, 2.3vw, 36px);
}

@media (max-width: 1100px) {
  .steps {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .steps li {
    grid-template-columns: 44px minmax(0, 1fr);
    gap: 4px 0;
    padding-block: 16px;
  }
  .steps span {
    grid-row: 1 / span 2;
    font-size: 32px;
  }
  .more ol {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
/* No room for columns: a closed row shows name, customers and income, an open one everything. */
@media (max-width: 980px) {
  thead {
    display: none;
  }
  .row-of {
    display: grid;
    gap: 6px;
    padding-block: 18px;
  }
  :is(th, td),
  :is(th, td):first-child {
    width: auto;
    padding: 0;
  }
  button {
    justify-content: space-between;
    width: 100%;
  }
  button svg {
    order: 1;
  }
  .row-of td {
    display: none;
  }
  .row-of td:nth-of-type(-n + 2) {
    display: block;
    padding-right: 40px;
  }
  .row-of td:nth-of-type(2) {
    color: var(--mute);
  }
  .open .row-of {
    gap: 12px;
  }
  .open .row-of td:nth-of-type(n) {
    display: grid;
    grid-template-columns: minmax(0, 7fr) minmax(0, 13fr);
    gap: 14px;
    padding-right: 0;
    color: #cbd5e1;
  }
  :lang(ta) .open .row-of td:nth-of-type(n) {
    grid-template-columns: 146px minmax(0, 1fr);
    gap: 10px;
  }
  .open .row-of td::before {
    color: var(--mute);
    font-size: 15px;
    overflow-wrap: anywhere;
    content: attr(data-head);
  }
  .more td {
    display: block;
    padding: 6px 0 32px;
  }
}
@media (max-width: 760px) {
  .more ol {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
  .more li {
    grid-template-columns: 30px minmax(0, 1fr);
    gap: 2px 0;
  }
  .more li span {
    grid-row: 1 / span 2;
    font-size: 22px;
  }
}
</style>
