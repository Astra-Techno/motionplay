<script setup lang="ts">
/**
 * Signing in with Google or a code by e-mail. Made for a TV remote too: the address is typed with
 * Android's own keyboard, the code on a large number pad. Playing without an account stays one
 * press away, as long as the team has not decided otherwise.
 */
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import BrandMark from '../../account/BrandMark.vue';
import CodeEntry from '../../account/CodeEntry.vue';
import { accountConfig } from '../../account/config';
import { appSaid } from '../../account/door';
import { withDevice } from '../../account/main';
import {
  createSignIn,
  freshSignIn,
  readGoogleReturn,
  troubleOf,
  type Trouble,
} from '../../account/signIn';
import { BRAND, pageOf, spoken } from '../../account/site';
import { answered, errorOf } from '../../account/transport';
import { useAccountPage, useSeconds } from '../../account/useAccountPage';
import { troubleWords, whyWords } from '../../account/words';
import type { Fields } from '../../account/keys';
import { vFitScreen } from '../../composables/fitScreen';
import MenuBackdrop from '../MenuBackdrop.vue';

const page = useAccountPage(false);
const { account, state, native, install, tv, router, remote, lang, t } = page;
const route = useRoute();
const now = useSeconds();

const s = reactive(freshSignIn());
async function enter(body: Fields): Promise<void> {
  await account.enter(body);
  await router.replace('/account/players');
}
const flow = createSignIn(s, {
  now: () => Date.now(),
  request: (email, link) =>
    account.ask('POST', '/auth/email/request', {
      email,
      lang: state.lang,
      ...(link ? { link } : {}),
    }),
  verify: (challenge, code) =>
    account.ask('POST', '/auth/email/verify', withDevice({ challenge, code })),
  done: enter,
});

const byGoogle = computed(() =>
  native ? appSaid.value?.google === true && state.waysIn.googleApp : state.waysIn.googleWeb,
);
const noWay = computed(() => state.ready && !state.waysIn.email && !byGoogle.value);
/** Android's own window is open. */
const atGoogle = ref(false);
const seconds = (until: number): number => Math.max(0, Math.ceil((until - now.value) / 1000));
const again = computed(() => seconds(s.resendAt));
const trouble = computed(
  () =>
    troubleWords(s.trouble, lang.value, { left: s.left, seconds: seconds(s.restUntil) }) ||
    (s.step === 'address' ? whyWords(state.signedOutWhy, lang.value) : ''),
);
// The wait is over: the words that asked for it go too.
watch(
  () => s.trouble === 'rate_limited' && seconds(s.restUntil) === 0,
  (over) => {
    if (over) s.trouble = '';
  },
);
/** Another step has other buttons: the ring goes to the main one. */
watch(
  () => s.step,
  () => void nextTick(() => remote.focusPrimary()),
);

async function google(): Promise<void> {
  if (atGoogle.value || s.waiting) return;
  s.trouble = '';
  if (!native) {
    const back = `${location.origin}/account/sign-in`;
    const q = new URLSearchParams({ return: back, install, lang: state.lang });
    location.assign(`${accountConfig.api}/auth/google/web?${q}`);
    return;
  }
  atGoogle.value = true;
  const a = await native.google(false);
  atGoogle.value = false;
  if ('problem' in a) {
    const said: Partial<Record<typeof a.problem, Trouble>> = {
      cancelled: 'google_cancelled',
      no_google: 'google_missing',
      failed: 'google_refused',
      timeout: 'timeout',
    };
    flow.fail(said[a.problem] ?? 'offline');
  } else if (a.ok) await enter(a.body);
  else if (errorOf(a) === 'prove_email')
    await flow.prove(String(a.body['email'] ?? ''), String(a.body['link'] ?? ''));
  else flow.fail(troubleOf(a));
}

/** Back from the server's Google page: what happened stands behind the # of the address. */
async function comeBack(): Promise<void> {
  const back = readGoogleReturn(route.hash);
  if (!back) return;
  await router.replace({ path: route.path, hash: '' });
  if (back.result === 'prove_email') return flow.prove(back.email, back.link);
  if (back.result !== 'ok') {
    const said: Readonly<Record<string, Trouble>> = {
      cancelled: 'google_cancelled',
      closed: 'registration_closed',
      suspended: 'suspended',
    };
    return flow.fail(said[back.result] ?? 'google_refused');
  }
  s.waiting = true;
  const a = await account.ask('GET', '/account');
  s.waiting = false;
  if (answered(a) && a.ok) await enter(a.body);
  else flow.fail(troubleOf(a));
}
onMounted(() => {
  if (state.signedIn && !route.hash) void router.replace('/account/players');
  else void comeBack();
});

const links = (['terms', 'privacy'] as const).map((name) => ({
  name,
  href: pageOf(accountConfig.api, name),
}));
/** A TV has no second window to read them in: there the address is written out. */
const written = computed(() => links.map((l) => spoken(l.href)).join(', '));
</script>

<template>
  <main
    ref="root"
    v-fit-screen
    class="settings-page account-page menu-page sign-in"
    :lang="lang"
    data-testid="sign-in"
    :data-step="s.step"
  >
    <MenuBackdrop />
    <section class="welcome">
      <p class="brand"><BrandMark class="mark" />{{ BRAND }}</p>
      <p class="tagline">{{ t('tagline') }}</p>
      <h1>{{ s.step === 'address' ? t('ready') : t('codeTitle') }}</h1>
      <p class="lead">
        {{ s.step === 'address' ? t('oneAccount') : t('codeSent', { to: s.sentTo }) }}
      </p>
      <p v-if="s.step === 'address'" class="free" data-testid="all-free">{{ t('allFree') }}</p>
    </section>

    <section v-if="s.step === 'address'" class="ways">
      <p v-if="account.mustSignIn()" class="lead">{{ t('mustSignIn') }}</p>
      <p v-if="noWay" class="lead" data-testid="no-way-in">{{ t('noWayIn') }}</p>
      <div v-if="byGoogle" class="actions" data-row>
        <button
          type="button"
          class="button google"
          :aria-disabled="atGoogle || s.waiting"
          data-primary
          data-testid="with-google"
          @click="google"
        >
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path
              fill="#4285f4"
              d="M45 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8a10 10 0 0 1-4.4 6.6v5.5h7.1C42.7 36.8 45 31.2 45 24.5z"
            />
            <path
              fill="#34a853"
              d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.9-12.3-9H4.4v5.7A22 22 0 0 0 24 46z"
            />
            <path fill="#fbbc05" d="M11.7 28.3a13 13 0 0 1 0-8.5v-5.7H4.4a22 22 0 0 0 0 19.8z" />
            <path
              fill="#ea4335"
              d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3A22 22 0 0 0 4.4 14.1l7.3 5.7c1.8-5.2 6.6-9 12.3-9z"
            />
          </svg>
          {{ atGoogle ? t('googleWaits') : t('withGoogle') }}
        </button>
        <button
          v-if="atGoogle"
          type="button"
          class="button"
          data-testid="google-cancel"
          @click="native?.cancelGoogle()"
        >
          {{ t('cancel') }}
        </button>
      </div>
      <form
        v-if="state.waysIn.email"
        class="by-mail"
        novalidate
        data-testid="by-mail"
        @submit.prevent="flow.submitAddress()"
      >
        <label class="label" for="account-address">{{ t('emailLabel') }}</label>
        <div data-row>
          <input
            id="account-address"
            v-model="s.address"
            type="email"
            autocomplete="email"
            inputmode="email"
            autocapitalize="none"
            spellcheck="false"
            maxlength="160"
            enterkeyhint="go"
            :data-primary="byGoogle ? undefined : ''"
            :aria-invalid="s.trouble === 'bad_address'"
            data-testid="address-field"
          />
        </div>
        <div class="actions" data-row>
          <button
            type="submit"
            class="button main"
            :aria-disabled="s.waiting || seconds(s.restUntil) > 0"
            data-testid="with-email"
          >
            {{ s.waiting ? t('codeSending') : t('withEmail') }}
          </button>
        </div>
      </form>
      <p v-if="trouble" class="trouble" role="alert" data-testid="sign-in-trouble">{{ trouble }}</p>
      <p v-if="!noWay" class="note" data-testid="for-adults">{{ t('forAdults') }}</p>
    </section>

    <section v-else class="ways">
      <CodeEntry
        :code="s.code"
        :label="t('codeLabel')"
        :pad="tv"
        :waiting="s.waiting"
        :wrong="s.trouble === 'code_wrong'"
        :delete-label="t('deleteDigit')"
        @code="flow.setCode"
      />
      <p v-if="trouble" class="trouble" role="alert" data-testid="sign-in-trouble">{{ trouble }}</p>
      <p v-else class="note" role="status">{{ s.waiting ? t('codeChecking') : t('codeSpam') }}</p>
      <div class="actions" data-row>
        <button
          type="button"
          class="button"
          :aria-disabled="again > 0 || s.waiting"
          data-testid="code-again"
          @click="flow.resend()"
        >
          {{ again > 0 ? t('againIn', { s: again }) : t('again') }}
        </button>
        <button
          type="button"
          class="button"
          data-testid="other-address"
          @click="flow.otherAddress()"
        >
          {{ t('otherAddress') }}
        </button>
      </div>
    </section>

    <footer>
      <div class="actions" data-row>
        <RouterLink
          v-if="!account.mustSignIn()"
          to="/"
          class="button"
          :data-primary="noWay ? '' : undefined"
          data-testid="no-account"
        >
          {{ t('noAccount') }}
        </RouterLink>
        <button
          type="button"
          class="button"
          lang="en"
          :aria-pressed="lang === 'en'"
          data-testid="lang-en"
          @click="account.setLang('en')"
        >
          English
        </button>
        <button
          type="button"
          class="button"
          lang="ta"
          :aria-pressed="lang === 'ta'"
          data-testid="lang-ta"
          @click="account.setLang('ta')"
        >
          தமிழ்
        </button>
        <template v-if="!tv">
          <span class="agree">{{ t('agree') }}</span>
          <a
            v-for="l in links"
            :key="l.name"
            class="button small"
            :href="l.href"
            target="_blank"
            rel="noopener noreferrer"
            :data-testid="`link-${l.name}`"
          >
            {{ t(l.name === 'terms' ? 'terms' : 'privacyPolicy') }}
          </a>
        </template>
      </div>
      <p v-if="tv" class="agree">
        {{ t('agree') }} {{ t('terms') }}, {{ t('privacyPolicy') }}.
        {{ t('linksAt', { at: written }) }}
      </p>
    </footer>
  </main>
</template>

<style scoped src="../settings.css"></style>
<style scoped src="./account.css"></style>
<style scoped>
.sign-in {
  grid-template: 'welcome ways' 1fr 'foot foot' auto / minmax(0, 1fr) minmax(0, 1.05fr);
  gap: clamp(1rem, 3vh, 2.5rem) clamp(1.5rem, 5vw, 5rem);
}
.welcome,
.ways {
  display: grid;
  gap: clamp(0.6rem, 2.2vh, 1.5rem);
  align-content: center;
  min-width: 0;
}
.welcome {
  grid-area: welcome;
}
.ways {
  grid-area: ways;
}
.brand {
  display: flex;
  gap: 0.35em;
  align-items: center;
  margin: 0;
  font: 800 1.35em / 1 var(--display);
}
.mark {
  width: 1.5em;
}
.tagline {
  margin: 0;
  opacity: 0.85;
}
.sign-in h1 {
  font-size: clamp(1.8rem, 4vw, 5rem);
  text-wrap: balance;
}
.free {
  max-width: 30em;
  margin: 0;
  font-size: 0.9em;
  opacity: 0.85;
  text-wrap: pretty;
}
.by-mail {
  display: grid;
  gap: 0.6rem;
}
.by-mail input {
  width: min(100%, 20em);
}
.google {
  color: #1f1f1f;
  background: #fff;
}
.google svg {
  width: 1.15em;
  height: 1.15em;
}
.google:focus-visible {
  outline-color: #ffd23f;
}
.button[aria-pressed='true'] {
  color: #1c0b3d;
  background: #ffd23f;
}
.small {
  padding-inline: 0.8em;
  background: rgb(255 255 255 / 0.1);
}
.agree {
  margin-left: 0.4em;
  opacity: 0.9;
}
footer {
  grid-area: foot;
  opacity: 1;
}
@media (orientation: portrait) {
  .sign-in {
    grid-template: 'welcome' auto 'ways' 1fr 'foot' auto / minmax(0, 1fr);
    align-content: start;
  }
  .ways {
    align-content: start;
  }
}
@media (max-height: 32rem) {
  .sign-in h1 {
    font-size: 1.5rem;
  }
  .tagline {
    display: none;
  }
}
</style>
