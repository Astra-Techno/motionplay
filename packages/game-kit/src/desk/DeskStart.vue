<script setup lang="ts">
/** Starting a session: what, who, and how it is paid, on one page. */
import { computed, ref, watch } from 'vue';
import { inWords } from '../i18n';
import { VISIT_CODE } from '../venue/safety';
import { sellable } from '../venue/settings';
import type { PayMethod, QueueEntry } from '../venue/types';
import { suggestAliases } from './aliases';
import DeskAsk from './DeskAsk.vue';
import PayPick from './PayPick.vue';
import ReasonPick from './ReasonPick.vue';
import { useDesk } from './useDesk';
import { rupees, toPaise, w } from './words';

const props = defineProps<{ queued: QueueEntry | null }>();
const emit = defineEmits<{ close: []; started: [] }>();
const { settings, state, run, mayGive, view, busy, said } = useDesk();

const packages = computed(() => settings.packages.filter((p) => p.active));
const packageId = ref(
  packages.value.find((p) => p.id === props.queued?.packageId && sellable(p))?.id ??
    packages.value.find((p) => sellable(p) && !p.demo)?.id ??
    packages.value.find((p) => p.demo)?.id ??
    '',
);
const chosen = computed(() => packages.value.find((p) => p.id === packageId.value));
const alias = ref(props.queued?.alias ?? '');
const ideas = suggestAliases(
  4,
  [...state.value.queue.map((q) => q.alias), view.value.session?.alias ?? ''],
  Math.random,
);
const more = ref(Boolean(props.queued?.greeting));
const greeting = ref(props.queued?.greeting ?? '');
const visitCode = ref('');
const method = ref<PayMethod | 'free'>('cash');
const reference = ref('');
const reason = ref('');
const lessOpen = ref(false);
const less = ref('');
const discount = computed(() => (lessOpen.value && less.value ? toPaise(less.value) : 0));
const due = computed(() => Math.max(0, (chosen.value?.pricePaise ?? 0) - (discount.value ?? 0)));
watch(packageId, () => (said.value = null));

const licensed = computed(() => !['ended', 'demo'].includes(view.value.licence.state));
async function start(seen: boolean): Promise<void> {
  const p = chosen.value;
  if (!p) return;
  const done = p.demo
    ? w('The demonstration has begun.')
    : seen
      ? w('Session started, {amount} noted.', { amount: rupees(due.value) })
      : w('Session started. The payment is waiting for you under Money.');
  const ok = await run(
    {
      do: 'start',
      packageId: p.id,
      alias: alias.value,
      greeting: greeting.value,
      ...(props.queued ? { queueId: props.queued.id } : {}),
      ...(visitCode.value ? { visitCode: visitCode.value } : {}),
      pay:
        method.value === 'free'
          ? { how: 'free', reason: reason.value }
          : seen
            ? { how: 'paid', method: method.value, reference: reference.value }
            : { how: 'later', method: method.value },
      ...(discount.value ? { discountPaise: discount.value, discountReason: reason.value } : {}),
    },
    done,
  );
  if (ok) emit('started');
}
</script>

<template>
  <DeskAsk :title="w('Start a session')" testid="start-dialog" @close="emit('close')">
    <div class="field" role="group" :aria-label="w('Package')">
      <span class="label">{{ w('Package') }}</span>
      <div class="chips big" data-row>
        <button
          v-for="p in packages"
          :key="p.id"
          type="button"
          :aria-pressed="packageId === p.id"
          :disabled="!sellable(p) || (!licensed && !p.demo)"
          :data-testid="`package-${p.id}`"
          @click="packageId = p.id"
        >
          {{ p.name }}
          <small>{{
            p.demo ? w('free') : sellable(p) ? rupees(p.pricePaise) : w('no price yet')
          }}</small>
        </button>
      </div>
    </div>
    <div v-if="settings.aliasesOn" class="field">
      <label class="label" for="start-alias">{{
        w('Name on the screen (made up, or none)')
      }}</label>
      <div class="chips" data-row>
        <input
          id="start-alias"
          v-model="alias"
          type="text"
          maxlength="16"
          autocomplete="off"
          data-testid="start-alias"
        />
        <button
          v-for="i in ideas"
          :key="i"
          type="button"
          :aria-pressed="alias === i"
          @click="alias = i"
        >
          {{ i }}
        </button>
      </div>
    </div>
    <div v-if="!more" data-row>
      <button type="button" data-testid="start-more" @click="more = true">
        {{ settings.visitCodesOn ? w('Add a greeting or a visit code') : w('Add a greeting') }}
      </button>
    </div>
    <template v-else>
      <div class="field">
        <label class="label" for="start-greeting">{{
          w('A line on the screen, such as for a birthday')
        }}</label>
        <div data-row>
          <input
            id="start-greeting"
            v-model="greeting"
            type="text"
            maxlength="60"
            autocomplete="off"
            data-testid="start-greeting"
          />
        </div>
      </div>
      <div v-if="settings.visitCodesOn" class="field">
        <label class="label" for="start-code">{{
          w('Visit code, only if the player says yes')
        }}</label>
        <p class="small ask-aloud">“{{ inWords(VISIT_CODE) }}”</p>
        <div data-row>
          <input
            id="start-code"
            v-model="visitCode"
            type="text"
            maxlength="8"
            autocomplete="off"
            data-testid="start-code"
          />
        </div>
      </div>
    </template>
    <template v-if="chosen && !chosen.demo">
      <PayPick
        v-model:method="method"
        v-model:reference="reference"
        :paise="due"
        :note="`${settings.stationName}, ${chosen.name}`"
        :free="mayGive"
      />
      <div v-if="mayGive && method !== 'free'" class="chips" data-row>
        <button
          type="button"
          :aria-pressed="lessOpen"
          data-testid="discount-open"
          @click="lessOpen = !lessOpen"
        >
          {{ w('Discount') }}
        </button>
        <input
          v-if="lessOpen"
          v-model="less"
          type="text"
          inputmode="decimal"
          maxlength="9"
          autocomplete="off"
          :aria-label="w('Discount in rupees')"
          :placeholder="w('Rupees off')"
          data-testid="discount"
        />
      </div>
      <ReasonPick
        v-if="method === 'free' || (lessOpen && less)"
        v-model="reason"
        :options="['Birthday', 'School or group', 'Trouble last time', 'Friend of the studio']"
      />
    </template>
    <p v-if="said?.bad" class="bad" role="alert">{{ said.text }}</p>
    <footer v-if="chosen" data-row>
      <button
        type="button"
        class="main huge"
        data-first
        :disabled="busy || discount === null"
        data-testid="start-go"
        @click="start(true)"
      >
        {{
          chosen.demo
            ? w('Start the demonstration')
            : method === 'free'
              ? w('Start for nothing')
              : method === 'cash'
                ? w('I have {amount}: start', { amount: rupees(due) })
                : w('I have seen {amount} come in: start', { amount: rupees(due) })
        }}
      </button>
      <button
        v-if="!chosen.demo && method !== 'free'"
        type="button"
        :disabled="busy || discount === null"
        data-testid="start-later"
        @click="start(false)"
      >
        {{ w('Start now, payment waits') }}
      </button>
    </footer>
    <p v-else class="bad">{{ w('No package can be sold yet. The owner sets the prices.') }}</p>
  </DeskAsk>
</template>
