<script setup lang="ts">
/** One payment: its receipt, and what can still be done about it. */
import { computed, ref } from 'vue';
import { isNativeApp } from '../input/nativeApp';
import { METHODS } from '../venue/numbers';
import type { Charge, PayMethod } from '../venue/types';
import DeskAsk from './DeskAsk.vue';
import PayPick from './PayPick.vue';
import ReasonPick from './ReasonPick.vue';
import { receiptText, saveReceipt } from './save';
import { useDesk } from './useDesk';
import { METHOD_NAMES, rupees, toPaise, w } from './words';

const props = defineProps<{ id: string }>();
const emit = defineEmits<{ close: [] }>();
const { state, settings, run, busy, owner, mayGive, said, say } = useDesk();
const c = computed(() => state.value.charges.get(props.id) as Charge);
const left = computed(() => c.value.duePaise - c.value.refundedPaise);
const text = computed(() => receiptText(c.value, settings));
const what = ref<'receipt' | 'refund' | 'method' | 'cancel'>('receipt');
const reason = ref('');
const amount = ref('');
const method = ref<PayMethod | 'free'>(c.value.method ?? 'cash');
const reference = ref('');
const paise = computed(() => (amount.value ? toPaise(amount.value) : left.value));
function show(next: typeof what.value): void {
  what.value = next;
  reason.value = '';
  said.value = null;
}
const back = async (go: Promise<boolean>): Promise<void> =>
  void ((await go) && (what.value = 'receipt'));
const pay = (): PayMethod => (method.value === 'free' ? 'cash' : method.value);
async function save(): Promise<void> {
  const saved = await saveReceipt(c.value, settings);
  if (saved.ok)
    say(w('The receipt is saved as a picture ({where}).', { where: saved.where ?? '' }));
  else say(w('The receipt could not be saved.'), true);
}
const print = (): void => window.print();
</script>

<template>
  <DeskAsk :title="w('Payment')" testid="charge-dialog" @close="emit('close')">
    <article class="receipt" data-testid="receipt">
      <h3>{{ text.title }}</h3>
      <p v-for="l in text.head" :key="l">{{ l }}</p>
      <dl>
        <div v-for="l in text.lines" :key="l.left" :class="{ strong: l.strong }">
          <dt>{{ l.left }}</dt>
          <dd>{{ l.right }}</dd>
        </div>
      </dl>
      <p>{{ text.foot }}</p>
    </article>
    <p v-if="said" :class="said.bad ? 'bad' : 'good'" role="status">{{ said.text }}</p>

    <template v-if="what === 'receipt'">
      <template v-if="c.state === 'waiting'">
        <PayPick
          v-model:method="method"
          v-model:reference="reference"
          :paise="c.duePaise"
          :note="`${settings.stationName}, ${c.packageName}`"
        />
        <footer data-row>
          <button
            type="button"
            class="main"
            data-testid="charge-confirm"
            :disabled="busy"
            @click="
              run(
                { do: 'confirm_payment', chargeId: c.id, method: pay(), reference },
                w('{amount} noted.', { amount: rupees(c.duePaise) }),
              )
            "
          >
            {{ w('Yes, I have seen {amount}', { amount: rupees(c.duePaise) }) }}
          </button>
          <button
            v-if="mayGive || owner"
            type="button"
            data-testid="charge-cancel"
            @click="show('cancel')"
          >
            {{ w('It will never come') }}
          </button>
        </footer>
      </template>
      <footer v-else class="chips" data-row>
        <button type="button" class="main" data-testid="receipt-save" @click="save">
          {{ w('Save as a picture') }}
        </button>
        <button v-if="!isNativeApp()" type="button" data-testid="receipt-print" @click="print">
          {{ w('Print') }}
        </button>
        <template v-if="c.state === 'confirmed' && c.method">
          <button v-if="left > 0" type="button" data-testid="charge-refund" @click="show('refund')">
            {{ w('Give money back') }}
          </button>
          <button type="button" data-testid="charge-method" @click="show('method')">
            {{ w('Wrong method') }}
          </button>
        </template>
      </footer>
    </template>

    <template v-else-if="what === 'refund'">
      <div class="field">
        <label class="label" for="refund-amount">
          {{ w('How much? At most {amount}.', { amount: rupees(left) }) }}
        </label>
        <div data-row>
          <input
            id="refund-amount"
            v-model="amount"
            type="text"
            inputmode="decimal"
            maxlength="9"
            autocomplete="off"
            :placeholder="String(left / 100)"
            data-testid="refund-amount"
          />
        </div>
        <p v-if="!owner" class="small">
          {{
            w('You may give back {amount} of one payment. For more, ask the owner.', {
              amount: rupees(settings.refundLimitPaise),
            })
          }}
        </p>
      </div>
      <div class="chips" data-row role="group" :aria-label="w('How?')">
        <button
          v-for="m in METHODS"
          :key="m"
          type="button"
          :aria-pressed="method === m"
          @click="method = m"
        >
          {{ w(METHOD_NAMES[m]) }}
        </button>
      </div>
      <ReasonPick
        v-model="reason"
        :options="['Camera trouble', 'The game failed', 'Left early', 'Paid twice']"
      />
      <p class="small">
        {{ w('The app only writes it down. You give the money back yourself.') }}
      </p>
      <footer data-row>
        <button
          type="button"
          class="danger"
          data-testid="refund-go"
          :disabled="busy || paise === null"
          @click="
            back(
              run(
                { do: 'refund', chargeId: c.id, paise: paise ?? 0, method: pay(), reason },
                w('{amount} written down as given back.', { amount: rupees(paise ?? 0) }),
              ),
            )
          "
        >
          {{ w('Write down: {amount} given back', { amount: rupees(paise ?? 0) }) }}
        </button>
        <button type="button" @click="show('receipt')">{{ w('Back') }}</button>
      </footer>
    </template>

    <template v-else-if="what === 'method'">
      <p>
        {{
          w('It was written down as {method}. How did they really pay?', {
            method: w(METHOD_NAMES[c.method ?? 'other']),
          })
        }}
      </p>
      <div class="chips" data-row role="group" :aria-label="w('How?')">
        <button
          v-for="m in METHODS.filter((x) => x !== c.method)"
          :key="m"
          type="button"
          :aria-pressed="method === m"
          :data-testid="`method-${m}`"
          @click="method = m"
        >
          {{ w(METHOD_NAMES[m]) }}
        </button>
      </div>
      <ReasonPick
        v-model="reason"
        :options="['Pressed the wrong one', 'They changed their mind']"
      />
      <footer data-row>
        <button
          type="button"
          class="main"
          data-testid="method-go"
          :disabled="busy || method === c.method"
          @click="
            back(
              run(
                { do: 'correct_method', chargeId: c.id, method: pay(), reference: '', reason },
                w('Put right. Both lines stay in the record.'),
              ),
            )
          "
        >
          {{ w('Put it right') }}
        </button>
        <button type="button" @click="show('receipt')">{{ w('Back') }}</button>
      </footer>
    </template>

    <template v-else>
      <p>{{ w('The payment is closed as not paid. This stays in the record.') }}</p>
      <ReasonPick
        v-model="reason"
        :options="['They left without paying', 'Paid in another way', 'Started by mistake']"
      />
      <footer data-row>
        <button
          type="button"
          class="danger"
          data-testid="cancel-go"
          :disabled="busy"
          @click="
            back(run({ do: 'cancel_charge', chargeId: c.id, reason }, w('Closed as not paid.')))
          "
        >
          {{ w('Close as not paid') }}
        </button>
        <button type="button" @click="show('receipt')">{{ w('Back') }}</button>
      </footer>
    </template>
  </DeskAsk>
</template>
