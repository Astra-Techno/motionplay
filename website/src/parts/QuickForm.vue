<script setup lang="ts">
/**
 * The short form. It asks five things; what the page is about goes along by itself. The detailed form
 * opens in the same place with everything that was typed, before sending or after it.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { languages } from '../i18n';
import { money } from '../lib/calculator';
import {
  countries,
  handed,
  placeOf,
  reachOf,
  rules,
  type Calculation,
  type Kind,
} from '../lib/enquiry';
import { faults, reference, state, useEnquiry, wasDetailed } from '../lib/useEnquiry';
import { partnerIds, solutionIds } from '../nav';
import { named } from '../settings';
import { useSite } from '../site';
import EnquiryDone from './EnquiryDone.vue';
import EnquiryForm from './EnquiryForm.vue';
import EnquiryProblem from './EnquiryProblem.vue';

const props = defineProps<{
  /** What the button that led here said; without it the enquiry is a general one. */
  kind?: Kind;
  category?: string;
  solution?: string;
  /** station, arena or mega */
  setup?: string;
  message?: string;
  calculator?: Calculation;
  /** Opens with the detailed form. */
  detailed?: boolean;
}>();
const { ui, to, lang } = useSite();
const f = computed(() => ui.value.form);
const { a, ready, sent, choose, isChosen, unchoose, submit, again } = useEnquiry(
  'quick',
  props,
  lang,
);
const form = ref<HTMLFormElement | null>(null);
const whole = ref<InstanceType<typeof EnquiryForm> | null>(null);
const detailed = ref(props.detailed);

watch(
  () => props.detailed,
  (yes) => (detailed.value ||= yes),
);

/** One field each for what the detailed form asks in two. */
const reach = ref('');
const place = ref('');
function names() {
  const all = [...new Set(['en', languages[lang.value].locale])].map(
    (l) => new Intl.DisplayNames([l], { type: 'region' }),
  );
  return all.flatMap((say) => countries.map((id) => ({ id, name: say.of(id) ?? id })));
}
function show() {
  reach.value = a.email || a.phone;
  const country = isChosen('country')
    ? new Intl.DisplayNames([languages[lang.value].locale], { type: 'region' }).of(a.country)
    : '';
  place.value = [a.city, country].filter(Boolean).join(', ');
}
function split() {
  Object.assign(a, reachOf(reach.value));
  if (!place.value.trim() && !isChosen('country')) {
    // Nothing said: the detailed form begins as always.
    a.city = '';
    return;
  }
  const at = placeOf(place.value, names(), a.phone);
  Object.assign(a, at);
  if (at.country) choose('country');
  else unchoose('country');
}
onMounted(() => {
  show();
  // They were in the detailed form already, here or on another page, or bring a plan with them.
  detailed.value = props.detailed || Boolean(handed.message) || wasDetailed();
});

const known = (id: string | undefined): string => {
  const s = solutionIds.find((x) => x === id);
  const p = partnerIds.find((x) => x === id);
  if (s) return ui.value.solution[s].name;
  if (p) return ui.value.partner[p].name;
  return id === 'start-business' ? f.value.solutions[id] : '';
};
/** What goes along without being asked: the visitor sees it. */
const along = computed(() => {
  const c = props.calculator;
  const say = (n: number) => money(n, c!.currency as Parameters<typeof money>[1], lang.value);
  return [
    props.kind && props.kind !== 'contact' ? f.value.kind[props.kind] : '',
    known(props.solution),
    props.setup ? f.value.setups[props.setup as keyof typeof f.value.setups] : '',
    props.message ?? '',
    c
      ? f.value.figures
          .replace('{revenue}', say(c.results.monthlyRevenue ?? 0))
          .replace('{surplus}', say(c.results.monthlySurplus ?? 0))
      : '',
  ].filter(Boolean);
});

async function go() {
  if (state.value === 'sending') return;
  split();
  // Without a country the enquiry says so, and the detailed form asks for it.
  if (await submit()) return;
  await nextTick();
  form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}
async function open() {
  if (!reference.value && !sent.value) split();
  detailed.value = true;
  reference.value = '';
  await nextTick();
  whole.value?.begin();
}
// It was sent from the page before, and they came here before the answer.
watch(sent, (s) => s && show());

type Field = 'name' | 'reach' | 'category' | 'place' | 'consent';
const wrong = (k: Field): string => {
  const x = faults.value;
  const fault = k === 'reach' ? (x.email ?? x.phone) : k === 'place' ? (x.city ?? x.country) : x[k];
  if (!fault) return '';
  if (k === 'consent') return f.value.error.consent;
  if (k === 'reach' && fault === 'required') return f.value.need;
  if (k === 'reach' && fault === 'invalid') return f.value.reachWrong;
  return f.value.error[fault] ?? f.value.error.invalid;
};
const id = (k: string) => `quick-${k}`;
const on = (k: Field) => ({
  id: id(k),
  'aria-invalid': Boolean(wrong(k)),
  'aria-describedby': wrong(k) ? id(k) + '-fault' : undefined,
});
</script>

<template>
  <EnquiryForm
    v-if="detailed"
    ref="whole"
    :kind="kind"
    :category="category"
    :solution="solution"
    :setup="setup"
    :message="message"
    :calculator="calculator"
    :calculated="calculator ? along.at(-1) : undefined"
  />
  <EnquiryDone v-else-if="reference" @again="again" @more="open" />
  <!-- They sent one from another page, a moment ago. -->
  <div v-else-if="sent" class="stack" data-testid="quick-sent">
    <p>
      {{ f.sentBefore }} <b>{{ sent }}</b>.
    </p>
    <div class="row">
      <button class="btn" type="button" data-testid="add-details" @click="open">
        {{ f.addDetails }}
      </button>
      <button class="link" type="button" @click="again">{{ f.again }}</button>
    </div>
  </div>
  <form v-else ref="form" novalidate data-testid="quick-enquiry" @submit.prevent="go">
    <fieldset class="fields" :disabled="!ready">
      <label>
        {{ f.name }}
        <input
          v-model="a.name"
          v-bind="on('name')"
          autocomplete="name"
          :maxlength="rules.longest.name"
          required
        />
        <span v-if="wrong('name')" :id="id('name-fault')" class="fault">{{ wrong('name') }}</span>
      </label>
      <label>
        {{ f.reach }}
        <input
          v-model="reach"
          v-bind="on('reach')"
          autocomplete="email"
          autocapitalize="off"
          spellcheck="false"
          :maxlength="rules.longest.email"
          required
          @change="split"
        />
        <span v-if="wrong('reach')" :id="id('reach-fault')" class="fault">{{
          wrong('reach')
        }}</span>
      </label>
      <label>
        {{ f.category }}
        <select v-model="a.category" v-bind="on('category')" required>
          <option value="" disabled>{{ f.choose }}</option>
          <option v-for="c in rules.categories" :key="c" :value="c">
            {{ f.categories[c as keyof typeof f.categories] }}
          </option>
        </select>
        <span v-if="wrong('category')" :id="id('category-fault')" class="fault">{{
          wrong('category')
        }}</span>
      </label>
      <label>
        {{ f.place }}
        <input
          v-model="place"
          v-bind="on('place')"
          autocomplete="address-level2"
          :maxlength="rules.longest.city"
          required
          @change="split"
        />
        <span v-if="wrong('place')" :id="id('place-fault')" class="fault">{{
          wrong('place')
        }}</span>
      </label>

      <!-- Only programs fill this one in. -->
      <div class="hide" aria-hidden="true">
        <label
          >Website<input v-model="a.website" name="website" tabindex="-1" autocomplete="off"
        /></label>
      </div>

      <p v-if="along.length" class="all small quiet along" data-testid="along">
        {{ f.along }} {{ along.join(' · ') }}
      </p>
      <div class="all">
        <label class="agree">
          <input v-model="a.consent" v-bind="on('consent')" type="checkbox" />
          <span
            >{{ named(f.consent) }}
            <RouterLink :to="to('/privacy/')" target="_blank">{{ f.policy }}</RouterLink>.</span
          >
        </label>
        <span v-if="wrong('consent')" :id="id('consent-fault')" class="fault">{{
          wrong('consent')
        }}</span>
      </div>
      <div class="all stack last">
        <div class="row">
          <button class="btn" type="submit" :disabled="state === 'sending'" data-testid="send">
            {{ state === 'sending' ? f.sending : f.send }}
          </button>
          <button class="link" type="button" data-testid="detailed" @click="open">
            {{ f.detailed }}
          </button>
        </div>
        <EnquiryProblem />
      </div>
    </fieldset>
  </form>
</template>

<style scoped>
.fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 22px clamp(16px, 1.8vw, 28px);
}
.fields > label {
  align-content: start;
}
.all {
  grid-column: 1 / -1;
}
.along {
  overflow-wrap: anywhere;
}
.agree {
  display: flex;
  gap: 12px;
  align-items: start;
  font-size: 16px;
  font-weight: 400;
  line-height: 1.5;
  cursor: pointer;
}
.fault {
  color: var(--bad);
  font-size: 15px;
  font-weight: 500;
}
.last {
  gap: 14px;
}
@media (max-width: 620px) {
  .fields {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
