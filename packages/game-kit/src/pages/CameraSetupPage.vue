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
import { linkModeWords, pairingStatusWords } from '../transport/pairingWords';
import { useTvRemoteKeys } from '../composables/useTvRemoteKeys';
import { diagLog } from '../diag/remoteLog';
import { isNativeApp } from '../input/nativeApp';
import { useAppInfo } from '../game/registry';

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
const pairingLanguage = navigator.language.startsWith('ta') ? 'ta' : 'en';
/** Same Wi-Fi direct vs internet relay, with measured round-trip when local. */
const linkText = computed(() => {
  const link = snap.value?.link;
  if (!link || link.mode === 'none') return '';
  const words = linkModeWords(link.mode, pairingLanguage);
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
  if (statusKind.value === 'waiting' && showLocalHelp.value)
    return 'Your phone can’t open localhost';
  if (statusKind.value === 'failed')
    return snap.value?.failure?.message ?? pairingStatusWords('failed', pairingLanguage);
  return pairingStatusWords(state.value, pairingLanguage, {
    phoneTracks: phoneTracks.value,
    slowStart: snap.value?.slowStart,
  });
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
      {{ step === 'choose' ? 'How do you want to play?' : 'Connect your phone' }}
    </h1>

    <template v-if="step === 'choose'">
      <p v-if="hasWebcam === null" role="status" data-testid="detecting">Looking for cameras…</p>
      <div v-else ref="cards" class="cards" role="group" aria-label="Camera choices">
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
              withKeyboard ? "Use this computer's camera" : "Use this device's camera"
            }}</span>
            <span v-if="!hasWebcam" class="card-note" data-testid="no-webcam"
              >No camera found on this {{ withKeyboard ? 'computer' : 'device' }}</span
            >
            <span v-else-if="last === 'webcam'" class="card-note">Used last time</span>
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
            <span class="card-title">Use my phone as camera</span>
            <span v-if="last === 'phone'" class="card-note">Used last time</span>
            <span v-else-if="isLoopback" class="card-note">Phone setup requires HTTPS</span>
            <span v-else class="card-note">Scan a code, no app needed</span>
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
          <span class="card-title">Use the keyboard</span>
          <span class="card-note">Try the game without a camera</span>
        </button>
      </div>
      <p class="privacy">Camera video stays on your devices</p>
      <RouterLink class="small-button" to="/" data-testid="setup-home">Home</RouterLink>
    </template>

    <template v-else>
      <section class="panel" data-testid="phone-pairing" :data-status="statusKind">
        <p class="status" :data-state="statusKind" role="status" data-testid="pair-status">
          {{ statusText }}
        </p>
        <p v-if="linkText" class="note" data-testid="pair-link">{{ linkText }}</p>

        <template v-if="showLocalHelp">
          <p class="local-help" data-testid="loopback-note">
            Open MoveNWow on this computer using its HTTPS network address. Choose the phone again,
            then scan the code with your phone.
          </p>
          <details class="local-help">
            <summary>How to set up HTTPS</summary>
            <p>
              Connect both devices to the same Wi-Fi. Set up a trusted certificate for this
              computer’s private IP using <code>docs/phone-camera.md</code>. Run
              <code>npm run build</code> and <code>npm start</code>, then open the HTTPS address
              printed by the server.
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
          <p v-else class="lead">Scan with your phone camera</p>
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
            Or open: <code data-testid="camera-url">{{ cameraUrl }}</code>
          </p>
          <p v-if="secondsLeft !== null" class="note" data-testid="countdown">
            Code renews by itself ({{ secondsLeft }}s)
          </p>
          <p v-if="cameraHostIsLoopback" class="note">
            Local test only. This code works on this computer.
          </p>
          <p v-else class="note">Connect both devices to the same Wi-Fi for the fastest direct link.</p>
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
            Click to start video
          </button>
        </template>

        <template v-if="state === 'failed'">
          <p class="note" data-testid="pair-failed">
            <template v-if="snap?.failure?.code === 'signaling_closed'">
              Check that the game server is running and reachable, then try again.
            </template>
            <template v-else-if="snap?.failure?.code === 'no_secure_address'">
              The game server didn’t send the phone’s secure address, so the phone camera can’t open
              from this page. Check that the server is running, then try again.
            </template>
            <template v-else>
              Check that your phone and this computer are on the same Wi-Fi network, then try again.
            </template>
          </p>
          <button type="button" class="big-button" data-testid="retry-pairing" @click="retry">
            Try again
          </button>
        </template>

        <button type="button" class="small-button" data-testid="pair-back" @click="back">
          Back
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
  width: min(21rem, 80vw);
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
  border-color: var(--cyan);
  box-shadow: 0 0 28px rgba(25, 217, 255, 0.35);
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
  stroke: var(--cyan);
  stroke-width: 4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.card-title {
  font-size: 1.7rem;
  font-weight: 700;
}
.card-note {
  font-size: 1.1rem;
  opacity: 0.85;
}
.setup-game {
  margin: 0;
  font-size: clamp(1.2rem, 2vw, 1.8rem);
  font-weight: 800;
  color: var(--cyan);
}
.setup-title {
  margin: 0 0 1rem;
  font-size: clamp(2rem, 4.6vw, 4rem);
  font-weight: 900;
  line-height: 1.05;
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
  font-size: 1.8rem;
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
  font-size: 1.5rem;
}
.local-help {
  max-width: 34rem;
  font-size: 1.15rem;
  line-height: 1.5;
}
.local-help summary,
.local-test {
  color: var(--cyan);
  cursor: pointer;
}
.local-help[open] p {
  margin-top: 0.5rem;
  font-size: 1rem;
  overflow-wrap: anywhere;
}
.alternative {
  font-size: 1.25rem;
  padding: 0.85rem 1.6rem;
  margin-block: 0.5rem;
}
.local-test {
  font: inherit;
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
.url code {
  word-break: break-all;
}
.note {
  font-size: 1rem;
  opacity: 0.85;
}
.preview {
  width: min(60vw, 32rem);
  aspect-ratio: 16 / 9;
  background: #000;
  border-radius: 1rem;
  overflow: hidden;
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
