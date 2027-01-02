<script setup lang="ts">
/**
 * The account's corner of the menu: who plays, one announcement, why the chosen game does not open
 * when it does not, and once the question about usage figures. Small and calm: the games stay first.
 */
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import AvatarPicture from './AvatarPicture.vue';
import { reason } from './decide';
import { openAccount, type Here } from './main';
import { remote } from '../store/remote';
import WowCard from '../feedback/WowCard.vue';
import { nothingFocused } from '../composables/remoteFocus';
import { chosenLanguage } from '../i18n';
import { word } from './words';

const props = defineProps<{ game: string; title: string }>();
const router = useRouter();
const here = shallowRef<Here | null>(null);
const account = computed(() => here.value?.account ?? null);
const state = computed(() => account.value?.state ?? null);
const lang = computed(() => chosenLanguage.value ?? state.value?.lang ?? 'en');

const chip = computed(() => {
  const s = state.value;
  const a = account.value;
  if (!s || !a || (s.off && !s.signedIn)) return null;
  if (!s.signedIn) return { to: '/account/sign-in', text: word('signIn', lang.value) };
  if (s.suspended) return { to: '/account/privacy', text: word('accountPaused', lang.value) };
  const player = a.player();
  return {
    to: '/account/players',
    text: player?.name ?? word('guest', lang.value),
    avatar: player?.avatar ?? null,
  };
});
const closed = computed(() => {
  void state.value?.decided;
  const d = account.value?.mayPlay(props.game);
  return d && !d.allowed ? `${props.title}: ${reason(d, lang.value)}` : '';
});

const news = computed(() => (closed.value ? null : (state.value?.news ?? null)));
/** The strip with the pressed button goes, and the ring of a remote with it: back to the games. */
function backToGames(): void {
  void nextTick(() => {
    if (nothingFocused())
      document.querySelector<HTMLElement>('[data-primary]')?.focus({ preventScroll: true });
  });
}
function close(): void {
  if (news.value) account.value?.closeNews(news.value.id);
  backToGames();
}
/** One thing at a time, and this one last. The answer counts at once; the strip does not wait for it. */
const answeredNow = ref(false);
const asks = computed(
  () => !answeredNow.value && !closed.value && !news.value && account.value?.mayAskUsage() === true,
);
function answer(yes: boolean): void {
  answeredNow.value = true;
  void account.value?.answerUsage(yes);
  backToGames();
}

onMounted(async () => {
  here.value = await openAccount();
  account.value?.settle();
  void account.value?.look();
});
/** Everybody has to sign in: then that page is the first one. */
watch(
  () => [state.value?.decided, account.value?.mustSignIn()],
  () => {
    if (account.value?.mustSignIn()) void router.replace('/account/sign-in');
  },
);
</script>

<template>
  <RouterLink
    v-if="chip"
    class="chip"
    :class="{ who: 'avatar' in chip }"
    :to="chip.to"
    :lang="lang"
    data-testid="account-chip"
  >
    <AvatarPicture v-if="'avatar' in chip" :avatar="chip.avatar ?? null" />{{ chip.text }}
  </RouterLink>
  <p v-if="closed" class="strip" :lang="lang" data-testid="closed-note" role="status">
    {{ closed }}
  </p>
  <div
    v-if="news"
    class="strip"
    :class="{ critical: news.critical }"
    :lang="lang"
    data-testid="news"
    role="status"
  >
    <p>
      <strong>{{ news.title }}</strong> {{ news.words }}
    </p>
    <button type="button" data-testid="news-close" @click="close">
      {{ word('close', lang) }}
    </button>
  </div>
  <div v-if="asks" class="strip" :lang="lang" data-testid="usage-question" role="status">
    <p>{{ word('usageAsk', lang) }}</p>
    <div class="answers">
      <button type="button" data-testid="usage-yes" @click="answer(true)">
        {{ word('yes', lang) }}
      </button>
      <button type="button" data-testid="usage-no" @click="answer(false)">
        {{ word('no', lang) }}
      </button>
    </div>
  </div>
  <WowCard
    v-if="here && remote.feedback && !closed && !news && !asks && !answeredNow"
    :here="here"
    :lang="lang"
  />
</template>

<style scoped>
/* As the menu's other chips (HomePage.vue). */
.chip {
  display: inline-flex;
  gap: 0.5em;
  align-items: center;
  padding: 0.4em 1em 0.35em;
  font-size: clamp(0.9rem, 1.2vw, 1.5rem);
  font-weight: 700;
  color: var(--ink);
  text-decoration: none;
  white-space: nowrap;
  background: rgb(8 6 32 / 0.62);
  border-radius: 999px;
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 3px;
}
.who {
  padding-left: 0.35em;
}
.who svg {
  margin-block: -0.2em;
  font-size: 1.6em;
}
.strip {
  display: flex;
  flex: 1 0 100%;
  gap: 0.3rem 1rem;
  align-items: center;
  justify-content: space-between;
  margin: 0;
  padding: 0.5em 0.6em 0.45em 1.1em;
  font-size: clamp(0.85rem, 1.1vw, 1.4rem);
  line-height: 1.3;
  background: rgb(8 6 32 / 0.72);
  border-radius: 1em;
}
.strip p {
  margin: 0;
}
.answers {
  display: flex;
  flex: none;
  gap: 0.6em;
}
.answers button {
  min-width: 5.2em;
}
.strip strong {
  color: #ffd23f;
}
.critical {
  background: #7a2436;
}
.strip button {
  flex: none;
  padding: 0.3em 0.9em 0.25em;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  background: rgb(255 255 255 / 0.16);
  border: 0;
  border-radius: 999px;
  outline: var(--ring, 3px) solid transparent;
  outline-offset: 2px;
}
.chip:focus-visible,
.strip button:focus-visible {
  outline-color: #fff;
}
@media (orientation: landscape) and (max-height: 32rem) {
  .chip {
    font-size: 0.82rem;
  }
  .strip {
    padding-block: 0.25em 0.2em;
    font-size: 0.78rem;
  }
}
</style>
