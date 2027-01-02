<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import type { FrameProviderStatus } from '@mp/motion-core';
import { useQrDataUrl } from '../composables/useQrDataUrl';
import { vFitScreen } from '../composables/fitScreen';
import {
  cardOrder,
  defaultChoice,
  detectWebcam,
  loadLastSource,
  gameRoute,
  keyboardOffered,
  saveLastSource,
  type CameraChoice,
} from '../input/cameraSource';
import { AUTOPLAY_BLOCKED_MESSAGE, type RemoteVideoFrameProvider } from '../input/frameProvider';
import {
  disposeActiveConnection,
  ensureActiveConnection,
  getActiveConnection,
  type ActiveConnection,
} from '../transport/activeConnection';
import type { HostPairingSnapshot } from '../transport/session';
import { linkModeWords } from '../transport/pairingWords';
import { useTvRemoteKeys } from '../composables/useTvRemoteKeys';
import { diagLog } from '../diag/remoteLog';
import { isNativeApp } from '../input/nativeApp';
import { useAppInfo } from '../game/registry';
import { language, t } from '../i18n';
import PhoneJoinAsk from './PhoneJoinAsk.vue';
import { sw } from './setupWords';

const router = useRouter();
const route = useRoute();
const { games } = useAppInfo();
const game = games.find((g) => g.id === route.query['game']) ?? games[0]!;

/** Inside the Android app: the app tracks its own camera, so that is "this device". */
const inApp = isNativeApp();
const hasWebcam = ref<boolean | null>(null); // null while detecting
const last = ref<CameraChoice | null>(loadLastSource());
const preselected = computed<CameraChoice | null>(() =>
  hasWebcam.value === null ? null : defaultChoice(hasWebcam.value, last.value),
);
const withKeyboard = keyboardOffered();
// The app has no pairing server, so it offers only its own camera.
const order = computed(() =>
  cardOrder(hasWebcam.value === true, last.value).filter((c) => !inApp || c !== 'phone'),
);
const step = ref<'choose' | 'phone'>('choose');
const localTest = ref(false);

// A plain-HTTP page (the TV address) is fine: the server gives the phone its HTTPS address.
const host = window.location.hostname;
const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';

const connection = shallowRef<ActiveConnection | null>(null);
const snap = shallowRef<HostPairingSnapshot | null>(null);
const providerStatus = shallowRef<FrameProviderStatus>({ state: 'idle' });
const gotFrame = ref(false);
const nowMs = ref(performance.now());
const qrDataUrl = useQrDataUrl(() => snap.value?.cameraUrl);
const previewHost = ref<HTMLElement | null>(null);
let provider: RemoteVideoFrameProvider | null = null;
let keepConnection = false;
let unsubs: (() => void)[] = [];
let providerUnsubs: (() => void)[] = [];
let clock: ReturnType<typeof setInterval> | null = null;

const state = computed(() => snap.value?.state ?? 'connecting');
/** The phone runs the tracking model itself and sends moves (no video needed). */
const phoneTracks = computed(
  () => state.value === 'streaming' && snap.value?.phoneTracking.state === 'running',
);
const phoneReady = computed(
  () => phoneTracks.value || (state.value === 'streaming' && gotFrame.value),
);
const showQr = computed(() => state.value === 'waiting_for_phone' || state.value === 'phone_left');
const cameraUrl = computed(() => snap.value?.cameraUrl ?? '');
const cameraHostIsLoopback = computed(() => {
  try {
    const h = new URL(cameraUrl.value).hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1';
  } catch {
    return isLoopback;
  }
});
const showLocalHelp = computed(
  () => showQr.value && cameraHostIsLoopback.value && !localTest.value,
);
const secondsLeft = computed(() => {
  const exp = snap.value?.expiresAtMs;
  return exp == null ? null : Math.max(0, Math.ceil((exp - nowMs.value) / 1000));
});
const autoplayBlocked = computed(
  () =>
    providerStatus.value.state === 'error' &&
    providerStatus.value.error?.message === AUTOPLAY_BLOCKED_MESSAGE,
);

/** Kid-friendly status: waiting / connected / phone camera on. */
const statusKind = computed<'waiting' | 'connected' | 'camera-on' | 'failed' | 'starting'>(() => {
  switch (state.value) {
    case 'connecting':
      return 'starting';
    case 'waiting_for_phone':
    case 'phone_left':
      return 'waiting';
    case 'negotiating':
      return 'connected';
    case 'streaming':
      return phoneReady.value ? 'camera-on' : 'connected';
    default:
      return 'failed';
  }
});
/** Same Wi-Fi direct vs internet relay, with measured round-trip when local. */
const linkText = computed(() => {
  const link = snap.value?.link;
  if (!link || link.mode === 'none') return '';
  const words = linkModeWords(link.mode, language.value);
  return link.mode === 'local' && link.rttMs !== null
    ? `${words} · ${Math.round(link.rttMs)} ms`
    : words;
});
watch(
  () => snap.value?.link.mode,
  (mode) => {
    if (mode && mode !== 'none')
      diagLog('pairing_link', {
        mode,
        rttMs: snap.value?.link.rttMs ?? null,
        jitterMs: snap.value?.link.jitterMs ?? null,
        directShare: snap.value?.link.directShare ?? null,
      });
  },
);
useTvRemoteKeys();
const statusText = computed(() => {
  switch (statusKind.value) {
    case 'starting':
      return snap.value?.slowStart
        ? sw('Still connecting. A server that was asleep can take up to a minute to start…')
        : sw('Connecting to the pairing server…');
    case 'waiting':
      if (showLocalHelp.value) return 'Your phone can’t open localhost';
      return state.value === 'phone_left'
        ? sw('Phone disconnected. Scan the code again to reconnect.')
        : sw('Waiting for your phone');
    case 'connected':
      return sw('Phone connected');
    case 'camera-on':
      return phoneTracks.value ? sw('Your phone is tracking your moves') : sw('Phone camera is on');
    default:
      return snap.value?.failure?.message ?? 'Pairing failed.';
  }
});

function detachProvider(): void {
  for (const u of providerUnsubs.splice(0)) u();
  provider = null;
  gotFrame.value = false;
  providerStatus.value = { state: 'idle' };
}

function attachProvider(p: RemoteVideoFrameProvider | null): void {
  detachProvider();
  if (!p) return;
  provider = p;
  providerStatus.value = p.getStatus();
  providerUnsubs.push(
    p.subscribeStatus((s) => (providerStatus.value = s)),
    p.subscribe(() => {
      gotFrame.value = true;
    }),
  );
  void nextTick(mountPreview);
}

function mountPreview(): void {
  const el = provider?.getPreviewElement();
  const container = previewHost.value;
  if (el && container && el.parentElement !== container) {
    el.className = 'preview-video';
    el.setAttribute('aria-label', 'Live preview from the phone camera');
    container.replaceChildren(el);
  }
}
watch(previewHost, mountPreview);

// Frames from a phone that has since dropped must not start the game.
watch(state, (s) => {
  if (s !== 'streaming') gotFrame.value = false;
});
watch(state, (s) => diagLog('pairing_state', { state: s }), { immediate: true });

// As soon as the phone tracks, or streams and a frame arrived, play with the phone.
watch(phoneReady, (ready) => {
  if (!ready || keepConnection) return;
  keepConnection = true;
  saveLastSource('phone');
  void router.replace(gameRoute(game.id, 'phone'));
});

function startPhone(): void {
  step.value = 'phone';
  localTest.value = false;
  const conn = ensureActiveConnection();
  connection.value = conn;
  snap.value = conn.pairing.getSnapshot();
  unsubs.push(conn.pairing.subscribe((s) => (snap.value = s)));
  unsubs.push(conn.subscribeProvider(attachProvider));
  attachProvider(conn.getProvider());
}

function stopPhone(): void {
  for (const u of unsubs.splice(0)) u();
  detachProvider();
  connection.value = null;
  snap.value = null;
  disposeActiveConnection();
}

function chooseWebcam(): void {
  saveLastSource('webcam');
  disposeActiveConnection();
  void router.push(gameRoute(game.id, 'webcam'));
}

function chooseKeyboard(): void {
  disposeActiveConnection();
  void router.push(gameRoute(game.id, 'keyboard'));
}

function back(): void {
  stopPhone();
  step.value = 'choose';
}

function retry(): void {
  connection.value?.pairing.retry();
}

function resume(): void {
  void provider?.resumePlayback();
}

const heading = ref<HTMLElement | null>(null);
const cards = ref<HTMLElement | null>(null);

function moveFocus(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const group = cards.value;
  if (!group || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
  const choices = Array.from(group.querySelectorAll<HTMLButtonElement>('button:enabled'));
  const current = choices.findIndex((button) => button === document.activeElement);
  if (
    current < 0 &&
    document.activeElement !== heading.value &&
    document.activeElement !== document.body
  )
    return;
  const step = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
  const next =
    current < 0
      ? Math.max(
          0,
          choices.findIndex((button) => button.classList.contains('preselected')),
        )
      : (current + step + choices.length) % choices.length;
  event.preventDefault();
  choices[next]?.focus();
}

onMounted(async () => {
  window.addEventListener('keydown', moveFocus);
  heading.value?.focus({ preventScroll: true }); // screen readers start here
  if (route.query['change']) {
    disposeActiveConnection();
  } else if (getActiveConnection()?.isLive()) {
    // The phone is still connected from the last game: no need to scan again.
    keepConnection = true;
    void router.replace(gameRoute(game.id, 'phone'));
    return;
  }
  if (inApp) {
    // The app has one camera and no keyboard, so there is nothing to choose: straight to the game.
    void router.replace(gameRoute(game.id, 'webcam'));
    return;
  }
  clock = setInterval(() => (nowMs.value = performance.now()), 500);
  hasWebcam.value = await detectWebcam();
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', moveFocus);
  if (clock !== null) clearInterval(clock);
  for (const u of unsubs.splice(0)) u();
  detachProvider();
  // The playground takes over the pairing; otherwise an unused room is useless.
  if (!keepConnection) disposeActiveConnection();
});
</script>

<template>
  <main v-fit-screen class="page setup menu-page" :data-step="step" data-testid="camera-setup">
    <img
      v-if="game.cover"
      class="menu-backdrop"
      :src="game.cover"
      alt=""
      fetchpriority="high"
      data-fit-ignore
    />
    <div class="menu-shade full" aria-hidden="true" data-fit-ignore></div>
    <p class="setup-game">{{ game.title }}</p>
    <h1 ref="heading" class="setup-title" tabindex="-1">
      {{ sw(step === 'choose' ? 'How do you want to play?' : 'Connect your phone') }}
    </h1>

    <template v-if="step === 'choose'">
      <p v-if="hasWebcam === null" role="status" data-testid="detecting">
        {{ sw('Looking for cameras…') }}
      </p>
      <div v-else ref="cards" class="cards" role="group" :aria-label="sw('Camera choices')">
        <template v-for="c in order" :key="c">
          <button
            v-if="c === 'webcam'"
            type="button"
            class="card"
            :class="{ preselected: preselected === 'webcam' }"
            :disabled="!hasWebcam"
            :data-selected="preselected === 'webcam'"
            data-testid="card-webcam"
            @click="chooseWebcam"
          >
            <svg class="card-icon" viewBox="0 0 64 64" aria-hidden="true">
              <rect x="8" y="10" width="48" height="34" rx="5" />
              <circle cx="32" cy="27" r="8" />
              <path d="M4 54h56" />
            </svg>
            <span class="card-title">{{
              sw(withKeyboard ? "Use this computer's camera" : "Use this device's camera")
            }}</span>
            <span v-if="!hasWebcam" class="card-note" data-testid="no-webcam">{{
              sw(
                withKeyboard
                  ? 'No camera found on this computer'
                  : 'No camera found on this device',
              )
            }}</span>
            <span v-else-if="last === 'webcam'" class="card-note">{{ sw('Used last time') }}</span>
          </button>
          <button
            v-else
            type="button"
            class="card"
            :class="{ preselected: preselected === 'phone' }"
            :data-selected="preselected === 'phone'"
            data-testid="card-phone"
            @click="startPhone"
          >
            <svg class="card-icon" viewBox="0 0 64 64" aria-hidden="true">
              <rect x="17" y="4" width="30" height="56" rx="6" />
              <circle cx="32" cy="25" r="7" />
              <path d="M28 51h8" />
            </svg>
            <span class="card-title">{{ sw('Use my phone as camera') }}</span>
            <span v-if="last === 'phone'" class="card-note">{{ sw('Used last time') }}</span>
            <span v-else-if="isLoopback" class="card-note">{{
              sw('Needs a secure address (https)')
            }}</span>
            <span v-else class="card-note">{{ sw('Scan a code, no app needed') }}</span>
          </button>
        </template>
        <button
          v-if="withKeyboard"
          type="button"
          class="card"
          data-testid="card-keyboard"
          @click="chooseKeyboard"
        >
          <svg class="card-icon" viewBox="0 0 64 64" aria-hidden="true">
            <rect x="4" y="16" width="56" height="34" rx="6" />
            <path
              d="M14 27h2M23 27h2M32 27h2M41 27h2M50 27h1M14 34h2M23 34h2M32 34h2M41 34h2M50 34h1M20 42h24"
            />
          </svg>
          <span class="card-title">{{ sw('Use the keyboard') }}</span>
          <span class="card-note">{{ sw('Try the game without a camera') }}</span>
        </button>
      </div>
      <p class="privacy">{{ sw('Camera pictures stay on your own devices') }}</p>
      <RouterLink class="small-button" to="/" data-testid="setup-home">{{
        t('menu.home')
      }}</RouterLink>
    </template>

    <template v-else>
      <section class="panel" data-testid="phone-pairing" :data-status="statusKind">
        <p class="status" :data-state="statusKind" role="status" data-testid="pair-status">
          {{ statusText }}
        </p>
        <p v-if="linkText" class="note" data-testid="pair-link">{{ linkText }}</p>

        <template v-if="showLocalHelp">
          <p class="local-help" data-testid="loopback-note">
            The address of this page works only on this computer, so a phone cannot open it. Open
            MoveNWow here with the address that other devices use (it starts with https://), then
            choose the phone again.
          </p>
          <details class="local-help">
            <summary>I do not know that address</summary>
            <p>
              The person who set up MoveNWow on this computer has it. Until then you can play with
              this computer’s own camera.
            </p>
          </details>
          <button
            v-if="hasWebcam"
            type="button"
            class="big-button alternative"
            @click="chooseWebcam"
          >
            Use this computer’s camera
          </button>
          <button
            v-else-if="withKeyboard"
            type="button"
            class="big-button alternative"
            @click="chooseKeyboard"
          >
            Play with the keyboard
          </button>
          <button
            type="button"
            class="local-test"
            data-testid="local-test"
            @click="localTest = true"
          >
            Test pairing on this computer
          </button>
        </template>

        <template v-else-if="showQr">
          <a
            v-if="cameraHostIsLoopback"
            class="local-test"
            :href="cameraUrl"
            target="_blank"
            rel="noopener noreferrer"
            >Open the test camera in a new tab</a
          >
          <p v-else class="lead">{{ sw('Scan with your phone camera') }}</p>
          <img
            v-if="qrDataUrl"
            class="qr"
            :src="qrDataUrl"
            width="320"
            height="320"
            alt="QR code to open the phone camera page"
            data-testid="qr"
          />
          <p class="url">
            {{ sw('Or open:') }} <code data-testid="camera-url">{{ cameraUrl }}</code>
          </p>
          <p v-if="secondsLeft !== null" class="note" data-testid="countdown">
            {{ sw('Code renews by itself ({n}s)', { n: secondsLeft }) }}
          </p>
          <p v-if="cameraHostIsLoopback" class="note">
            Local test only. This code works on this computer.
          </p>
          <p v-else class="note">{{ sw('It works best with both on the same Wi-Fi.') }}</p>
        </template>

        <template v-if="state === 'streaming'">
          <div ref="previewHost" class="preview" data-testid="preview"></div>
          <button
            v-if="autoplayBlocked"
            type="button"
            class="big-button"
            data-testid="resume-video"
            @click="resume"
          >
            {{ sw('Click to start video') }}
          </button>
        </template>

        <template v-if="state === 'failed'">
          <p class="note" data-testid="pair-failed">
            <template v-if="snap?.failure?.code === 'signaling_closed'">
              {{
                sw(
                  'The game server does not answer. Check the internet and Wi-Fi of this screen, then try again.',
                )
              }}
            </template>
            <template v-else-if="snap?.failure?.code === 'no_secure_address'">
              A phone camera can’t open from this page: the game server didn’t send a secure address
              for it. Try again, or ask the person who set up the game.
            </template>
            <template v-else>
              {{
                sw(
                  'Check that your phone and this computer are on the same Wi-Fi network, then try again.',
                )
              }}
            </template>
          </p>
          <button type="button" class="big-button" data-testid="retry-pairing" @click="retry">
            {{ t('menu.retry') }}
          </button>
        </template>

        <PhoneJoinAsk
          v-if="snap?.joinAsk"
          @allow="connection?.pairing.allowPhone()"
          @refuse="connection?.pairing.refusePhone()"
        />
        <button type="button" class="small-button" data-testid="pair-back" @click="back">
          {{ sw('Back') }}
        </button>
      </section>
    </template>
  </main>
</template>

<style scoped>
.setup {
  gap: 1.2rem;
}
.setup[data-step='phone'] {
  gap: 0.6rem;
  padding-block: 1rem;
}
.setup[data-step='phone'] .setup-title {
  margin: 0;
  font-size: clamp(1.8rem, 3vw, 3rem);
}
.cards {
  display: flex;
  gap: 2rem;
  flex-wrap: wrap;
  justify-content: center;
}
.card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
  width: min(max(21rem, 40vmin), 80vw);
  min-height: 15rem;
  padding: 1.5rem;
  font: inherit;
  color: var(--ink);
  text-align: center;
  background: rgb(12 10 40 / 0.72);
  border: 4px solid rgb(255 255 255 / 0.22);
  border-radius: 1.75rem;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    border-color 0.2s ease;
}
.card:not(:disabled):is(:hover, :focus-visible) {
  border-color: #fff;
  transform: translateY(-0.5rem);
}
.card.preselected {
  border-color: #ffd23f;
}
.card:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}
.card:focus-visible {
  outline: 4px solid #fff;
  outline-offset: 4px;
}
.card-icon {
  width: 5.5rem;
  fill: none;
  stroke: #ffd23f;
  stroke-width: 4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.card-title {
  font-size: max(1.5rem, 3.4vmin);
  font-weight: 800;
  line-height: 1.2;
  text-wrap: balance;
}
.card-note {
  font-size: max(1.1rem, 2.6vmin);
  opacity: 0.85;
}
.setup-game {
  margin: 0;
  font-size: clamp(1.2rem, 2vw, 1.8rem);
  font-weight: 800;
  color: #ffd23f;
}
.setup-title {
  margin: 0 0 1rem;
  font: 800 clamp(2rem, 4.2vw, 4.6rem) / 1.05 var(--display);
  letter-spacing: -0.02em;
  text-wrap: balance;
}
.setup-title:focus {
  outline: none;
}
.panel {
  padding: 1.2rem clamp(1rem, 4vw, 2.5rem);
  background: rgb(12 10 40 / 0.78);
  border-radius: 1.75rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.7rem;
  max-width: min(56rem, 100%);
}
.panel h2,
.panel p {
  margin: 0;
}
.status {
  font-size: max(1.8rem, 3.4vmin);
  font-weight: 700;
}
.status[data-state='failed'] {
  color: #ff9aa6;
}
.status[data-state='camera-on'],
.status[data-state='connected'] {
  color: #8dffb4;
}
.lead {
  font-size: max(1.5rem, 3vmin);
}
.local-help {
  max-width: 34em;
  font-size: max(1.15rem, 2.6vmin);
  line-height: 1.5;
}
.local-help summary,
.local-test {
  color: #ffd23f;
  cursor: pointer;
}
.local-help[open] p {
  margin-top: 0.5rem;
  font-size: max(1rem, 2.6vmin);
  overflow-wrap: anywhere;
}
.alternative {
  font-size: max(1.25rem, 2.6vmin);
  padding: 0.85rem 1.6rem;
  margin-block: 0.5rem;
}
.local-test {
  font: inherit;
  font-size: var(--least);
  text-decoration: underline;
  background: none;
  border: 0;
  padding: 0.35rem;
}
.qr {
  background: #fff;
  border: 0.6rem solid #fff;
  border-radius: 1rem;
  width: min(34vh, 320px);
  height: auto;
  image-rendering: pixelated;
}
.url,
.url code {
  font-size: max(0.85rem, 2.6vmin);
}
.url code {
  word-break: break-all;
}
.note {
  font-size: max(1rem, 2.6vmin);
  opacity: 0.85;
}
.preview {
  width: min(60vw, 32rem);
  aspect-ratio: 16 / 9;
  background: #000;
  border-radius: 1rem;
  overflow: hidden;
}
/* The app on a TV has 540 lines: less air instead of smaller words. */
@media (max-height: 36rem) {
  .setup {
    gap: 0.7rem;
    padding-block: 1rem;
  }
  .setup-title {
    margin: 0;
  }
  .cards {
    flex-wrap: nowrap;
    gap: 1.2rem;
  }
  .card {
    width: min(18rem, 29vw);
    min-height: 12rem;
    padding: 1.1rem;
    gap: 0.5rem;
  }
  .card-icon {
    width: 4.2rem;
  }
}
/* Phones: the three choices become short rows (upright) or sit side by side (on its side). */
@media (orientation: portrait) and (max-width: 40rem) {
  .setup {
    gap: 0.8rem;
    padding-inline: max(1rem, env(safe-area-inset-left)) max(1rem, env(safe-area-inset-right));
  }
  .setup-title {
    margin: 0;
    font-size: min(9vw, 2.4rem);
  }
  .cards {
    flex-direction: column;
    flex-wrap: nowrap;
    gap: 0.8rem;
    width: 100%;
    max-width: 26rem;
  }
  .card {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-content: center;
    justify-items: start;
    gap: 0.2rem 1rem;
    width: 100%;
    min-height: 0;
    padding: 0.9rem 1.1rem;
    text-align: left;
    border-width: 3px;
    border-radius: 1.2rem;
  }
  .card-icon {
    grid-row: span 2;
    width: 3.2rem;
  }
  .card-title {
    font-size: 1.25rem;
  }
  .card-note {
    font-size: 0.95rem;
  }
  .card:not(:disabled):is(:hover, :focus-visible) {
    transform: none;
  }
}
@media (orientation: landscape) and (max-height: 32rem) {
  .setup {
    gap: 0.6rem;
    padding-block: max(0.8rem, env(safe-area-inset-top)) max(0.8rem, env(safe-area-inset-bottom));
  }
  .setup-game {
    font-size: 1rem;
  }
  .setup-title,
  .setup[data-step='phone'] .setup-title {
    margin: 0;
    font-size: min(9vh, 2.2rem);
  }
  .cards {
    flex-wrap: nowrap;
    gap: 1rem;
  }
  .card {
    width: min(14rem, 29vw);
    min-height: 0;
    gap: 0.4rem;
    padding: 0.9rem 0.8rem;
    border-width: 3px;
    border-radius: 1.2rem;
  }
  .card-icon {
    width: 3rem;
  }
  .card-title {
    font-size: 1.1rem;
  }
  .card-note {
    font-size: 0.85rem;
  }
  .panel {
    display: grid;
    grid-auto-flow: dense;
    grid-template-columns: auto minmax(0, 1fr);
    justify-items: center;
    align-items: center;
    column-gap: 1.2rem;
    padding: 0.8rem 1.2rem;
  }
  .panel > * {
    grid-column: 2;
  }
  .panel > .qr {
    grid-column: 1;
    grid-row: 1 / span 6;
    width: min(62vh, 240px);
  }
  .status {
    font-size: 1.3rem;
  }
  .lead {
    font-size: 1.1rem;
  }
}
.preview :deep(.preview-video) {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}
</style>
