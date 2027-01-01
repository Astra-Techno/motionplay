<script setup lang="ts">
/** Google, or a code by e-mail. There are no passwords, and a new customer's account opens by itself. */
import { computed, nextTick, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { accountPath } from '../nav';
import { inLang } from '../i18n';
import { useSite } from '../site';
import { googleLink, mailFits, type Back, type Challenge } from './api';
import GoogleMark from '../parts/GoogleMark.vue';
import CodeForm from './CodeForm.vue';
import { account, client, entered, installNumber, thisDevice, useTask } from './session';
import { accountWords, fill, problemIn } from './words';

const props = defineProps<{ back: Back | null }>();
const { lang, to, words } = useSite();
const t = words(accountWords);
const { busy, problem, run } = useTask();

/** An address that Google cannot speak for: a code connects the two. */
const spent = ref(false);
const proof = computed(() =>
  props.back?.how === 'prove_email' && !spent.value ? props.back : null,
);
const email = ref(proof.value?.email ?? '');
const slip = ref('');
const field = ref<HTMLInputElement | null>(null);
const asked = ref<Challenge | null>(null);
const fault = computed(
  () => slip.value || (problem.value ? problemIn(t.value, problem.value) : ''),
);
const before = computed(() => {
  const { back } = props;
  if (proof.value) return fill(t.value.signIn.prove, { email: proof.value.email });
  // Google said yes and still nobody is signed in: the browser did not keep the cookies.
  const how = back?.how === 'ok' ? 'refused' : back?.how;
  if (how && how in t.value.back) return t.value.back[how as 'refused'];
  return t.value.why[account.why] ?? '';
});
/** Only what the address of this very page says. */
const campaign = () =>
  /^[\w-]{1,40}$/.exec(new URLSearchParams(location.search).get('utm_campaign') ?? '')?.[0] ?? '';
const google = computed(() =>
  googleLink(
    location.origin + inLang(accountPath, lang.value),
    installNumber(),
    lang.value,
    campaign(),
  ),
);

async function ask() {
  const address = email.value.trim();
  slip.value = !address
    ? t.value.problem.required!
    : mailFits(address)
      ? ''
      : t.value.problem.email!;
  if (!slip.value) {
    // The proof is about that one address and no other.
    const link = proof.value && proof.value.email === address ? proof.value.link : '';
    const challenge = await run(() => client.askCode(address, link));
    if (challenge) asked.value = challenge;
    // Too old, or used: the code alone still opens the account.
    else if (problem.value?.more.fields?.link) spent.value = true;
  }
  if (fault.value && !asked.value) {
    await nextTick();
    field.value?.focus();
  }
}
async function check(code: string) {
  const { challenge } = asked.value!;
  const a = await run(() => client.enterCode(challenge, code, thisDevice(), campaign()));
  if (a) entered(a.customer, a.isNew);
}
async function change() {
  asked.value = null;
  problem.value = null;
  await nextTick();
  field.value?.focus();
}
</script>

<template>
  <div class="sign-in" data-testid="sign-in-form">
    <h2>{{ asked ? t.code.title : t.signIn.title }}</h2>
    <CodeForm
      v-if="asked"
      :asked="asked"
      :sent="fill(t.code.sent, { email: asked.email || email })"
      :button="t.code.check"
      :working="t.code.checking"
      :busy="busy"
      :problem="fault"
      by-itself
      @code="check"
      @again="ask"
      @change="change"
    />
    <template v-else>
      <p v-if="before" class="note" role="status" data-testid="before">{{ before }}</p>
      <p v-else>{{ t.signIn.about }}</p>
      <template v-if="account.google && !proof">
        <!-- A plain link: our server sends the browser on to Google, and this page loads nothing from there. -->
        <a class="btn line google" :href="google" data-testid="google"
          ><GoogleMark />{{ t.signIn.google }}</a
        >
        <p v-if="account.email" class="or">{{ t.signIn.or }}</p>
      </template>
      <p v-if="!account.email" class="note">{{ t.signIn.noMail }}</p>
      <form v-else class="form" novalidate @submit.prevent="ask">
        <div class="field">
          <label for="account-email">{{ t.signIn.email }}</label>
          <input
            id="account-email"
            ref="field"
            v-model="email"
            type="email"
            name="email"
            autocomplete="email"
            maxlength="160"
            required
            :aria-invalid="Boolean(fault)"
            :aria-describedby="fault ? 'account-email-fault' : undefined"
            @input="slip = ''"
          />
          <p v-if="fault" id="account-email-fault" class="fault" role="alert">{{ fault }}</p>
        </div>
        <button class="btn" type="submit" :aria-disabled="busy" data-testid="send-code">
          {{ busy ? t.signIn.sending : t.signIn.send }}
        </button>
      </form>
      <p class="small">{{ t.signIn.adults }}</p>
      <p class="small">
        {{ t.signIn.apply }}
        <RouterLink :to="to('/terms/')">{{ t.signIn.terms }}</RouterLink>,
        <RouterLink :to="to('/privacy/')">{{ t.signIn.privacy }}</RouterLink>
      </p>
    </template>
  </div>
</template>

<style scoped>
.sign-in {
  display: grid;
  gap: 18px;
  justify-items: start;
}
h2 {
  font-size: clamp(25px, 2.1vw, 34px);
  line-height: 1.15;
  letter-spacing: -0.02em;
}
:lang(ta) h2 {
  font-size: clamp(21px, 1.7vw, 27px);
  line-height: 1.35;
  letter-spacing: 0;
}
.google,
.sign-in .form .btn {
  width: 100%;
  max-width: 520px;
}
.google {
  gap: 12px;
}
.google svg {
  flex: none;
  width: 20px;
  height: 20px;
}
.or {
  color: var(--mute);
  font-size: 15px;
}
.note {
  width: 100%;
  max-width: none;
}
</style>
