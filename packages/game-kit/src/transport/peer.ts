/**
 * WebRTC peer wrappers (blueprint §5). LAN only: no iceServers, so only host
 * candidates are gathered (no STUN/TURN). The desktop host is the sole
 * offerer with a recvonly video transceiver; the phone answers and attaches
 * its camera track. A reconnect is a brand-new instance (fresh negotiation).
 * The host also opens one data channel (TRACK_CHANNEL_LABEL, unordered, no resends) so the
 * phone's own tracking results can skip the server when the two are on one network.
 * Data-only mode (for TV hosts, which never receive video): the offer carries
 * no video m-line at all, only that data channel, so landmarks travel direct
 * phone-to-TV on the same Wi-Fi and no video ever crosses the peer. Still
 * LAN-only host candidates. The phone detects it from the offer's SDP.
 * Never logs SDP or ICE candidates.
 */
import { TRACK_CHANNEL_LABEL, type IceCandidateInit } from '../../../shared/src/index';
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
  /** A text message arrived on the data channel (validate before use). */
  onData?(text: string): void;
  /** The data channel opened (true) or closed (false). */
  onDataChannel?(open: boolean): void;
}

export interface PeerOptions {
  /**
   * Host only: offer the data channel with no video transceiver, so the
   * offer has no video m-line and the phone answers without a camera track.
   * For TV hosts receiving landmarks only.
   */
  readonly dataOnly?: boolean;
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
  /**
   * Sends a text message straight to the phone on the data channel. False when the channel
   * is not open or is backed up: the caller then uses the server relay.
   */
  sendData(text: string): boolean;
}
export interface PhonePeerHandle extends PeerHandle {
  /** Provides the camera track (first call) or swaps it (later calls). */
  setTrack(track: MediaStreamTrack): Promise<void>;
  /**
   * Stops (true) or resumes (false) sending video without renegotiating, while the
   * phone sends its own tracking results instead. The camera itself keeps running.
   */
  setVideoPaused?(paused: boolean): Promise<void>;
  /**
   * Sends a text message straight to the host on the data channel. False when the channel
   * is not open or is backed up: the caller then uses the server relay.
   */
  sendData?(text: string): boolean;
}

export type HostPeerFactory = (events: PeerEvents, options?: PeerOptions) => HostPeerHandle;
export type PhonePeerFactory = (events: PeerEvents) => PhonePeerHandle;

/** Structural subset of RTCDataChannel. */
export interface DataChannelLike {
  readonly label: string;
  readonly readyState: string;
  readonly bufferedAmount: number;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onopen?: (() => void) | null;
  onclose?: (() => void) | null;
  send(data: string): void;
  close(): void;
}

/** Above this many queued bytes the channel is backed up and the relay takes the message. */
export const DATA_CHANNEL_MAX_BUFFERED = 1_024;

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
  /** Optional so fakes and old browsers without data channels still work (video only). */
  createDataChannel?(
    label: string,
    init: { ordered: boolean; maxRetransmits: number },
  ): DataChannelLike;
  ondatachannel?: ((ev: { channel: DataChannelLike }) => void) | null;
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

  /** The tracking data channel, once there is one. */
  protected channel: DataChannelLike | null = null;

  /**
   * Adopts a data channel: forwards text messages and reports open/close.
   * A channel that is already open when it arrives reports open at once.
   * Replaces (and closes) any previous channel.
   */
  protected attachChannel(channel: DataChannelLike): void {
    this.detachChannel();
    this.channel = channel;
    let reported: boolean | null = null;
    const report = (open: boolean): void => {
      if (this.disposed || reported === open) return;
      reported = open;
      this.events.onDataChannel?.(open);
    };
    channel.onmessage = (ev) => {
      if (!this.disposed && typeof ev.data === 'string') this.events.onData?.(ev.data);
    };
    channel.onopen = () => report(true);
    channel.onclose = () => report(false);
    if (channel.readyState === 'open') report(true);
  }

  /** Drops the current channel without reporting its close. */
  private detachChannel(): void {
    const channel = this.channel;
    if (!channel) return;
    this.channel = null;
    channel.onmessage = null;
    channel.onopen = null;
    channel.onclose = null;
    try {
      channel.close();
    } catch {
      /* ignore */
    }
  }

  /** False when there is no open channel or it is backed up: use the relay. */
  protected sendOnChannel(text: string): boolean {
    const channel = this.channel;
    if (this.disposed || !channel || channel.readyState !== 'open') return false;
    if (channel.bufferedAmount > DATA_CHANNEL_MAX_BUFFERED) return false;
    try {
      channel.send(text);
      return true;
    } catch {
      return false;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.detachChannel();
    if ('ondatachannel' in this.pc) this.pc.ondatachannel = null;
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

/** Host: sole offerer. Desktop receives video; a data-only (TV) host does not. */
export class HostPeer extends BasePeer implements HostPeerHandle {
  private started = false;
  private readonly dataOnly: boolean;

  constructor(
    events: PeerEvents,
    factory: PeerConnectionFactory = defaultPeerConnectionFactory,
    options?: PeerOptions,
  ) {
    super(events, factory);
    this.dataOnly = options?.dataOnly ?? false;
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
      // Data-only: no transceiver, so the offer has no video m-line at all.
      if (!this.dataOnly) this.pc.addTransceiver('video', { direction: 'recvonly' });
      this.openDataChannel();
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

  sendData(text: string): boolean {
    return this.sendOnChannel(text);
  }

  /** Best effort: without a data channel the phone's results go through the server. */
  private openDataChannel(): void {
    if (!this.pc.createDataChannel) return;
    try {
      const channel = this.pc.createDataChannel(TRACK_CHANNEL_LABEL, {
        ordered: false,
        maxRetransmits: 0,
      });
      this.attachChannel(channel);
    } catch {
      this.channel = null;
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

/** Phone: waits for the offer, then answers with its camera track (unless data-only). */
export class PhonePeer extends BasePeer implements PhonePeerHandle {
  private sender: { replaceTrack(track: MediaStreamTrack | null): Promise<void> } | null = null;
  private track: MediaStreamTrack | null = null;
  private resolveTrack: (() => void) | null = null;
  private readonly trackReady: Promise<void>;
  private offerSeen = false;
  private paused = false;
  /** Set from the offer: no video m-line means landmarks only, never video. */
  private dataOnly = false;

  constructor(events: PeerEvents, factory: PeerConnectionFactory = defaultPeerConnectionFactory) {
    super(events, factory);
    this.trackReady = new Promise<void>((resolve) => {
      this.resolveTrack = resolve;
    });
    if ('ondatachannel' in this.pc || this.pc.createDataChannel) {
      this.pc.ondatachannel = (ev) => {
        if (this.disposed || ev.channel.label !== TRACK_CHANNEL_LABEL) return;
        this.attachChannel(ev.channel);
      };
    }
  }

  sendData(text: string): boolean {
    return this.sendOnChannel(text);
  }

  async setTrack(track: MediaStreamTrack): Promise<void> {
    if (this.disposed) return;
    if (track === this.track) return;
    const first = this.track === null;
    this.track = track;
    if (first) this.resolveTrack?.();
    if (this.dataOnly) return; // stored, never added: this peer carries no video
    if (first) return;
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
    if (this.dataOnly) return; // no video on this peer to pause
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
    // No video m-line: a data-only (TV) host. Answer at once, attach nothing.
    this.dataOnly = !/(^|\n)m=video(\s|$)/.test(signal.sdp);
    try {
      await this.pc.setRemoteDescription({ type: 'offer', sdp: signal.sdp });
      await this.markRemoteDescriptionSet();
      if (!this.dataOnly) {
        await this.trackReady;
        if (this.disposed || !this.track) return;
        this.sender = this.pc.addTrack(this.track);
      }
      const answer = await this.pc.createAnswer();
      await this.pc.setLocalDescription(answer);
      if (this.disposed) return;
      if (!answer.sdp) throw new Error('empty answer');
      this.events.onSignal({ type: 'answer', sdp: answer.sdp });
      this.releaseLocalCandidates();
      if (!this.dataOnly && this.sender && this.track) {
        if (this.paused) void this.sender.replaceTrack(null).catch(() => undefined);
        else void tuneSender(this.sender, this.track);
      }
    } catch {
      this.fail('Could not answer the connection offer.');
    }
  }
}

export const createHostPeer: HostPeerFactory = (events, options) =>
  new HostPeer(events, defaultPeerConnectionFactory, options);
export const createPhonePeer: PhonePeerFactory = (events) => new PhonePeer(events);
