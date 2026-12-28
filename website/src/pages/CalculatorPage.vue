<script setup lang="ts">
/* global __PRIVATE__ */
/** The revenue calculator: figures on the left, what they lead to on the right, live. */
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { calculatorText } from '../content/calculator';
import {
  calculate,
  clean,
  costKeys,
  demand,
  example,
  forEnquiry,
  keysOf,
  levels,
  limits,
  models,
  money,
  number,
  pack,
  read,
  salesKeys,
  unpack,
  wholeUp,
  type InputKey,
  type Inputs,
  type Level,
  type Model,
  type Result,
} from '../lib/calculator';
import EnquirySection from '../parts/EnquirySection.vue';
import PageHero from '../parts/PageHero.vue';
import { currencies, settings, type Currency } from '../settings';
import { secret, useSite } from '../site';

const { words, lang } = useSite();
const t = words(calculatorText);
const model = ref<Model>('gaming-centre');
const chosen = ref<Currency | null>(null);
const currency = computed(() => chosen.value ?? settings.currency);
const level = ref<Level>('expected');
const m = computed(() => t.value.models.of[model.value]);

/**
 * Only what the visitor typed, for each model and currency: everything else is the example, so new
 * settings from the server show, and coming back to a model finds the figures as they were left.
 */
const typed = reactive<Record<string, Partial<Record<InputKey, string>>>>({});
const sheet = computed(() => `${currency.value}/${model.value}`);
const given = computed(() => example(currency.value, model.value, settings.calculator));
const write = (n: number) => number(n, currency.value, lang.value, 2);
const shown = (key: InputKey) => typed[sheet.value]?.[key] ?? write(given.value[key]);
const type = (key: InputKey, text: string) =>
  (typed[sheet.value] = { ...typed[sheet.value], [key]: text });
const changed = computed(() => Object.keys(typed[sheet.value] ?? {}).length > 0);

const inputs = computed(
  () =>
    Object.fromEntries(
      keysOf(model.value).map((key) => [key, clean(key, read(shown(key)) ?? 0)]),
    ) as Partial<Inputs>,
);
function fault(key: InputKey): string {
  const n = read(shown(key));
  if (n === null) return t.value.faults.number;
  if (n < 0) return t.value.faults.minus;
  const counted = clean(key, n);
  if (counted === n) return '';
  return (n > limits[key] ? t.value.faults.most : t.value.faults.whole).replace(
    '{n}',
    write(counted),
  );
}
/** Leaving a field groups its digits, so that a zero too many is seen. */
function tidy(key: InputKey) {
  if (typed[sheet.value]?.[key] && !fault(key)) type(key, write(read(shown(key)) ?? 0));
}
const field = (key: InputKey) => ({ ...t.value.fields[key], ...m.value.fields[key] });
const isMoney = (key: InputKey) =>
  !['stations', 'sessionsPerDay', 'eventsPerMonth', 'daysPerMonth'].includes(key);
const symbol = computed(() => money(0, currency.value, lang.value).replace(/[\d\s\u00a0.,]/g, ''));
const groups = computed(() => [
  { id: 'sales', name: t.value.groups.sales, keys: salesKeys[model.value] },
  { id: 'costs', name: t.value.groups.costs, hint: t.value.groups.costsHint, keys: costKeys },
  { id: 'investment', name: t.value.groups.investment, keys: ['investment'] as const },
]);

const results = computed(
  () =>
    Object.fromEntries(
      levels.map((l) => [l, calculate(model.value, inputs.value, l)]),
    ) as unknown as Record<Level, Result>,
);
const r = computed(() => results.value[level.value]);
const say = (n: number) => money(n, currency.value, lang.value);
/** The length of a bar, on one scale for all three levels. */
const scale = computed(() =>
  Math.max(
    1,
    ...levels.flatMap((l) => [results.value[l].monthlyRevenue, results.value[l].monthlyCosts]),
  ),
);
const long = (n: number) => `${(n / scale.value) * 100}%`;
const salesKey = computed<InputKey>(() =>
  model.value === 'event-rental' ? 'eventsPerMonth' : 'sessionsPerDay',
);
function payback(x: Result, never: string, none: string): string {
  if (x.paybackMonths === null) return never;
  if (inputs.value.investment === 0) return none;
  if (x.paybackMonths > 120) return t.value.result.paybackLong;
  return t.value.result.months.replace('{n}', number(x.paybackMonths, currency.value, lang.value));
}

const sentence = computed(() => {
  const { monthlyRevenue, monthlyCosts, monthlySurplus } = r.value;
  const text = monthlySurplus <= -0.5 ? t.value.sentence.short : t.value.sentence.surplus;
  const parts: Record<string, string> = {
    model: m.value.name,
    level: t.value.level.of[level.value],
    revenue: say(monthlyRevenue),
    costs: say(monthlyCosts),
    surplus: say(Math.abs(monthlySurplus)),
  };
  return text.replace(/\{(\w+)\}/g, (_, k: string) => parts[k] ?? '');
});
// Whoever listens hears the result once, after the typing has come to rest.
const heard = ref('');
let rest: ReturnType<typeof setTimeout> | undefined;
watch(sentence, (s) => {
  clearTimeout(rest);
  rest = setTimeout(() => (heard.value = s), 1200);
});
onBeforeUnmount(() => clearTimeout(rest));

// A link carries the figures after the #, which no server sees.
watch(
  secret,
  (text) => {
    const got = unpack(text);
    if (!got) return;
    model.value = got.model;
    chosen.value = got.currency;
    level.value = got.level;
    typed[sheet.value] = Object.fromEntries(
      Object.entries(got.inputs).map(([key, n]) => [key, write(n)]),
    );
  },
  { immediate: true },
);
/** The owner's private copy has no address that others could open. */
const hasLink = !__PRIVATE__;
const copied = ref<'' | 'yes' | 'no'>('');
const link = ref('');
async function copy() {
  link.value = `${location.origin}${location.pathname}#${pack({
    model: model.value,
    currency: currency.value,
    level: level.value,
    inputs: inputs.value,
  })}`;
  try {
    await navigator.clipboard.writeText(link.value);
    copied.value = 'yes';
  } catch {
    copied.value = 'no';
  }
}
watch([inputs, model, currency, level], () => (copied.value = ''));
const print = () => window.print();

const calculation = computed(() =>
  forEnquiry(model.value, currency.value, level.value, inputs.value),
);
const solution: Readonly<Record<Model, string>> = {
  'gaming-centre': 'operator',
  'event-rental': 'event-partner',
  'school-installation': 'schools',
  'mall-attraction': 'malls',
};
</script>

<template>
  <div class="page">
    <PageHero :title="t.hero.title" :lead="t.hero.lead" />

    <section class="sec on-white work">
      <div class="wrap">
        <fieldset class="models">
          <legend>{{ t.models.label }}</legend>
          <label v-for="id in models" :key="id" :class="{ on: model === id }">
            <input v-model="model" class="hide" type="radio" name="model" :value="id" />
            <b>{{ t.models.of[id].name }}</b>
            <span>{{ t.models.of[id].line }}</span>
          </label>
        </fieldset>

        <div class="cols">
          <form class="c7" novalidate @submit.prevent>
            <div class="start">
              <p class="small">{{ changed ? t.changed : t.example }}</p>
              <button
                v-if="changed"
                class="link no-print"
                type="button"
                data-testid="reset"
                @click="delete typed[sheet]"
              >
                {{ t.reset }}
              </button>
              <label class="currency">
                {{ t.currency }}
                <select
                  :value="currency"
                  data-testid="currency"
                  @change="chosen = ($event.target as HTMLSelectElement).value as Currency"
                >
                  <option v-for="c in currencies" :key="c" :value="c">{{ c }}</option>
                </select>
              </label>
            </div>
            <fieldset v-for="g in groups" :key="g.id">
              <legend>
                {{ g.name }}<span v-if="g.hint">{{ g.hint }}</span>
              </legend>
              <div v-for="key in g.keys" :key="key" class="figure">
                <label :for="`calc-${key}`">
                  {{ field(key).name }}
                  <span v-if="field(key).hint" :id="`calc-${key}-hint`">{{ field(key).hint }}</span>
                </label>
                <div class="entry" :class="{ money: isMoney(key) }">
                  <span v-if="isMoney(key)" aria-hidden="true">{{ symbol }}</span>
                  <input
                    :id="`calc-${key}`"
                    :value="shown(key)"
                    :data-testid="key"
                    type="text"
                    inputmode="decimal"
                    autocomplete="off"
                    maxlength="20"
                    :aria-invalid="Boolean(fault(key))"
                    :aria-describedby="
                      [
                        field(key).hint ? `calc-${key}-hint` : '',
                        fault(key) ? `calc-${key}-fault` : '',
                      ]
                        .filter(Boolean)
                        .join(' ') || undefined
                    "
                    @input="type(key, ($event.target as HTMLInputElement).value)"
                    @blur="tidy(key)"
                  />
                </div>
                <p v-if="fault(key)" :id="`calc-${key}-fault`" class="fault">{{ fault(key) }}</p>
              </div>
            </fieldset>
          </form>

          <div class="end4 side">
            <div class="result" data-testid="result">
              <fieldset class="levels">
                <legend>{{ t.level.label }}</legend>
                <label v-for="l in levels" :key="l" :class="{ on: level === l }">
                  <input v-model="level" class="hide" type="radio" name="level" :value="l" />
                  {{ t.level.of[l] }}
                </label>
              </fieldset>
              <h2>
                <span>{{ r.monthlySurplus <= -0.5 ? t.result.short : t.result.title }}</span>
                {{ say(Math.abs(r.monthlySurplus)) }}
              </h2>
              <p v-if="Math.abs(r.monthlySurplus) < 0.5">{{ t.result.none }}</p>
              <dl class="bars">
                <div>
                  <dt>{{ t.result.revenue }}</dt>
                  <dd>{{ say(r.monthlyRevenue) }}</dd>
                  <i :style="{ width: long(r.monthlyRevenue) }"></i>
                </div>
                <div class="costs">
                  <dt>{{ t.result.costs }}</dt>
                  <dd>{{ say(r.monthlyCosts) }}</dd>
                  <i :style="{ width: long(r.monthlyCosts) }"></i>
                </div>
              </dl>
              <dl class="facts">
                <div>
                  <dt>{{ t.result.breakEven }}</dt>
                  <dd v-if="r.breakEven === null">{{ t.result.breakEvenNone }}</dd>
                  <dd v-else-if="r.breakEven === 0">{{ t.result.breakEvenZero }}</dd>
                  <dd v-else>
                    <b data-testid="break-even">{{
                      number(wholeUp(r.breakEven), currency, lang)
                    }}</b>
                    {{ field(salesKey).name }}
                  </dd>
                </div>
                <div>
                  <dt>{{ t.result.payback }}</dt>
                  <dd v-if="r.paybackMonths === null || !inputs.investment" data-testid="payback">
                    {{ payback(r, t.result.paybackNone, t.result.paybackZero) }}
                  </dd>
                  <dd v-else>
                    <b data-testid="payback">{{ payback(r, '', '') }}</b> {{ t.result.fixed }}
                  </dd>
                </div>
              </dl>
              <p class="small">{{ t.level.note.replace('{sales}', m.sales) }}</p>
            </div>
          </div>
        </div>
        <p class="hide" aria-live="polite">{{ heard }}</p>
      </div>
    </section>

    <section class="sec three">
      <div class="wrap">
        <div class="cols">
          <h2 v-reveal class="c8">{{ t.three.title }}</h2>
          <p class="lead end4">{{ t.three.lead }}</p>
        </div>
        <table>
          <thead>
            <tr>
              <td></td>
              <th v-for="l in levels" :key="l" scope="col">
                {{ t.level.of[l] }}
                <span class="small">{{
                  t.three.share.replace('{n}', `${demand[l] * 100}\u00a0%`)
                }}</span>
                <span class="pair" aria-hidden="true">
                  <i :style="{ width: long(results[l].monthlyRevenue) }"></i>
                  <i :style="{ width: long(results[l].monthlyCosts) }"></i>
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">{{ field(salesKey).name }}</th>
              <td v-for="l in levels" :key="l">{{ number(results[l].sales, currency, lang) }}</td>
            </tr>
            <tr class="take">
              <th scope="row">{{ t.three.rows.revenue }}, {{ t.result.perMonth }}</th>
              <td v-for="l in levels" :key="l">{{ say(results[l].monthlyRevenue) }}</td>
            </tr>
            <tr class="spend">
              <th scope="row">{{ t.three.rows.costs }}, {{ t.result.perMonth }}</th>
              <td v-for="l in levels" :key="l">{{ say(results[l].monthlyCosts) }}</td>
            </tr>
            <tr class="strong">
              <th scope="row">{{ t.three.rows.surplus }}, {{ t.result.perMonth }}</th>
              <td v-for="l in levels" :key="l" :data-testid="`surplus-${l}`">
                {{ say(results[l].monthlySurplus) }}
              </td>
            </tr>
            <tr>
              <th scope="row">{{ t.three.rows.annualRevenue }}</th>
              <td v-for="l in levels" :key="l">{{ say(results[l].annualRevenue) }}</td>
            </tr>
            <tr>
              <th scope="row">{{ t.three.rows.annualSurplus }}</th>
              <td v-for="l in levels" :key="l">{{ say(results[l].annualSurplus) }}</td>
            </tr>
            <tr>
              <th scope="row">{{ t.three.rows.payback }}</th>
              <td v-for="l in levels" :key="l">
                {{ payback(results[l], t.three.never, t.three.none) }}
              </td>
            </tr>
          </tbody>
        </table>
        <div class="under">
          <p class="small">{{ t.three.honest }}</p>
          <div class="keep no-print">
            <button v-if="hasLink" class="btn line" type="button" @click="copy">
              {{ t.keep.copy }}
            </button>
            <button class="btn line" type="button" @click="print">{{ t.keep.print }}</button>
            <p class="small" aria-live="polite">
              {{ copied === 'yes' ? t.keep.copied : copied === 'no' ? t.keep.failed : t.keep.note }}
            </p>
            <input
              v-if="copied === 'no'"
              :value="link"
              readonly
              :aria-label="t.keep.copy"
              @focus="($event.target as HTMLInputElement).select()"
            />
          </div>
        </div>
      </div>
    </section>

    <section class="sec on-light">
      <div class="wrap cols">
        <div class="c4 stack">
          <h2 v-reveal>{{ t.how.title }}</h2>
          <p class="quiet">{{ t.how.lead }}</p>
        </div>
        <ol class="end7 rules steps">
          <li v-for="s in t.how.list" :key="s.name">
            <h3>{{ s.name }}</h3>
            <p class="quiet">{{ s.text }}</p>
          </li>
        </ol>
        <h3 class="c4 missing">{{ t.how.missing.title }}</h3>
        <dl class="end7 left-out">
          <div v-for="s in t.how.missing.list" :key="s.name">
            <dt>{{ s.name }}</dt>
            <dd class="quiet">{{ s.text }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <EnquirySection
      class="no-print"
      :title="t.form.title"
      :lead="t.form.lead"
      kind="partnership"
      category="entrepreneur"
      :solution="solution[model]"
      :calculator="calculation"
      :calculated="sentence"
    />
  </div>
</template>

<style scoped>
.work {
  padding-top: clamp(40px, 5vw, 80px);
}
legend {
  padding: 0;
}
.models {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 clamp(16px, 2.4vw, 40px);
  margin-bottom: clamp(48px, 5vw, 80px);
}
.models legend {
  margin-bottom: 20px;
  font-weight: 600;
}
.models label {
  position: relative;
  gap: 6px;
  align-content: start;
  padding-block: 18px 22px;
  border-top: 1px solid #9aa7b8;
  cursor: pointer;
}
.models .on {
  border-top-color: var(--blue);
  box-shadow: inset 0 3px var(--blue);
}
.models b {
  font: 600 clamp(20px, 1.6vw, 25px) / 1.25 var(--head);
}
.models :is(label:hover, .on) b {
  color: var(--blue);
}
.models span {
  color: var(--mute);
  font-size: 15px;
  font-weight: 400;
  line-height: 1.45;
}
:is(.models, .levels) label:has(:focus-visible) {
  outline: 3px solid var(--blue);
  outline-offset: 4px;
}

form {
  display: grid;
  gap: clamp(36px, 3.5vw, 56px);
}
.start {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 132px;
  gap: 6px 32px;
  align-items: start;
}
.start .link {
  grid-column: 1;
  justify-self: start;
  font-size: 15px;
}
.currency {
  grid-column: 2;
  grid-row: 1 / span 2;
}
form legend {
  padding-bottom: 14px;
  font: 600 clamp(22px, 1.9vw, 30px) / 1.18 var(--head);
}
form legend span {
  display: block;
  margin-top: 6px;
  color: var(--mute);
  font: 400 15px/1.5 var(--body);
}
/* A name on the left, its figure on the right, like a page of accounts. */
.figure {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(130px, 220px);
  gap: 6px 24px;
  align-items: center;
  padding-block: 9px;
  border-top: 1px solid var(--line);
}
.figure:last-child {
  border-bottom: 1px solid var(--line);
}
.figure label {
  gap: 2px;
  font-size: 17px;
  font-weight: 500;
}
.figure label span {
  color: var(--mute);
  font-size: 14px;
  font-weight: 400;
  line-height: 1.4;
}
.entry {
  position: relative;
}
.entry > span {
  position: absolute;
  top: 0;
  left: 14px;
  color: var(--mute);
  line-height: 52px;
  pointer-events: none;
}
.entry input {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.money input {
  padding-left: 44px;
}
.fault {
  grid-column: 1 / -1;
  color: var(--bad);
  font-size: 15px;
  font-weight: 500;
}

.result {
  position: sticky;
  top: calc(var(--bar) + 28px);
  display: grid;
  gap: 24px;
}
.levels {
  display: grid;
  grid-template-columns: repeat(3, auto);
}
.levels legend {
  margin-bottom: 6px;
  font-size: 15px;
  font-weight: 600;
}
.levels label {
  position: relative;
  padding-block: 12px;
  border-bottom: 1px solid #9aa7b8;
  color: var(--mute);
  font-size: 17px;
  cursor: pointer;
}
.levels .on {
  border-bottom-color: var(--blue);
  box-shadow: inset 0 -2px var(--blue);
  color: var(--text);
}
.result h2 {
  font-size: clamp(42px, 4.2vw, 68px);
  letter-spacing: -0.035em;
  overflow-wrap: anywhere;
}
.result h2 span {
  display: block;
  margin-bottom: 10px;
  font: 500 17px/1.4 var(--body);
  letter-spacing: 0;
}
:lang(ta) .result h2 {
  font-size: clamp(38px, 3.6vw, 58px);
}
.bars {
  display: grid;
  gap: 14px;
}
.bars div {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  justify-content: space-between;
}
.bars dd {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
/* Revenue and costs on one scale: the longer line wins. */
i {
  flex: none;
  display: block;
  height: 6px;
  min-width: 1px;
  background: var(--blue);
}
.bars i {
  transition: width 0.25s;
}
.bars div::after {
  width: 100%;
  content: '';
}
.bars i {
  order: 3;
}
.costs i {
  background: #7c8a9c;
}
.facts div {
  display: grid;
  gap: 4px;
  padding-block: 16px;
  border-top: 1px solid var(--line);
}
.facts dt {
  color: var(--mute);
  font-size: 15px;
}
.facts dd {
  font-size: 16px;
  line-height: 1.45;
}
.facts b {
  display: block;
  font: 600 26px/1.3 var(--head);
}

table {
  width: 100%;
  margin-top: clamp(44px, 5vw, 80px);
  border-collapse: collapse;
  text-align: left;
  table-layout: fixed;
}
:is(th, td) {
  padding: 18px clamp(12px, 2vw, 32px) 18px 0;
  border-top: 1px solid var(--line);
  vertical-align: top;
}
tbody th {
  font-weight: 500;
}
thead :is(th, td) {
  padding-block: 0 26px;
  border: 0;
  font: 600 clamp(22px, 1.9vw, 30px) / 1.2 var(--head);
}
thead span {
  display: block;
  font-family: var(--body);
  font-weight: 400;
}
tbody td {
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.pair {
  display: grid;
  gap: 5px;
  margin-top: 18px;
}
.pair i + i {
  background: #7c8a9c;
}
/* The names of the two rows wear the colours of the bars above. */
:is(.take, .spend) th::before {
  display: inline-block;
  width: 18px;
  height: 6px;
  margin-right: 12px;
  background: var(--blue);
  vertical-align: middle;
  content: '';
}
.spend th::before {
  background: #7c8a9c;
}
.strong :is(th, td) {
  font: 600 clamp(20px, 1.9vw, 30px) / 1.3 var(--head);
}
.strong th {
  font-size: clamp(18px, 1.4vw, 22px);
}
.under {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 28px 60px;
  align-items: start;
  margin-top: 32px;
}
.keep {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 18px;
  justify-content: flex-end;
}
.keep p {
  width: 100%;
  max-width: none;
  text-align: right;
}

.steps li {
  display: grid;
  gap: 6px;
}
.missing {
  margin-top: clamp(16px, 2vw, 32px);
}
.left-out {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 26px clamp(20px, 3vw, 56px);
  margin-top: clamp(16px, 2vw, 32px);
}
dt {
  font-weight: 600;
}

@media (max-width: 1100px) {
  .models {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 899px) {
  .result {
    position: static;
    margin-top: 12px;
    padding-top: 28px;
    border-top: 2px solid var(--text);
  }
}
@media (max-width: 700px) {
  .under,
  .left-out {
    grid-template-columns: minmax(0, 1fr);
  }
  .keep {
    justify-content: start;
  }
  .keep p {
    text-align: left;
  }
  /* Three levels stay side by side; the name of each row stands above them. */
  tr {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 4px 14px;
    padding-block: 14px;
    border-top: 1px solid var(--line);
  }
  thead tr {
    border: 0;
  }
  thead td {
    display: none;
  }
  :is(th, td),
  thead th {
    padding: 0;
    border: 0;
  }
  thead th {
    font-size: 18px;
  }
  thead .small {
    font-size: 13px;
  }
  tbody th {
    grid-column: 1 / -1;
    color: var(--mute);
    font-size: 15px;
  }
  tbody td {
    font-size: 16px;
  }
  .strong td {
    font-size: 18px;
  }
  .strong th {
    color: var(--white);
  }
}
@media (max-width: 520px) {
  :lang(ta) thead th {
    font-size: 15px;
  }
  .models {
    grid-template-columns: minmax(0, 1fr);
  }
  .figure {
    grid-template-columns: minmax(0, 1fr) 136px;
    gap: 6px 14px;
  }
  .figure label {
    font-size: 16px;
  }
  .start {
    grid-template-columns: minmax(0, 1fr) 104px;
    gap: 6px 18px;
  }
}
/* On paper: dark words on white, the figures without the form and the buttons. */
@media print {
  :global(.skip) {
    display: none;
  }
  /* Headings that were not scrolled to yet still wait to come in. */
  .page :deep(.wait) {
    opacity: 1;
    transform: none;
  }
  .page :deep(.sec) {
    padding-block: 14px !important;
    background: #fff;
    color: #111;
  }
  .page {
    --mute: #444;
    --line: #bbb;
    font-size: 12px;
  }
  .page :deep(:is(h1, h2)) {
    font-size: 24px;
  }
  .models label:not(.on) {
    display: none;
  }
  .result {
    position: static;
  }
  i {
    print-color-adjust: exact;
  }
  .strong th {
    color: #111;
  }
}
</style>
