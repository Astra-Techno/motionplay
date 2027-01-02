<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from 'vue';
import { RouterLink } from 'vue-router';
import { vFitScreen } from '../composables/fitScreen';
import { CameraCapture, ScreenWakeLock } from '../transport/camera';
import { createPhonePeer } from '../transport/peer';
import {
  PHONE_TRACKING_OFF,
  createPhoneSession,
  type PhoneSnapshot,
  type PhoneTrackingInfo,
} from '../transport/session';
import { getVoice } from '../input/voice';
import { LINK_WORDS, type BothLanguages } from '../input/cameraTrouble';
import { createPhoneTracker, phoneTrackerDiagnostics } from '../input/phoneTracker';
import { SignalingClient } from '../transport/signaling';
import { diagLog, isRemoteLogOn, livePeers, rtcVideoStats } from '../diag/remoteLog';
import { linkModeWords } from '../transport/pairingWords';

const torsoColor = new URLSearchParams(location.hash.slice(1)).get('torso') === '1';
/** This phone's own secret for the game it was paired with: scanning again needs nobody's yes. */
const REJOIN_KEY = 'motionplay.phoneRejoin.v1';
const rejoinStore = {
  load(): string | null {
    try {
      return localStorage.getItem(REJOIN_KEY);
    } catch {
      return null; // storage blocked: known only while this page stays open
    }
  },
  save(secret: string): void {
    try {
      localStorage.setItem(REJOIN_KEY, secret);
    } catch {
      /* as above */
    }
  },
};
// Creating the session reads the token and strips the fragment from the address bar immediately.
const session = createPhoneSession({
  signalingFactory: () => new SignalingClient(),
  peerFactory: createPhonePeer,
  cameraFactory: () => new CameraCapture(),
  wakeLock: new ScreenWakeLock(),
  rejoinStore,
  // Tracks moves on this phone when the game asks; video is the backup.
  trackerFactory: () => createPhoneTracker(torsoColor),
});

/** Loaded only when the game wants to be spoken to. */
const PhoneTalk = defineAsyncComponent(() => import('../assistant/PhoneTalk.vue'));
const voice = shallowRef(session.getVoice());
const unsubscribeVoice = session.subscribeVoice((v) => (voice.value = v));
const mayTalk = computed(
  () => voice.value.on && state.value === 'streaming' && getVoice().canListen(),
);

const snap = shallowRef<PhoneSnapshot>(session.getSnapshot());
const video = ref<HTMLVideoElement | null>(null);
const canSwitch = ref(false);
const switching = ref(false);

const unsubscribe = session.subscribe((s) => {
  snap.value = s;
});
const tracking = shallowRef<PhoneTrackingInfo>(PHONE_TRACKING_OFF);
const unsubscribeTracking = session.subscribeTracking((t) => {
  tracking.value = t;
  diagLog('phone_tracking', { task: t.task, state: t.state, reason: t.reason, hz: t.hz });
});
/** How this phone helps the game right now (shown while connected). */
const trackingText = computed(() => {
  if (state.value !== 'streaming') return '';
  switch (tracking.value.state) {
    case 'starting':
      return 'Getting motion tracking ready on this phone…';
    case 'running':
      return 'Tracking your moves on this phone. No video is sent.';
    case 'unavailable':
      // Honest about it: this phone's pictures do leave it, for the other screen at home.
      return tracking.value.reason === 'too_slow'
        ? 'Sending video to your game screen (this phone tracks too slowly). It stays on your own devices.'
        : 'Sending video to your game screen (this phone cannot track moves). It stays on your own devices.';
    default:
      return '';
  }
});

const state = computed(() => snap.value.state);
/** What goes on at the other end, in both languages. */
const linkNote = computed<BothLanguages | null>(() =>
  snap.value.needsAllow
    ? LINK_WORDS.askAtScreen
    : snap.value.hostAway || (state.value === 'reconnecting' && errorCode.value === 'host_away')
      ? LINK_WORDS.screenAway
      : null,
);
const linkText = computed(() => {
  const link = snap.value.link;
  if (state.value !== 'streaming' || link.mode === 'none') return '';
  return linkModeWords(link.mode, navigator.language.startsWith('ta') ? 'ta' : 'en');
});
const errorCode = computed(() => snap.value.error?.code ?? null);

const statusText = computed(() => {
  switch (state.value) {
    case 'idle':
      return 'Ready. Tap Start camera to connect to the game.';
    case 'reconnecting':
      return 'Reconnecting to the game…';
    case 'no_token':
      return 'Invalid link';
    case 'connecting':
      return 'Connecting…';
    case 'joining':
      return 'Connecting to the game…';
    case 'starting_camera':
      return 'Starting camera…';
    case 'streaming':
      return 'Connected \u2014 look at your TV';
    case 'camera_paused':
      return 'Camera paused';
    case 'stopped':
      return 'Stopped';
    case 'error':
      return snap.value.error?.message ?? 'Something went wrong.';
  }
  return '';
});

const detail = computed(() => {
  if (state.value === 'no_token') {
    return 'This page needs the QR code from the game screen. Scan it again with your phone camera.';
  }
  if (state.value === 'camera_paused') {
    return 'The camera stopped while the phone was locked or busy. Tap the button to turn it back on. The game continues by itself.';
  }
  switch (errorCode.value) {
    case 'permission_denied':
      return 'Tap Start camera and allow camera access. If nothing is asked, allow the camera for this site in your browser settings.';
    case 'no_camera':
      return 'This device has no usable camera. Try another phone.';
    case 'insecure_context':
      return 'The phone does not trust this address yet, so it keeps the camera off. Scan the code again, and if the browser shows a warning, choose to go on to the page. If it still does not work, ask the person who set up the game.';
    case 'connection_failed':
      return 'Could not reach the game. Make sure the phone and the computer are on the same Wi-Fi network (not a guest network or mobile data).';
    case 'connection_lost':
      return state.value === 'reconnecting'
        ? 'Keep this page open. It reconnects by itself.'
        : 'Make sure the game is still open on the screen, then tap Retry.';
    case 'invalid_link':
    case 'expired_room':
    case 'host_left':
      return 'Scan the new QR code on the screen.';
    default:
      return '';
  }
});

/** Errors where the same link cannot work again: only a new QR code helps. */
const needsNewCode = computed(
  () =>
    errorCode.value === 'invalid_link' ||
    errorCode.value === 'expired_room' ||
    errorCode.value === 'host_left',
);
const showRetry = computed(
  () =>
    // A game that went away may be back, under a new code: this phone's own secret finds it.
    (state.value === 'error' && (!needsNewCode.value || errorCode.value === 'host_left')) ||
    state.value === 'stopped' ||
    state.value === 'reconnecting',
);
/** The camera needs a tap (permission prompt, or a browser that wants a user gesture). */
const retryLabel = computed(() =>
  errorCode.value === 'permission_denied' || state.value === 'stopped'
    ? 'Start camera'
    : state.value === 'reconnecting'
      ? 'Retry now'
      : 'Retry',
);
const showScanAgain = needsNewCode;
const active = computed(
  () =>
    state.value === 'streaming' ||
    state.value === 'starting_camera' ||
    state.value === 'joining' ||
    state.value === 'connecting' ||
    state.value === 'reconnecting' ||
    state.value === 'camera_paused',
);

watch(
  [state, video],
  async () => {
    const el = video.value;
    if (el) {
      const stream = session.getLocalStream();
      if (el.srcObject !== stream) el.srcObject = stream;
      if (stream) void el.play().catch(() => undefined);
    }
    canSwitch.value = state.value === 'streaming' ? await session.canSwitchCamera() : false;
  },
  { flush: 'post' },
);

function start(): void {
  session.start();
}
function retry(): void {
  session.retry();
}
function resumeCamera(): void {
  // Called from the tap: the user gesture lets the browser start the camera again.
  session.resumeCamera();
}
function stop(): void {
  session.stop();
}
async function switchCamera(): Promise<void> {
  if (switching.value) return;
  switching.value = true;
  try {
    await session.switchCamera();
    const el = video.value;
    if (el) el.srcObject = session.getLocalStream();
  } finally {
    switching.value = false;
  }
}

// Scan and go: pairing starts by itself. The Start button stays as the fallback (it shows when
// the state is still idle, and the retry button turns into "Start camera" if a gesture is needed).
// Opt-in remote diagnostics (server started with DIAG_LOG): state changes + one record per second.
watch(
  () => [snap.value.state, snap.value.error?.code ?? null] as const,
  ([st, err]) => diagLog('phone_state', { state: st, error: err }),
);
let diagTimer: ReturnType<typeof setInterval> | null = null;
function logPhone(): void {
  if (!isRemoteLogOn()) return;
  const stream = video.value?.srcObject;
  const track = stream instanceof MediaStream ? stream.getVideoTracks()[0] : undefined;
  const st = track?.getSettings();
  diagLog('phone', {
    state: snap.value.state,
    track: track ? track.readyState : 'none',
    width: st?.width ?? null,
    height: st?.height ?? null,
    frameRate: st?.frameRate ?? null,
    facing: st?.facingMode ?? null,
    hidden: document.hidden,
  });
  const stats = session.getTrackerStats();
  if (stats)
    diagLog('phone_tracker', { task: tracking.value.task, ...phoneTrackerDiagnostics(stats) });
  for (const pc of livePeers) void rtcVideoStats(pc).then((r) => diagLog('rtc_out', r));
}

onMounted(() => {
  session.start();
  diagTimer = setInterval(logPhone, 1000);
});

onBeforeUnmount(() => {
  if (diagTimer) clearInterval(diagTimer);
  unsubscribe();
  unsubscribeTracking();
  unsubscribeVoice();
  session.dispose();
});
</script>

<template>
  <main v-fit-screen class="page phone-layout" :data-state="state" data-testid="camera-page">
    <h1 class="title small">Phone camera</h1>

    <p class="status" role="status" aria-live="polite" data-testid="camera-status">
      {{ statusText }}
    </p>
    <p v-if="detail" class="detail" data-testid="camera-detail">{{ detail }}</p>
    <p v-if="linkNote" class="detail" role="status" data-testid="link-note">
      {{ linkNote.en }}<br /><span lang="ta">{{ linkNote.ta }}</span>
    </p>
    <p
      v-if="trackingText"
      class="hint"
      :data-tracking="tracking.state"
      data-testid="phone-tracking"
    >
      {{ trackingText }}
    </p>
    <p v-if="linkText" class="hint" data-testid="phone-link">{{ linkText }}</p>
    <p v-if="state === 'streaming'" class="hint landscape-hint">
      Tip: turn your phone sideways (landscape) and keep this page open.
    </p>

    <PhoneTalk v-if="mayTalk" :session="session" :lang="voice.lang" />

    <video
      v-show="state === 'streaming' || state === 'starting_camera' || state === 'reconnecting'"
      ref="video"
      class="preview"
      muted
      playsinline
      autoplay
      aria-label="Your camera preview"
      data-testid="local-preview"
    ></video>

    <button
      v-if="state === 'idle'"
      type="button"
      class="big-button"
      data-testid="start-camera"
      @click="start"
    >
      Start camera
    </button>
    <button
      v-if="state === 'camera_paused'"
      type="button"
      class="big-button resume-camera"
      data-testid="resume-camera"
      @click="resumeCamera"
    >
      Tap to resume camera
    </button>
    <button v-if="showRetry" type="button" class="small-button" data-testid="retry" @click="retry">
      {{ retryLabel }}
    </button>
    <button
      v-if="state === 'streaming' && canSwitch"
      type="button"
      class="small-button"
      :disabled="switching"
      data-testid="switch-camera"
      @click="switchCamera"
    >
      Switch camera
    </button>
    <button v-if="active" type="button" class="small-button" data-testid="stop" @click="stop">
      Stop
    </button>
    <p v-if="showScanAgain" class="hint">Close this page and scan the QR code again.</p>
    <RouterLink v-if="state === 'no_token'" class="small-button" to="/">Back to home</RouterLink>
  </main>
</template>

<style scoped>
.phone-layout {
  gap: 1rem;
}
.phone-layout .small-button {
  font-size: 1.2rem;
  padding: 0.8rem 1.6rem;
}
.status {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--ink);
  margin: 0;
}
.detail,
.hint {
  margin: 0;
}
.preview {
  width: 100%;
  min-height: 0;
  max-height: 50vh;
  background: #000;
  border-radius: var(--radius);
  object-fit: contain;
}
.resume-camera {
  min-height: 30vh;
  font-size: 1.75rem;
}
.landscape-hint {
  display: none;
}
/* A phone on its side: less room above and below the preview. */
@media (orientation: landscape) and (max-height: 32rem) {
  .phone-layout {
    gap: 0.5rem;
    padding-block: max(0.6rem, env(safe-area-inset-top)) max(0.6rem, env(safe-area-inset-bottom));
  }
  .phone-layout .title.small {
    font-size: 1.6rem;
  }
  .status {
    font-size: 1.2rem;
  }
  .preview {
    max-height: 45vh;
  }
}
@media (orientation: portrait) {
  .landscape-hint {
    display: block;
  }
}
</style>
