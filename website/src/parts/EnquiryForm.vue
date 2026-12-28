<script setup lang="ts">
/* global __PRIVATE__ */
/**
 * The enquiry form of every page. What was typed stays until it has been kept: a failed answer, a
 * reload or another page of the site do not lose it.
 */
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { languages } from '../i18n';
import {
  body,
  check,
  countries,
  empty,
  kinds,
  rules,
  send,
  sourceOf,
  type Answers,
  type Calculation,
  type Faults,
  type Kind,
} from '../lib/enquiry';
import { whatsappLink } from '../lib/whatsapp';
import { partnerIds, solutionIds } from '../nav';
import { named, settings } from '../settings';
import { useSite } from '../site';

const props = defineProps<{
  kind?: Kind;
  category?: string;
  solution?: string;
  message?: string;
  calculator?: Calculation;
  /** The calculation in words, shown above the button. */
  calculated?: string;
}>();
const { ui, to, lang } = useSite();
const route = useRoute();
const f = computed(() => ui.value.form);
const a = reactive<Answers>(empty());
const faults = ref<Faults>({});
const more = ref(false);
const state = ref<'write' | 'sending' | 'limited' | 'failed' | 'offline'>('write');
const reference = ref('');
const form = ref<HTMLFormElement | null>(null);
const done = ref<HTMLElement | null>(null);
/** India first; the others come when the page runs (browsers name countries differently). */
const names = ref<{ id: string; name: string }[]>([{ id: 'IN', name: '' }]);
let opened = 0;
let key = '';
const draft = 'site.enquiry';

const solutionNames = computed(() => [
  ...solutionIds.map((id) => [id, ui.value.solution[id].name] as const),
  ['start-business', f.value.solutions['start-business']] as const,
  ...partnerIds.map((id) => [id, ui.value.partner[id].name] as const),
  ['other', f.value.solutions.other] as const,
]);

function preset() {
  if (props.kind) a.kind = props.kind;
  if (props.category) a.category ||= props.category;
  if (props.solution) a.solution = props.solution;
  if (props.message) a.message ||= props.message;
}
preset();
watch(() => [props.kind, props.category, props.solution, props.message], preset);

function nameCountries() {
  const say = new Intl.DisplayNames([languages[lang.value].locale], { type: 'region' });
  names.value = countries
    .map((id) => ({ id, name: say.of(id) ?? id }))
    .sort((x, y) => x.name.localeCompare(y.name, lang.value));
}
onMounted(() => {
  opened = Date.now();
  key = crypto.randomUUID();
  nameCountries();
  watch(lang, nameCountries);
  try {
    if (sessionStorage.getItem('site.source') === null)
      sessionStorage.setItem(
        'site.source',
        sourceOf(location.search, document.referrer, location.host),
      );
    const kept = JSON.parse(sessionStorage.getItem(draft) ?? 'null') as Partial<Answers> | null;
    if (kept) {
      for (const k of Object.keys(a) as (keyof Answers)[])
        if (typeof kept[k] === typeof a[k] && k !== 'website' && k !== 'consent')
          Object.assign(a, { [k]: kept[k] });
      preset();
    }
  } catch {
    /* No storage: what is typed lives on this page only. */
  }
  watch(a, () => {
    try {
      sessionStorage.setItem(draft, JSON.stringify(a));
    } catch {
      /* As above. */
    }
  });
});

async function showFaults(found: Faults) {
  faults.value = found;
  if (['existing', 'space', 'budget', 'timeline', 'region'].some((k) => k in found))
    more.value = true;
  await nextTick();
  form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}
async function submit() {
  if (state.value === 'sending') return;
  const found = check(a);
  if (Object.keys(found).length) return showFaults(found);
  faults.value = {};
  if (__PRIVATE__) return void (state.value = 'offline');
  state.value = 'sending';
  let source = '';
  try {
    source = sessionStorage.getItem('site.source') ?? '';
  } catch {
    /* As above. */
  }
  const answer = await send(
    body(a, {
      key,
      lang: lang.value,
      page: route.path,
      source,
      seconds: (Date.now() - opened) / 1000,
      calculator: props.calculator,
    }),
  );
  if (answer.kind === 'kept') {
    reference.value = answer.reference;
    state.value = 'write';
    sessionStorage.removeItem(draft);
    await nextTick();
    done.value?.focus();
  } else if (answer.kind === 'faults') {
    state.value = 'write';
    await showFaults(answer.faults);
  } else state.value = answer.kind;
}
function again() {
  reference.value = '';
  key = crypto.randomUUID();
  opened = Date.now();
  a.message = '';
}
const wrong = (k: keyof Answers) => {
  const fault = faults.value[k];
  if (!fault) return '';
  if (k === 'consent') return f.value.error.consent;
  if (k === 'email' && fault === 'required' && !a.phone) return f.value.need;
  return f.value.error[fault] ?? f.value.error.invalid;
};
const id = (k: string) => `enquiry-${k}`;
const on = (k: keyof Answers) => ({
  id: id(k),
  'aria-invalid': Boolean(faults.value[k]),
  'aria-describedby': faults.value[k] ? id(k) + '-fault' : undefined,
});
const chat = computed(() =>
  reference.value ? whatsappLink(`${f.value.whatsappText} ${reference.value}.`) : '',
);
</script>

<template>
  <div v-if="reference" ref="done" class="done stack" tabindex="-1" data-testid="enquiry-done">
    <h3>{{ f.done }}</h3>
    <p>
      {{ f.reference }}<b data-testid="reference">{{ reference }}</b>
    </p>
    <p class="quiet">{{ f.next }}</p>
    <div class="row">
      <a v-if="chat" class="btn" :href="chat" target="_blank" rel="noopener">{{ f.whatsapp }}</a>
      <button class="link" type="button" @click="again">{{ f.again }}</button>
    </div>
  </div>
  <form v-else ref="form" novalidate data-testid="enquiry" @submit.prevent="submit">
    <fieldset class="kinds all">
      <legend>{{ f.kind.label }}</legend>
      <label v-for="k in kinds" :key="k" :class="{ on: a.kind === k }">
        <input v-model="a.kind" type="radio" name="kind" :value="k" />{{ f.kind[k] }}
      </label>
    </fieldset>

    <label>
      {{ f.name }}
      <input v-model="a.name" v-bind="on('name')" autocomplete="name" maxlength="80" required />
      <span v-if="wrong('name')" :id="id('name-fault')" class="fault">{{ wrong('name') }}</span>
    </label>
    <label>
      {{ f.company }}
      <input
        v-model="a.company"
        v-bind="on('company')"
        autocomplete="organization"
        maxlength="120"
      />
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
      {{ f.solution }}
      <select v-model="a.solution" v-bind="on('solution')">
        <option value="">{{ f.choose }}</option>
        <option v-for="[s, name] in solutionNames" :key="s" :value="s">{{ name }}</option>
      </select>
    </label>
    <label>
      {{ f.email }}
      <input
        v-model="a.email"
        v-bind="on('email')"
        type="email"
        autocomplete="email"
        maxlength="160"
      />
      <span v-if="wrong('email')" :id="id('email-fault')" class="fault">{{ wrong('email') }}</span>
    </label>
    <label>
      {{ f.phone }}
      <input v-model="a.phone" v-bind="on('phone')" type="tel" autocomplete="tel" maxlength="24" />
      <span v-if="wrong('phone')" :id="id('phone-fault')" class="fault">{{ wrong('phone') }}</span>
    </label>
    <label>
      {{ f.country }}
      <select v-model="a.country" v-bind="on('country')" autocomplete="country" required>
        <option v-for="c in names" :key="c.id" :value="c.id">{{ c.name }}</option>
      </select>
    </label>
    <label>
      {{ f.city }}
      <input v-model="a.city" v-bind="on('city')" autocomplete="address-level2" maxlength="80" />
    </label>
    <label class="all">
      {{ f.message }}
      <textarea v-model="a.message" v-bind="on('message')" rows="4" maxlength="2000"></textarea>
      <span v-if="wrong('message')" :id="id('message-fault')" class="fault">{{
        wrong('message')
      }}</span>
    </label>

    <div class="all">
      <button class="link" type="button" :aria-expanded="more" @click="more = !more">
        {{ f.details }}
      </button>
      <p class="small note-line">{{ f.detailsNote }}</p>
    </div>
    <template v-if="more">
      <label>
        {{ f.region }}
        <input
          v-model="a.region"
          v-bind="on('region')"
          autocomplete="address-level1"
          maxlength="80"
        />
      </label>
      <label>
        {{ f.space }}
        <select v-model="a.space" v-bind="on('space')">
          <option value="">{{ f.choose }}</option>
          <option v-for="s in rules.spaces" :key="s" :value="s">
            {{ f.spaces[s as keyof typeof f.spaces] }}
          </option>
        </select>
      </label>
      <label>
        {{ f.budget }}
        <select v-model="a.budget" v-bind="on('budget')">
          <option value="">{{ f.choose }}</option>
          <option v-for="s in rules.budgets" :key="s" :value="s">
            {{ f.budgets[s as keyof typeof f.budgets] }}
          </option>
        </select>
      </label>
      <label>
        {{ f.timeline }}
        <select v-model="a.timeline" v-bind="on('timeline')">
          <option value="">{{ f.choose }}</option>
          <option v-for="s in rules.timelines" :key="s" :value="s">
            {{ f.timelines[s as keyof typeof f.timelines] }}
          </option>
        </select>
      </label>
      <label class="all">
        {{ f.existing }}
        <input v-model="a.existing" v-bind="on('existing')" maxlength="600" />
      </label>
    </template>

    <label class="all half">
      {{ f.contactBy }}
      <select v-model="a.contactBy" v-bind="on('contactBy')" required>
        <option value="" disabled>{{ f.choose }}</option>
        <option v-for="c in rules.contactBy" :key="c" :value="c">
          {{ f.contactBys[c as keyof typeof f.contactBys] }}
        </option>
      </select>
      <span v-if="wrong('contactBy')" :id="id('contactBy-fault')" class="fault">{{
        wrong('contactBy')
      }}</span>
    </label>

    <!-- Only programs fill this one in. -->
    <div class="hide" aria-hidden="true">
      <label
        >Website<input v-model="a.website" name="website" tabindex="-1" autocomplete="off"
      /></label>
    </div>

    <div v-if="calculated" class="all note">
      <b>{{ f.calculator }}</b> {{ calculated }}
    </div>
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
      <button class="btn" type="submit" :disabled="state === 'sending'" data-testid="send">
        {{ state === 'sending' ? f.sending : f.send }}
      </button>
      <div aria-live="polite">
        <p v-if="Object.keys(faults).length" class="fault">{{ f.check }}</p>
        <div
          v-else-if="state !== 'write' && state !== 'sending'"
          class="note"
          data-testid="enquiry-failed"
        >
          {{ state === 'offline' ? f.offline : state === 'limited' ? f.limited : f.unavailable }}
          <template v-if="settings.contact.email || settings.contact.phone">
            {{ f.instead }}
            {{ [settings.contact.email, settings.contact.phone].filter(Boolean).join(', ') }}
          </template>
        </div>
      </div>
    </div>
  </form>
</template>

<style scoped>
form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 22px clamp(16px, 1.8vw, 28px);
  align-items: start;
}
.all {
  grid-column: 1 / -1;
}
.kinds {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 clamp(16px, 1.8vw, 28px);
}
legend {
  margin-bottom: 8px;
  padding: 0;
  font-weight: 600;
  font-size: 15px;
}
.kinds label {
  display: flex;
  gap: 12px;
  align-items: center;
  min-height: 52px;
  padding-block: 12px;
  border-bottom: 1px solid var(--line);
  font-size: 17px;
  font-weight: 500;
  cursor: pointer;
}
.kinds .on {
  border-color: var(--blue);
}
.half select {
  max-width: calc(50% - 10px);
}
.note-line {
  margin-top: 4px;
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
.done {
  outline: 0;
}
.done b {
  display: block;
  margin-top: 4px;
  font: 600 clamp(28px, 3vw, 42px) / 1.2 var(--head);
  user-select: all;
}
@media (max-width: 620px) {
  form,
  .kinds {
    grid-template-columns: minmax(0, 1fr);
  }
  .half select {
    max-width: none;
  }
}
</style>
