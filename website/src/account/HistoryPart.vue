<script setup lang="ts">
/** What happened to the account. The server writes English; in Tamil the page has its own words for it. */
import { languages } from '../i18n';
import { useSite } from '../site';
import type { SecurityEvent } from './api';
import PartFailed from './PartFailed.vue';
import { client } from './session';
import { useLoad } from './useLoad';
import { accountWords } from './words';

const { lang, words } = useSite();
const t = words(accountWords);
const { got, failed, again } = useLoad(client.history);
const said = (e: SecurityEvent) =>
  (lang.value === 'en' && e.words) || t.value.history.what[e.what] || e.words;
const when = (at: string) =>
  new Intl.DateTimeFormat(languages[lang.value].locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(at));
</script>

<template>
  <p class="quiet">{{ t.history.lead }}</p>
  <PartFailed v-if="!got" :failed="failed" @again="again" />
  <p v-else-if="!got.length">{{ t.history.none }}</p>
  <ul v-else class="rules" data-testid="history">
    <li v-for="(e, i) in got" :key="i">
      <span>{{ said(e) }}</span>
      <time class="small" :datetime="e.at">{{ when(e.at) }}</time>
    </li>
  </ul>
</template>
