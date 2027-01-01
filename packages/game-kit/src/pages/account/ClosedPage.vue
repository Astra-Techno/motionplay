<script setup lang="ts">
/** A game that does not open at the moment: why, and what somebody can do. Nothing is sold here. */
import { computed, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { reason } from '../../account/decide';
import { KEEP_PICTURES } from '../../account/shapes';
import { useAccountPage } from '../../account/useAccountPage';
import { vFitScreen } from '../../composables/fitScreen';
import { useAppInfo } from '../../game/registry';
import { isNativeApp } from '../../input/nativeApp';

const { account, state, router, lang, t } = useAccountPage(false);
const id = String(useRoute().params['game'] ?? '');
const title = useAppInfo().games.find((g) => g.id === id)?.title ?? t('closedTitle');
const decision = computed(() => {
  void state.decided; // asked again whenever something has changed
  return account.mayPlay(id);
});
const todo = computed(() => {
  if (decision.value.code === 'sign_in_required' || decision.value.detail === 'device_revoked')
    return 'sign-in';
  if (decision.value.code === 'update_required') return isNativeApp() ? 'update' : 'reload';
  return 'other';
});
/** Its gallery is a part of the game, which does not run now: at least say where the pictures are. */
const keeps = KEEP_PICTURES.includes(id);
const reload = (): void => location.assign('/');
watch(
  () => decision.value.allowed,
  (open) => {
    if (open) void router.replace('/');
  },
);
</script>

<template>
  <main
    ref="root"
    v-fit-screen
    class="settings-page account-page menu-page closed"
    :lang="lang"
    data-testid="game-closed"
    :data-code="decision.code"
  >
    <section>
      <h1>{{ title }}</h1>
      <p class="lead" data-testid="closed-reason">{{ reason(decision, lang) }}</p>
      <div class="actions" data-row>
        <RouterLink
          v-if="todo === 'sign-in'"
          to="/account/sign-in"
          class="button main"
          data-primary
          data-testid="closed-sign-in"
        >
          {{ t('signIn') }}
        </RouterLink>
        <RouterLink
          v-if="todo === 'update'"
          to="/update"
          class="button main"
          data-primary
          data-testid="closed-update"
        >
          {{ t('update') }}
        </RouterLink>
        <button
          v-if="todo === 'reload'"
          type="button"
          class="button main"
          data-primary
          data-testid="closed-reload"
          @click="reload"
        >
          {{ t('reload') }}
        </button>
        <RouterLink
          to="/"
          class="button"
          :class="{ main: todo === 'other' }"
          :data-primary="todo === 'other' ? '' : undefined"
          data-testid="closed-others"
        >
          {{ t('otherGames') }}
        </RouterLink>
      </div>
      <p v-if="keeps" class="note" data-testid="closed-pictures">{{ t('closedPictures') }}</p>
    </section>
  </main>
</template>

<style scoped src="../settings.css"></style>
<style scoped src="./account.css"></style>
<style scoped>
.closed {
  grid-template-rows: 1fr;
}
section {
  display: grid;
  gap: clamp(0.8rem, 3vh, 2.4rem);
  align-content: center;
}
</style>
