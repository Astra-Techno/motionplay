/**
 * Framework-free pairing orchestration (testable with fakes).
 *
 * Host (desktop): connecting -> waiting_for_phone -> negotiating -> streaming,
 * plus phone_left / failed / closed. Holding the room token (QR / URL fragment
 * only) is the authorization, so join requests are approved at once and a phone
 * that dropped can rejoin the same room without anyone touching the desktop.
 * Expired rooms and lost signaling sockets are renewed automatically. On a TV
 * (`movesOnly`) no video link is ever opened: the phone must track itself and
 * send landmarks/moves only over a data-only peer when both share one Wi-Fi
 * (local-first), falling back to the server relay and retrying local in the
 * background. Waking from sleep (or the network coming
 * back) retries at once instead of waiting out a backoff the sleep froze.
 * Phone: idle -> connecting -> joining -> starting_camera -> streaming, plus
 * reconnecting (automatic retry with capped backoff) / camera_paused (the
 * camera stopped, e.g. after a screen lock, and needs one tap) / no_token /
 * stopped / error(code).
 *
 * Nothing here resumes gameplay (the game page does, see games/energy-defender/autoPlay.ts).
 * Never logs tokens, SDP or ICE.
 */
import {
  DEFAULT_ROOM_TTL_SECONDS,
  TRACK_MAX_HZ,
  buildCameraUrl,
  encodeMessage,
  encodeTrack,
  extractTokenFromFragment,
  parseTrackMessage,
  type ErrorCode,
  type ServerMessage,
  type TrackMessage,
  type TrackTask,
  type TrackUnavailableReason,
} from '../../../shared/src/index';
import type { TrackingStats, Unsubscribe } from '@mp/motion-core';
import { CameraError, type CameraController, type WakeLockController } from './camera';
import type {
  HostPeerFactory,
  HostPeerHandle,
  PeerEvents,
  PhonePeerFactory,
  PhonePeerHandle,
} from './peer';
import type { SignalingChannel } from './signaling';
import {
  LINK_NONE,
  LinkStatsTracker,
  encodeLinkPing,
  encodeLinkPong,
  parseLinkPing,
  type LinkStats,
} from './localLink';
import type { PhoneTracker, PhoneTrackResult } from '../input/phoneTracker';

// ===========================================================================
// Retry policy (shared by both sides)
// ===========================================================================

/** Delay before retry n (0-based): 1, 2, 4, 8, 8, ... seconds. */
export const RETRY_BACKOFF_MS: readonly number[] = [1000, 2000, 4000, 8000];
/** Automatic retries stop once this long has passed since the first failure. */
export const RETRY_BUDGET_MS = 120_000;
/**
 * One socket that has not produced a room by then is dropped and opened again. The setup page
 * also says the server may be starting once the first room takes this long.
 */
export const HOST_ROOM_TIMEOUT_MS = 8000;
/**
 * Total wait for the first room, including retries. A hosted server that was asleep can take
 * tens of seconds to start, so this is longer than one socket's limit.
 */
export const HOST_SETUP_BUDGET_MS = 60_000;
/** Host: fresh offers after an ICE failure while the phone is still in the room. */
export const HOST_RENEGOTIATE_MAX = 3;
/** Phone: a socket that has not produced `joined` by then is treated as lost. */
export const PHONE_LINK_TIMEOUT_MS = 15_000;
/**
 * Phone: a camera track that is still muted this long after the page is back in
 * the foreground (iOS after a screen lock or a call) is replaced by a new capture.
 */
export const CAMERA_UNMUTE_WAIT_MS = 1500;
/** Phone: automatic restarts in a row that did not give a usable track, before asking for a tap. */
export const CAMERA_AUTO_RESTART_MAX = 2;

export function retryDelayMs(attempt: number): number {
  const i = Math.min(Math.max(0, attempt), RETRY_BACKOFF_MS.length - 1);
  return RETRY_BACKOFF_MS[i] as number;
}

// ===========================================================================
// Host
// ===========================================================================

export type HostPairingState =
  | 'connecting'
  | 'waiting_for_phone'
  | 'negotiating'
  | 'streaming'
  | 'phone_left'
  | 'failed'
  | 'closed';

export type HostFailureCode =
  | 'connection_failed'
  | 'signaling_closed'
  | 'server_error'
  /** The page is not secure and the phone's secure address could not be looked up. */
  | 'no_secure_address'
  /** Moves-only (TV) and the phone cannot track itself, so there is no video to fall back to. */
  | 'tracking_unavailable';

/**
 * Tracking on the phone itself (it sends landmarks instead of video). `off` until a page
 * asks for it and a phone is paired; `unavailable` means the video is used instead.
 */
export interface PhoneTrackingInfo {
  readonly task: TrackTask | null;
  readonly state: 'off' | 'starting' | 'running' | 'unavailable';
  readonly reason: TrackUnavailableReason | null;
  /** Results per second the phone reported. */
  readonly hz: number;
}

/** How a `track` message reached the game: straight from the phone, or through the server. */
export type TrackRoute = 'direct' | 'server';

export const PHONE_TRACKING_OFF: PhoneTrackingInfo = {
  task: null,
  state: 'off',
  reason: null,
  hz: 0,
};

export interface HostPairingSnapshot {
  readonly state: HostPairingState;
  /** QR payload; set once the room exists (and kept while the room is valid). */
  readonly cameraUrl: string | null;
  /** Room expiry on the `now()` clock (performance.now); null when paired or no room. */
  readonly expiresAtMs: number | null;
  readonly ttlSeconds: number;
  readonly remoteStream: MediaStream | null;
  readonly failure: { readonly code: HostFailureCode; readonly message: string } | null;
  /** Why the phone left (server reason), in phone_left. */
  readonly leftReason: string | null;
  /** The phone's own tracking. While it runs, `streaming` needs no video. */
  readonly phoneTracking: PhoneTrackingInfo;
  /** Local (same Wi-Fi direct) vs internet relay, with measured RTT/jitter. */
  readonly link: LinkStats;
  /** The first room is taking longer than one socket's limit (the server may be starting). */
  readonly slowStart: boolean;
}

/** Something that fires when the device/network comes back (online, wake). */
export interface WakeLike {
  subscribe(listener: () => void): Unsubscribe;
}

/** Page visibility, injectable for tests. */
export interface VisibilityLike {
  isVisible(): boolean;
  /** Fires on every change. */
  subscribe(listener: () => void): Unsubscribe;
}

/** Something that fires when the device/network comes back (online, wake). */
export interface WakeLike {
  subscribe(listener: () => void): Unsubscribe;
}

export interface HostPairingDeps {
  signalingFactory: () => SignalingChannel;
  peerFactory: HostPeerFactory;
  /** Defaults to window.location.origin. */
  origin?: string;
  /**
   * Optional async override of the origin encoded in the QR (e.g. the LAN
   * address). Resolve null to use `origin`. Reject only when no address the
   * phone could use is known (the host then fails with `no_secure_address`).
   */
  resolveOrigin?: () => Promise<string | null>;
  /** Monotonic ms clock. Defaults to performance.now. */
  now?: () => number;
  /** Model the phone should run as soon as it pairs (null: video only until requested). */
  trackTask?: TrackTask | null;
  /**
   * TV mode: never open the video link. The phone tracks itself and sends
   * landmarks/moves only (video is never uploaded, and on webOS/Tizen there
   * is no usable TV-side WebRTC video anyway) over a data-only peer when both
   * share one Wi-Fi, else through the server relay. A phone that cannot track
   * fails with `tracking_unavailable` instead of falling back to video;
   * `retry()` asks it to track again. Defaults the task to 'body'.
   */
  movesOnly?: boolean;
  /** Wake recovery source. Defaults to document visibility. */
  visibility?: VisibilityLike;
  /** Network-back recovery source. Defaults to the window `online` event. */
  online?: WakeLike;
}

export interface HostPairing {
  getSnapshot(): HostPairingSnapshot;
  subscribe(listener: (snapshot: HostPairingSnapshot) => void): Unsubscribe;
  start(): void;
  /**
   * Manual recovery from `failed` (everything else recovers by itself): a
   * fresh negotiation if the phone is still in the room, otherwise a new
   * socket and a new room.
   */
  retry(): void;
  /**
   * Asks the phone to run this model itself and send landmarks (null: video only). Kept and
   * sent again whenever a phone (re)joins.
   */
  requestTracking(task: TrackTask | null): void;
  /** Results from the phone's own tracking, for the task last requested. */
  subscribeTrack(listener: (message: TrackMessage, via: TrackRoute) => void): Unsubscribe;
  /** Idempotent. Closes the socket and peer. */
  dispose(): void;
}

export function createHostPairing(deps: HostPairingDeps): HostPairing {
  const now = deps.now ?? (() => performance.now());
  const origin = deps.origin ?? (typeof location === 'undefined' ? '' : location.origin);
  const listeners = new Set<(s: HostPairingSnapshot) => void>();

  let snapshot: HostPairingSnapshot = {
    state: 'connecting',
    cameraUrl: null,
    expiresAtMs: null,
    ttlSeconds: DEFAULT_ROOM_TTL_SECONDS,
    remoteStream: null,
    failure: null,
    leftReason: null,
    phoneTracking: PHONE_TRACKING_OFF,
    link: LINK_NONE,
    slowStart: false,
  };
  const trackListeners = new Set<(m: TrackMessage, via: TrackRoute) => void>();
  const movesOnly = deps.movesOnly === true;
  let wantedTask: TrackTask | null = deps.trackTask ?? (movesOnly ? 'body' : null);
  let signaling: SignalingChannel | null = null;
  let unsubs: Unsubscribe[] = [];
  let peer: HostPeerHandle | null = null;
  let disposed = false;
  let started = false;
  /** A phone is approved and in the room (server-side `paired`). */
  let paired = false;
  /** The room exists server-side and the host socket is open. */
  let roomLive = false;
  /** A single deadline across all initial connection attempts. */
  let setupTimer: ReturnType<typeof setTimeout> | null = null;
  /** Marks a slow first room for the setup page. */
  let slowTimer: ReturnType<typeof setTimeout> | null = null;
  /** Pending renegotiation, signaling reconnect or replacement room response. */
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** Fresh offers sent since the last connected peer. */
  let renegotiations = 0;
  /** Signaling reconnects since the last live room, and when the first one failed. */
  let reconnects = 0;
  let reconnectSince: number | null = null;
  /** When the last failure happened; a long gap since then means the TV slept. */
  let lastFailureAt: number | null = null;
  /** A reconnect is scheduled (as opposed to a socket attempt in flight). */
  let awaitingReconnect = false;
  const linkTracker = new LinkStatsTracker(now);
  let linkPublishedAt = -Infinity;
  let pingTimer: ReturnType<typeof setInterval> | null = null;
  let pingSeq = 0;
  const pingSentAt = new Map<number, number>();
  let localRetryTimer: ReturnType<typeof setTimeout> | null = null;

  function set(patch: Partial<HostPairingSnapshot>): void {
    if (disposed) return;
    snapshot = { ...snapshot, ...patch };
    for (const l of [...listeners]) l(snapshot);
  }

  function clearTimer(): void {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  function clearSetupTimer(): void {
    if (setupTimer !== null) clearTimeout(setupTimer);
    setupTimer = null;
    if (slowTimer !== null) clearTimeout(slowTimer);
    slowTimer = null;
  }

  function dropPeer(): void {
    peer?.dispose();
    peer = null;
  }

  /** Publish link stats at most once a second, or at once when the mode flips. */
  function publishLink(force = false): void {
    const link = linkTracker.snapshot();
    const t = now();
    if (!force && link.mode === snapshot.link.mode && t - linkPublishedAt < 1000) return;
    linkPublishedAt = t;
    set({ link });
  }

  function stopPing(): void {
    if (pingTimer !== null) clearInterval(pingTimer);
    pingTimer = null;
    pingSentAt.clear();
  }

  function startPing(): void {
    stopPing();
    const send = (): void => {
      const id = pingSeq++;
      if (peer?.sendData?.(encodeLinkPing(id))) pingSentAt.set(id, now());
      for (const [old, at] of pingSentAt) if (now() - at > 10_000) pingSentAt.delete(old);
    };
    send();
    pingTimer = setInterval(send, 2000);
  }

  function clearLocalRetry(): void {
    if (localRetryTimer !== null) clearTimeout(localRetryTimer);
    localRetryTimer = null;
  }

  /** Local path unavailable: relay carries play; retry local in the background (upgrade). */
  function scheduleLocalRetry(): void {
    clearLocalRetry();
    if (!paired || !roomLive) return;
    localRetryTimer = setTimeout(() => {
      localRetryTimer = null;
      if (!disposed && paired && roomLive && !peer) beginNegotiation();
    }, 15_000);
  }

  function resetLink(): void {
    stopPing();
    clearLocalRetry();
    linkTracker.reset();
    linkPublishedAt = -Infinity;
  }

  function dropSignaling(): void {
    for (const u of unsubs.splice(0)) u();
    signaling?.close();
    signaling = null;
  }

  function fail(code: HostFailureCode, message: string): void {
    clearSetupTimer();
    clearTimer();
    resetLink();
    dropPeer();
    dropSignaling();
    paired = false;
    roomLive = false;
    set({
      state: 'failed',
      failure: { code, message },
      remoteStream: null,
      phoneTracking: PHONE_TRACKING_OFF,
      link: LINK_NONE,
      slowStart: false,
    });
  }

  const phoneTracks = (): boolean => snapshot.phoneTracking.state === 'running';

  function sendTrackRequest(): void {
    if (!paired || !roomLive) return;
    signaling?.send({ type: 'track_request', task: wantedTask ?? 'off' });
    set({
      phoneTracking: wantedTask
        ? { task: wantedTask, state: 'starting', reason: null, hz: 0 }
        : PHONE_TRACKING_OFF,
    });
  }

  function onTrackStatus(msg: Extract<ServerMessage, { type: 'track_status' }>): void {
    if (!paired || msg.task !== wantedTask) return; // an answer to an older request
    const running = msg.state === 'running';
    const state = running ? 'running' : msg.state === 'starting' ? 'starting' : 'unavailable';
    set({
      phoneTracking: { task: msg.task, state, reason: msg.reason ?? null, hz: msg.hz ?? 0 },
      ...(running && snapshot.state === 'negotiating' ? { state: 'streaming' as const } : {}),
    });
    if (state === 'unavailable' && movesOnly && paired && roomLive) {
      // No video to fall back to on a TV. The room and phone stay, so retry()
      // can ask the phone to track again without a new QR code.
      set({
        state: 'failed',
        failure: {
          code: 'tracking_unavailable',
          message: 'This phone could not track your moves. Try again, or use a newer phone.',
        },
        remoteStream: null,
      });
      return;
    }
    // The phone sends video again by itself; if there is no video link (it failed while the
    // phone tracked, e.g. on another network), try one now.
    if (state === 'unavailable' && !peer && roomLive) {
      renegotiations = 0;
      beginNegotiation();
    }
  }

  /** ICE or negotiation failed. With the phone still in the room, send a fresh offer after a short wait. */
  function peerFailed(message: string): void {
    dropPeer();
    stopPing();
    clearTimer();
    if (movesOnly && paired && roomLive) {
      // No local path (different networks, AP isolation, TV WebRTC limits):
      // landmarks keep flowing through the relay; retry local in background.
      linkTracker.setChannelOpen(false);
      scheduleLocalRetry();
      set({
        state: phoneTracks() ? 'streaming' : 'negotiating',
        remoteStream: null,
        failure: null,
      });
      publishLink(true);
      return;
    }
    if (paired && roomLive && phoneTracks()) {
      // No video link (normal across networks), but the phone sends its moves: keep playing.
      set({ state: 'streaming', remoteStream: null, failure: null });
      return;
    }
    if (paired && roomLive && snapshot.phoneTracking.state === 'starting') {
      // The phone is still loading its model: wait for it. If it cannot track, its
      // 'unavailable' answer starts a fresh video offer (onTrackStatus).
      set({ state: 'negotiating', remoteStream: null, failure: null });
      return;
    }
    if (!paired || !roomLive || renegotiations >= HOST_RENEGOTIATE_MAX) {
      set({
        state: 'failed',
        failure: { code: 'connection_failed', message },
        remoteStream: null,
      });
      return;
    }
    const delay = retryDelayMs(renegotiations++);
    set({ state: 'negotiating', remoteStream: null, failure: null });
    timer = setTimeout(() => {
      timer = null;
      if (!disposed && paired && roomLive) beginNegotiation();
    }, delay);
  }

  function beginNegotiation(): void {
    clearLocalRetry();
    stopPing();
    dropPeer();
    linkTracker.setConnecting();
    const live = (): boolean =>
      peer === created && (snapshot.state === 'negotiating' || snapshot.state === 'streaming');
    const events: PeerEvents = {
      onSignal: (signal) => {
        if (peer === created) signaling?.send(signal);
      },
      onState: (state) => {
        if (!live()) return;
        if (state === 'connected') {
          renegotiations = 0;
          if (snapshot.state === 'negotiating') set({ state: 'streaming' });
        } else if (state === 'failed') {
          peerFailed('Could not connect to the phone camera.');
        }
      },
      onTrack: (stream) => {
        if (peer === created) set({ remoteStream: stream });
      },
      onData: (text) => {
        if (peer !== created) return;
        const ping = parseLinkPing(text);
        if (ping?.kind === 'pong') {
          const sentAt = pingSentAt.get(ping.id);
          if (sentAt !== undefined) {
            pingSentAt.delete(ping.id);
            linkTracker.recordRtt(now() - sentAt);
            publishLink();
          }
          return;
        }
        const parsed = parseTrackMessage(text);
        if (parsed.ok) onTrackMessage(parsed.message, 'direct');
      },
      onDataChannel: (open) => {
        if (peer !== created) return;
        linkTracker.setChannelOpen(open);
        if (open) startPing();
        else stopPing();
        publishLink(true);
      },
      onError: (error) => {
        if (live()) peerFailed(error.message);
      },
    };
    const created = deps.peerFactory(events, { dataOnly: movesOnly });
    peer = created;
    set({ state: phoneTracks() ? 'streaming' : 'negotiating', remoteStream: null, failure: null });
    publishLink(true);
    void created.start();
  }

  /** The phone's tracking results, whichever way they came (the same checks for both). */
  function onTrackMessage(msg: TrackMessage, via: TrackRoute): void {
    if (!paired || msg.task !== wantedTask) return;
    if (snapshot.phoneTracking.state === 'off' || snapshot.phoneTracking.state === 'unavailable')
      return;
    if (snapshot.phoneTracking.state !== 'running') {
      onTrackStatus({ v: msg.v, type: 'track_status', task: msg.task, state: 'running' });
    }
    linkTracker.recordRoute(via);
    publishLink();
    for (const l of [...trackListeners]) l(msg, via);
  }

  function onMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'room_created': {
        clearSetupTimer();
        clearTimer();
        if (snapshot.slowStart) set({ slowStart: false });
        roomLive = true;
        paired = false;
        reconnects = 0;
        reconnectSince = null;
        const { token, ttlSeconds } = msg;
        const createdAt = now();
        const apply = (o: string): void => {
          set({
            state: 'waiting_for_phone',
            cameraUrl: buildCameraUrl(o, token, true),
            ttlSeconds,
            expiresAtMs: createdAt + ttlSeconds * 1000,
            failure: null,
            slowStart: false,
          });
        };
        if (!deps.resolveOrigin) {
          apply(origin);
          return;
        }
        const channel = signaling;
        void deps.resolveOrigin().then(
          (o) => {
            if (!disposed && signaling === channel && snapshot.state === 'connecting')
              apply(o ?? origin);
          },
          () => {
            // A QR with this page's own insecure address would open a phone page
            // that cannot use the camera. Say so instead.
            if (!disposed && signaling === channel && snapshot.state === 'connecting')
              fail('no_secure_address', 'Could not get the secure address for the phone.');
          },
        );
        return;
      }
      case 'join_requested':
        // The token is the authorization: approve at once, first join and rejoin alike.
        if (!roomLive) return;
        clearTimer();
        resetLink();
        dropPeer();
        paired = false;
        signaling?.send({ type: 'approve_join', requestId: msg.requestId, approved: true });
        set({
          state: 'negotiating',
          remoteStream: null,
          failure: null,
          leftReason: null,
          phoneTracking: PHONE_TRACKING_OFF,
        });
        return;
      case 'joined':
        if (msg.role === 'host' && roomLive) {
          paired = true;
          renegotiations = 0;
          set({ expiresAtMs: null });
          if (movesOnly) {
            // Local-first: data-only peer (no video) + relay fallback in parallel.
            beginNegotiation();
            sendTrackRequest();
          } else {
            beginNegotiation();
            if (wantedTask) sendTrackRequest(); // a new phone starts with video only
          }
        }
        return;
      case 'track_status':
        onTrackStatus(msg);
        return;
      case 'track':
        onTrackMessage(msg, 'server');
        return;
      case 'track_request':
        return;
      case 'offer':
        return;
      case 'answer':
      case 'ice_candidate':
        if (!peer) return;
        void peer.handleSignal(
          msg.type === 'answer'
            ? { type: 'answer', sdp: msg.sdp }
            : { type: 'ice_candidate', candidate: msg.candidate },
        );
        return;
      case 'peer_left': {
        paired = false;
        clearTimer();
        resetLink();
        dropPeer();
        const s = snapshot.state;
        if (s === 'negotiating' || s === 'streaming' || (s === 'failed' && roomLive)) {
          // The room stays open (the server restarts its TTL) and the same QR keeps working.
          set({
            state: 'phone_left',
            leftReason: msg.reason,
            remoteStream: null,
            failure: null,
            expiresAtMs: now() + snapshot.ttlSeconds * 1000,
          });
        }
        set({ phoneTracking: PHONE_TRACKING_OFF, link: LINK_NONE });
        return;
      }
      case 'error':
        if (!msg.fatal) return; // e.g. peer_unavailable after a phone left: ignorable
        if (msg.code === 'expired_room') {
          connect(); // unpaired room timed out: get a new room (fresh QR) right away
        } else {
          fail('server_error', friendlyServerError(msg.code));
        }
        return;
      case 'ping':
      case 'pong':
        return;
    }
  }

  /** The socket dropped unexpectedly: open a new one (new room) with backoff, within the budget. */
  function signalingLost(): void {
    const t = now();
    // A gap longer than the whole budget since the last failure is sleep, not
    // failing: start the budget again instead of giving up on waking.
    if (lastFailureAt !== null && t - lastFailureAt > RETRY_BUDGET_MS) {
      reconnects = 0;
      reconnectSince = null;
    }
    lastFailureAt = t;
    reconnectSince ??= t;
    if (t - reconnectSince >= RETRY_BUDGET_MS) {
      fail('signaling_closed', 'Lost the connection to the game server.');
      return;
    }
    clearTimer();
    resetLink();
    dropPeer();
    dropSignaling();
    paired = false;
    roomLive = false;
    set({
      state: 'connecting',
      cameraUrl: null,
      expiresAtMs: null,
      remoteStream: null,
      failure: null,
      leftReason: null,
      phoneTracking: PHONE_TRACKING_OFF,
      link: LINK_NONE,
    });
    awaitingReconnect = true;
    timer = setTimeout(() => {
      timer = null;
      awaitingReconnect = false;
      if (!disposed) connect();
    }, retryDelayMs(reconnects++));
  }

  /**
   * The TV woke up or the network came back: do not wait out a backoff that
   * sleep froze, and do not stay failed for a socket sleep killed. A live
   * room/stream is left alone (the heartbeat notices a dead socket itself).
   */
  function recoverOnWake(): void {
    if (disposed || !started) return;
    if (snapshot.state === 'failed' && snapshot.failure?.code === 'signaling_closed') {
      reconnects = 0;
      reconnectSince = null;
      lastFailureAt = null;
      startSetup();
    } else if (snapshot.state === 'connecting' && awaitingReconnect) {
      reconnects = 0;
      reconnectSince = null;
      lastFailureAt = null;
      connect();
    }
  }
  const wakeVisibility = deps.visibility ?? documentVisibility();
  const offWakeVisibility = wakeVisibility.subscribe(() => {
    if (wakeVisibility.isVisible()) recoverOnWake();
  });
  const offOnline = (deps.online ?? windowOnline()).subscribe(recoverOnWake);

  function startSetup(): void {
    clearSetupTimer();
    set({ slowStart: false });
    setupTimer = setTimeout(() => {
      fail('signaling_closed', 'Could not reach the phone pairing server.');
    }, HOST_SETUP_BUDGET_MS);
    slowTimer = setTimeout(() => {
      slowTimer = null;
      if (setupTimer !== null) set({ slowStart: true });
    }, HOST_ROOM_TIMEOUT_MS);
    connect();
  }

  function connect(): void {
    awaitingReconnect = false;
    clearTimer();
    resetLink();
    dropPeer();
    dropSignaling();
    roomLive = false;
    paired = false;
    renegotiations = 0;
    const channel = deps.signalingFactory();
    signaling = channel;
    unsubs = [
      channel.on('open', () => {
        channel.send({ type: 'create_room' });
      }),
      channel.on('message', onMessage),
      channel.on('close', () => {
        if (disposed || signaling !== channel) return;
        signalingLost();
      }),
    ];
    set({
      state: 'connecting',
      cameraUrl: null,
      expiresAtMs: null,
      remoteStream: null,
      failure: null,
      leftReason: null,
      phoneTracking: PHONE_TRACKING_OFF,
      link: LINK_NONE,
    });
    // A new socket may hang before opening or never answer create_room: open another.
    // During setup the overall deadline still ends the attempts.
    timer = setTimeout(signalingLost, HOST_ROOM_TIMEOUT_MS);
    channel.connect();
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start() {
      if (started || disposed) return;
      started = true;
      startSetup();
    },
    retry() {
      if (disposed || snapshot.state !== 'failed') return;
      if (movesOnly && roomLive && paired && snapshot.failure?.code === 'tracking_unavailable') {
        // Same room, same phone: ask it to run the model again. Off first,
        // because a repeated request alone repeats the `unavailable` answer.
        set({ state: 'negotiating', failure: null });
        signaling?.send({ type: 'track_request', task: 'off' });
        sendTrackRequest();
      } else if (roomLive && paired && snapshot.failure?.code === 'connection_failed') {
        renegotiations = 0;
        beginNegotiation();
      } else if (roomLive && signaling) {
        // The room is still open: keep its QR and wait for the phone to rejoin.
        set({ state: 'waiting_for_phone', failure: null });
      } else {
        reconnects = 0;
        reconnectSince = null;
        startSetup();
      }
    },
    requestTracking(task) {
      if (disposed || task === wantedTask) return;
      if (movesOnly && task === null) return; // video-only is not on offer on a TV
      wantedTask = task;
      sendTrackRequest();
    },
    subscribeTrack(listener) {
      trackListeners.add(listener);
      return () => {
        trackListeners.delete(listener);
      };
    },
    dispose() {
      if (disposed) return;
      offWakeVisibility();
      offOnline();
      trackListeners.clear();
      clearSetupTimer();
      clearTimer();
      resetLink();
      dropPeer();
      dropSignaling();
      snapshot = { ...snapshot, state: 'closed', remoteStream: null };
      const final = snapshot;
      for (const l of [...listeners]) l(final);
      disposed = true;
      listeners.clear();
    },
  };
}

function friendlyServerError(code: ErrorCode): string {
  switch (code) {
    case 'rate_limited':
      return 'The game server is busy. Try again in a moment.';
    case 'version_mismatch':
      return 'The page and server versions differ. Reload the page.';
    default:
      return 'The game server reported an error.';
  }
}

// ===========================================================================
// Phone
// ===========================================================================

export type PhoneSessionState =
  | 'idle'
  | 'no_token'
  | 'connecting'
  | 'joining'
  | 'starting_camera'
  | 'streaming'
  /** A transient failure happened; the next automatic attempt is scheduled. */
  | 'reconnecting'
  /**
   * The camera stopped after it had been running (screen lock, another app) and
   * could not be restarted without the user. The link to the game is kept; one
   * tap (`resumeCamera`) brings the video back.
   */
  | 'camera_paused'
  | 'stopped'
  | 'error';

export type PhoneErrorCode =
  | 'invalid_link'
  | 'expired_room'
  | 'room_full'
  | 'rejected'
  | 'host_left'
  | 'connection_failed'
  | 'connection_lost'
  | 'permission_denied'
  | 'no_camera'
  | 'insecure_context'
  | 'unknown';

/** Camera restart failures that one tap can fix (a user gesture, or the camera was briefly busy). */
export const CAMERA_RESUMABLE_ERRORS: ReadonlySet<PhoneErrorCode> = new Set<PhoneErrorCode>([
  'permission_denied',
  'unknown',
]);

/** Failures that are retried automatically with the same token. Everything else is final. */
export const PHONE_TRANSIENT_ERRORS: ReadonlySet<PhoneErrorCode> = new Set<PhoneErrorCode>([
  'connection_lost',
  'connection_failed',
]);

export interface PhoneSnapshot {
  readonly state: PhoneSessionState;
  /** Set in `error`, and in `reconnecting` (what is being recovered from). */
  readonly error: { readonly code: PhoneErrorCode; readonly message: string } | null;
  /** Local (same Wi-Fi direct) vs internet relay for the moves this phone sends. */
  readonly link: LinkStats;
}

/**
 * Phone: below this many results per second, the phone sends video instead of moves. Low on
 * purpose: a smart TV tracking the video itself managed 1/s where a slow phone still did 6/s.
 */
export const PHONE_TRACK_MIN_HZ = 5;
/** Phone: how long the model runs before its speed is judged. */
export const PHONE_TRACK_WARMUP_MS = 2000;
/**
 * Phone: skip a result while this much is still queued on the socket (a slow uplink).
 * About one message: a fresh result is worth more than a queue of old ones.
 */
export const PHONE_TRACK_MAX_BUFFERED = 1_024;
/**
 * Phone: results that may go out early in a row. The camera's timing wobbles by a few ms,
 * so a strict 1/30 s gap would drop many results; on average the rate stays TRACK_MAX_HZ.
 */
export const PHONE_TRACK_BURST = 3;

export interface PhoneSessionDeps {
  signalingFactory: () => SignalingChannel;
  /**
   * Runs the tracking model on this phone when the game asks for it. Without it the
   * phone always sends video (the game is told tracking is unsupported).
   */
  trackerFactory?: () => PhoneTracker;
  peerFactory: PhonePeerFactory;
  cameraFactory: () => CameraController;
  /** Keeps the screen on from the moment pairing starts (optional). */
  wakeLock?: WakeLockController;
  /** Defaults to document.visibilityState. */
  visibility?: VisibilityLike;
  /** Defaults to window.location / window.history. */
  location?: Pick<Location, 'hash' | 'pathname' | 'search'>;
  history?: Pick<History, 'replaceState' | 'state'>;
  isSecureContext?: boolean;
  /** Monotonic ms clock. Defaults to performance.now. */
  now?: () => number;
}

export interface PhoneSession {
  getSnapshot(): PhoneSnapshot;
  subscribe(listener: (snapshot: PhoneSnapshot) => void): Unsubscribe;
  /** Start pairing (idle only). Safe to call on page load. */
  start(): void;
  /** Releases the camera, wake lock and socket; state becomes `stopped`. */
  stop(): void;
  /** From error/stopped/reconnecting: connect now with the same token. */
  retry(): void;
  /** From camera_paused (call it from a tap): start the camera again on the same link. */
  resumeCamera(): void;
  switchCamera(): Promise<void>;
  canSwitchCamera(): Promise<boolean>;
  getLocalStream(): MediaStream | null;
  /** Live scheduler counters for opt-in diagnostics, independent of the startup speed check. */
  getTrackerStats(): TrackingStats | null;
  /** Tracking on this phone: `running` means moves are sent and video is paused. */
  getTracking(): PhoneTrackingInfo;
  subscribeTracking(listener: (info: PhoneTrackingInfo) => void): Unsubscribe;
  /** stop() plus listener cleanup. Idempotent. */
  dispose(): void;
}

const PHONE_SERVER_ERRORS: Partial<Record<ErrorCode, { code: PhoneErrorCode; message: string }>> = {
  invalid_token: {
    code: 'invalid_link',
    message: 'This pairing link is not valid. Scan the QR code on the screen again.',
  },
  expired_room: {
    code: 'expired_room',
    message: 'This pairing code has expired. Scan the new QR code on the screen.',
  },
  room_full: {
    code: 'room_full',
    message: 'Another phone is now connected to this game.',
  },
  join_rejected: {
    code: 'rejected',
    message: 'The game declined this phone.',
  },
};

/** The window `online` event as a wake source (no window: never fires). */
function windowOnline(): WakeLike {
  const win = typeof window === 'undefined' ? null : window;
  return {
    subscribe(listener) {
      if (!win) return () => undefined;
      win.addEventListener('online', listener);
      return () => win.removeEventListener('online', listener);
    },
  };
}

function documentVisibility(): VisibilityLike {
  const doc = typeof document === 'undefined' ? null : document;
  return {
    isVisible: () => !doc || doc.visibilityState !== 'hidden',
    subscribe(listener) {
      if (!doc) return () => undefined;
      doc.addEventListener('visibilitychange', listener);
      return () => doc.removeEventListener('visibilitychange', listener);
    },
  };
}

export function createPhoneSession(deps: PhoneSessionDeps): PhoneSession {
  const loc = deps.location ?? window.location;
  const hist = deps.history ?? window.history;
  const secure =
    deps.isSecureContext ?? (typeof window === 'undefined' ? true : window.isSecureContext);
  const now = deps.now ?? (() => performance.now());
  const visibility = deps.visibility ?? documentVisibility();

  // Read the token and IMMEDIATELY strip the fragment from the address bar.
  const token = extractTokenFromFragment(loc.hash);
  if (loc.hash !== '') {
    hist.replaceState(hist.state, '', `${loc.pathname}${loc.search}`);
  }

  const listeners = new Set<(s: PhoneSnapshot) => void>();
  const linkTracker = new LinkStatsTracker(now);
  let linkPublishedAt = -Infinity;
  let snapshot: PhoneSnapshot =
    token === null
      ? { state: 'no_token', error: null, link: LINK_NONE }
      : { state: 'idle', error: null, link: LINK_NONE };
  let signaling: SignalingChannel | null = null;
  let unsubs: Unsubscribe[] = [];
  let peer: PhonePeerHandle | null = null;
  let camera: CameraController | null = null;
  /** Bumped on every link teardown so stale async work can detect it. */
  let epoch = 0;
  /** True once the current peer has been handed an offer. */
  let peerUsed = false;
  /** Fires when a socket has not produced `joined` in time. */
  let linkTimer: ReturnType<typeof setTimeout> | null = null;
  /** The scheduled automatic retry. */
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  /** Automatic retries since the last connected peer, and when the first failure happened. */
  let attempt = 0;
  let retrySince: number | null = null;
  let disposed = false;
  /** The camera has delivered a track in this run (so a later failure is a restart failure). */
  let cameraEverStarted = false;
  /** The camera start in flight, shared by concurrent callers (one getUserMedia at a time). */
  let cameraStart: Promise<MediaStreamTrack> | null = null;
  /** The capture track being watched for `ended` / `mute`, and how to stop watching. */
  let watchedTrack: MediaStreamTrack | null = null;
  let unwatchTrack: (() => void) | null = null;
  /** Pending "is it still muted?" check. */
  let muteTimer: ReturnType<typeof setTimeout> | null = null;
  /** Automatic restarts since the capture last had a usable (live, unmuted) track. */
  let cameraRestarts = 0;

  // --- Tracking on this phone (the game asks with track_request) ---
  const trackingListeners = new Set<(info: PhoneTrackingInfo) => void>();
  let tracking: PhoneTrackingInfo = PHONE_TRACKING_OFF;
  /** What the game asked for (kept across reconnects; cleared by teardownAll). */
  let trackTask: TrackTask | null = null;
  let tracker: PhoneTracker | null = null;
  let trackerUnsub: Unsubscribe | null = null;
  let trackerLoadedAt: number | null = null;
  let trackerTimer: ReturnType<typeof setTimeout> | null = null;
  let trackSeq = 0;
  /** Send budget (token bucket, TRACK_MAX_HZ per second, up to PHONE_TRACK_BURST). */
  let trackTokens: number = PHONE_TRACK_BURST;
  let trackTokensAt = -Infinity;
  const trackArrivals: number[] = [];

  function set(next: { state: PhoneSessionState; error: PhoneSnapshot['error'] }): void {
    snapshot = { ...next, link: linkTracker.snapshot() };
    for (const l of [...listeners]) l(snapshot);
  }

  /** Refresh the link in the snapshot at most once a second, or on a mode flip. */
  function publishLink(force = false): void {
    const link = linkTracker.snapshot();
    const t = now();
    if (!force && link.mode === snapshot.link.mode && t - linkPublishedAt < 1000) return;
    linkPublishedAt = t;
    snapshot = { ...snapshot, link };
    for (const l of [...listeners]) l(snapshot);
  }

  function setTracking(next: PhoneTrackingInfo): void {
    tracking = next;
    for (const l of [...trackingListeners]) l(tracking);
  }

  /** While the model runs (or loads) a failed video link is not a reason to reconnect. */
  const trackingActive = (): boolean =>
    tracking.state === 'running' || tracking.state === 'starting';

  function sendTrackStatus(): void {
    if (!tracking.task || tracking.state === 'off') return;
    signaling?.send({
      type: 'track_status',
      task: tracking.task,
      state: tracking.state,
      ...(tracking.reason ? { reason: tracking.reason } : {}),
      ...(tracking.state === 'running' ? { hz: Math.round(tracking.hz) } : {}),
    });
  }

  function clearTrackerTimer(): void {
    if (trackerTimer !== null) clearTimeout(trackerTimer);
    trackerTimer = null;
  }

  /** Stops the model and sends video again. The game's request (trackTask) is kept. */
  function stopTracker(): void {
    clearTrackerTimer();
    trackerUnsub?.();
    trackerUnsub = null;
    tracker?.stop();
    tracker = null;
    trackerLoadedAt = null;
    trackArrivals.length = 0;
    void peer?.setVideoPaused?.(false);
  }

  function trackingUnavailable(task: TrackTask, reason: TrackUnavailableReason): void {
    stopTracker();
    setTracking({ task, state: 'unavailable', reason, hz: 0 });
    sendTrackStatus();
  }

  function measuredHz(): number {
    const cutoff = now() - 1000;
    while (trackArrivals.length > 0 && trackArrivals[0]! < cutoff) trackArrivals.shift();
    return trackArrivals.length;
  }

  /** After the warm-up: fast enough to replace the video, or back to video. */
  function judgeSpeed(task: TrackTask): void {
    if (tracker === null || tracking.task !== task || tracking.state !== 'starting') return;
    const hz = measuredHz();
    trackArrivals.length = 0;
    if (hz < PHONE_TRACK_MIN_HZ) {
      trackingUnavailable(task, 'too_slow');
      return;
    }
    setTracking({ task, state: 'running', reason: null, hz });
    sendTrackStatus();
    void peer?.setVideoPaused?.(true); // moves replace the video now
  }

  function onTrackResult(task: TrackTask, result: PhoneTrackResult): void {
    if (result.detections.task !== task) return;
    const t = now();
    if (tracking.state === 'starting') {
      trackArrivals.push(t);
      if (trackerLoadedAt !== null && t - trackerLoadedAt >= PHONE_TRACK_WARMUP_MS)
        judgeSpeed(task);
      return;
    }
    if (tracking.state !== 'running' || !signaling) return;
    trackTokens = Math.min(
      PHONE_TRACK_BURST,
      trackTokens + ((t - trackTokensAt) * TRACK_MAX_HZ) / 1000,
    );
    trackTokensAt = t;
    if (trackTokens < 1) return; // the server's rate
    if (result.width < 1 || result.height < 1) return;
    const message = {
      type: 'track' as const,
      task,
      seq: trackSeq++,
      t: Math.max(0, result.timestampMs),
      w: Math.min(8192, Math.round(result.width)),
      h: Math.min(8192, Math.round(result.height)),
      ms: Math.min(10_000, Math.max(0, Math.round(result.inferenceMs))),
      ...encodeTrack(result.detections),
    };
    // Straight to the game when the direct connection is up (no server trip, no waiting for
    // a lost packet to be sent again); otherwise through the server, as before.
    if (peer?.sendData?.(encodeMessage(message))) {
      trackTokens -= 1;
      linkTracker.recordRoute('direct');
      publishLink();
      return;
    }
    if ((signaling.bufferedAmount?.() ?? 0) > PHONE_TRACK_MAX_BUFFERED) return; // slow uplink
    const sent = signaling.send(message);
    if (sent) {
      trackTokens -= 1;
      linkTracker.recordRoute('server');
      publishLink();
    }
  }

  /** Starts the model for the requested task once the camera runs. */
  function startTracker(): void {
    const task = trackTask;
    if (!task || tracker || disposed) return;
    // Already found unusable on this phone: keep sending video until the game asks again.
    if (tracking.task === task && tracking.state === 'unavailable') return;
    const stream = camera?.getStream();
    if (!stream || !liveTrack()) {
      // The camera is still starting: beginStreaming() calls this again.
      setTracking({ task, state: 'starting', reason: null, hz: 0 });
      sendTrackStatus();
      return;
    }
    if (!deps.trackerFactory) {
      trackingUnavailable(task, 'unsupported');
      return;
    }
    let created: PhoneTracker;
    try {
      created = deps.trackerFactory();
    } catch {
      trackingUnavailable(task, 'unsupported');
      return;
    }
    tracker = created;
    trackArrivals.length = 0;
    setTracking({ task, state: 'starting', reason: null, hz: 0 });
    sendTrackStatus();
    trackerUnsub = created.subscribe((r) => {
      if (tracker === created) onTrackResult(task, r);
    });
    created.start(task, stream).then(
      () => {
        if (tracker !== created) return;
        trackerLoadedAt = now();
        // Also judge without results (a phone too slow to finish any in time).
        trackerTimer = setTimeout(() => {
          trackerTimer = null;
          if (tracker === created) judgeSpeed(task);
        }, PHONE_TRACK_WARMUP_MS + 500);
      },
      (err: unknown) => {
        if (tracker !== created) return;
        const code = (err as { code?: unknown } | null)?.code;
        trackingUnavailable(
          task,
          code === 'model_load_failed' || code === 'wasm_load_failed'
            ? 'model_load_failed'
            : code === 'unsupported'
              ? 'unsupported'
              : 'error',
        );
      },
    );
  }

  /** The game's track_request. */
  function onTrackRequest(task: TrackTask | 'off'): void {
    if (task === 'off') {
      trackTask = null;
      stopTracker();
      setTracking(PHONE_TRACKING_OFF);
      return;
    }
    if (task === trackTask && tracking.task === task && tracking.state !== 'off') {
      sendTrackStatus(); // e.g. after a reconnect: tell the game where it stands
      return;
    }
    stopTracker();
    trackTask = task;
    setTracking({ task, state: 'starting', reason: null, hz: 0 });
    startTracker();
  }

  function clearTimers(): void {
    if (linkTimer !== null) clearTimeout(linkTimer);
    if (retryTimer !== null) clearTimeout(retryTimer);
    linkTimer = retryTimer = null;
  }

  function resetRetryBudget(): void {
    attempt = 0;
    retrySince = null;
  }

  /** Drops the socket and peer. The camera and wake lock stay, so a retry needs no new permission or gesture. */
  function teardownLink(): void {
    epoch++;
    clearTimers();
    linkTracker.reset();
    linkPublishedAt = -Infinity;
    peer?.dispose();
    peer = null;
    peerUsed = false;
    for (const u of unsubs.splice(0)) u();
    signaling?.close();
    signaling = null;
  }

  function clearMuteTimer(): void {
    if (muteTimer !== null) clearTimeout(muteTimer);
    muteTimer = null;
  }

  function watchTrack(track: MediaStreamTrack | null): void {
    if (watchedTrack === track) return;
    unwatchTrack?.();
    unwatchTrack = null;
    watchedTrack = track;
    clearMuteTimer();
    // Test fakes may be plain objects without events.
    const target = track as Partial<
      Pick<MediaStreamTrack, 'addEventListener' | 'removeEventListener'>
    > | null;
    if (!target?.addEventListener) return;
    const onChange = (): void => checkCamera();
    target.addEventListener('ended', onChange);
    target.addEventListener('mute', onChange);
    target.addEventListener('unmute', onChange);
    unwatchTrack = () => {
      target.removeEventListener?.('ended', onChange);
      target.removeEventListener?.('mute', onChange);
      target.removeEventListener?.('unmute', onChange);
    };
  }

  function teardownAll(): void {
    teardownLink();
    stopTracker();
    trackTask = null;
    if (tracking.state !== 'off') setTracking(PHONE_TRACKING_OFF);
    watchTrack(null);
    cameraStart = null;
    cameraEverStarted = false;
    cameraRestarts = 0;
    camera?.stop();
    camera = null;
    deps.wakeLock?.release();
    resetRetryBudget();
  }

  function fail(code: PhoneErrorCode, message: string): void {
    if (PHONE_TRANSIENT_ERRORS.has(code)) {
      const t = now();
      retrySince ??= t;
      if (t - retrySince < RETRY_BUDGET_MS) {
        teardownLink();
        set({ state: 'reconnecting', error: { code, message } });
        retryTimer = setTimeout(() => {
          retryTimer = null;
          // Hidden pages get throttled or suspended: wait for the page to come back instead.
          if (visibility.isVisible()) connect();
        }, retryDelayMs(attempt++));
        return;
      }
    }
    teardownAll();
    set({ state: 'error', error: { code, message } });
  }

  function onMessage(msg: ServerMessage, myEpoch: number): void {
    if (myEpoch !== epoch) return;
    switch (msg.type) {
      case 'joined':
        if (msg.role === 'phone' && snapshot.state === 'joining') {
          if (linkTimer !== null) clearTimeout(linkTimer);
          linkTimer = null;
          void beginStreaming(myEpoch);
        }
        return;
      case 'offer': {
        // A second offer (host renegotiation) is answered by a fresh peer instance.
        const target = !peer || peerUsed ? createPeer() : peer;
        peerUsed = true;
        void target.handleSignal({ type: 'offer', sdp: msg.sdp });
        return;
      }
      case 'ice_candidate':
        void peer?.handleSignal({ type: 'ice_candidate', candidate: msg.candidate });
        return;
      case 'track_request':
        onTrackRequest(msg.task);
        return;
      case 'peer_left':
        fail('host_left', 'The game closed the connection. Scan the new QR code on the screen.');
        return;
      case 'error': {
        const friendly = PHONE_SERVER_ERRORS[msg.code];
        if (friendly) fail(friendly.code, friendly.message);
        else if (msg.fatal) fail('unknown', 'The game server reported an error.');
        return;
      }
      default:
        return;
    }
  }

  /**
   * The video link failed. Normal across networks while the phone sends its own moves:
   * drop the peer and keep the link. Otherwise reconnect as before.
   */
  function videoLinkFailed(message: string): void {
    if (trackingActive()) {
      peer?.dispose();
      peer = null;
      peerUsed = false;
      return;
    }
    fail('connection_failed', message);
  }

  /** Creates a fresh peer, replacing any earlier one (also used for a host renegotiation's new offer). */
  function createPeer(): PhonePeerHandle {
    peer?.dispose();
    const myEpoch = epoch;
    const created: PhonePeerHandle = deps.peerFactory({
      onSignal: (s) => {
        if (peer === created && myEpoch === epoch) signaling?.send(s);
      },
      onState: (state) => {
        if (peer !== created || myEpoch !== epoch) return;
        if (state === 'connected') resetRetryBudget();
        else if (state === 'failed')
          videoLinkFailed('Could not connect to the game over the local network.');
      },
      onError: (error) => {
        if (peer === created && myEpoch === epoch) videoLinkFailed(error.message);
      },
      onData: (text) => {
        if (peer !== created || myEpoch !== epoch) return;
        const ping = parseLinkPing(text);
        if (ping?.kind === 'ping') created.sendData?.(encodeLinkPong(ping.id));
      },
      onDataChannel: (open) => {
        if (peer !== created || myEpoch !== epoch) return;
        linkTracker.setChannelOpen(open);
        publishLink(true);
      },
    });
    peer = created;
    peerUsed = false;
    const track = liveTrack();
    if (track) void created.setTrack(track);
    if (tracking.state === 'running') void created.setVideoPaused?.(true);
    return created;
  }

  /** The running camera's video track, or null if there is none or the OS ended it. */
  function liveTrack(): MediaStreamTrack | null {
    const track = camera?.getStream()?.getVideoTracks()[0];
    return track && track.readyState !== 'ended' ? track : null;
  }

  /** Starts (or restarts) the capture. Concurrent callers share one getUserMedia call. */
  function startCamera(): Promise<MediaStreamTrack> {
    if (cameraStart) return cameraStart;
    const cam = camera ?? deps.cameraFactory();
    camera = cam;
    const started = (async (): Promise<MediaStreamTrack> => {
      const stream = await cam.start();
      const track = stream.getVideoTracks()[0];
      if (!track) throw new CameraError('no_camera', 'No camera was found on this device.');
      if (camera === cam) {
        cameraEverStarted = true;
        watchTrack(track);
      }
      return track;
    })();
    cameraStart = started;
    const done = (): void => {
      if (cameraStart === started) cameraStart = null;
    };
    started.then(done, done);
    return started;
  }

  /**
   * `restart`: the current track is unusable even though it has not ended (it
   * stayed muted), so capture again and swap the new track into the peer.
   */
  async function beginStreaming(myEpoch: number, restart = false): Promise<void> {
    set({ state: 'starting_camera', error: null });
    // After a reconnect the camera is normally still running: createPeer() hands its track over.
    const reused = restart ? null : liveTrack();
    // Create the peer now so an offer arriving while the camera starts is not lost.
    if (!peer) createPeer();
    try {
      if (!reused) {
        const track = await startCamera();
        if (myEpoch !== epoch) return;
        await peer?.setTrack(track);
        const stream = camera?.getStream();
        if (tracker && stream) tracker.setStream(stream);
      }
      if (myEpoch === epoch) startTracker();
      if (myEpoch === epoch && snapshot.state === 'starting_camera') {
        set({ state: 'streaming', error: null });
        checkCamera(); // a reused track may be muted
      }
    } catch (err) {
      if (myEpoch !== epoch) return;
      const e =
        err instanceof CameraError
          ? err
          : new CameraError('unknown', 'The camera could not be started.');
      if (cameraEverStarted && CAMERA_RESUMABLE_ERRORS.has(e.code)) {
        pauseCamera(e.code, e.message);
        return;
      }
      fail(e.code, e.message);
    }
  }

  /** The camera is gone but the link is fine: keep the link and ask for one tap. */
  function pauseCamera(code: PhoneErrorCode, message: string): void {
    clearMuteTimer();
    set({ state: 'camera_paused', error: { code, message } });
  }

  /**
   * Looks at the capture track while the page is visible. An ended track (the OS
   * stopped the camera, common after a screen lock) is replaced at once; a muted
   * one gets a moment to recover first. A hidden page waits for the foreground.
   */
  function checkCamera(): void {
    if (disposed || !visibility.isVisible()) return;
    if (snapshot.state === 'camera_paused') {
      const live = liveTrack();
      if (live && !live.muted) {
        // The paused capture recovered by itself (the peer still sends this track).
        cameraRestarts = 0;
        set({ state: 'streaming', error: null });
        return;
      }
      cameraRestarts = 0;
      void beginStreaming(epoch, true); // back in the foreground: it may work without a tap now
      return;
    }
    if (snapshot.state !== 'streaming' || !camera) return;
    const track = camera.getStream()?.getVideoTracks()[0];
    if (!track || track.readyState === 'ended') {
      clearMuteTimer();
      autoRestart('The camera stopped.');
      return;
    }
    if (!track.muted) {
      clearMuteTimer();
      cameraRestarts = 0;
      return;
    }
    if (muteTimer !== null) return;
    muteTimer = setTimeout(() => {
      muteTimer = null;
      if (disposed || snapshot.state !== 'streaming' || !visibility.isVisible()) return;
      const current = camera?.getStream()?.getVideoTracks()[0];
      if (current !== track || !track.muted || track.readyState === 'ended') {
        checkCamera();
        return;
      }
      autoRestart('The camera is paused.');
    }, CAMERA_UNMUTE_WAIT_MS);
  }

  /** Restarts the capture by itself, but never in an endless loop: then it asks for a tap. */
  function autoRestart(giveUpMessage: string): void {
    if (cameraRestarts >= CAMERA_AUTO_RESTART_MAX) {
      pauseCamera('unknown', giveUpMessage);
      return;
    }
    cameraRestarts++;
    void beginStreaming(epoch, true);
  }

  function connect(): void {
    if (token === null || disposed) return;
    teardownLink();
    if (!secure) {
      teardownAll();
      set({
        state: 'error',
        error: {
          code: 'insecure_context',
          message: 'The camera needs a secure (HTTPS) page and a trusted certificate.',
        },
      });
      return;
    }
    const myEpoch = epoch;
    // Keep the screen on from now on: a locked phone suspends the page and kills the socket.
    deps.wakeLock?.acquire();
    const channel = deps.signalingFactory();
    signaling = channel;
    unsubs = [
      channel.on('open', () => {
        if (myEpoch !== epoch) return;
        channel.send({ type: 'join_room', token });
        set({ state: 'joining', error: null });
      }),
      channel.on('message', (m) => onMessage(m, myEpoch)),
      channel.on('close', () => {
        if (myEpoch !== epoch) return;
        fail('connection_lost', 'Lost the connection to the game.');
      }),
    ];
    linkTimer = setTimeout(() => {
      linkTimer = null;
      if (myEpoch === epoch) fail('connection_lost', 'The game did not answer.');
    }, PHONE_LINK_TIMEOUT_MS);
    set({ state: 'connecting', error: null });
    channel.connect();
  }

  /** Back in the foreground: retry now instead of waiting out the backoff (which a sleeping page froze). */
  const offVisibility = visibility.subscribe(() => {
    if (disposed || !visibility.isVisible()) return;
    const s = snapshot;
    if (s.state === 'reconnecting') {
      resetRetryBudget();
      connect();
    } else if (s.state === 'error' && s.error && PHONE_TRANSIENT_ERRORS.has(s.error.code)) {
      connect();
    } else {
      // The OS may have ended or muted the capture while the page was hidden (screen lock).
      checkCamera();
    }
  });

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start() {
      if (snapshot.state === 'idle') connect();
    },
    stop() {
      if (snapshot.state === 'no_token' || snapshot.state === 'stopped') return;
      teardownAll();
      set({ state: 'stopped', error: null });
    },
    retry() {
      const s = snapshot.state;
      if (s !== 'error' && s !== 'stopped' && s !== 'reconnecting') return;
      resetRetryBudget();
      connect();
    },
    resumeCamera() {
      if (disposed || snapshot.state !== 'camera_paused') return;
      cameraRestarts = 0;
      void beginStreaming(epoch, true);
    },
    async switchCamera() {
      if (!camera || snapshot.state !== 'streaming') return;
      const myEpoch = epoch;
      try {
        const stream = await camera.switchCamera();
        if (myEpoch !== epoch || !stream) return;
        const track = stream.getVideoTracks()[0];
        if (track) {
          watchTrack(track);
          tracker?.setStream(stream);
          await peer?.setTrack(track);
        }
      } catch (err) {
        if (myEpoch !== epoch) return;
        const e =
          err instanceof CameraError ? err : new CameraError('unknown', 'Could not switch camera.');
        fail(e.code, e.message);
      }
    },
    async canSwitchCamera() {
      return (await camera?.canSwitch()) ?? false;
    },
    getLocalStream: () => camera?.getStream() ?? null,
    getTrackerStats: () => tracker?.getStats?.() ?? null,
    getTracking: () => tracking,
    subscribeTracking(listener) {
      trackingListeners.add(listener);
      return () => {
        trackingListeners.delete(listener);
      };
    },
    dispose() {
      if (disposed) return;
      teardownAll();
      trackingListeners.clear();
      clearMuteTimer();
      disposed = true;
      offVisibility();
      if (snapshot.state !== 'no_token' && snapshot.state !== 'stopped') {
        set({ state: 'stopped', error: null });
      }
      listeners.clear();
    },
  };
}
