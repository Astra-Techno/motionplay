<script setup lang="ts">
/**
 * The calculator in short, for any page: a model, six figures, three results. It counts with
 * lib/calculator.ts and shares its figures with the full page (lib/calculatorDraft.ts). Everything
 * the short one does not ask for stays as in the example.
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { track } from '../analytics/base';
import { calculatorText } from '../content/calculator';
import {
  calculate,
  clean,
  costKeys,
  costsOf,
  example,
  forEnquiry,
  models,
  money,
  number,
  read,
  spread,
  type InputKey,
  type Inputs,
  type Model,
} from '../lib/calculator';
import { keepDraft, keptDraft, type Typed } from '../lib/calculatorDraft';
import type { Calculation } from '../lib/enquiry';
import { settings, type Currency } from '../settings';
import { useSite } from '../site';

const props = defineProps<{
  /** The one to begin with. */
  model?: Model;
}>();
/** The figures for an enquiry, once the visitor has changed something. */
const emit = defineEmits<{ changed: [calculation: Calculation, model: Model] }>();
defineSlots<{ default?: () => unknown }>();

const { words, lang, to } = useSite();
const t = words(calculatorText);
const model = ref<Model>(props.model ?? 'gaming-centre');
const chosen = ref<Currency | null>(null);
const currency = computed(() => chosen.value ?? settings.currency);
const typed = reactive<Typed>({});
const sheet = computed(() => `${currency.value}/${model.value}`);
const given = computed(() => example(currency.value, model.value, settings.calculator));
const ready = ref(false);

type Key = 'investment' | 'price' | 'sessionsPerDay' | 'eventsPerMonth' | 'daysPerMonth' | 'costs';
const keys = computed<Key[]>(() =>
  model.value === 'event-rental'
    ? ['price', 'eventsPerMonth', 'costs', 'investment']
    : ['price', 'sessionsPerDay', 'daysPerMonth', 'costs', 'investment'],
);
const write = (n: number) => number(n, currency.value, lang.value, 2);
const inputs = computed(() => {
  const mine = typed[sheet.value] ?? {};
  return Object.fromEntries(
    Object.entries(given.value).map(([key, n]) => {
      const text = mine[key as InputKey];
      return [key, text === undefined ? n : clean(key as InputKey, read(text) ?? 0)];
    }),
  ) as Inputs;
});
const valueOf = (key: Key) => (key === 'costs' ? costsOf(inputs.value) : inputs.value[key]);
/** While somebody types, the field shows what they type and not what is made of it. */
const typing = ref<{ key: Key; text: string } | null>(null);
const shown = (key: Key) => (typing.value?.key === key ? typing.value.text : write(valueOf(key)));

function set(key: Key, n: number) {
  chosen.value = currency.value;
  const now: Partial<Record<InputKey, string>> = { ...typed[sheet.value] };
  if (key === 'costs') {
    const parts = spread(clean('other', n), given.value);
    for (const c of costKeys) now[c] = write(parts[c]);
  } else now[key] = write(clean(key, n));
  typed[sheet.value] = now;
}
function type(key: Key, text: string) {
  typing.value = { key, text };
  set(key, read(text) ?? 0);
}

/** The end of the slider: about three times the example, a round figure. */
function most(key: Key): number {
  if (key === 'daysPerMonth') return 31;
  const start = key === 'costs' ? costsOf(given.value) : given.value[key];
  const three = Math.max(start * 3, 10);
  const unit = 10 ** Math.floor(Math.log10(three));
  return Math.ceil(three / unit) * unit;
}
function step(key: Key): number {
  if (!isMoney(key)) return 1;
  const unit = 10 ** Math.floor(Math.log10(most(key)) - 1);
  return Math.max(1, unit / 2 >= 1 ? unit / 2 : 1);
}
const isMoney = (key: Key) => ['investment', 'price', 'costs'].includes(key);
const nameOf = (key: Key) =>
  key === 'costs'
    ? t.value.short.costs
    : (t.value.models.of[model.value].fields[key]?.name ?? t.value.fields[key].name);
const symbol = computed(() => money(0, currency.value, lang.value).replace(/[\d\s\u00a0.,]/g, ''));
const say = (n: number) => money(n, currency.value, lang.value);

const r = computed(() => calculate(model.value, inputs.value));
const payback = computed(() => {
  const w = t.value.result;
  if (r.value.paybackMonths === null) return w.paybackNone;
  if (inputs.value.investment === 0) return w.paybackZero;
  if (r.value.paybackMonths > 120) return w.paybackLong;
  return w.months.replace('{n}', number(r.value.paybackMonths, currency.value, lang.value));
});
const scale = computed(() => Math.max(1, r.value.monthlyRevenue, r.value.monthlyCosts));

onMounted(() => {
  const kept = keptDraft();
  if (kept) {
    if (!props.model) model.value = kept.model;
    chosen.value = kept.currency;
    Object.assign(typed, kept.typed);
  }
  watch([model, chosen, typed], () => {
    keepDraft({
      model: model.value,
      currency: chosen.value,
      level: kept?.level ?? 'expected',
      typed,
    });
    emit('changed', forEnquiry(model.value, currency.value, 'expected', inputs.value), model.value);
  });
  ready.value = true;
});
watch(model, () => (typing.value = null));
</script>

<template>
  <div class="short" @input="track('calculator_use', {})">
    <fieldset class="models" :disabled="!ready">
      <legend class="hide">{{ t.models.label }}</legend>
      <label v-for="id in models" :key="id" :class="{ on: model === id }">
        <input v-model="model" class="hide" type="radio" name="short-model" :value="id" />
        {{ t.models.of[id].name }}
      </label>
    </fieldset>

    <div class="both">
      <fieldset class="figures" :disabled="!ready">
        <legend class="hide">{{ t.hero.title }}</legend>
        <div v-for="key in keys" :key="key" class="figure">
          <label :for="`short-${key}`">{{ nameOf(key) }}</label>
          <span class="entry">
            <span v-if="isMoney(key)" aria-hidden="true">{{ symbol }}</span>
            <input
              :id="`short-${key}`"
              type="text"
              inputmode="decimal"
              autocomplete="off"
              maxlength="14"
              :value="shown(key)"
              :data-testid="`short-${key}`"
              @input="type(key, ($event.target as HTMLInputElement).value)"
              @blur="typing = null"
            />
          </span>
          <input
            type="range"
            min="0"
            :max="Math.max(most(key), valueOf(key))"
            :step="step(key)"
            :value="valueOf(key)"
            :aria-label="nameOf(key)"
            :aria-valuetext="isMoney(key) ? say(valueOf(key)) : undefined"
            :style="{ '--at': `${(valueOf(key) / Math.max(most(key), valueOf(key), 1)) * 100}%` }"
            @input="set(key, Number(($event.target as HTMLInputElement).value))"
          />
        </div>
      </fieldset>

      <div class="result">
        <dl aria-live="polite">
          <div class="main" :class="{ minus: r.monthlySurplus < 0 }">
            <dt>{{ r.monthlySurplus < 0 ? t.short.shortfall : t.short.surplus }}</dt>
            <dd data-testid="short-surplus">{{ say(Math.abs(r.monthlySurplus)) }}</dd>
          </div>
          <div>
            <dt>{{ t.short.revenue }}</dt>
            <dd data-testid="short-revenue">{{ say(r.monthlyRevenue) }}</dd>
            <span class="bar" :style="{ width: `${(r.monthlyRevenue / scale) * 100}%` }"></span>
          </div>
          <div>
            <dt>{{ t.short.costs }}</dt>
            <dd>{{ say(r.monthlyCosts) }}</dd>
            <span class="bar spent" :style="{ width: `${(r.monthlyCosts / scale) * 100}%` }"></span>
          </div>
          <div>
            <dt>{{ t.short.payback }}</dt>
            <dd data-testid="short-payback">{{ payback }}</dd>
          </div>
        </dl>
        <p class="small">{{ t.short.note }}</p>
        <div class="ways">
          <RouterLink class="btn light" :to="to('/business/calculator/')">{{
            t.short.full
          }}</RouterLink>
          <slot />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.models {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 clamp(12px, 1.6vw, 28px);
}
.models label {
  display: block;
  padding: 16px 0;
  border-bottom: 2px solid var(--line);
  color: var(--mute);
  font: 500 clamp(18px, 1.5vw, 23px) / 1.25 var(--head);
  cursor: pointer;
}
.models label:hover {
  color: inherit;
}
.models .on {
  border-color: var(--blue);
  color: inherit;
}
.models label:has(:focus-visible) {
  outline: 3px solid var(--blue);
  outline-offset: 3px;
}
.both {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  margin-top: clamp(20px, 2.4vw, 36px);
}
.figures {
  display: grid;
  align-content: space-between;
  padding: 4px clamp(24px, 4vw, 72px) 4px 0;
}
.figure {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 168px;
  gap: 2px 20px;
  align-items: center;
  padding-block: 12px;
}
.figure label {
  align-content: center;
  font-size: 16px;
}
.entry {
  position: relative;
  display: block;
}
.entry span {
  position: absolute;
  inset: 0 auto 0 14px;
  display: grid;
  align-items: center;
  color: var(--mute);
}
.entry input {
  min-height: 46px;
  padding-block: 8px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
input[type='range'] {
  grid-column: 1 / -1;
  appearance: none;
  min-height: 30px;
  background:
    linear-gradient(var(--blue), var(--blue)) 0 50% / var(--at) 3px no-repeat,
    linear-gradient(var(--line), var(--line)) 0 50% / 100% 3px no-repeat;
  cursor: pointer;
}
input[type='range']::-webkit-slider-thumb {
  appearance: none;
  width: 22px;
  height: 22px;
  border: 3px solid #fff;
  border-radius: 50%;
  background: var(--blue);
  box-shadow: 0 0 0 1px var(--blue);
}
input[type='range']::-moz-range-thumb {
  width: 16px;
  height: 16px;
  border: 3px solid #fff;
  border-radius: 50%;
  background: var(--blue);
  box-shadow: 0 0 0 1px var(--blue);
}
.result {
  --line: rgb(148 163 184 / 26%);
  --mute: #a9b6c8;

  display: grid;
  gap: 22px;
  align-content: space-between;
  padding: clamp(24px, 2.8vw, 48px);
  background: var(--ink);
  color: var(--white);
}
.result dl > div {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 4px 20px;
  align-items: baseline;
  padding-block: 14px;
  border-top: 1px solid var(--line);
}
.result dl > .main {
  grid-template-columns: minmax(0, 1fr);
  padding-block: 0 22px;
  border-top: 0;
}
dt {
  color: var(--mute);
}
dd {
  font: 600 20px/1.3 var(--head);
  font-variant-numeric: tabular-nums;
}
.main dd {
  font-size: clamp(44px, 5vw, 80px);
  font-weight: 500;
  line-height: 1.05;
  letter-spacing: -0.035em;
}
.main.minus dd {
  color: #ffb4a8;
}
.bar {
  grid-column: 1 / -1;
  height: 4px;
  background: var(--sky);
  transition: width 0.25s;
}
.spent {
  background: #64748b;
}
.result .small {
  color: var(--mute);
}
.ways {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 26px;
  align-items: center;
}
@media (max-width: 899px) {
  .both {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
  }
  .figures {
    padding-right: 0;
  }
  .figure {
    grid-template-columns: minmax(0, 1fr) 138px;
    gap: 0 14px;
    padding-block: 6px;
  }
  .figure label {
    font-size: 15px;
  }
  .result {
    margin-inline: calc(-1 * var(--gap));
    padding-inline: var(--gap);
  }
}
@media (max-width: 760px) {
  .models {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .models label {
    padding-block: 12px;
    font-size: 17px;
  }
}
</style>
