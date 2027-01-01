<script setup lang="ts">
/** Deleting the account: what goes, what stays, and a code by e-mail so that it is really them. */
import { computed, nextTick, reactive, watch } from 'vue';
import { RouterLink } from 'vue-router';
import CodeEntry from '../../account/CodeEntry.vue';
import { createSignIn, freshSignIn } from '../../account/signIn';
import { useAccountPage, useSeconds } from '../../account/useAccountPage';
import { troubleWords } from '../../account/words';
import { vFitScreen } from '../../composables/fitScreen';
import MenuBackdrop from '../MenuBackdrop.vue';

const { account, state, router, root, remote, lang, t, tv } = useAccountPage(true);
const now = useSeconds();
const s = reactive(freshSignIn());
const flow = createSignIn(s, {
  now: () => Date.now(),
  request: () => account.requestDelete(),
  verify: (challenge, code) => account.deleteAccount(challenge, code),
  done: async () => void (await router.replace('/account/sign-in')),
});
function send(): void {
  if (!state.customer) return; // it is still on its way
  s.address = state.customer.email;
  void flow.submitAddress();
}
const seconds = (until: number): number => Math.max(0, Math.ceil((until - now.value) / 1000));
const again = computed(() => seconds(s.resendAt));
const trouble = computed(() =>
  troubleWords(s.trouble, lang.value, { left: s.left, seconds: seconds(s.restUntil) }),
);
watch(
  () => s.step,
  () => void nextTick(() => remote.focusPrimary()),
);
</script>

<template>
  <main
    ref="root"
    v-fit-screen
    class="settings-page account-page menu-page"
    :lang="lang"
    data-testid="delete-account"
    :data-step="s.step"
  >
    <MenuBackdrop />
    <header data-row>
      <h1>{{ t('deleteAccount') }}</h1>
      <RouterLink
        to="/account/privacy"
        class="done"
        :data-primary="s.step === 'address' ? '' : undefined"
        data-testid="delete-keep"
      >
        {{ t('deleteKeep') }}
      </RouterLink>
    </header>
    <div v-if="s.step === 'address'" class="list">
      <p class="lead">{{ t('deleteGoes') }}</p>
      <p class="lead">{{ t('deleteStays') }}</p>
      <div class="actions" data-row>
        <button
          type="button"
          class="button danger"
          :aria-disabled="s.waiting || !state.customer"
          data-testid="delete-send"
          @click="send"
        >
          {{ s.waiting ? t('codeSending') : t('deleteSend') }}
        </button>
      </div>
      <p v-if="trouble" class="trouble" role="alert">{{ trouble }}</p>
    </div>
    <div v-else class="list">
      <p class="lead">{{ t('codeSent', { to: s.sentTo }) }} {{ t('deleteCode') }}</p>
      <CodeEntry
        :code="s.code"
        :label="t('codeLabel')"
        :pad="tv"
        :waiting="s.waiting"
        :wrong="s.trouble === 'code_wrong'"
        :delete-label="t('deleteDigit')"
        @code="flow.setCode"
      />
      <p v-if="trouble" class="trouble" role="alert" data-testid="delete-trouble">{{ trouble }}</p>
      <div class="actions" data-row>
        <button
          type="button"
          class="button"
          :aria-disabled="again > 0 || s.waiting"
          @click="flow.resend()"
        >
          {{ again > 0 ? t('againIn', { s: again }) : t('again') }}
        </button>
      </div>
    </div>
  </main>
</template>

<style scoped src="../settings.css"></style>
<style scoped src="./account.css"></style>
