<script setup lang="ts">
/** How it is paid. A UPI payment shows the studio's own code, and is never believed by itself. */
import { computed } from 'vue';
import { useQrDataUrl } from '../composables/useQrDataUrl';
import { METHODS } from '../venue/numbers';
import { upiLink } from '../venue/settings';
import type { PayMethod } from '../venue/types';
import { useDesk } from './useDesk';
import { METHOD_NAMES, rupees, w } from './words';

const props = defineProps<{ paise: number; note: string; free?: boolean }>();
const method = defineModel<PayMethod | 'free'>('method', { required: true });
const reference = defineModel<string>('reference', { required: true });
const { settings } = useDesk();
const link = computed(() =>
  method.value === 'upi' ? upiLink(settings, props.paise, props.note) : null,
);
const qr = useQrDataUrl(() => link.value, 360);
/** A code that is cut off can't be scanned: on a low screen it is brought into the picture. */
const onCode = (e: Event): void =>
  (e.currentTarget as HTMLElement).scrollIntoView({ block: 'center' });
</script>

<template>
  <div class="field" role="group" :aria-label="w('How do they pay?')">
    <span class="label">{{ w('How do they pay?') }}</span>
    <div class="chips" data-row>
      <button
        v-for="m in METHODS"
        :key="m"
        type="button"
        :aria-pressed="method === m"
        :data-testid="`pay-${m}`"
        @click="method = m"
      >
        {{ w(METHOD_NAMES[m]) }}
      </button>
      <button
        v-if="free"
        type="button"
        :aria-pressed="method === 'free'"
        data-testid="pay-free"
        @click="method = 'free'"
      >
        {{ w('For nothing') }}
      </button>
    </div>
    <div v-if="method === 'upi'" class="upi">
      <img
        v-if="qr"
        :src="qr"
        :alt="w('UPI code of the studio')"
        data-testid="upi-qr"
        @load="onCode"
      />
      <div>
        <template v-if="link">
          <p>
            {{
              w('The player scans this with their own UPI app and pays {amount}.', {
                amount: rupees(paise),
              })
            }}
          </p>
          <p class="small">{{ settings.upiId }}</p>
        </template>
        <p v-else class="small">
          {{
            w(
              'The owner can write the studio’s UPI id in the settings. Then its code is shown here.',
            )
          }}
        </p>
        <p class="strong">
          {{ w('Look into the studio’s own UPI app: only there you see that the money has come.') }}
        </p>
      </div>
    </div>
    <div v-if="method !== 'free' && method !== 'cash'" data-row>
      <input
        v-model="reference"
        type="text"
        maxlength="40"
        autocomplete="off"
        :placeholder="w('Last digits of the reference (never a card number)')"
        data-testid="pay-reference"
      />
    </div>
  </div>
</template>
