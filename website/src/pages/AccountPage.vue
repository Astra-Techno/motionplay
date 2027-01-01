<script setup lang="ts">
/**
 * The customer's account. Until the server says that accounts are open, this page only says that they
 * are not, and asks for nothing.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import '../account/account.css';
import { backFrom, type Back } from '../account/api';
import { onOtherTab } from '../account/before';
import DataPart from '../account/DataPart.vue';
import DevicesPart from '../account/DevicesPart.vue';
import HistoryPart from '../account/HistoryPart.vue';
import PlayersPart from '../account/PlayersPart.vue';
import PrivacyPart from '../account/PrivacyPart.vue';
import { account, client, left, look, useTask } from '../account/session';
import SignIn from '../account/SignIn.vue';
import { accountWords, fill, problemIn } from '../account/words';
import YouPart from '../account/YouPart.vue';
import { deletePath } from '../nav';
import { heard, settings } from '../settings';
import { useSite } from '../site';

const { to, words, ui } = useSite();
const route = useRoute();
const router = useRouter();
const t = words(accountWords);
const { busy, problem, run } = useTask();
const back = ref<Back | null>(null);
const top = ref<HTMLElement | null>(null);

/** One word for what the page shows; `asking` is also what the finished page says before the script. */
const shown = computed(() =>
  settings.accounts.on
    ? account.where
    : heard.value === 'yes'
      ? 'off'
      : heard.value === 'no'
        ? 'away'
        : 'asking',
);
const parts = computed(() => [
  ['details', t.value.details.title],
  ['plan', t.value.plan.title],
  ['players', t.value.players.title],
  ['devices', t.value.devices.title],
  ['privacy', t.value.privacy.title],
  ['history', t.value.history.title],
  ['data', t.value.data.title],
  ['remove', t.value.remove.title],
]);

let quiet: (() => void) | undefined;
onMounted(() => {
  back.value = backFrom(location.hash);
  // What came back from Google is for this moment only: not for the history or a link to this page.
  if (back.value) void router.replace({ path: route.path, query: route.query });
  watch(
    () => settings.accounts.on,
    (on) => on && void look(),
    { immediate: true },
  );
  quiet = onOtherTab(() => settings.accounts.on && void look());
});
onBeforeUnmount(() => quiet?.());

// Whoever signs in or out by keyboard goes on at the top of what has come.
watch(
  () => account.where,
  async (now, was) => {
    if (now === 'in') {
      back.value = null;
      // A link to one part of the page came before the part itself.
      if (route.hash) {
        await nextTick();
        document.getElementById(route.hash.slice(1))?.scrollIntoView();
      }
    }
    if (!(now === 'in' && was === 'out') && !(now === 'out' && was === 'in')) return;
    await nextTick();
    top.value?.focus();
  },
);
async function signOut() {
  if (await run(() => client.signOut().then(() => true))) left();
}
const again = () => (settings.accounts.on ? void look() : location.reload());
</script>

<template>
  <div class="account-area">
    <section class="sec first">
      <div class="wrap cols">
        <div class="c5 stack">
          <h1 ref="top" tabindex="-1">{{ t.title }}</h1>
          <template v-if="shown === 'in'">
            <p class="lead" data-testid="hello">
              {{
                account.isNew
                  ? t.welcome
                  : account.customer!.name
                    ? fill(t.hello, { name: account.customer!.name })
                    : fill(t.signedInAs, { email: account.customer!.email })
              }}
            </p>
            <p v-if="account.isNew || account.customer!.name" class="quiet address">
              {{ fill(t.signedInAs, { email: account.customer!.email }) }}
            </p>
            <button
              class="btn line"
              type="button"
              :aria-disabled="busy"
              data-testid="sign-out"
              @click="signOut"
            >
              {{ t.signOut }}
            </button>
            <p v-if="problem" role="alert">{{ problemIn(t, problem) }}</p>
          </template>
          <p v-else class="lead">{{ t.lead }}</p>
        </div>
        <div v-if="shown !== 'in'" class="end6 on-white panel" :data-testid="`account-${shown}`">
          <SignIn v-if="shown === 'out'" :back="back" />
          <div v-else-if="shown === 'off'" class="stack">
            <h2>{{ t.off.title }}</h2>
            <p>{{ t.off.text }}</p>
            <RouterLink class="btn" :to="to('/download/')">{{ t.off.go }}</RouterLink>
            <RouterLink class="link" :to="to('/experiences/')">{{
              ui.menu.allExperiences
            }}</RouterLink>
          </div>
          <div v-else-if="shown === 'away'" class="stack">
            <h2>{{ t.away.title }}</h2>
            <p>{{ t.away.text }}</p>
            <button class="btn" type="button" @click="again">{{ t.away.again }}</button>
          </div>
          <p v-else class="quiet" role="status">{{ t.asking }}</p>
        </div>
      </div>
    </section>

    <section v-if="shown === 'in' && account.customer" class="sec on-white">
      <div class="wrap cols">
        <nav class="c4" :aria-label="t.parts">
          <ul>
            <li v-for="[id, name] in parts" :key="id">
              <RouterLink :to="{ path: route.path, hash: `#${id}` }">{{ name }}</RouterLink>
            </li>
          </ul>
        </nav>
        <div class="end7 parts">
          <section id="details" class="stack">
            <h2>{{ t.details.title }}</h2>
            <YouPart :customer="account.customer" />
          </section>
          <section id="plan" class="stack" data-testid="plan">
            <h2>{{ t.plan.title }}</h2>
            <p class="free">
              {{ account.customer.plan.code === 'free' ? t.plan.free : account.customer.plan.name }}
            </p>
            <p v-if="account.customer.plan.code === 'free'">{{ t.plan.text }}</p>
            <p v-if="account.customer.badges.length">
              {{ t.plan.badges }}: {{ account.customer.badges.join(', ') }}
            </p>
          </section>
          <section id="players" class="stack">
            <h2>{{ t.players.title }}</h2>
            <PlayersPart />
          </section>
          <section id="devices" class="stack">
            <h2>{{ t.devices.title }}</h2>
            <DevicesPart />
          </section>
          <section id="privacy" class="stack">
            <h2>{{ t.privacy.title }}</h2>
            <PrivacyPart :customer="account.customer" />
          </section>
          <section id="history" class="stack">
            <h2>{{ t.history.title }}</h2>
            <HistoryPart />
          </section>
          <section id="data" class="stack">
            <h2>{{ t.data.title }}</h2>
            <DataPart />
          </section>
          <section id="remove" class="stack">
            <h2>{{ t.remove.title }}</h2>
            <p>{{ t.remove.text }}</p>
            <RouterLink class="btn line" :to="to(deletePath)">{{ t.remove.go }}</RouterLink>
          </section>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
h1 {
  font-size: clamp(40px, 5.2vw, 84px);
}
:lang(ta) h1 {
  font-size: clamp(31px, 3.9vw, 62px);
}
.address {
  overflow-wrap: anywhere;
}
.panel {
  align-self: start;
  padding: clamp(22px, 2.6vw, 44px);
}
/* As high while the server is asked as afterwards, or nearly. */
.panel {
  min-height: 260px;
}
.panel h2 {
  font-size: clamp(25px, 2.1vw, 34px);
  line-height: 1.15;
  letter-spacing: -0.02em;
}
:lang(ta) .panel h2 {
  font-size: clamp(21px, 1.7vw, 27px);
  line-height: 1.35;
  letter-spacing: 0;
}
nav ul {
  position: sticky;
  top: calc(var(--bar) + 32px);
}
nav a {
  display: block;
  padding-block: 11px;
  border-top: 1px solid var(--line);
  color: var(--mute);
  font-size: 16px;
  line-height: 1.4;
  text-decoration: none;
}
nav a:hover {
  color: var(--text);
  text-decoration: underline;
  text-decoration-color: var(--blue);
  text-underline-offset: 5px;
}
.parts {
  display: grid;
  gap: clamp(52px, 5vw, 84px);
  max-width: 760px;
}
.parts > section {
  justify-items: stretch;
}
.parts > section > :deep(:is(.btn, .link)) {
  justify-self: start;
}
.parts h2 {
  font-size: clamp(27px, 2.5vw, 38px);
  line-height: 1.14;
  letter-spacing: -0.02em;
}
:lang(ta) .parts h2 {
  font-size: clamp(23px, 1.9vw, 30px);
  line-height: 1.35;
  letter-spacing: 0;
}
.free {
  font: 600 22px/1.3 var(--head);
}
@media (max-width: 899px) {
  nav ul {
    position: static;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 18px;
  }
}
</style>
