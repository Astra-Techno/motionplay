<script setup lang="ts">
/** What may be counted and sent, and the ways out. Guests find their own yes or no here as well. */
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useAccountPage } from '../../account/useAccountPage';
import { vFitScreen } from '../../composables/fitScreen';
import MenuBackdrop from '../MenuBackdrop.vue';
import OptionRow from '../OptionRow.vue';

const { account, state, root, lang, t, working, trouble, run } = useAccountPage(false);

/** '' as long as nobody was asked: then nothing is counted. */
type YesNo = 'yes' | 'no' | '';
const say = (v: boolean | null | undefined): YesNo =>
  v === true ? 'yes' : v === false ? 'no' : '';
const options = computed(() => [
  { value: 'yes' as YesNo, label: t('yes') },
  { value: 'no' as YesNo, label: t('no') },
]);
const usage = computed<YesNo>({
  get: () => say(state.signedIn ? state.customer?.analytics : state.guestUsage),
  set(v) {
    if (state.signedIn) void run(() => account.change({ analytics: v === 'yes' }));
    else account.setGuestUsage(v === 'yes');
  },
});
const news = computed<YesNo>({
  get: () => say(state.customer?.marketing),
  set: (v) => void run(() => account.change({ marketing: v === 'yes' })),
});
/** Everywhere: only with a second press. */
const sure = ref(false);
async function everywhere(): Promise<void> {
  if (!sure.value) sure.value = true;
  else if (!(await run(() => account.signOut(true)))) sure.value = false;
}
</script>

<template>
  <main
    ref="root"
    v-fit-screen
    class="settings-page account-page menu-page"
    :lang="lang"
    data-testid="account-privacy"
  >
    <MenuBackdrop />
    <header data-row>
      <h1>{{ t('privacy') }}</h1>
      <RouterLink
        :to="state.signedIn ? '/account' : '/settings'"
        class="done"
        data-primary
        data-testid="privacy-done"
      >
        {{ t('back') }}
      </RouterLink>
    </header>
    <div class="list">
      <OptionRow
        v-model="usage"
        :label="t('usage')"
        :note="t('usageNote')"
        testid="usage"
        :options="options"
      />
      <template v-if="state.signedIn">
        <OptionRow
          v-model="news"
          :label="t('news')"
          :note="t('newsNote')"
          testid="mail-news"
          :options="options"
        />
        <div class="line">
          <span class="name">{{ t('signOut') }}</span>
          <div class="value" data-row>
            <button
              type="button"
              :aria-disabled="working"
              data-testid="sign-out"
              @click="run(() => account.signOut(false))"
            >
              {{ t('signOut') }}
            </button>
            <button
              type="button"
              :class="{ sure }"
              :aria-disabled="working"
              data-testid="sign-out-everywhere"
              @click="everywhere"
            >
              {{ sure ? `${t('signOutEverywhere')}?` : t('signOutEverywhere') }}
            </button>
          </div>
          <p class="note">{{ t('signOutNote') }}</p>
        </div>
        <div class="line">
          <span class="name">{{ t('deleteAccount') }}</span>
          <div class="value" data-row>
            <RouterLink to="/account/delete" data-testid="go-delete">
              {{ t('deleteAccount') }}
            </RouterLink>
          </div>
        </div>
      </template>
      <p v-if="trouble" class="trouble" role="alert" data-testid="privacy-trouble">{{ trouble }}</p>
    </div>
  </main>
</template>

<style scoped src="../settings.css"></style>
<style scoped src="./account.css"></style>
<style scoped>
.value button.sure {
  color: #2a0410;
  background: #ff9aa6;
}
</style>
