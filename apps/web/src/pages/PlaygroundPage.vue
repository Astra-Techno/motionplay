<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { createStage, currentGraphics, type Stage } from '@mp/game-kit/internal/stage/index';
import { createPlaygroundScene, type PlaygroundScene } from '../playground/playgroundScene';
import {
  createCameraTracking,
  parseTrackers,
  WebcamTrackingError,
  type WebcamTracking,
} from '@mp/game-kit/internal/input/webcamTracking';
import {
  NoPhoneConnectionError,
  type FrameSourceChoice,
} from '@mp/game-kit/internal/input/createFrameProvider';
import { parseSourceQuery } from '@mp/game-kit/internal/input/cameraSource';
import { useQrDataUrl } from '@mp/game-kit/internal/composables/useQrDataUrl';
import {
  disposeActiveConnection,
  getActiveConnection,
} from '@mp/game-kit/internal/transport/activeConnection';
import { createMockStore, type MockStore } from '@mp/game-kit/internal/input/mockHands';
import type { HandsSnapshot } from '@mp/game-kit/internal/input/handInput';
import {
  buildDiagnostics,
  trackerRateForQuality,
  type DiagnosticsView,
} from '@mp/game-kit/internal/input/diagnostics';
import {
  createReachSession,
  mockObservationSource,
  observationFromFrame,
  type ReachSession,
} from '@mp/game-kit/internal/input/reachSession';
import { clearReach, reachProfileFrom, saveReach } from '@mp/game-kit/internal/input/reachProfile';
import { parseDelegateMode, type ReachView } from '@mp/motion-core';
import {
  diagLog,
  isRemoteLogOn,
  livePeers,
  rtcVideoStats,
} from '@mp/game-kit/internal/diag/remoteLog';

type PageState = 'loading' | 'needs-camera' | 'running' | 'error';

const route = useRoute();
const router = useRouter();
/** `?mock=1` scripts hands (no camera); otherwise `?source=webcam|phone` from the camera picker. */
const asked = parseSourceQuery(route.query['source']);
const source: FrameSourceChoice | null =
  route.query['mock'] === '1' ? 'mock' : asked === 'keyboard' ? null : asked;
const canvas = ref<HTMLCanvasElement | null>(null);
const state = ref<PageState>('loading');
const errorText = ref('');
const handsMissing = ref(false);
/** Phone source: false while the phone is away (the scene keeps running without hands). */
const phoneLive = ref(true);
const phoneDown = computed(() => source === 'phone' && !phoneLive.value);
/** Room link shown as a QR while the phone is away, so it can be scanned again. */
const reconnectUrl = ref<string | null>(null);
const reconnectQr = useQrDataUrl(() => (phoneDown.value ? reconnectUrl.value : null), 240);
const hud = ref({ engine: '-', fps: 0, trackingHz: 0, inferenceMs: 0, tier: '-', backend: '-' });

// Opt-in remote diagnostics (server started with DIAG_LOG): one record per second plus state changes.
let lastDiagLogAt = 0;
watch([state, phoneLive, handsMissing], ([st, live, missing]) => {
  diagLog('playground_state', {
    state: st,
    phoneLive: live,
    handsMissing: missing,
    error: errorText.value,
  });
});
function handLog(h: HandsSnapshot['left']): Record<string, unknown> {
  return {
    present: h.present,
    tracking: h.tracking,
    x: h.aim ? Math.round(h.aim.x) : null,
    y: h.aim ? Math.round(h.aim.y) : null,
    px: h.predicted ? Math.round(h.predicted.x) : null,
    py: h.predicted ? Math.round(h.predicted.y) : null,
    shape: h.shape,
    gesture: h.gesture,
  };
}
function logDiagnostics(snap: HandsSnapshot): void {
  const now = performance.now();
  if (!isRemoteLogOn() || now - lastDiagLogAt < 1000) return;
  lastDiagLogAt = now;
  diagLog('playground', { source, state: state.value, ...(diag.value ?? {}) });
  diagLog('hands', { left: handLog(snap.left), right: handLog(snap.right) });
  for (const pc of livePeers) {
    void rtcVideoStats(pc).then((s) => diagLog('rtc_in', s));
  }
}
/** Diagnostics panel (press D or the "i" button); visible by default while we tune on real devices. */
const showDiag = ref(true);
const diag = ref<DiagnosticsView | null>(null);
/** Hidden-but-rendered home for the camera video so Chrome keeps delivering frames. */
const cameraSink = ref<HTMLElement | null>(null);

/** "Fit to my reach" state. */
const reachView = ref<ReachView | null>(null);
const reachSaved = ref(false);
let reachSession: ReachSession | null = null;
let reachOff: (() => void) | null = null;
const reachOpen = computed(() => reachView.value !== null);
const reachGetReady = computed(
  () => reachView.value?.phase === 'get_ready_high' || reachView.value?.phase === 'get_ready_low',
);
const reachCapturing = computed(
  () => reachView.value?.phase === 'high' || reachView.value?.phase === 'low',
);
/** Up (pose 1) or down (pose 2) arrows shown during get-ready and capture. */
const reachArrows = computed(() => {
  const p = reachView.value?.phase;
  if (p === 'get_ready_high' || p === 'high') return '\u2196 \u2191 \u2197';
  if (p === 'get_ready_low' || p === 'low') return '\u2199 \u2193 \u2198';
  return '';
});
const reachStep = computed(() => {
  switch (reachView.value?.phase) {
    case 'get_ready_high':
      return 'Reach both hands UP and OUT, like a big star';
    case 'high':
      return 'Hold it! Hands UP and OUT';
    case 'get_ready_low':
      return 'Now both hands DOWN and OUT';
    case 'low':
      return 'Hold it! Hands DOWN and OUT';
    case 'done':
      return 'All set! The orbs now fit your reach.';
    case 'failed':
      return "That didn't work this time.";
    default:
      return '';
  }
});
const reachTip = computed(() => {
  const v = reachView.value;
  if (v?.phase === 'failed') {
    return v.reason === 'hands_not_seen'
      ? 'Step back so both hands are in view'
      : 'Stretch further \u2013 hands higher, then lower';
  }
  if (reachCapturing.value) {
    return v?.bothSeen ? 'Hold still for a moment.' : 'Keep both hands in view.';
  }
  return '';
});

let stage: Stage | null = null;
let scene: PlaygroundScene | null = null;
let webcam: WebcamTracking | null = null;
let mock: MockStore | null = null;
let hudTimer: ReturnType<typeof setInterval> | null = null;
let removeHook: (() => void) | null = null;
let disposed = false;
let lastSeenHands = 0;

/** Frame state of the phone video ('live' only while frames really arrive). */
const phoneVideo = ref('');
let phoneUnsubs: (() => void)[] = [];

const EMPTY: HandsSnapshot = createMockStore().get();

function errorMessage(err: unknown): string {
  if (err instanceof WebcamTrackingError) {
    switch (err.code) {
      case 'permission_denied':
        return 'The camera is blocked. Allow camera access in your browser, then press Try again.';
      case 'no_camera':
        return 'No camera found. Plug in a webcam, then press Try again.';
      case 'insecure_context':
        return 'The camera needs a secure (HTTPS) page.';
      case 'connection_failed':
        return 'The phone camera video did not arrive. Check that the phone and this computer are on the same Wi-Fi, then press Try again.';
      case 'model_load_failed':
        return 'The hand-tracking model could not be loaded. Check your connection and try again.';
      default:
        return 'Hand tracking could not start. Please try again.';
    }
  }
  return 'Something went wrong. Please try again.';
}

/** The phone pairing outlives the page-level tracking: drop it when the playground closes. */
function watchPhone(): boolean {
  const conn = getActiveConnection();
  if (!conn) return false;
  phoneLive.value = conn.isLive();
  const watchVideo = (p: ReturnType<typeof conn.getProvider>): void => {
    phoneVideo.value = p?.getStatus().state ?? '';
    if (p) phoneUnsubs.push(p.subscribeStatus((st) => (phoneVideo.value = st.state)));
  };
  watchVideo(conn.getProvider());
  const applyPairing = (snap: ReturnType<typeof conn.pairing.getSnapshot>): void => {
    reconnectUrl.value =
      snap.state === 'waiting_for_phone' || snap.state === 'phone_left' ? snap.cameraUrl : null;
  };
  applyPairing(conn.pairing.getSnapshot());
  phoneUnsubs.push(
    conn.pairing.subscribe(applyPairing),
    // Same provider across a reconnect: tracking resumes by itself when frames return.
    conn.subscribeLive((live) => (phoneLive.value = live)),
  );
  return true;
}

async function startCamera(): Promise<void> {
  if (source !== 'webcam' && source !== 'phone') return;
  webcam?.stop();
  let w: WebcamTracking;
  try {
    const trackers = parseTrackers(route.query['trackers']);
    w = createCameraTracking(source, {
      delegate: parseDelegateMode(route.query['delegate']),
      ...(trackers ? { trackers } : {}),
    });
  } catch (err) {
    if (err instanceof NoPhoneConnectionError) {
      void router.replace(`${'/play/setup'}`);
      return;
    }
    errorText.value = errorMessage(err);
    state.value = 'error';
    return;
  }
  if (source === 'phone' && phoneUnsubs.length === 0) watchPhone();
  webcam = w;
  state.value = 'needs-camera';
  try {
    await w.start();
    if (disposed) return;
    attachVideo(w);
    state.value = 'running';
    lastSeenHands = performance.now();
  } catch (err) {
    if (disposed || webcam !== w) return;
    errorText.value = errorMessage(err);
    state.value = 'error';
  }
}

const MOCK_SOURCE_ID = 'mock:playground';

function startReach(): void {
  stopReach();
  const mockMode = mock !== null;
  const w = webcam;
  if (!mockMode && !w) return;
  reachSaved.value = false;
  const session = createReachSession({
    mirror: w ? w.getMirror() : true,
    source: mockMode
      ? mockObservationSource(() => mock?.get() ?? EMPTY)
      : (listener) => w!.onFrame((f) => listener(observationFromFrame(f, performance.now()))),
    onResult(result) {
      diagLog('reach', { event: 'result', result: JSON.stringify(result) });
      reachSaved.value = true;
      if (w) w.applyReach(result);
      else saveReach(reachProfileFrom(MOCK_SOURCE_ID, 16 / 9, true, result));
      reachFitted.value = true;
    },
  });
  reachSession = session;
  diagLog('reach', { event: 'start' });
  reachOff = session.subscribe((v) => {
    if (reachView.value?.phase !== v.phase || reachView.value?.countdown !== v.countdown) {
      diagLog('reach', {
        event: reachView.value?.phase !== v.phase ? 'phase' : 'countdown',
        ...v,
      });
    }
    reachView.value = v;
  });
  session.start();
}

const reachFitted = ref(false);

function stopReach(): void {
  reachSession?.cancel();
  reachOff?.();
  reachSession = null;
  reachOff = null;
  reachView.value = null;
}

function resetReach(): void {
  stopReach();
  if (webcam) webcam.resetReach();
  else clearReach(MOCK_SOURCE_ID);
  reachFitted.value = false;
  reachSaved.value = false;
}

function onKey(e: KeyboardEvent): void {
  if (e.key === 'd' || e.key === 'D') {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    showDiag.value = !showDiag.value;
  }
}

/**
 * Keep the camera <video> in the document (1x1 px, almost transparent, not display:none) so the
 * browser keeps decoding and delivering frames after the setup page's preview is gone.
 */
function attachVideo(w: WebcamTracking): void {
  const video = w.getVideoElement();
  const sink = cameraSink.value;
  if (!video || !sink || video.parentElement === sink) return;
  video.setAttribute('aria-hidden', 'true');
  video.muted = true;
  video.playsInline = true;
  sink.replaceChildren(video);
  if (video.paused) void video.play().catch(() => undefined);
}

function currentHands(): HandsSnapshot {
  if (mock) return mock.get();
  return webcam && state.value === 'running' ? webcam.getSnapshot() : EMPTY;
}

function updateHud(): void {
  if (!stage) return;
  const snap = currentHands();
  const hz = snap.stats.trackingHz;
  const camera = !!webcam && state.value === 'running';
  // A stalled or unknown tracker is not a render problem: do not let it lower the quality.
  stage.setTrackingHz(trackerRateForQuality(snap, camera));
  diag.value = buildDiagnostics({
    snap,
    engine: stage.engineKind,
    fps: stage.getFps(),
    quality: stage.getQualityInfo(),
    camera,
  });
  hud.value = {
    engine: stage.engineKind,
    fps: Math.round(stage.getFps()),
    trackingHz: Math.round(hz),
    inferenceMs: Math.round(snap.stats.inferenceMs),
    backend: snap.stats.backend ?? '-',
    tier: stage.getTier(),
  };
  logDiagnostics(snap);
  const now = performance.now();
  if (snap.left.present || snap.right.present) lastSeenHands = now;
  handsMissing.value = state.value === 'running' && !phoneDown.value && now - lastSeenHands > 1200;
}

onMounted(async () => {
  const el = canvas.value;
  if (!el) return;
  if (source === null) {
    // Entered without choosing a camera: pick one first.
    void router.replace('/play/setup');
    return;
  }
  const q = route.query;
  const useMock = source === 'mock';
  try {
    const graphics = currentGraphics(q['graphics']);
    const s = await createStage(el, {
      initialTier: graphics.initialTier,
      lockTier: graphics.locked,
      antialias: graphics.antialias,
      forceWebGL: q['renderer'] === 'webgl',
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    if (disposed) {
      s.dispose();
      return;
    }
    stage = s;
    s.setLoading(true); // physics/asset loading must not count for the quality controller
    if (useMock) mock = createMockStore();
    scene = await createPlaygroundScene(s, currentHands);
    if (disposed) return;
    s.setLoading(false);
  } catch (err) {
    console.error('[playground] stage failed', err);
    errorText.value = 'Your browser could not start the 3D view.';
    state.value = 'error';
    return;
  }
  hudTimer = setInterval(updateHud, 250);
  window.addEventListener('keydown', onKey);
  if (import.meta.env.DEV && q['e2e'] === '1') {
    const st = stage;
    const sc = scene;
    const m = mock;
    void import('../dev/e2eHook').then(({ installE2EHook }) => {
      if (disposed || !st || !sc) return;
      removeHook = installE2EHook({
        engineKind: st.engineKind,
        getTier: () => st.getTier(),
        getFrames: () => st.getFrames(),
        getState: () => state.value,
        getOrbs: () => sc.getOrbs(),
        hasPhysics: () => sc.hasPhysics(),
        setMockHands: m ? (h) => m.set(h) : null,
        getDiagnostics: () => diag.value,
        getReach: () => ({
          phase: reachView.value?.phase ?? 'idle',
          progress: reachView.value?.progress ?? 0,
          fitted: reachFitted.value,
        }),
      });
    });
  }
  if (useMock) {
    state.value = 'running';
    lastSeenHands = performance.now();
  } else {
    await startCamera();
  }
});

onBeforeUnmount(() => {
  disposed = true;
  window.removeEventListener('keydown', onKey);
  stopReach();
  if (hudTimer) clearInterval(hudTimer);
  removeHook?.();
  for (const u of phoneUnsubs.splice(0)) u();
  webcam?.stop();
  // This page owns the phone pairing once the game started with it.
  if (source === 'phone') disposeActiveConnection();
  scene?.dispose();
  stage?.dispose();
  stage = null;
});
</script>

<template>
  <main
    class="playground"
    data-testid="playground"
    :data-source="source ?? 'none'"
    :data-phone="source === 'phone' ? (phoneLive ? 'live' : 'down') : undefined"
    :data-phone-video="source === 'phone' ? phoneVideo : undefined"
  >
    <canvas
      ref="canvas"
      class="stage-canvas"
      data-testid="stage-canvas"
      aria-label="Hand playground"
    ></canvas>
    <div class="hud">
      <RouterLink class="small-button" to="/" data-testid="back-button">Home</RouterLink>
      <RouterLink
        v-if="source !== 'mock'"
        class="small-button"
        to="/play/setup"
        data-testid="change-camera"
        >Change camera</RouterLink
      >
      <p class="hud-stats" data-testid="hud" aria-live="off">
        <span data-testid="hud-engine">{{ hud.engine }}</span> ·
        <span data-testid="hud-fps">{{ hud.fps }}</span> fps · track
        <span data-testid="hud-tracking">{{ hud.trackingHz }}</span> Hz ·
        <span data-testid="hud-inference">{{ hud.inferenceMs }}</span> ms ({{ hud.backend }}) ·
        quality
        <span data-testid="hud-tier">{{ hud.tier }}</span>
        <button
          class="info-button"
          type="button"
          data-testid="hud-toggle"
          :aria-pressed="showDiag"
          title="Diagnostics (D)"
          @click="showDiag = !showDiag"
        >
          i
        </button>
      </p>
      <dl v-if="showDiag && diag" class="hud-details" data-testid="hud-details">
        <dt>camera</dt>
        <dd>
          <span data-testid="diag-camera-hz">{{ diag.cameraHz }}</span> frames/s ·
          <span data-testid="diag-video">{{ diag.videoWidth }}x{{ diag.videoHeight }}</span>
          <span data-testid="diag-orientation">{{ diag.orientation }}</span> ·
          <span data-testid="diag-delivery">{{ diag.delivery }}</span>
        </dd>
        <dt>tracker</dt>
        <dd>
          <span data-testid="diag-processed-hz">{{ diag.processedHz }}</span> processed/s ·
          <span data-testid="diag-backend">{{ diag.backend }}</span>
          <span data-testid="diag-delegate">{{ diag.delegate }}</span>
          <span data-testid="diag-delegate-choice">{{ diag.delegateChoice }}</span>
          · <span data-testid="diag-trackers">{{ diag.trackers }}</span> tracker(s)
          <span v-if="diag.stalled" class="warn" data-testid="diag-stalled">STALLED</span>
          <span v-if="diag.paused" class="warn">paused</span>
        </dd>
        <dt>dropped</dt>
        <dd>
          <span data-testid="diag-dropped">{{ diag.dropped }}</span> ({{ diag.dropReasons }})
        </dd>
        <dt>timeouts</dt>
        <dd>
          <span data-testid="diag-timeouts">{{ diag.detectTimeouts }}</span> · restarts
          <span data-testid="diag-restarts">{{ diag.restarts }}</span>
        </dd>
        <dt>hands</dt>
        <dd>
          <span data-testid="diag-hands">{{ diag.hands }}</span> · map
          <span data-testid="diag-mapping">{{ diag.mapping }}</span>
        </dd>
        <dt>quality</dt>
        <dd>
          <span data-testid="diag-tier">{{ diag.tier }}</span> ·
          <span data-testid="diag-tier-reason">{{ diag.tierReason }}</span>
        </dd>
      </dl>
      <div class="reach-buttons">
        <button
          class="small-button"
          type="button"
          data-testid="reach-button"
          :disabled="state !== 'running'"
          @click="startReach"
        >
          Fit to my reach
        </button>
        <button class="small-button" type="button" data-testid="reach-reset" @click="resetReach">
          Reset
        </button>
      </div>
    </div>
    <section
      v-if="reachOpen && reachView"
      class="reach-panel"
      data-testid="reach-panel"
      :data-phase="reachView.phase"
      role="status"
    >
      <p v-if="reachGetReady" class="reach-countdown" data-testid="reach-countdown">
        {{ reachView.countdown }}
      </p>
      <p v-if="reachArrows" class="reach-arrows" aria-hidden="true" data-testid="reach-arrows">
        {{ reachArrows }}
      </p>
      <p class="reach-step" data-testid="reach-step">{{ reachStep }}</p>
      <progress
        v-if="reachCapturing"
        max="1"
        :value="reachView.progress"
        data-testid="reach-progress"
      ></progress>
      <p v-if="reachTip" class="reach-hint" data-testid="reach-tip">{{ reachTip }}</p>
      <div class="reach-actions">
        <button
          v-if="reachView.phase === 'failed'"
          class="small-button"
          data-testid="reach-retry"
          @click="startReach"
        >
          Try again
        </button>
        <button class="small-button" data-testid="reach-close" @click="stopReach">
          {{ reachView.phase === 'done' ? 'Done' : 'Cancel' }}
        </button>
      </div>
    </section>
    <div ref="cameraSink" class="camera-sink" aria-hidden="true"></div>
    <section v-if="phoneDown" class="rescan" data-testid="phone-down" role="status">
      <p>Phone disconnected &mdash; reconnecting…</p>
      <img
        v-if="reconnectQr"
        :src="reconnectQr"
        width="240"
        height="240"
        alt="QR code to reconnect the phone camera"
        data-testid="reconnect-qr"
      />
      <p class="rescan-note">Keep the camera page open on the phone, or scan this code again.</p>
    </section>
    <p
      v-if="state === 'loading' || state === 'needs-camera'"
      class="banner"
      data-testid="status-allow"
      role="status"
    >
      {{ source === 'phone' ? 'Starting the phone camera…' : 'Allow the camera to play' }}
    </p>
    <p v-else-if="state === 'error'" class="banner error" data-testid="status-error" role="alert">
      {{ errorText }}
      <button class="small-button" data-testid="retry-button" @click="startCamera">
        Try again
      </button>
    </p>
    <p v-else-if="handsMissing" class="banner" data-testid="status-no-hands" role="status">
      Can't see your hands — step back into view
    </p>
  </main>
</template>
