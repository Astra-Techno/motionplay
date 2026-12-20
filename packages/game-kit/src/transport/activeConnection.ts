/**
 * Module-level store for the live phone pairing, so it survives navigation
 * from /pair to calibration and the game. Disposed explicitly (Pair's
 * Disconnect, or the Home page). Framework-free.
 */
import type { Unsubscribe } from '@mp/motion-core';
import type { TrackMessage, TrackTask } from '../../../shared/src/index';
import { RemoteVideoFrameProvider } from '../input/frameProvider';
import { createHostPeer } from './peer';
import {
  PHONE_TRACKING_OFF,
  createHostPairing,
  type HostPairing,
  type PhoneTrackingInfo,
  type TrackRoute,
} from './session';
import { SignalingClient } from './signaling';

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
}

/** What a newly paired phone is asked to track. The games read the body; the Playground asks for hands. */
export const DEFAULT_PHONE_TRACK_TASK: TrackTask = 'body';

let active: ActiveConnection | null = null;
let teardown: (() => void) | null = null;
const storeListeners = new Set<(c: ActiveConnection | null) => void>();

function notify(): void {
  for (const l of [...storeListeners]) l(active);
}

/** Fetches the LAN origin the phone should use; null (use location.origin) on any problem. */
export async function fetchPairingOrigin(
  fetchFn: typeof fetch = fetch,
  timeoutMs = 2000,
): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchFn('/api/pairing-origin', { cache: 'no-store', signal: ctrl.signal });
    if (!res.ok) return null;
    const body = (await res.json()) as { origin?: unknown };
    if (typeof body.origin !== 'string') return null;
    const url = new URL(body.origin);
    return url.protocol === 'https:' ? url.origin : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function build(): ActiveConnection {
  const pairing = createHostPairing({
    signalingFactory: () => new SignalingClient(),
    peerFactory: createHostPeer,
    resolveOrigin: () => fetchPairingOrigin(),
    trackTask: DEFAULT_PHONE_TRACK_TASK,
  });
  let provider: RemoteVideoFrameProvider | null = null;
  let providerStream: MediaStream | null = null;
  const providerListeners = new Set<(p: RemoteVideoFrameProvider | null) => void>();
  const liveListeners = new Set<(live: boolean) => void>();
  const trackingListeners = new Set<(info: PhoneTrackingInfo) => void>();
  let tracking: PhoneTrackingInfo = PHONE_TRACKING_OFF;
  let live = false;
  const updateLive = (): void => {
    const next = providerStream !== null || tracking.state === 'running';
    if (next === live) return;
    live = next;
    for (const l of [...liveListeners]) l(next);
  };
  const emit = (): void => {
    for (const l of [...providerListeners]) l(provider);
  };
  const dropProvider = (): void => {
    if (!provider) return;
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
      emit();
      provider.start().catch(() => undefined); // status carries the error
    }
    updateLive();
  });
  teardown = () => {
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
