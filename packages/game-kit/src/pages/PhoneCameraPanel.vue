<script setup lang="ts">
/**
 * Shown by the Android app on a device without a camera (a TV): use a phone as the camera.
 * The phone runs the MoveNWow app too; scanning the QR code opens it in camera mode for this
 * TV, and it sends only the tracked moves over the home Wi-Fi. Works with the remote alone:
 * the only control is Try again, which looks for a camera on the TV once more. From the settings
 * the operator can also let the phone go, so that another one can take its place.
 */
import { computed, nextTick, onMounted, ref } from 'vue';
import { useQrDataUrl } from '../composables/useQrDataUrl';
import { getNativeLink, type PhoneLinkMessage } from '../input/nativeApp';
import { BRAND } from '../brand';
import { phoneLinkStatus } from './phoneLinkStatus';
import { sw, swParts } from './setupWords';

const props = defineProps<{
  link: PhoneLinkMessage | null;
  /** Opened from the settings: it closes again instead of looking for a camera. */
  closable?: boolean;
}>();
const emit = defineEmits<{ retry: []; close: [] }>();

const qr = useQrDataUrl(() => (props.link?.state === 'off' ? null : props.link?.url), 300);
const status = computed(() => phoneLinkStatus(props.link));
const scan = computed(() =>
  swParts(
    "Scan this code with the phone's camera and tap *Open {brand}*. No app on the phone? The page offers the download.",
    { brand: BRAND.name },
  ),
);
const orOpen = computed(() => {
  const { tv, address } = props.link ?? {};
  const name = tv ?? sw('this TV');
  return swParts(
    'Or open {brand} on the phone, tap *TV camera* at the bottom left, and pick {tv}.',
    {
      brand: BRAND.name,
      tv: address ? `${name} (${sw('address {n}', { n: address })})` : name,
    },
  );
});
const retry = ref<HTMLButtonElement | null>(null);
/** Another phone can't take the TV while one is the camera: the operator frees it here. */
const letGo = (): void => getNativeLink()?.send({ t: 'linkRelease' });

onMounted(() => {
  // The remote's OK works at once.
  void nextTick(() => retry.value?.focus({ preventScroll: true }));
});
</script>

<template>
  <section
    class="phone-panel"
    role="dialog"
    aria-labelledby="phone-panel-title"
    data-testid="phone-camera-panel"
    :data-remote-only="closable ? '' : undefined"
  >
    <div class="code">
      <img
        v-if="qr"
        :src="qr"
        width="300"
        height="300"
        :alt="`QR code that opens ${BRAND.name} on your phone as this TV's camera`"
        data-testid="phone-camera-qr"
      />
      <p v-else class="no-code">{{ sw('No code yet') }}</p>
    </div>
    <div class="steps">
      <h2 id="phone-panel-title">
        {{ sw('No camera on this TV. Use your phone as the camera') }}
      </h2>
      <ol>
        <li>{{ sw('Put the phone on the same Wi-Fi as this TV.') }}</li>
        <li>
          <template v-for="(part, i) in scan" :key="i"
            ><b v-if="i % 2">{{ part }}</b
            ><template v-else>{{ part }}</template></template
          >
        </li>
        <li>
          {{ sw('Stand the phone sideways near the TV, front camera facing the players.') }}
        </li>
      </ol>
      <p class="alt" data-testid="phone-camera-address">
        <template v-for="(part, i) in orOpen" :key="i"
          ><b v-if="i % 2">{{ part }}</b
          ><template v-else>{{ part }}</template></template
        >
      </p>
      <p
        class="status"
        :data-state="link?.state ?? 'starting'"
        role="status"
        data-testid="phone-camera-status"
      >
        {{ status }}
      </p>
      <div :data-row="closable ? '' : undefined" class="controls">
        <button
          ref="retry"
          type="button"
          class="small-button"
          data-testid="retry-button"
          @click="closable ? emit('close') : emit('retry')"
        >
          {{ sw(closable ? 'Close' : "Try the TV's camera again") }}
        </button>
        <button
          v-if="closable && link?.phone && link.state !== 'waiting'"
          type="button"
          class="small-button"
          data-testid="release-phone"
          @click="letGo"
        >
          {{ sw('Let {n} go', { n: link.phone }) }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.phone-panel {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: min(max(1100px, 72vw), 94vw);
  max-height: 94vh;
  display: flex;
  gap: 1.6rem;
  align-items: center;
  padding: 1.4rem 1.8rem;
  background: rgba(8, 12, 32, 0.92);
  border: 2px solid var(--accent);
  border-radius: 1.2rem;
  overflow: hidden;
}

.code img,
.no-code {
  width: min(300px, 46vh);
  height: auto;
  aspect-ratio: 1;
  background: #fff;
  padding: 0.4rem;
  border-radius: 0.6rem;
  image-rendering: pixelated;
}

.no-code {
  display: grid;
  place-items: center;
  margin: 0;
  color: #333;
}

.steps {
  flex: 1;
  min-width: 0;
}

h2 {
  margin: 0 0 0.6rem;
  font-size: max(1.6rem, 3.4vmin);
  line-height: 1.2;
}

ol {
  margin: 0 0 0.6rem;
  padding-left: 1.4em;
  font-size: max(1.2rem, 2.6vmin);
  line-height: 1.45;
}

.alt {
  margin: 0 0 0.6rem;
  font-size: max(1rem, 2.6vmin);
  opacity: 0.85;
}

.status {
  margin: 0 0 0.8rem;
  font-size: max(1.2rem, 2.6vmin);
  font-weight: 700;
  color: var(--accent);
}

.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.status[data-state='lost'],
.status[data-state='off'] {
  color: #ff9aa6;
}

@media (max-aspect-ratio: 1/1) {
  .phone-panel {
    flex-direction: column;
    text-align: center;
  }

  ol {
    text-align: left;
  }
}
</style>
