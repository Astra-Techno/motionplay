/**
 * Module-level store for the live phone pairing, so it survives navigation
 * from /pair to calibration and the game. Disposed explicitly (Pair's
 * Disconnect, or the Home page). Framework-free.
 */
import type { Unsubscribe } from '@mp/motion-core';
import type { TrackMessage, TrackProfile, TrackTask } from '../../../shared/src/index';
import { RemoteVideoFrameProvider } from '../input/frameProvider';
import { createHostPeer } from './peer';
import {
  PHONE_TRACKING_OFF,
  createHostPairing,
  type HostLinkStats,
  type HostPairing,
  type PhoneTrackingInfo,
  type TrackRoute,
} from './session';
import { SignalingClient } from './signaling';
import { TV_BUILD, isTvBrowser } from '../stage/tvPlatform';

/** Numbers about the paired phone (diagnostics, and telling troubles apart). */
export interface LinkStats extends HostLinkStats {
  /** ms since anything came from the phone, its video included; Infinity before that. */
  readonly quietMs: number;
  /** How often the phone was lost or fell silent since it was first paired. */
  readonly interruptions: number;
}

/** A phone that is silent for this long counts as interrupted (it answers every second). */
export const LINK_QUIET_MS = 1500;

export interface ActiveConnection {
  readonly pairing: HostPairing;
  /**
   * Non-null from the first remote stream until the connection is disposed;
   * started automatically. It is ONE instance for the whole connection: when
   * the phone drops and rejoins, the new stream is swapped into it, so
   * subscribers (tracking, calibration, the game) get frames again by themselves.
   */
  getProvider(): RemoteVideoFrameProvider | null;
  /** Called when the provider is created, and with null when the connection is disposed. */
  subscribeProvider(listener: (provider: RemoteVideoFrameProvider | null) => void): Unsubscribe;
  /**
   * True while the phone is usable: a remote video stream is attached, or the
   * phone is tracking on its own and sending moves (false while the phone is away).
   */
  isLive(): boolean;
  subscribeLive(listener: (live: boolean) => void): Unsubscribe;
  /** The phone's own tracking state (off, starting, running, unavailable). */
  getTracking(): PhoneTrackingInfo;
  subscribeTracking(listener: (info: PhoneTrackingInfo) => void): Unsubscribe;
  /** Tracking results the phone sends, as they arrive. `arrivalMs` is performance.now. */
  subscribeTrackFrames(
    listener: (message: TrackMessage, arrivalMs: number, via: TrackRoute) => void,
  ): Unsubscribe;
  /** Asks the phone to run this model (null: video only). The game's own pipeline calls this. */
  requestTracking(task: TrackTask | null): void;
  /** How the phone's own tracking is set up (Settings, "Camera tracking"). */
  setTrackingProfile?(profile: TrackProfile): void;
  linkStats(): LinkStats;
}

/** What a newly paired phone is asked to track. The games read the body; the Playground asks for hands. */
export const DEFAULT_PHONE_TRACK_TASK: TrackTask = 'body';

let active: ActiveConnection | null = null;
let teardown: (() => void) | null = null;
const storeListeners = new Set<(c: ActiveConnection | null) => void>();

function notify(): void {
  for (const l of [...storeListeners]) l(active);
}

/** Answer of one pairing-origin request: `failed` when the server could not be asked. */
type OriginLookup = { readonly ok: true; readonly origin: string | null } | { readonly ok: false };

async function lookupPairingOrigin(
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<OriginLookup> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchFn('/api/pairing-origin', { cache: 'no-store', signal: ctrl.signal });
    if (res.status === 404) return { ok: true, origin: null }; // a server without the lookup
    if (!res.ok) return { ok: false };
    const body = (await res.json()) as { origin?: unknown };
    if (typeof body.origin !== 'string') return { ok: true, origin: null };
    const url = new URL(body.origin);
    return { ok: true, origin: url.protocol === 'https:' ? url.origin : null };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

/** Fetches the LAN origin the phone should use; null (use location.origin) on any problem. */
export async function fetchPairingOrigin(
  fetchFn: typeof fetch = fetch,
  timeoutMs = 2000,
): Promise<string | null> {
  const r = await lookupPairingOrigin(fetchFn, timeoutMs);
  return r.ok ? r.origin : null;
}

/** Waits for each attempt to look up the phone's address (a slow TV browser or network). */
export const PAIRING_ORIGIN_TIMEOUTS_MS: readonly number[] = [2000, 4000, 8000];

/** A phone camera page needs a secure page; plain http works only on the same computer. */
export function phoneCanUseOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    if (url.protocol === 'https:') return true;
    const host = url.hostname;
    return (
      url.protocol === 'http:' &&
      (host === 'localhost' ||
        host.endsWith('.localhost') ||
        /^127\.\d+\.\d+\.\d+$/.test(host) ||
        host === '[::1]')
    );
  } catch {
    return false;
  }
}

/**
 * The origin for the QR code. Asks the server again when it does not answer. If it never does
 * and this page's own address would give the phone a page without camera access (the TV's
 * plain-HTTP address), rejects so the setup page can say so instead of showing a broken code.
 */
export async function resolvePairingOrigin(
  pageOrigin: string,
  fetchFn: typeof fetch = fetch,
  timeoutsMs: readonly number[] = PAIRING_ORIGIN_TIMEOUTS_MS,
  pauseMs = 1000,
): Promise<string | null> {
  for (const [i, timeoutMs] of timeoutsMs.entries()) {
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, pauseMs));
    const r = await lookupPairingOrigin(fetchFn, timeoutMs);
    if (r.ok && r.origin) return r.origin;
    if (r.ok) break; // the server answered but has no address for the phone: this page's own
  }
  if (phoneCanUseOrigin(pageOrigin)) return null;
  throw new Error('No secure address for the phone camera');
}

function build(): ActiveConnection {
  // On a TV (webOS/Tizen/Android TV browser, or the TV build) the phone is
  // the camera and tracks itself: landmarks/moves only, no video link.
  const onTv = TV_BUILD || isTvBrowser(navigator.userAgent);
  const pairing = createHostPairing({
    signalingFactory: () => new SignalingClient(),
    peerFactory: createHostPeer,
    resolveOrigin: () => resolvePairingOrigin(location.origin),
    trackTask: DEFAULT_PHONE_TRACK_TASK,
    movesOnly: onTv,
  });
  let provider: RemoteVideoFrameProvider | null = null;
  let providerStream: MediaStream | null = null;
  const providerListeners = new Set<(p: RemoteVideoFrameProvider | null) => void>();
  const liveListeners = new Set<(live: boolean) => void>();
  const trackingListeners = new Set<(info: PhoneTrackingInfo) => void>();
  let tracking: PhoneTrackingInfo = PHONE_TRACKING_OFF;
  let live = false;
  let pictureAt = -Infinity;
  let offPictures: (() => void) | null = null;
  let interruptions = 0;
  let silent = false;
  const quietMs = (): number =>
    Math.min(pairing.linkStats().quietMs, performance.now() - pictureAt);
  const quietTimer = setInterval(() => {
    const now = live && quietMs() > LINK_QUIET_MS && Number.isFinite(quietMs());
    if (now && !silent) interruptions++;
    silent = now;
  }, 500);
  const updateLive = (): void => {
    const next = providerStream !== null || tracking.state === 'running';
    if (next === live) return;
    live = next;
    if (!next) {
      if (!silent) interruptions++;
      silent = false;
    }
    for (const l of [...liveListeners]) l(next);
  };
  const emit = (): void => {
    for (const l of [...providerListeners]) l(provider);
  };
  const dropProvider = (): void => {
    if (!provider) return;
    offPictures?.();
    offPictures = null;
    provider.stop();
    provider = null;
    providerStream = null;
    emit();
  };
  const unsub = pairing.subscribe((snap) => {
    const linked = snap.state === 'streaming' || snap.state === 'negotiating';
    const nextTracking = linked ? snap.phoneTracking : PHONE_TRACKING_OFF;
    if (
      nextTracking.state !== tracking.state ||
      nextTracking.task !== tracking.task ||
      nextTracking.reason !== tracking.reason ||
      nextTracking.hz !== tracking.hz
    ) {
      tracking = nextTracking;
      for (const l of [...trackingListeners]) l(tracking);
    }
    const stream = linked ? snap.remoteStream : null;
    if (stream === providerStream) {
      updateLive();
      return;
    }
    providerStream = stream;
    if (provider) {
      // Same provider, new (or no) stream: tracking, calibration and the game stay subscribed.
      provider.setStream(stream);
    } else if (stream) {
      provider = new RemoteVideoFrameProvider(stream);
      offPictures = provider.subscribe(() => (pictureAt = performance.now()));
      emit();
      provider.start().catch(() => undefined); // status carries the error
    }
    updateLive();
  });
  // A page that is closed will not come back for its room: the phone should know at once.
  const onLeave = (e: PageTransitionEvent): void => {
    if (!e.persisted) pairing.dispose();
  };
  window.addEventListener('pagehide', onLeave);
  teardown = () => {
    window.removeEventListener('pagehide', onLeave);
    clearInterval(quietTimer);
    unsub();
    dropProvider();
    liveListeners.clear();
    trackingListeners.clear();
    pairing.dispose();
  };
  return {
    pairing,
    getProvider: () => provider,
    isLive: () => live,
    getTracking: () => tracking,
    subscribeTracking(listener) {
      trackingListeners.add(listener);
      return () => {
        trackingListeners.delete(listener);
      };
    },
    subscribeTrackFrames(listener) {
      return pairing.subscribeTrack((message, via) => listener(message, performance.now(), via));
    },
    requestTracking: (task) => pairing.requestTracking(task),
    setTrackingProfile: (profile) => pairing.setTrackingProfile(profile),
    linkStats: () => ({ ...pairing.linkStats(), quietMs: quietMs(), interruptions }),
    subscribeLive(listener) {
      liveListeners.add(listener);
      return () => {
        liveListeners.delete(listener);
      };
    },
    subscribeProvider(listener) {
      providerListeners.add(listener);
      return () => {
        providerListeners.delete(listener);
      };
    },
  };
}

export function getActiveConnection(): ActiveConnection | null {
  return active;
}

/** Returns the existing pairing if it is still usable, otherwise disposes it and starts a new one. */
export function ensureActiveConnection(): ActiveConnection {
  if (active) {
    const state = active.pairing.getSnapshot().state;
    if (state !== 'closed') return active;
  }
  disposeActiveConnection();
  active = build();
  active.pairing.start();
  notify();
  return active;
}

/** Idempotent. Stops the provider, closes the peer and the signaling socket. */
export function disposeActiveConnection(): void {
  if (!active) return;
  const t = teardown;
  active = null;
  teardown = null;
  t?.();
  notify();
}

export function subscribeActiveConnection(
  listener: (c: ActiveConnection | null) => void,
): Unsubscribe {
  storeListeners.add(listener);
  return () => {
    storeListeners.delete(listener);
  };
}
