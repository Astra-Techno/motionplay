/**
 * Browser WebSocket client for the signaling protocol. Framework-free.
 *
 * No auto-reconnect: when the socket closes, callers decide what to do (a new
 * instance is a fresh connection). Never logs tokens, SDP or ICE candidates.
 */
import {
  HEARTBEAT_INTERVAL_MS,
  HEARTBEAT_TIMEOUT_MS,
  PROTOCOL_VERSION,
  SIGNALING_PATH,
  encodeMessage,
  parseServerMessage,
  type ClientMessage,
  type ServerMessage,
} from '../../../shared/src/index';
import type { Unsubscribe } from '@mp/motion-core';

type WithoutVersion<T> = T extends unknown ? Omit<T, 'v'> : never;
/** A client message without the version stamp (added on send). */
export type ClientOutbound = WithoutVersion<ClientMessage>;

export interface SignalingCloseInfo {
  /** WebSocket close code, 0 if unknown. */
  readonly code: number;
  /** True when this side closed (explicit close() or heartbeat timeout). */
  readonly local: boolean;
  readonly reason: 'closed' | 'timeout' | 'network';
}

export interface SignalingEventMap {
  open: undefined;
  message: ServerMessage;
  close: SignalingCloseInfo;
  /** Transport-level error with no payload (browsers expose none). */
  error: undefined;
}
export type SignalingEvent = keyof SignalingEventMap;

/** What sessions need from signaling; implemented by SignalingClient and by test fakes. */
export interface SignalingChannel {
  connect(): void;
  /** Returns false (and drops the message) if the socket is not open. */
  send(message: ClientOutbound): boolean;
  /** Bytes queued but not yet sent (0 if unknown). Lets frequent senders skip a frame. */
  bufferedAmount?(): number;
  on<E extends SignalingEvent>(
    event: E,
    listener: (payload: SignalingEventMap[E]) => void,
  ): Unsubscribe;
  /**
   * Asks the server for a sign of life now: a socket that stays silent for CHECK_TIMEOUT_MS is
   * given up (`close` with reason `timeout`), long before the ordinary heartbeat would notice.
   */
  check?(): void;
  /** Newest round trip to the server, ms (null before the first answer). */
  getRoundTripMs?(): number | null;
  /** Idempotent. Emits `close` once if the socket was open or connecting. */
  close(): void;
}

/** How long a checked socket may stay silent. */
export const CHECK_TIMEOUT_MS = 4000;

/** Subset of WebSocket used here (injectable for tests). */
export interface SocketLike {
  readonly readyState: number;
  /** Bytes queued on the socket (WebSocket has it; test fakes may not). */
  readonly bufferedAmount?: number;
  onopen: ((ev: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onclose: ((ev: { code: number }) => void) | null;
  onerror: ((ev: unknown) => void) | null;
  send(data: string): void;
  close(code?: number): void;
}

export interface SignalingClientOptions {
  /** Defaults to same origin + SIGNALING_PATH (wss on https). */
  url?: string;
  socketFactory?: (url: string) => SocketLike;
  now?: () => number;
  setInterval?: (fn: () => void, ms: number) => unknown;
  clearInterval?: (handle: unknown) => void;
}

const OPEN = 1;
const CONNECTING = 0;

export function defaultSignalingUrl(loc: Pick<Location, 'protocol' | 'host'> = location): string {
  return `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}${SIGNALING_PATH}`;
}

export class SignalingClient implements SignalingChannel {
  private socket: SocketLike | null = null;
  private heartbeat: unknown = null;
  private lastReceivedAt = 0;
  private nonce = 0;
  private asked: { nonce: number; at: number } | null = null;
  private roundTripMs: number | null = null;
  private checking: ReturnType<typeof setTimeout> | null = null;
  private closed = false;
  private closeEmitted = false;
  private readonly listeners: { [E in SignalingEvent]: Set<(p: SignalingEventMap[E]) => void> } = {
    open: new Set(),
    message: new Set(),
    close: new Set(),
    error: new Set(),
  };
  private readonly now: () => number;

  constructor(private readonly options: SignalingClientOptions = {}) {
    this.now = options.now ?? (() => Date.now());
  }

  connect(): void {
    if (this.socket || this.closed) return;
    const url = this.options.url ?? defaultSignalingUrl();
    const socket = this.options.socketFactory
      ? this.options.socketFactory(url)
      : (new WebSocket(url) as unknown as SocketLike);
    this.socket = socket;
    socket.onopen = () => {
      this.lastReceivedAt = this.now();
      this.startHeartbeat();
      this.emit('open', undefined);
    };
    socket.onmessage = (ev) => {
      this.lastReceivedAt = this.now();
      const parsed = parseServerMessage(ev.data);
      if (!parsed.ok) {
        // The server was updated while this page stayed open: nothing it says can be read here.
        if (parsed.code === 'version_mismatch')
          this.emit('message', {
            v: PROTOCOL_VERSION,
            type: 'error',
            code: 'version_mismatch',
            fatal: true,
          });
        return; // drop malformed frames silently (never echo payloads)
      }
      const msg = parsed.message;
      if (msg.type === 'ping') {
        this.send(msg.nonce === undefined ? { type: 'pong' } : { type: 'pong', nonce: msg.nonce });
        return;
      }
      if (msg.type === 'pong') {
        if (this.asked && msg.nonce === this.asked.nonce)
          this.roundTripMs = this.lastReceivedAt - this.asked.at;
        return;
      }
      this.emit('message', msg);
    };
    socket.onerror = () => this.emit('error', undefined);
    socket.onclose = (ev) => this.finish({ code: ev.code, local: this.closed, reason: 'network' });
  }

  send(message: ClientOutbound): boolean {
    const socket = this.socket;
    if (!socket || socket.readyState !== OPEN) return false;
    try {
      socket.send(encodeMessage(message));
      return true;
    } catch {
      return false;
    }
  }

  bufferedAmount(): number {
    return this.socket?.bufferedAmount ?? 0;
  }

  getRoundTripMs(): number | null {
    return this.roundTripMs;
  }

  check(): void {
    if (this.checking !== null || this.socket?.readyState !== OPEN) return;
    const asked = this.now();
    this.ping();
    this.checking = setTimeout(() => {
      this.checking = null;
      if (this.lastReceivedAt < asked) this.timedOut();
    }, CHECK_TIMEOUT_MS);
  }

  private ping(): void {
    this.asked = { nonce: ++this.nonce, at: this.now() };
    this.send({ type: 'ping', nonce: this.nonce });
  }

  /** Silent for too long: this socket is dead, whatever the browser thinks. */
  private timedOut(): void {
    this.closed = true;
    try {
      this.socket?.close(4000);
    } catch {
      /* ignore */
    }
    this.finish({ code: 4000, local: true, reason: 'timeout' });
  }

  on<E extends SignalingEvent>(
    event: E,
    listener: (payload: SignalingEventMap[E]) => void,
  ): Unsubscribe {
    const set = this.listeners[event] as Set<(p: SignalingEventMap[E]) => void>;
    set.add(listener);
    return () => {
      set.delete(listener);
    };
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.stopHeartbeat();
    const socket = this.socket;
    if (!socket) return;
    const wasLive = socket.readyState === OPEN || socket.readyState === CONNECTING;
    try {
      socket.close(1000);
    } catch {
      /* already closing */
    }
    if (wasLive) this.finish({ code: 1000, local: true, reason: 'closed' });
  }

  private finish(info: SignalingCloseInfo): void {
    this.stopHeartbeat();
    if (this.closeEmitted) return;
    this.closeEmitted = true;
    this.closed = true;
    if (this.socket) {
      this.socket.onopen = this.socket.onmessage = this.socket.onclose = this.socket.onerror = null;
    }
    this.emit('close', info);
  }

  private startHeartbeat(): void {
    const setIv = this.options.setInterval ?? ((fn, ms) => setInterval(fn, ms));
    this.heartbeat = setIv(() => {
      if (this.now() - this.lastReceivedAt > HEARTBEAT_TIMEOUT_MS) {
        this.timedOut();
        return;
      }
      this.ping();
    }, HEARTBEAT_INTERVAL_MS);
  }

  private stopHeartbeat(): void {
    if (this.checking !== null) clearTimeout(this.checking);
    this.checking = null;
    if (this.heartbeat === null) return;
    (this.options.clearInterval ?? ((h) => clearInterval(h as number)))(this.heartbeat);
    this.heartbeat = null;
  }

  private emit<E extends SignalingEvent>(event: E, payload: SignalingEventMap[E]): void {
    for (const l of [...this.listeners[event]] as ((p: SignalingEventMap[E]) => void)[]) l(payload);
  }
}
