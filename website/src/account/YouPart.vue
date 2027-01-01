<script setup lang="ts">
/** Name, language, country, the ways to sign in. */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { langs, languages } from '../i18n';
import { countries } from '../lib/enquiry';
import { useSite } from '../site';
import type { Customer } from './api';
import { account, changed, client, useTask } from './session';
import { accountWords, problemIn } from './words';

const props = defineProps<{ customer: Customer }>();
const { lang, words } = useSite();
const t = words(accountWords);
const { busy, problem, run } = useTask();
const a = reactive({
  name: props.customer.name,
  lang: props.customer.lang,
  country: props.customer.country,
});
const saved = ref(false);
watch(a, () => (saved.value = false));
const fault = computed(() => (problem.value ? problemIn(t.value, problem.value) : ''));
const aboutName = computed(() => Boolean(problem.value?.more.fields?.name));

/** Browsers name countries differently, so the names come when the page runs. */
const names = ref<{ id: string; name: string }[]>([]);
function nameCountries() {
  const say = new Intl.DisplayNames([languages[lang.value].locale], { type: 'region' });
  names.value = countries
    .map((id) => ({ id, name: say.of(id) ?? id }))
    .sort((x, y) => x.name.localeCompare(y.name, lang.value));
}
onMounted(() => watch(lang, nameCountries, { immediate: true }));

async function save() {
  const now = await run(() => client.change({ ...a, name: a.name.trim() }));
  if (!now) return;
  changed(now);
  saved.value = true;
}
</script>

<template>
  <form class="form" novalidate data-testid="you" @submit.prevent="save">
    <div class="field">
      <label for="you-name">{{ t.details.name }}</label>
      <input
        id="you-name"
        v-model="a.name"
        autocomplete="name"
        maxlength="60"
        :aria-invalid="aboutName"
        :aria-describedby="aboutName ? 'you-fault you-name-note' : 'you-name-note'"
      />
      <p id="you-name-note" class="small">{{ t.details.nameNote }}</p>
    </div>
    <div class="field">
      <label for="you-lang">{{ t.details.lang }}</label>
      <select id="you-lang" v-model="a.lang">
        <option v-for="l in langs" :key="l" :value="l" :lang="l">{{ languages[l].label }}</option>
      </select>
    </div>
    <div class="field">
      <label for="you-country">{{ t.details.country }}</label>
      <select
        id="you-country"
        v-model="a.country"
        autocomplete="country"
        aria-describedby="you-country-note"
      >
        <option value="">{{ t.details.notSaid }}</option>
        <option v-for="c in names" :key="c.id" :value="c.id">{{ c.name }}</option>
      </select>
      <p id="you-country-note" class="small">{{ t.details.countryNote }}</p>
    </div>
    <p v-if="fault" id="you-fault" class="fault" role="alert">{{ fault }}</p>
    <div class="ways">
      <button class="btn" type="submit" :aria-disabled="busy">
        {{ busy ? t.saving : t.save }}
      </button>
      <span class="small" role="status">{{ saved ? t.saved : '' }}</span>
    </div>
  </form>
  <h3>{{ t.details.ways }}</h3>
  <ul class="rules" data-testid="ways">
    <li v-for="p in customer.providers" :key="p">{{ t.details.way[p] ?? p }}</li>
  </ul>
  <p v-if="account.google && !customer.providers.includes('google')" class="small">
    {{ t.details.more }}
  </p>
</template>
