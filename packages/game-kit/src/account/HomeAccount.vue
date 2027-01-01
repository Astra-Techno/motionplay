<script setup lang="ts">
/**
 * The account's corner of the menu: who plays, one announcement, and why the chosen game does not
 * open when it does not. Small and calm: the games stay first.
 */
import { computed, onMounted, shallowRef, watch } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import AvatarPicture from './AvatarPicture.vue';
import { reason } from './decide';
import { openAccount, type Here } from './main';
import { word } from './words';

const props = defineProps<{ game: string; title: string }>();
const router = useRouter();
const here = shallowRef<Here | null>(null);
const account = computed(() => here.value?.account ?? null);
const state = computed(() => account.value?.state ?? null);
const lang = computed(() => state.value?.lang ?? 'en');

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
function close(): void {
  if (news.value) account.value?.closeNews(news.value.id);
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
  outline: 3px solid transparent;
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
  outline: 3px solid transparent;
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
