<script setup lang="ts">
/** The account itself: name, language, country, plan, and the ways to players, devices and privacy. */
import { computed, nextTick, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import type { Lang } from '../../account/account';
import { accountConfig } from '../../account/config';
import { pageOf, spoken } from '../../account/site';
import { useAccountPage } from '../../account/useAccountPage';
import { COUNTRIES, countryName } from '../../account/words';
import { vFitScreen } from '../../composables/fitScreen';
import OptionRow from '../OptionRow.vue';

const { account, state, remote, tv, lang, t, working, trouble, run } = useAccountPage(true);

const name = ref(state.customer?.name ?? '');
const saved = ref(false);
// The first answer of the server comes after the page is there; what somebody types stays.
watch(
  () => state.customer?.name,
  (now, before) => {
    if (now !== undefined && name.value === (before ?? '')) name.value = now;
  },
);
async function saveName(): Promise<void> {
  saved.value = await run(() => account.change({ name: name.value.trim() }));
}
const language = computed<Lang>({
  get: () => state.lang,
  set: (v) => account.setLang(v),
});
const choosing = ref(false);
const countries = computed(() =>
  COUNTRIES.map((code) => ({ code: code as string, name: countryName(code, lang.value) })),
);
const COLUMNS = window.matchMedia('(orientation: portrait)').matches ? 2 : 4;
const countryRows = computed(() => {
  const all = [{ code: '', name: t('noCountry') }, ...countries.value];
  return Array.from({ length: Math.ceil(all.length / COLUMNS) }, (_, i) =>
    all.slice(i * COLUMNS, (i + 1) * COLUMNS),
  );
});
async function setCountry(country: string): Promise<void> {
  if (await run(() => account.change({ country }))) choosing.value = false;
}
watch(choosing, () => void nextTick(() => remote.focusPrimary()));
const plan = computed(() => {
  const own = state.customer?.plan;
  return own && own !== 'Free' ? own : t('planFree');
});
/** The file with everything and the history are there. A TV has no window for it: the address is read. */
const website = pageOf(accountConfig.api, 'account');
const country = computed(() => state.customer?.country ?? '');
</script>

<template>
  <main
    ref="root"
    v-fit-screen
    class="settings-page account-page menu-page"
    :lang="lang"
    data-testid="account"
  >
    <header data-row>
      <h1>{{ choosing ? t('country') : t('account') }}</h1>
      <button
        v-if="choosing"
        type="button"
        class="done"
        data-testid="country-back"
        @click="choosing = false"
      >
        {{ t('back') }}
      </button>
      <RouterLink v-else to="/" class="done" data-primary data-testid="account-done">
        {{ t('home') }}
      </RouterLink>
    </header>
    <div v-if="choosing" class="list countries" data-testid="countries">
      <div
        v-for="(row, i) in countryRows"
        :key="i"
        class="country-row"
        :style="{ '--n': COLUMNS }"
        data-row
      >
        <button
          v-for="c in row"
          :key="c.code"
          type="button"
          class="button"
          :class="{ main: c.code === country }"
          :aria-pressed="c.code === country"
          :data-primary="c.code === country ? '' : undefined"
          :data-testid="`country-${c.code || 'none'}`"
          @click="setCountry(c.code)"
        >
          {{ c.name }}
        </button>
      </div>
      <p v-if="trouble" class="trouble" role="alert">{{ trouble }}</p>
    </div>
    <div v-else class="list sides">
      <div class="side" data-side>
        <div class="line">
          <label class="name" for="account-name">{{ t('yourName') }}</label>
          <form class="value" data-row @submit.prevent="saveName">
            <input
              id="account-name"
              v-model="name"
              type="text"
              autocomplete="name"
              maxlength="80"
              enterkeyhint="done"
              data-testid="account-name"
              @input="saved = false"
            />
            <button type="submit" :aria-disabled="working" data-testid="account-save">
              {{ saved ? t('saved') : t('save') }}
            </button>
          </form>
        </div>
        <p v-if="trouble" class="trouble" role="alert" data-testid="account-trouble">
          {{ trouble }}
        </p>
        <div class="line">
          <span class="name">{{ t('email') }}</span>
          <div class="value">
            <span data-testid="account-email">{{ state.customer?.email ?? '…' }}</span>
          </div>
        </div>
        <OptionRow
          v-model="language"
          :label="t('language')"
          testid="account-language"
          :options="[
            { value: 'en', label: 'English', testid: 'account-en' },
            { value: 'ta', label: 'தமிழ்', testid: 'account-ta' },
          ]"
        />
        <div class="line">
          <span class="name">{{ t('country') }}</span>
          <div class="value" data-row>
            <button type="button" data-testid="account-country" @click="choosing = true">
              {{ country ? countryName(country, lang) : t('noCountry') }}
            </button>
          </div>
        </div>
      </div>
      <div class="side" data-side>
        <div class="line">
          <span class="name">{{ t('plan') }}</span>
          <div class="value">
            <span data-testid="account-plan">
              {{ plan }}{{ state.settings.all_games_free ? `. ${t('planNote')}` : '' }}
            </span>
            <span v-for="b in state.customer?.badges ?? []" :key="b" class="badge">{{ b }}</span>
          </div>
        </div>
        <div class="line" data-testid="your-data">
          <span class="name">{{ t('yourData') }}</span>
          <span v-if="tv" class="value" data-testid="website-address">{{ spoken(website) }}</span>
          <div v-else class="value" data-row>
            <a :href="website" target="_blank" rel="noopener noreferrer" data-testid="website-link">
              {{ t('onWebsite') }}
            </a>
          </div>
          <p class="note">{{ t('yourDataNote') }}</p>
        </div>
        <div class="actions doors" data-row>
          <RouterLink to="/account/players" class="button" data-testid="go-players">
            {{ t('players') }}
          </RouterLink>
          <RouterLink to="/account/devices" class="button" data-testid="go-devices">
            {{ t('devices') }}
          </RouterLink>
          <RouterLink to="/account/privacy" class="button" data-testid="go-privacy">
            {{ t('privacy') }} · {{ t('signOut') }}
          </RouterLink>
        </div>
      </div>
    </div>
    <footer>
      <p>{{ state.online === 'no' ? t('noServer') : t('allFree') }}</p>
    </footer>
  </main>
</template>

<style scoped src="../settings.css"></style>
<style scoped src="./account.css"></style>
<style scoped>
.countries {
  width: 100%;
}
.country-row {
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  gap: 0.6rem;
}
.country-row .button {
  justify-content: center;
  text-align: center;
}
@media (orientation: portrait) and (max-width: 40rem) {
  /* Three doors of the same width, one below the other. */
  .doors {
    display: grid;
  }
  .doors .button {
    justify-content: center;
    padding-block: 0.6em 0.55em;
    text-align: center;
  }
}
.badge {
  padding: 0.1em 0.8em 0.05em;
  color: #1c0b3d;
  background: #ffd23f;
  border-radius: 999px;
}
</style>
