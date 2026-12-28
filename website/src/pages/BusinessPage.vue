<script setup lang="ts">
/** Starting a business: the models compared and in depth, the sum, who does what, how it begins. */
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { business, businessIds, businessLinks, type BusinessId } from '../content/business';
import { calculate, example, money, number } from '../lib/calculator';
import { partnerIds, partnerPath } from '../nav';
import EnquirySection from '../parts/EnquirySection.vue';
import FaqList from '../parts/FaqList.vue';
import PageHero from '../parts/PageHero.vue';
import { named, settings } from '../settings';
import { useSite } from '../site';

const { ui, to, words, lang } = useSite();
const t = words(business);
const shown = ref<BusinessId>('rental');
const facts = ['equipment', 'customers', 'income', 'support'] as const;

// The same examples as in the calculator, so the two pages can never disagree.
const sums = computed(() => {
  const cur = settings.currency;
  const inputs = example(cur, 'gaming-centre', settings.calculator);
  const say = (n: number, cents = false) => money(n, cur, lang.value, cents);
  return (['expected', 'low'] as const).map((level) => {
    const r = calculate('gaming-centre', inputs, level);
    return {
      level,
      name: level === 'low' ? t.value.sum.weak : t.value.sum.normal,
      rounds: t.value.sum.rounds
        .replace('{n}', number(r.sales, cur, lang.value))
        .replace('{price}', say(inputs.price, true)),
      days: t.value.sum.days.replace('{n}', String(inputs.daysPerMonth)),
      revenue: say(r.monthlyRevenue),
      costs: say(r.monthlyCosts),
      minus: r.monthlySurplus < 0,
      left: say(Math.abs(r.monthlySurplus)),
    };
  });
});
</script>

<template>
  <div>
    <PageHero
      :title="t.hero.title"
      :lead="named(t.hero.lead)"
      image="business"
      instead="skybound"
      :alt="t.hero.alt"
    >
      <div class="row">
        <a class="btn" href="#enquiry">{{ t.hero.go }}</a>
        <RouterLink class="btn line" :to="to('/business/calculator/')">{{
          t.hero.calculate
        }}</RouterLink>
      </div>
    </PageHero>

    <section class="sec on-white">
      <div class="wrap cols">
        <h2 v-reveal class="c6">{{ t.what.title }}</h2>
        <div class="end5 stack">
          <p v-for="p in t.what.text" :key="p">{{ p }}</p>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.compare.title }}</h2>
          <p class="lead end4">{{ t.compare.lead }}</p>
        </div>
        <table class="compare">
          <thead>
            <tr>
              <th v-for="h in t.compare.heads" :key="h" scope="col">{{ h }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="id in businessIds" :key="id">
              <th scope="row">
                <a href="#models" @click="shown = id">{{ t.of[id].name }}</a>
              </th>
              <td v-for="(s, i) in t.of[id].short" :key="i" :data-head="t.compare.heads[i + 1]">
                {{ s }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section id="models" class="sec on-deep">
      <div class="wrap">
        <h2 v-reveal>{{ t.depth.title }}</h2>
        <div class="depth">
          <div class="choose" role="group" :aria-label="t.depth.choose">
            <button
              v-for="id in businessIds"
              :key="id"
              type="button"
              :aria-pressed="shown === id"
              @click="shown = id"
            >
              {{ t.of[id].name }}
            </button>
          </div>
          <label class="pick">
            {{ t.depth.choose }}
            <select v-model="shown">
              <option v-for="id in businessIds" :key="id" :value="id">{{ t.of[id].name }}</option>
            </select>
          </label>
          <!-- All of them are in the finished page, so that a search engine reads them too. -->
          <article v-for="id in businessIds" v-show="shown === id" :key="id">
            <h3>{{ t.of[id].name }}</h3>
            <p class="lead">{{ t.of[id].lead }}</p>
            <ol :aria-label="t.depth.process">
              <li v-for="(p, i) in t.of[id].process" :key="p.name">
                <span aria-hidden="true">{{ i + 1 }}</span>
                <h4>{{ p.name }}</h4>
                <p class="quiet">{{ p.text }}</p>
              </li>
            </ol>
            <dl>
              <div v-for="f in facts" :key="f">
                <dt>{{ t.depth[f] }}</dt>
                <dd>{{ t.of[id][f] }}</dd>
              </div>
            </dl>
            <p class="small">{{ t.depth.note }}</p>
            <div class="row more">
              <RouterLink class="link" :to="to(partnerPath(businessLinks[id].page))">{{
                t.depth.page
              }}</RouterLink>
              <RouterLink
                v-if="businessLinks[id].model"
                class="link"
                :to="{
                  path: to('/business/calculator/'),
                  hash: `#model=${businessLinks[id].model}&currency=${settings.currency}`,
                }"
                >{{ t.depth.calculate }}</RouterLink
              >
            </div>
          </article>
        </div>
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.sum.title }}</h2>
          <p class="lead end4">{{ t.sum.lead }}</p>
        </div>
        <div class="sums">
          <div v-for="s in sums" :key="s.level" class="sum">
            <h3>{{ s.name }}</h3>
            <dl>
              <div>
                <dt>
                  {{ s.rounds }}<br />{{ s.days }}
                  <span class="hide">{{ t.sum.revenue }}</span>
                </dt>
                <dd>{{ s.revenue }}</dd>
              </div>
              <div>
                <dt>{{ t.sum.costs }}</dt>
                <dd>{{ s.costs }}</dd>
              </div>
              <div class="end" :class="{ minus: s.minus }">
                <dt>{{ s.minus ? t.sum.short : t.sum.left }}</dt>
                <dd>{{ s.left }}</dd>
              </div>
            </dl>
          </div>
        </div>
        <p class="small">{{ t.sum.note }}</p>
        <div class="cols ask">
          <div class="c4 stack">
            <h3>{{ t.sum.ask }}</h3>
            <RouterLink class="btn" :to="to('/business/calculator/')">{{ t.sum.go }}</RouterLink>
          </div>
          <ul class="end7 rules">
            <li v-for="q in t.sum.questions" :key="q">{{ q }}</li>
          </ul>
        </div>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap">
        <h2 v-reveal>{{ t.both.title }}</h2>
        <div class="both">
          <div v-for="side in [t.both.we, t.both.you]" :key="side.name">
            <h3>{{ named(side.name) }}</h3>
            <dl>
              <div v-for="i in side.list" :key="i.name">
                <dt>{{ i.name }}</dt>
                <dd class="quiet">{{ i.text }}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.status.title }}</h2>
          <p class="lead end4">{{ named(t.status.lead) }}</p>
        </div>
        <div class="states">
          <div v-for="(s, i) in t.status.list" :key="s.state" class="cols" :class="{ now: !i }">
            <div class="c4">
              <h3>{{ s.state }}</h3>
              <p class="small">{{ s.about }}</p>
            </div>
            <ul class="end7">
              <li v-for="item in s.items" :key="item.name">
                <b>{{ item.name }}</b>
                <span class="quiet">{{ item.text }}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.steps.title }}</h2>
          <p class="lead end4">{{ t.steps.lead }}</p>
        </div>
        <ol class="steps">
          <li v-for="(s, i) in t.steps.list" :key="s.name">
            <span class="count" aria-hidden="true">{{ i + 1 }}</span>
            <h3>{{ s.name }}</h3>
            <p class="quiet">{{ s.text }}</p>
            <p class="result">
              <span class="small">{{ t.steps.after }}</span> {{ s.result }}
            </p>
          </li>
        </ol>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap cols">
        <div class="c4 stack">
          <h2 v-reveal>{{ t.already.title }}</h2>
          <p class="quiet">{{ t.already.lead }}</p>
        </div>
        <ul class="end7 rules already">
          <li v-for="id in partnerIds" :key="id">
            <RouterLink :to="to(partnerPath(id))">
              <b>{{ ui.partner[id].name }}</b>
              <span>{{ ui.partner[id].line }}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7" /></svg>
            </RouterLink>
          </li>
        </ul>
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
.compare {
  width: 100%;
  margin-top: clamp(40px, 5vw, 80px);
  border-collapse: collapse;
  text-align: left;
}
.compare :is(th, td) {
  width: 19%;
  padding: 24px clamp(14px, 2vw, 32px) 24px 0;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
.compare :is(th, td):first-child {
  width: 24%;
}
.compare thead th {
  padding-block: 12px;
  border-bottom-color: var(--mute);
  color: var(--mute);
  font-size: 15px;
  font-weight: 500;
}
.compare tbody th {
  font: 600 clamp(19px, 1.5vw, 23px) / 1.25 var(--head);
}
.compare a {
  text-decoration: underline;
  text-decoration-color: rgb(148 163 184 / 45%);
  text-decoration-thickness: 1px;
  text-underline-offset: 6px;
}
.compare a:hover {
  text-decoration-color: var(--blue);
  text-decoration-thickness: 2px;
}
.compare td {
  color: #cbd5e1;
  font-size: 16px;
  line-height: 1.45;
}

.depth {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
  gap: clamp(32px, 5vw, 96px);
  align-items: start;
  margin-top: clamp(40px, 5vw, 80px);
}
.choose {
  position: sticky;
  top: calc(var(--bar) + 28px);
  display: grid;
}
.choose button {
  padding: 17px 0;
  border: 0;
  border-top: 1px solid var(--line);
  background: none;
  color: var(--mute);
  font: 600 clamp(17px, 1.35vw, 21px) / 1.3 var(--head);
  text-align: left;
  cursor: pointer;
}
.choose button:hover {
  color: var(--white);
}
.choose [aria-pressed='true'] {
  border-top: 2px solid var(--sky);
  color: var(--white);
}
.pick {
  display: none;
}
article h3 {
  max-width: 16em;
  font-size: clamp(27px, 2.7vw, 44px);
  line-height: 1.1;
}
:lang(ta) article h3 {
  font-size: clamp(23px, 2vw, 33px);
  line-height: 1.3;
}
article .lead {
  margin-top: 18px;
}
article ol {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 32px clamp(20px, 3vw, 56px);
  margin-block: clamp(36px, 3.5vw, 56px);
}
article li {
  display: grid;
  grid-template-columns: 1.6em minmax(0, 1fr);
  gap: 4px 12px;
  align-content: start;
  align-items: baseline;
}
article li span {
  color: var(--sky);
  font: 500 26px/1 var(--head);
}
article li p {
  grid-column: 2;
  font-size: 16px;
  line-height: 1.5;
}
article dl div {
  display: grid;
  grid-template-columns: minmax(190px, 2fr) minmax(0, 5fr);
  gap: 4px 24px;
  padding-block: 16px;
  border-top: 1px solid var(--line);
}
article dt {
  font-weight: 600;
}
article dd {
  color: #cbd5e1;
}
article .small {
  padding-top: 16px;
  border-top: 1px solid var(--line);
}
.more {
  gap: 14px 36px;
  margin-top: 26px;
}

/* A page of accounts, twice: the second one is the month to plan with. */
.sums {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 48px clamp(32px, 6vw, 112px);
  margin-block: clamp(40px, 5vw, 80px) 28px;
}
.sum div {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 6px 24px;
  align-items: end;
  padding-block: 18px;
  border-top: 1px solid var(--line);
}
.sum dl {
  margin-top: 18px;
}
.sum dt {
  color: var(--mute);
}
.sum dd {
  font: 500 clamp(22px, 2vw, 30px) / 1.2 var(--head);
  font-variant-numeric: tabular-nums;
}
.sum .end {
  grid-column: auto;
  border-top: 2px solid var(--text);
}
.end dt {
  align-self: center;
  color: var(--text);
  font-weight: 600;
}
.end dd {
  font-size: clamp(38px, 4.6vw, 76px);
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1;
}
.minus dd {
  color: var(--bad);
}
.ask {
  margin-top: clamp(48px, 5vw, 88px);
}
.ask .stack {
  gap: 28px;
}
.ask li {
  font-size: clamp(18px, 1.4vw, 21px);
  line-height: 1.4;
}

.both {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin-top: clamp(40px, 5vw, 80px);
}
.both > div:first-child {
  padding-right: clamp(24px, 4vw, 80px);
}
.both > div:last-child {
  padding-left: clamp(24px, 4vw, 80px);
  border-left: 1px solid var(--line);
}
.both h3 {
  font-size: clamp(27px, 2.7vw, 44px);
}
.both dl {
  display: grid;
  gap: 26px;
  margin-top: 32px;
}
.both dt {
  margin-bottom: 4px;
  font: 600 19px/1.35 var(--head);
}

.states {
  margin-top: clamp(40px, 5vw, 80px);
}
.states > div {
  padding-block: clamp(28px, 3vw, 48px);
  border-top: 1px solid var(--line);
}
.states > .now {
  border-top: 2px solid var(--sky);
}
.states h3 {
  margin-bottom: 8px;
  font-size: clamp(24px, 2.3vw, 36px);
}
:lang(ta) .states h3 {
  font-size: clamp(21px, 1.8vw, 28px);
}
.states ul {
  display: grid;
  align-content: start;
  gap: 22px;
}
.states li {
  display: grid;
  gap: 2px;
}

.steps {
  margin-top: clamp(40px, 5vw, 80px);
}
.steps li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 4fr) minmax(0, 4fr) minmax(0, 3fr);
  gap: 12px clamp(16px, 2.4vw, 40px);
  align-items: start;
  padding-block: clamp(24px, 2.4vw, 38px);
  border-top: 1px solid var(--line);
}
.steps li:last-child {
  border-bottom: 1px solid var(--line);
}
.count {
  color: var(--blue);
  font: 500 clamp(38px, 3.4vw, 56px) / 0.9 var(--head);
}
.result .small {
  display: block;
}

.already a {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 26px;
  gap: 2px 24px;
  align-items: center;
  text-decoration: none;
}
.already b {
  font: 600 clamp(20px, 1.7vw, 27px) / 1.3 var(--head);
}
.already span {
  grid-row: 2;
  color: var(--mute);
}
.already svg {
  grid-row: 1 / span 2;
  fill: none;
  stroke: currentcolor;
  stroke-width: 2;
  transition: transform 0.2s;
}
.already a:hover svg {
  transform: translateX(6px);
}

@media (max-width: 900px) {
  .depth,
  .sums,
  .both {
    grid-template-columns: minmax(0, 1fr);
  }
  .choose {
    display: none;
  }
  .pick {
    display: grid;
  }
  .both > div:first-child {
    padding: 0 0 48px;
  }
  .both > div:last-child {
    padding: 40px 0 0;
    border-top: 1px solid var(--line);
    border-left: 0;
  }
  .steps li {
    grid-template-columns: 52px minmax(0, 1fr);
  }
  .steps li > * {
    grid-column: 2;
  }
  .steps .count {
    grid-row: 1 / span 3;
    grid-column: 1;
  }
}
@media (max-width: 980px) {
  .compare thead {
    display: none;
  }
  .compare tr {
    display: grid;
    gap: 10px;
    padding-block: 24px;
    border-top: 1px solid var(--line);
  }
  .compare :is(th, td),
  .compare :is(th, td):first-child {
    width: auto;
    padding: 0;
    border: 0;
  }
  .compare tbody th {
    margin-bottom: 4px;
    font-size: 22px;
  }
  .compare td {
    display: grid;
    grid-template-columns: minmax(0, 9fr) minmax(0, 11fr);
    gap: 14px;
  }
  .compare td::before {
    color: var(--mute);
    font-size: 15px;
    content: attr(data-head);
  }
}
@media (max-width: 760px) {
  article ol {
    grid-template-columns: minmax(0, 1fr);
    gap: 22px;
  }
  article dl div {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
