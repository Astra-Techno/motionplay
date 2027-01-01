<script setup lang="ts">
/**
 * What a deletion removes, what may stay and why, and the deletion itself. Also for somebody who no
 * longer has the app and is not signed in: the code to the account's address proves that it is theirs.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import '../account/account.css';
import { mailFits, type Challenge } from '../account/api';
import CodeForm from '../account/CodeForm.vue';
import { account, client, left, look, useTask } from '../account/session';
import { accountWords, fill, problemIn } from '../account/words';
import { accountPath } from '../nav';
import { heard, settings } from '../settings';
import { useSite } from '../site';

const { to, words } = useSite();
const all = words(accountWords);
const t = computed(() => all.value.deletion);
const { busy, problem, run } = useTask();
const email = ref('');
const slip = ref('');
const sure = ref(false);
const unsure = ref(false);
const asked = ref<Challenge | null>(null);
/** Of whom the code is: whoever asked as a signed-in customer deletes as one. */
let signedIn = false;
const done = ref(false);
const field = ref<HTMLInputElement | null>(null);
const end = ref<HTMLElement | null>(null);
const fault = computed(() => {
  if (slip.value || !problem.value) return slip.value;
  // The code was right, and there is nobody behind this address.
  return problem.value.code === 'not_found' ? t.value.none : problemIn(all.value, problem.value);
});
const shown = computed(() => {
  if (done.value) return 'done';
  if (settings.accounts.on) return account.where;
  return heard.value === 'yes' ? 'off' : heard.value === 'no' ? 'away' : 'asking';
});
onMounted(() =>
  watch(
    () => settings.accounts.on,
    (on) => on && void look(),
    { immediate: true },
  ),
);

async function ask() {
  const address = account.where === 'in' ? '' : email.value.trim();
  const needed = account.where !== 'in';
  slip.value =
    needed && !address
      ? all.value.problem.required!
      : needed && !mailFits(address)
        ? all.value.problem.email!
        : '';
  if (!slip.value) {
    signedIn = !needed;
    const challenge = await run(() => client.askDeletion(address));
    if (challenge) asked.value = challenge;
  }
  if (fault.value && !asked.value) {
    await nextTick();
    field.value?.focus();
  }
}
async function remove(code: string) {
  unsure.value = !sure.value;
  if (unsure.value) {
    await nextTick();
    return document.querySelector<HTMLElement>('#delete-sure')?.focus();
  }
  const { challenge } = asked.value!;
  if (!(await run(() => client.deleteAccount(challenge, code, signedIn).then(() => true)))) return;
  done.value = true;
  asked.value = null;
  left();
  await nextTick();
  end.value?.focus();
}
async function change() {
  asked.value = null;
  problem.value = null;
  await nextTick();
  field.value?.focus();
}
// Signed out meanwhile, by another tab or device: then it begins with the address.
watch(
  () => account.where,
  (now) => {
    if (now === 'out' && signedIn) asked.value = null;
  },
);
const again = () => (settings.accounts.on ? void look() : location.reload());
</script>

<template>
  <div class="account-area">
    <section class="sec first">
      <div class="wrap cols">
        <div class="c5 stack">
          <h1>{{ t.title }}</h1>
          <p class="lead">{{ t.lead }}</p>
          <ol class="steps">
            <li v-for="s in t.steps" :key="s">{{ s }}</li>
          </ol>
        </div>
        <div class="end6 on-white panel" :data-testid="`deletion-${shown}`">
          <div v-if="shown === 'done'" class="stack">
            <h2 ref="end" tabindex="-1">{{ t.doneTitle }}</h2>
            <p>{{ t.done }}</p>
          </div>
          <p v-else-if="shown === 'off'">{{ t.off }}</p>
          <div v-else-if="shown === 'away'" class="stack">
            <h2>{{ all.away.title }}</h2>
            <p>{{ all.away.text }}</p>
            <button class="btn" type="button" @click="again">{{ all.away.again }}</button>
          </div>
          <p v-else-if="shown === 'asking'" class="quiet" role="status">{{ all.asking }}</p>
          <div v-else class="stack wide">
            <h2>{{ asked ? all.code.title : shown === 'in' ? t.title : t.other }}</h2>
            <CodeForm
              v-if="asked"
              :asked="asked"
              :sent="fill(all.code.sent, { email: asked.email || email.trim() })"
              :button="t.yes"
              :working="t.deleting"
              :busy="busy"
              :problem="fault"
              danger
              @code="remove"
              @again="ask"
              @change="change"
            >
              <div class="field">
                <label class="tick">
                  <input
                    id="delete-sure"
                    v-model="sure"
                    type="checkbox"
                    :aria-invalid="unsure && !sure"
                    :aria-describedby="unsure && !sure ? 'delete-sure-fault' : undefined"
                  />{{ t.sure }}
                </label>
                <p v-if="unsure && !sure" id="delete-sure-fault" class="fault" role="alert">
                  {{ all.problem.sure }}
                </p>
              </div>
            </CodeForm>
            <form v-else class="form" novalidate @submit.prevent="ask">
              <template v-if="shown === 'in'">
                <p>{{ fill(t.mine, { email: account.customer!.email }) }}</p>
                <p>
                  <RouterLink class="link" :to="`${to(accountPath)}#data`">{{
                    t.first
                  }}</RouterLink>
                </p>
                <p v-if="fault" class="fault" role="alert">{{ fault }}</p>
              </template>
              <div v-else class="field">
                <label for="delete-email">{{ t.email }}</label>
                <input
                  id="delete-email"
                  ref="field"
                  v-model="email"
                  type="email"
                  name="email"
                  autocomplete="email"
                  maxlength="160"
                  required
                  :aria-invalid="Boolean(fault)"
                  :aria-describedby="
                    fault ? 'delete-email-fault delete-email-note' : 'delete-email-note'
                  "
                  @input="slip = ''"
                />
                <p v-if="fault" id="delete-email-fault" class="fault" role="alert">{{ fault }}</p>
                <p id="delete-email-note" class="small">{{ t.emailNote }}</p>
              </div>
              <button class="btn" type="submit" :aria-disabled="busy" data-testid="send-code">
                {{ busy ? all.signIn.sending : t.send }}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>

    <section class="sec on-white">
      <div class="wrap cols">
        <div class="c5">
          <h2 v-reveal>{{ t.gone }}</h2>
          <ul class="rules gone">
            <li v-for="g in t.goneList" :key="g">{{ g }}</li>
          </ul>
        </div>
        <div class="end6">
          <h2 v-reveal>{{ t.stays }}</h2>
          <dl class="rules gone">
            <div v-for="[name, text] in t.staysRows" :key="name">
              <dt>{{ name }}</dt>
              <dd class="quiet">{{ text }}</dd>
            </div>
          </dl>
          <p class="help">
            {{ t.other2 }}
            <RouterLink class="link" :to="to('/contact/?kind=contact')">{{ t.write }}</RouterLink>
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
h1 {
  font-size: clamp(38px, 4.6vw, 76px);
}
:lang(ta) h1 {
  font-size: clamp(29px, 3.4vw, 54px);
}
h2 {
  font-size: clamp(25px, 2.2vw, 36px);
  line-height: 1.15;
  letter-spacing: -0.02em;
}
:lang(ta) h2 {
  font-size: clamp(21px, 1.8vw, 28px);
  line-height: 1.35;
  letter-spacing: 0;
}
.panel {
  align-self: start;
  min-height: 260px;
  padding: clamp(22px, 2.6vw, 44px);
}
.wide {
  justify-items: stretch;
}
.steps {
  width: 100%;
  counter-reset: step;
}
.steps li {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr);
  padding-block: 14px;
  border-top: 1px solid var(--line);
  counter-increment: step;
}
.steps li::before {
  color: var(--sky);
  font: 600 22px/1.25 var(--head);
  content: counter(step);
}
.gone {
  margin-top: 26px;
}
dt {
  font: 600 18px/1.4 var(--head);
}
.help {
  margin-top: 26px;
}
</style>
