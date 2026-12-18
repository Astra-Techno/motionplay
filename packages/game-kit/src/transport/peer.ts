/**
 * WebRTC peer wrappers (blueprint §5). LAN only: no iceServers, so only host
 * candidates are gathered (no STUN/TURN). The desktop host is the sole
 * offerer with a recvonly video transceiver; the phone answers and attaches
 * its camera track. A reconnect is a brand-new instance (fresh negotiation).
 * Never logs SDP or ICE candidates.
 */
import type { IceCandidateInit } from '../../../shared/src/index';
import { livePeers } from '../diag/remoteLog';

/** Messages exchanged with signaling (same shape as the protocol, minus `v`). */
export type PeerSignal =
  | { readonly type: 'offer'; readonly sdp: string }
  | { readonly type: 'answer'; readonly sdp: string }
  | { readonly type: 'ice_candidate'; readonly candidate: IceCandidateInit | null };

export type PeerState = 'connecting' | 'connected' | 'disconnected' | 'failed' | 'closed';

export interface PeerError {
  readonly code: 'connection_failed' | 'negotiation_failed';
  readonly message: string;
}

export interface PeerEvents {
  onSignal(signal: PeerSignal): void;
  onState(state: PeerState): void;
  onTrack?(stream: MediaStream): void;
  onError?(error: PeerError): void;
}

export interface PeerHandle {
  /** Feed an inbound relayed offer/answer/candidate. Never rejects. */
  handleSignal(signal: PeerSignal): Promise<void>;
  /** Idempotent. Closes the connection; does not stop media it does not own. */
  dispose(): void;
}
export interface HostPeerHandle extends PeerHandle {
  /** Creates and emits the offer. */
  start(): Promise<void>;
}
export interface PhonePeerHandle extends PeerHandle {
  /** Provides the camera track (first call) or swaps it (later calls). */
  setTrack(track: MediaStreamTrack): Promise<void>;
  /**
   * Stops (true) or resumes (false) sending video without renegotiating, while the
   * phone sends its own tracking results instead. The camera itself keeps running.
   */
  setVideoPaused?(paused: boolean): Promise<void>;
}

export type HostPeerFactory = (events: PeerEvents) => HostPeerHandle;
export type PhonePeerFactory = (events: PeerEvents) => PhonePeerHandle;

/** Structural subset of RTCPeerConnection (lets tests inject a fake). */
export interface RtcPeerConnectionLike {
  readonly connectionState?: string;
  readonly iceConnectionState?: string;
  readonly remoteDescription: unknown;
  onicecandidate: ((ev: { candidate: { toJSON(): IceCandidateInit } | null }) => void) | null;
  ontrack: ((ev: { track: MediaStreamTrack; streams: readonly MediaStream[] }) => void) | null;
  onconnectionstatechange: (() => void) | null;
  oniceconnectionstatechange: (() => void) | null;
  addTransceiver(kind: 'video', init: { direction: 'recvonly' }): unknown;
  addTrack(
    track: MediaStreamTrack,
    ...streams: MediaStream[]
  ): { replaceTrack(track: MediaStreamTrack | null): Promise<void> };
  createOffer(): Promise<{ sdp?: string }>;
  createAnswer(): Promise<{ sdp?: string }>;
  setLocalDescription(description: unknown): Promise<void>;
  setRemoteDescription(description: { type: 'offer' | 'answer'; sdp: string }): Promise<void>;
  addIceCandidate(candidate: IceCandidateInit): Promise<void>;
  close(): void;
}

/** Short side sent to the TV. Tracking works on 360 px, so more only costs bandwidth and delay. */
export const SEND_SHORT_SIDE_PX = 480;

interface TunableSender {
  getParameters?(): RTCRtpSendParameters;
  setParameters?(p: RTCRtpSendParameters): Promise<void>;
}

/** Smaller video, and drop resolution before frame rate when Wi-Fi is tight. Best effort. */
export async function tuneSender(sender: unknown, track: MediaStreamTrack): Promise<void> {
  const s = sender as TunableSender;
  if (!s.getParameters || !s.setParameters) return;
  try {
    const { width, height } = track.getSettings();
    const params = s.getParameters();
    const enc = params.encodings[0];
    if (enc && width && height) {
      enc.scaleResolutionDownBy = Math.max(1, Math.min(width, height) / SEND_SHORT_SIDE_PX);
    }
    (params as { degradationPreference?: string }).degradationPreference = 'maintain-framerate';
    await s.setParameters(params);
  } catch {
    // Unsupported parameters: keep the browser's defaults.
  }
}

export type PeerConnectionFactory = () => RtcPeerConnectionLike;

/** No iceServers on purpose: LAN host candidates only. */
export const defaultPeerConnectionFactory: PeerConnectionFactory = () => {
  const pc = new RTCPeerConnection({ iceServers: [] });
  // Registered for the opt-in diagnostics log (video stats only); removed once closed.
  livePeers.add(pc);
  pc.addEventListener('connectionstatechange', () => {
    if (pc.connectionState === 'closed' || pc.connectionState === 'failed') livePeers.delete(pc);
  });
  return pc as unknown as RtcPeerConnectionLike;
};

function mapState(pc: RtcPeerConnectionLike): PeerState {
  const s = pc.connectionState ?? pc.iceConnectionState ?? 'new';
  switch (s) {
    case 'connected':
    case 'completed':
      return 'connected';
    case 'disconnected':
      return 'disconnected';
    case 'failed':
      return 'failed';
    case 'closed':
      return 'closed';
    default:
      return 'connecting';
  }
}

abstract class BasePeer implements PeerHandle {
  protected readonly pc: RtcPeerConnectionLike;
  protected disposed = false;
  private remoteReady = false;
  private readonly pendingRemote: IceCandidateInit[] = [];
  private signalReady = false;
  private readonly pendingLocal: IceCandidateInit[] = [];
  private lastState: PeerState | null = null;

  constructor(
    protected readonly events: PeerEvents,
    factory: PeerConnectionFactory,
  ) {
    this.pc = factory();
    this.pc.onicecandidate = (ev) => {
      if (this.disposed) return;
      const init = ev.candidate ? ev.candidate.toJSON() : null;
      if (init === null) {
        // end-of-candidates; ride behind any buffered candidates
        if (this.signalReady) this.events.onSignal({ type: 'ice_candidate', candidate: null });
        else this.pendingLocalEnd = true;
        return;
      }
      if (this.signalReady) this.events.onSignal({ type: 'ice_candidate', candidate: init });
      else this.pendingLocal.push(init);
    };
    const onState = (): void => {
      if (this.disposed) return;
      const state = mapState(this.pc);
      if (state === this.lastState) return;
      this.lastState = state;
      this.events.onState(state);
      if (state === 'failed') {
        this.events.onError?.({
          code: 'connection_failed',
          message: 'Could not establish a direct connection on the local network.',
        });
      }
    };
    this.pc.onconnectionstatechange = onState;
    this.pc.oniceconnectionstatechange = onState;
  }

  private pendingLocalEnd = false;

  /** Call right after the local offer/answer has been emitted. */
  protected releaseLocalCandidates(): void {
    this.signalReady = true;
    for (const c of this.pendingLocal.splice(0)) {
      this.events.onSignal({ type: 'ice_candidate', candidate: c });
    }
    if (this.pendingLocalEnd) {
      this.pendingLocalEnd = false;
      this.events.onSignal({ type: 'ice_candidate', candidate: null });
    }
  }

  /** Remote candidates are held until a remote description is set. */
  protected async acceptRemoteCandidate(candidate: IceCandidateInit | null): Promise<void> {
    if (candidate === null) return;
    if (!this.remoteReady) {
      this.pendingRemote.push(candidate);
      return;
    }
    await this.applyCandidate(candidate);
  }

  protected async markRemoteDescriptionSet(): Promise<void> {
    this.remoteReady = true;
    for (const c of this.pendingRemote.splice(0)) await this.applyCandidate(c);
  }

  private async applyCandidate(candidate: IceCandidateInit): Promise<void> {
    if (this.disposed) return;
    try {
      await this.pc.addIceCandidate(candidate);
    } catch {
      /* a bad or late candidate is not fatal */
    }
  }

  protected fail(message: string): void {
    if (this.disposed) return;
    this.events.onError?.({ code: 'negotiation_failed', message });
  }

  abstract handleSignal(signal: PeerSignal): Promise<void>;

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.pc.onicecandidate = null;
    this.pc.ontrack = null;
    this.pc.onconnectionstatechange = null;
    this.pc.oniceconnectionstatechange = null;
    this.pendingRemote.length = 0;
    this.pendingLocal.length = 0;
    try {
      this.pc.close();
    } catch {
      /* ignore */
    }
  }
}

/** Desktop: sole offerer, receives video only. */
export class HostPeer extends BasePeer implements HostPeerHandle {
  private started = false;

  constructor(events: PeerEvents, factory: PeerConnectionFactory = defaultPeerConnectionFactory) {
    super(events, factory);
    this.pc.ontrack = (ev) => {
      if (this.disposed) return;
      const stream = ev.streams[0] ?? new MediaStream([ev.track]);
      this.events.onTrack?.(stream);
    };
  }

  async start(): Promise<void> {
    if (this.started || this.disposed) return;
    this.started = true;
    try {
      this.pc.addTransceiver('video', { direction: 'recvonly' });
      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      if (this.disposed) return;
      if (!offer.sdp) throw new Error('empty offer');
      this.events.onSignal({ type: 'offer', sdp: offer.sdp });
      this.releaseLocalCandidates();
    } catch {
      this.fail('Could not create the connection offer.');
    }
  }

  async handleSignal(signal: PeerSignal): Promise<void> {
    if (this.disposed) return;
    if (signal.type === 'ice_candidate') return this.acceptRemoteCandidate(signal.candidate);
    if (signal.type !== 'answer' || !this.started) return;
    try {
      await this.pc.setRemoteDescription({ type: 'answer', sdp: signal.sdp });
      await this.markRemoteDescriptionSet();
    } catch {
      this.fail('The phone sent an invalid answer.');
    }
  }
}

/** Phone: waits for the offer, then answers with its camera track. */
export class PhonePeer extends BasePeer implements PhonePeerHandle {
  private sender: { replaceTrack(track: MediaStreamTrack | null): Promise<void> } | null = null;
  private track: MediaStreamTrack | null = null;
  private resolveTrack: (() => void) | null = null;
  private readonly trackReady: Promise<void>;
  private offerSeen = false;
  private paused = false;

  constructor(events: PeerEvents, factory: PeerConnectionFactory = defaultPeerConnectionFactory) {
    super(events, factory);
    this.trackReady = new Promise<void>((resolve) => {
      this.resolveTrack = resolve;
    });
  }

  async setTrack(track: MediaStreamTrack): Promise<void> {
    if (this.disposed) return;
    const first = this.track === null;
    this.track = track;
    if (first) {
      this.resolveTrack?.();
      return;
    }
    if (this.sender && !this.paused) {
      try {
        await this.sender.replaceTrack(track);
        await tuneSender(this.sender, track);
      } catch {
        this.fail('Could not switch the camera.');
      }
    }
  }

  async setVideoPaused(paused: boolean): Promise<void> {
    if (this.disposed || paused === this.paused) return;
    this.paused = paused;
    if (!this.sender) return; // applied when the answer adds the track
    try {
      await this.sender.replaceTrack(paused ? null : this.track);
      if (!paused && this.track) await tuneSender(this.sender, this.track);
    } catch {
      /* the next switch tries again; tracking results still flow */
    }
  }

  async handleSignal(signal: PeerSignal): Promise<void> {
    if (this.disposed) return;
    if (signal.type === 'ice_candidate') return this.acceptRemoteCandidate(signal.candidate);
    if (signal.type !== 'offer' || this.offerSeen) return;
    this.offerSeen = true;
    try {
      await this.pc.setRemoteDescription({ type: 'offer', sdp: signal.sdp });
      await this.markRemoteDescriptionSet();
      await this.trackReady;
      if (this.disposed || !this.track) return;
      this.sender = this.pc.addTrack(this.track);
      const answer = await this.pc.createAnswer();
      await this.pc.setLocalDescription(answer);
      if (this.disposed) return;
      if (!answer.sdp) throw new Error('empty answer');
      this.events.onSignal({ type: 'answer', sdp: answer.sdp });
      this.releaseLocalCandidates();
      if (this.paused) void this.sender.replaceTrack(null).catch(() => undefined);
      else void tuneSender(this.sender, this.track);
    } catch {
      this.fail('Could not answer the connection offer.');
    }
  }
}

export const createHostPeer: HostPeerFactory = (events) => new HostPeer(events);
export const createPhonePeer: PhonePeerFactory = (events) => new PhonePeer(events);
