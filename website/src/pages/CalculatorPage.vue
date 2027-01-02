<script setup lang="ts">
/* global __PRIVATE__ */
/**
 * The revenue calculator: figures on the left, on the right what they lead to at all three levels of
 * demand, live. Every result stands there once.
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { track } from '../analytics/base';
import { calculatorText } from '../content/calculator';
import {
  calculate,
  clean,
  costKeys,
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
import { keepDraft, keptDraft, type Typed } from '../lib/calculatorDraft';
import PageHero from '../parts/PageHero.vue';
import RelatedPages from '../parts/pages/RelatedPages.vue';
import { waysTo } from '../parts/pages/ways';
import QuickEnquiry from '../parts/QuickEnquiry.vue';
import SpecList from '../parts/SpecList.vue';
import { currencies, settings, type Currency } from '../settings';
import { secret, useSite } from '../site';

const { ui, words, lang } = useSite();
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
const typed = reactive<Typed>({});
const sheet = computed(() => `${currency.value}/${model.value}`);
const given = computed(() => example(currency.value, model.value, settings.calculator));
const write = (n: number) => number(n, currency.value, lang.value, 2);
const shown = (key: InputKey) => typed[sheet.value]?.[key] ?? write(given.value[key]);
const type = (key: InputKey, text: string) => {
  // From the first figure on the currency is theirs, whatever the server's settings say later.
  chosen.value = currency.value;
  typed[sheet.value] = { ...typed[sheet.value], [key]: text };
};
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
  { id: 'costs', name: t.value.groups.costs, keys: costKeys },
  { id: 'investment', name: t.value.groups.investment, keys: ['investment'] as const },
]);

const results = computed(
  () =>
    Object.fromEntries(
      levels.map((l) => [l, calculate(model.value, inputs.value, l)]),
    ) as unknown as Record<Level, Result>,
);
const r = computed(() => results.value[level.value]);
/** A name in the middle of a sentence. */
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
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
function payback(x: Result): string {
  if (x.paybackMonths === null) return t.value.result.paybackNone;
  if (inputs.value.investment === 0) return t.value.result.paybackZero;
  if (x.paybackMonths > 120) return t.value.result.paybackLong;
  return t.value.result.months.replace('{n}', number(x.paybackMonths, currency.value, lang.value));
}
const rows = computed(() => {
  const w = t.value.result;
  const of = (name: string, value: (x: Result) => string, look = '', id = '') => ({
    name,
    look,
    id,
    of: levels.map((l) => value(results.value[l])),
  });
  return [
    of(w.surplus, (x) => say(x.monthlySurplus), 'strong', 'surplus'),
    of(field(salesKey.value).name, (x) => number(x.sales, currency.value, lang.value)),
    of(w.revenue, (x) => say(x.monthlyRevenue), 'take'),
    of(w.costs, (x) => say(x.monthlyCosts), 'spend'),
    of(w.annualRevenue, (x) => say(x.annualRevenue)),
    of(w.annualSurplus, (x) => say(x.annualSurplus)),
    of(w.payback, payback, '', 'payback'),
  ];
});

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
/** Going to another page and back, or a reload, leaves the figures as they were in this visit. */
const ready = ref(false);
onMounted(() => {
  const kept = keptDraft();
  if (kept && !unpack(secret.value)) {
    model.value = kept.model;
    chosen.value = kept.currency;
    level.value = kept.level;
    Object.assign(typed, kept.typed);
  }
  watch(
    [model, chosen, level, typed],
    () => keepDraft({ model: model.value, currency: chosen.value, level: level.value, typed }),
    { deep: true },
  );
  ready.value = true;
});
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

    <section class="sec on-white work" @input="track('calculator_use', {})">
      <div class="wrap">
        <fieldset class="models" :disabled="!ready">
          <legend>{{ t.models.label }}</legend>
          <label v-for="id in models" :key="id" :class="{ on: model === id }">
            <input v-model="model" class="hide" type="radio" name="model" :value="id" />
            <b>{{ t.models.of[id].name }}</b>
            <span>{{ t.models.of[id].line }}</span>
          </label>
        </fieldset>

        <div class="cols">
          <form class="c5" novalidate @submit.prevent>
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
            <fieldset v-for="g in groups" :key="g.id" :disabled="!ready">
              <legend>
                {{ g.name }}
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

          <div class="end6 side">
            <div class="result" data-testid="result">
              <h2>{{ t.result.title }}</h2>
              <table>
                <thead>
                  <tr>
                    <td class="demand">{{ t.level.label }}</td>
                    <th v-for="l in levels" :key="l" scope="col" :class="{ on: level === l }">
                      <label>
                        <input v-model="level" class="hide" type="radio" name="level" :value="l" />
                        {{ t.level.of[l] }}
                      </label>
                      <span class="pair" aria-hidden="true">
                        <i :style="{ width: long(results[l].monthlyRevenue) }"></i>
                        <i :style="{ width: long(results[l].monthlyCosts) }"></i>
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in rows" :key="row.name" :class="row.look">
                    <th scope="row">{{ row.name }}</th>
                    <td
                      v-for="(l, i) in levels"
                      :key="l"
                      :class="{
                        on: level === l,
                        minus: row.look === 'strong' && row.of[i]!.match(/^[-\u2212]/),
                      }"
                      :data-testid="
                        row.id === 'surplus'
                          ? `surplus-${l}`
                          : row.id && level === l
                            ? row.id
                            : undefined
                      "
                    >
                      {{ row.of[i] }}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p class="cover">
                {{ t.result.breakEven }}:
                <template v-if="r.breakEven === null">{{ t.result.breakEvenNone }}</template>
                <template v-else-if="r.breakEven === 0">{{ t.result.breakEvenZero }}</template>
                <template v-else>
                  <b data-testid="break-even">{{ number(wholeUp(r.breakEven), currency, lang) }}</b>
                  {{ lower(field(salesKey).name) }}
                </template>
              </p>
              <p class="small">
                {{ t.level.note.replace('{sales}', m.sales) }} {{ t.result.year }}
              </p>
              <div class="keep no-print">
                <button v-if="hasLink" class="link" type="button" @click="copy">
                  {{ t.keep.copy }}
                </button>
                <button class="link" type="button" @click="print">{{ t.keep.print }}</button>
                <p v-if="copied" class="small" aria-live="polite">
                  {{ copied === 'yes' ? t.keep.copied : t.keep.failed }}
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
        </div>
        <p class="hide" aria-live="polite">{{ heard }}</p>
      </div>
    </section>

    <section class="sec on-deep">
      <div class="wrap cols">
        <h2 v-reveal class="c4 slim">{{ t.how.title }}</h2>
        <SpecList class="end7" :rows="t.how.list" />
      </div>
    </section>

    <RelatedPages
      alone
      :links="
        waysTo(
          ui,
          '/business/',
          '/business/operator/',
          '/business/event-partner/',
          '/solutions/play-areas/',
        )
      "
    />
    <QuickEnquiry
      class="no-print"
      :title="t.form.title"
      :lead="t.form.lead"
      kind="partnership"
      category="entrepreneur"
      :solution="solution[model]"
      :calculator="calculation"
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
:is(.models, thead) label:has(:focus-visible) {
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
/* A name on the left, its figure on the right, like a page of accounts. */
.figure {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(132px, 14vw, 220px);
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
  font-size: 15px;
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

.side {
  container-type: inline-size;
}
.result {
  position: sticky;
  top: calc(var(--bar) + 28px);
  display: grid;
  gap: 18px;
}
.result h2 {
  font-size: clamp(26px, 2.2vw, 34px);
  letter-spacing: -0.02em;
}
table {
  width: 100%;
  border-collapse: collapse;
  text-align: right;
  table-layout: fixed;
}
:is(th, td) {
  padding: 12px 0 12px 14px;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
:is(th, td):first-child {
  width: 31%;
  padding-left: 0;
  text-align: left;
}
tbody th {
  color: var(--mute);
  font-size: 15px;
  font-weight: 500;
  line-height: 1.4;
}
tbody td {
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
/* The level that goes with the enquiry and the link. */
td.on {
  font-weight: 600;
}
.demand {
  font-size: 15px;
  font-weight: 600;
}
thead label {
  display: block;
  padding-bottom: 8px;
  color: var(--mute);
  font-size: 17px;
  cursor: pointer;
}
thead .on {
  box-shadow: inset 0 -3px var(--blue);
}
thead .on label {
  color: var(--blue);
}
/* Revenue and costs on one scale: the longer line wins. */
.pair {
  display: grid;
  gap: 4px;
  justify-items: end;
}
i {
  height: 6px;
  min-width: 1px;
  background: var(--blue);
  transition: width 0.25s;
}
.pair i + i {
  background: #7c8a9c;
}
/* The names of the two rows wear the colours of the lines above. */
:is(.take, .spend) th::before {
  display: inline-block;
  width: 14px;
  height: 6px;
  margin-right: 8px;
  background: var(--blue);
  vertical-align: middle;
  content: '';
}
.spend th::before {
  background: #7c8a9c;
}
.strong td {
  font: 500 clamp(18px, 1.5vw, 25px) / 1.25 var(--head);
}
.strong .on {
  font-weight: 700;
}
.strong th {
  color: var(--text);
  font-weight: 600;
}
.minus {
  color: var(--bad);
}
.cover b {
  font-family: var(--head);
  font-size: 22px;
}
.keep {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 28px;
}
.keep .link {
  font-size: 16px;
  text-align: left;
}
.keep p {
  width: 100%;
}

.slim {
  font-size: clamp(30px, 3.3vw, 52px);
}
:lang(ta) .slim {
  font-size: clamp(25px, 2.3vw, 36px);
}

/* On the screen the result stands out as the dark panel, as on the home page; on paper it is plain. */
@media screen {
  .result {
    --line: rgb(148 163 184 / 26%);
    --mute: #a9b6c8;
    --text: #fff;
    --bad: #ffb4a8;

    padding: clamp(20px, 2vw, 34px);
    background: var(--ink);
    color: var(--white);
  }
  .result i:first-child,
  .take th::before {
    background: var(--sky);
  }
  .result thead .on {
    box-shadow: inset 0 -3px var(--sky);
  }
  .result thead .on label {
    color: var(--sky);
  }
  .result :focus-visible,
  .result label:has(:focus-visible) {
    outline-color: var(--sky);
  }
}
@media (max-width: 1100px) {
  .models {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 899px) {
  .work {
    padding-bottom: 0;
  }
  .result {
    position: static;
    margin: 12px calc(-1 * var(--gap)) 0;
    padding: 28px var(--gap);
  }
}
/* No room beside the names: they stand above, the three levels stay side by side. */
@container (max-width: 560px) {
  table,
  thead,
  tbody {
    display: block;
  }
  tr {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 2px 14px;
    padding-block: 10px;
    border-bottom: 1px solid var(--line);
  }
  thead tr {
    padding-top: 0;
    border: 0;
  }
  table :is(th, td),
  :is(th, td):first-child {
    width: auto;
    padding: 0;
    border: 0;
    text-align: left;
  }
  :is(.demand, tbody th) {
    grid-column: 1 / -1;
  }
  thead th {
    padding-bottom: 10px;
  }
  .pair {
    justify-items: start;
  }
}
@media (max-width: 520px) {
  .models {
    gap: 0 18px;
    margin-bottom: 40px;
  }
  .models label {
    padding-block: 14px 16px;
  }
  .models b {
    font-size: 18px;
  }
  .figure {
    grid-template-columns: minmax(0, 1fr) 136px;
    gap: 6px 14px;
    padding-block: 6px;
  }
  .figure label {
    font-size: 16px;
  }
  .entry input {
    min-height: 46px;
  }
  .entry > span {
    line-height: 46px;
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
}
</style>
