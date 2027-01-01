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
import GoogleMark from '../../account/GoogleMark.vue';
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
      <div v-if="byGoogle" class="by-google" data-row>
        <button
          type="button"
          class="button google"
          :aria-disabled="atGoogle || s.waiting"
          data-primary
          data-testid="with-google"
          @click="google"
        >
          <GoogleMark />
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
      <p v-if="byGoogle && state.waysIn.email" class="or">{{ t('or') }}</p>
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
          class="button no-account"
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
      </div>
      <div v-if="!tv" class="actions" data-row>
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
      </div>
      <p v-else class="agree">
        {{ t('agree') }} {{ t('terms') }}, {{ t('privacyPolicy') }}.
        {{ t('linksAt', { at: written }) }}
      </p>
    </footer>
  </main>
</template>

<style scoped src="../settings.css"></style>
<style scoped src="./account.css"></style>
<style scoped>
/* Words to the left, one calm column of ways in to the right; on an upright phone one below the other. */
.sign-in {
  grid-template:
    'welcome ways' 1fr
    'foot foot' auto / minmax(0, 1fr) minmax(0, 1fr);
  gap: clamp(1rem, 3vh, 2.5rem) clamp(1.5rem, 5vw, 5rem);
}
.welcome,
.ways {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: clamp(0.6rem, 2.2vh, 1.5rem);
  min-width: 0;
}
.welcome {
  grid-area: welcome;
  align-content: center;
}
.ways {
  grid-area: ways;
  align-self: center;
  justify-self: end;
  width: min(100%, 27em);
  padding: clamp(1.1rem, 3.4vh, 2.6rem) clamp(1.1rem, 2.4vw, 2.8rem);
  background: rgb(8 6 32 / 0.5);
  border-radius: 1.5rem;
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
  overflow-wrap: break-word;
  text-wrap: balance;
}
.free {
  max-width: 30em;
  margin: 0;
  font-size: 0.9em;
  opacity: 0.85;
  text-wrap: pretty;
}
.by-google,
.by-mail {
  display: grid;
  gap: 0.6rem;
}
.by-mail input {
  width: 100%;
}
.by-google .button,
.by-mail .button {
  justify-content: center;
  width: 100%;
  padding-block: 0.6em 0.55em;
  text-align: center;
}
.google {
  color: #1f1f1f;
  background: #fff;
}
.google svg {
  flex: none;
  width: 1.15em;
  height: 1.15em;
}
.google:focus-visible {
  outline-color: #ffd23f;
}
.or {
  display: flex;
  gap: 0.9em;
  align-items: center;
  margin: 0;
  font-size: 0.9em;
  opacity: 0.85;
}
.or::before,
.or::after {
  flex: 1;
  height: 1px;
  content: '';
  background: rgb(255 255 255 / 0.3);
}
.button[aria-pressed='true'] {
  color: #1c0b3d;
  background: #ffd23f;
}
.small {
  padding-inline: 0.8em;
  background: rgb(255 255 255 / 0.1);
}
footer {
  grid-area: foot;
  gap: 0.6rem 1.5rem;
  align-items: center;
  opacity: 1;
}
footer .actions {
  gap: 0.5rem 0.7rem;
}
.agree {
  opacity: 0.9;
}
@media (orientation: portrait) {
  .sign-in {
    grid-template: 'welcome' auto 'ways' 1fr 'foot' auto / minmax(0, 1fr);
    align-content: start;
  }
  .ways {
    align-self: start;
    justify-self: stretch;
    width: min(100%, 30em);
    padding: 0.4rem 0 0;
    background: none;
    border-radius: 0;
    --code-width: 13em;
  }
}
@media (orientation: portrait) and (max-width: 40rem) {
  /* Playing without an account has a line of its own; the languages and the small print follow. */
  .no-account {
    justify-content: center;
    width: 100%;
  }
}
@media (max-height: 32rem) {
  .sign-in {
    grid-template:
      'welcome ways' auto
      'foot foot' auto / minmax(0, 1fr) minmax(0, 1fr);
    align-content: space-between;
  }
  .sign-in h1 {
    font-size: 1.5rem;
  }
  .tagline {
    display: none;
  }
}
</style>
