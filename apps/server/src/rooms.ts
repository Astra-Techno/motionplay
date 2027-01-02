import {
  CLIENT_MESSAGE_SENDERS,
  HOST_GRACE_MS,
  PHONE_HOLD_MS,
  isRoomToken,
  type ClientMessage,
  type ErrorCode,
  type PeerLeftReason,
  type ServerMessage,
  type SocketRole,
} from '../../../packages/shared/src/index.js';
import { generatePublicId, generateRoomToken, tokensEqual } from './security.js';

type WithoutVersion<T> = T extends unknown ? Omit<T, 'v'> : never;
/** A server message without the version stamp (the transport adds it). */
export type Outgoing = WithoutVersion<ServerMessage>;

/** What the room manager needs from a connection. Framework-free. */
export interface Peer {
  /** Server-assigned. Never set from client payloads. */
  role: SocketRole;
  /** Set once the peer is in a room. */
  roomId: string | undefined;
  /** Send a protocol message. Must never throw. */
  send(message: Outgoing): void;
  /** Close the underlying connection (after any queued send). */
  close(): void;
}

export interface RoomLogger {
  (event: string, fields?: { roomId?: string | undefined; role?: SocketRole | undefined }): void;
}

export interface RoomManagerOptions {
  ttlSeconds: number;
  /** Monotonic-ish millisecond clock; injectable for tests. */
  now?: () => number;
  log?: RoomLogger;
  /** Hard cap on concurrent rooms (a LAN game needs one). */
  maxRooms?: number;
  /** A room waits this long for a host whose socket dropped. Default HOST_GRACE_MS. */
  hostGraceMs?: number;
  /** A dropped phone keeps its place this long against other phones. Default PHONE_HOLD_MS. */
  phoneHoldMs?: number;
}

/** A phone that asked to join and has no answer yet. */
interface PendingJoin {
  peer: Peer;
  requestId: string;
  /** It showed the secret of this room's own phone. */
  known: boolean;
  ask: boolean;
  linked: boolean;
}

interface Room {
  id: string;
  token: string;
  /** The host's secret for `resume_room`. Never logged. */
  resume: string;
  /** Undefined while the host's socket is down and the room waits for it. */
  host: Peer | undefined;
  /** When to stop waiting; only meaningful without a host. */
  hostAwayUntil: number;
  /** The approved phone. */
  phone: Peer | undefined;
  /** That phone's secret, kept after it dropped. Never logged. */
  rejoin: string | undefined;
  /** Until then another phone needs a word from the host, also while no phone is there. */
  heldUntil: number;
  pending: PendingJoin | undefined;
  /** Only meaningful without a phone. */
  expiresAt: number;
}

/** Messages passed unchanged to the other peer of a paired room. Payloads are never logged. */
const RELAYED: ReadonlySet<ClientMessage['type']> = new Set<ClientMessage['type']>([
  'offer',
  'answer',
  'ice_candidate',
  'track_request',
  'track_status',
  'track',
  'link_probe',
  'link_report',
  'voice_offer',
  'command',
]);

export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly now: () => number;
  private readonly ttlMs: number;
  private readonly log: RoomLogger;
  private readonly maxRooms: number;
  private readonly hostGraceMs: number;
  private readonly phoneHoldMs: number;

  constructor(private readonly options: RoomManagerOptions) {
    this.now = options.now ?? (() => performance.now());
    this.ttlMs = options.ttlSeconds * 1000;
    this.log = options.log ?? (() => undefined);
    this.maxRooms = options.maxRooms ?? 100;
    this.hostGraceMs = options.hostGraceMs ?? HOST_GRACE_MS;
    this.phoneHoldMs = options.phoneHoldMs ?? PHONE_HOLD_MS;
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  /** Dispatch one validated client message from `peer`. The sender's role comes from the peer, never the payload. */
  handle(peer: Peer, message: ClientMessage): void {
    if (!CLIENT_MESSAGE_SENDERS[message.type].includes(peer.role)) {
      const roleBearing = peer.role !== 'unassigned';
      const code: ErrorCode =
        roleBearing &&
        (message.type === 'create_room' ||
          message.type === 'resume_room' ||
          message.type === 'join_room')
          ? 'duplicate_role'
          : 'unauthorized';
      this.error(peer, code, 'message not permitted');
      return;
    }
    switch (message.type) {
      case 'create_room':
        return this.createRoom(peer, message.rejoin, message.holdMs);
      case 'resume_room':
        return this.resumeRoom(peer, message.resume);
      case 'join_room':
        return this.joinRoom(peer, message.token, message.rejoin, message.linked ?? false);
      case 'leave_room':
        return this.leave(peer);
      case 'approve_join':
        return this.approve(peer, message.requestId, message.approved);
      case 'offer':
      case 'answer':
      case 'ice_candidate':
      case 'track_request':
      case 'track_status':
      case 'track':
      case 'link_probe':
      case 'link_report':
      case 'voice_offer':
      case 'command':
        return this.relay(peer, message);
      case 'ping':
      case 'pong':
        return; // heartbeat is handled by the transport layer
    }
  }

  private createRoom(peer: Peer, rejoin?: string, holdMs = 0): void {
    if (this.rooms.size >= this.maxRooms && !this.dropWaitingRoom()) {
      this.error(peer, 'rate_limited', 'too many rooms', true);
      return;
    }
    // A secret that another room uses stays with that room.
    const own = rejoin && !this.find((r) => r.rejoin, rejoin) ? rejoin : undefined;
    const room: Room = {
      id: generatePublicId(),
      token: generateRoomToken(),
      resume: generateRoomToken(),
      host: peer,
      hostAwayUntil: Infinity,
      phone: undefined,
      rejoin: own,
      heldUntil: own ? this.now() + Math.min(holdMs, this.phoneHoldMs) : -Infinity,
      pending: undefined,
      expiresAt: this.now() + this.ttlMs,
    };
    this.rooms.set(room.id, room);
    peer.role = 'host';
    peer.roomId = room.id;
    this.log('room_created', { roomId: room.id, role: 'host' });
    peer.send({
      type: 'room_created',
      roomId: room.id,
      token: room.token,
      resume: room.resume,
      ttlSeconds: this.options.ttlSeconds,
    });
  }

  /** Rooms that only wait for their host must not keep new ones out: the longest wait goes first. */
  private dropWaitingRoom(): boolean {
    let oldest: Room | undefined;
    for (const room of this.rooms.values()) {
      if (!room.host && (!oldest || room.hostAwayUntil < oldest.hostAwayUntil)) oldest = room;
    }
    if (oldest) this.closeRoom(oldest);
    return oldest !== undefined;
  }

  /** The host is back on a new socket, perhaps before the server noticed that the old one died. */
  private resumeRoom(peer: Peer, resume: string): void {
    const room = this.find((r) => r.resume, resume);
    if (room && !room.phone && this.now() >= room.expiresAt) this.expireRoom(room);
    if (!room || !this.rooms.has(room.id)) {
      this.error(peer, 'invalid_token', 'no such room');
      return;
    }
    const old = room.host;
    if (old) {
      old.role = 'unassigned';
      old.roomId = undefined;
      old.close();
    }
    room.host = peer;
    room.hostAwayUntil = Infinity;
    room.expiresAt = this.now() + this.ttlMs;
    peer.role = 'host';
    peer.roomId = room.id;
    this.log('room_resumed', { roomId: room.id, role: 'host' });
    peer.send({
      type: 'room_resumed',
      roomId: room.id,
      phone: room.phone !== undefined,
      ttlSeconds: this.options.ttlSeconds,
    });
    room.phone?.send({ type: 'peer_back' });
    if (room.pending) {
      room.pending.peer.send({ type: 'peer_back' });
      this.requestJoin(room, room.pending);
    }
  }

  private find(secretOf: (room: Room) => string | undefined, secret: string): Room | undefined {
    let found: Room | undefined;
    // Compare against every room in constant time per comparison; no early exit.
    for (const room of this.rooms.values()) {
      const own = secretOf(room);
      if (own !== undefined && tokensEqual(own, secret)) found = room;
    }
    return found;
  }

  private joinRoom(peer: Peer, token: string, rejoin: string | undefined, linked: boolean): void {
    if (!isRoomToken(token)) {
      this.error(peer, 'invalid_token', 'invalid token', true);
      return;
    }
    // The code that was scanned decides. A phone whose code is out of date finds the room it was in
    // by its own secret: that room has a new token after a server restart.
    const own = rejoin === undefined ? undefined : this.find((r) => r.rejoin, rejoin);
    const room = this.find((r) => r.token, token) ?? own;
    if (!room) {
      this.error(peer, 'invalid_token', 'invalid token', true);
      return;
    }
    if (!room.phone && this.now() >= room.expiresAt) {
      this.expireRoom(room);
      this.error(peer, 'expired_room', 'room expired', true);
      return;
    }
    const known = own === room;
    if (room.pending) {
      if (room.pending.known && !known) {
        this.error(peer, 'room_full', 'another phone is joining', true);
        return;
      }
      this.turnAway(room.pending.peer, known ? 'room_full' : 'join_rejected', 'a newer join');
      room.pending = undefined;
    }
    if (known && room.phone) {
      // The same phone on a new socket: the old one died silently (screen lock, Wi-Fi blip), and it
      // must not wait for the heartbeat timeout. Still one phone per room.
      this.evictPhone(room);
    }
    const ask = !known && (room.phone !== undefined || this.now() < room.heldUntil);
    const pending: PendingJoin = { peer, requestId: generatePublicId(), known, ask, linked };
    room.pending = pending;
    peer.role = 'phone';
    peer.roomId = room.id;
    this.log('join_requested', { roomId: room.id, role: 'phone' });
    if (room.host) this.requestJoin(room, pending);
    else peer.send({ type: 'peer_left', reason: 'disconnected' });
    if (ask) peer.send({ type: 'join_waiting' });
  }

  private requestJoin(room: Room, { requestId, ask, linked }: PendingJoin): void {
    room.host?.send({ type: 'join_requested', requestId, ask, linked });
  }

  private turnAway(peer: Peer, code: ErrorCode, why: string): void {
    peer.role = 'unassigned';
    peer.roomId = undefined;
    this.error(peer, code, why, true);
  }

  /** Removes the current phone in favour of the one that joins now. */
  private evictPhone(room: Room): void {
    const old = room.phone;
    if (!old) return;
    room.phone = undefined;
    room.expiresAt = this.now() + this.ttlMs;
    this.log('phone_replaced', { roomId: room.id, role: 'phone' });
    this.turnAway(old, 'room_full', 'replaced by another connection');
  }

  private approve(peer: Peer, requestId: string, approved: boolean): void {
    const room = this.roomOf(peer);
    const pending = room?.pending;
    if (!room || room.host !== peer || !pending || pending.requestId !== requestId) {
      this.error(peer, 'unauthorized', 'no matching join request');
      return;
    }
    room.pending = undefined;
    if (!approved) {
      this.log('join_rejected', { roomId: room.id, role: 'host' });
      this.turnAway(pending.peer, 'join_rejected', 'host declined');
      return;
    }
    this.evictPhone(room);
    room.phone = pending.peer;
    // A new phone gets a new secret: the one it replaces is a stranger from now on.
    const rejoin = pending.known && room.rejoin ? room.rejoin : generateRoomToken();
    room.rejoin = rejoin;
    this.log('paired', { roomId: room.id });
    peer.send({ type: 'joined', roomId: room.id, role: 'host', rejoin });
    pending.peer.send({ type: 'joined', roomId: room.id, role: 'phone', rejoin });
  }

  /** Either end goes on purpose: nothing is kept for it. */
  private leave(peer: Peer): void {
    const room = this.roomOf(peer);
    if (room && room.host === peer) {
      this.log('host_left', { roomId: room.id, role: 'host' });
      this.closeRoom(room);
    } else {
      this.disconnect(peer, 'left');
      peer.close();
    }
  }

  private relay(peer: Peer, message: ClientMessage): void {
    const room = this.roomOf(peer);
    if (!room || !RELAYED.has(message.type)) {
      this.error(peer, 'unauthorized', 'not in a room');
      return;
    }
    if (!room.phone || (peer !== room.host && peer !== room.phone)) {
      // A probe that crosses a phone's goodbye is no mistake.
      if (message.type !== 'link_probe') this.error(peer, 'unauthorized', 'room not paired');
      return;
    }
    const target = peer === room.host ? room.phone : room.host;
    if (!target) {
      // Streams: one result or report that finds no host is simply dropped.
      if (message.type === 'track' || message.type === 'link_report') return;
      this.error(peer, 'peer_unavailable', 'peer not connected');
      return;
    }
    const rest: Record<string, unknown> = { ...message };
    delete rest['v']; // the transport re-stamps the version
    target.send(rest as Outgoing);
  }

  /** Call when a peer's connection is gone. Idempotent. */
  disconnect(peer: Peer, reason: Exclude<PeerLeftReason, 'room_closed'> = 'disconnected'): void {
    const room = this.roomOf(peer);
    peer.roomId = undefined;
    if (!room) return;
    if (room.host === peer) {
      this.log('host_dropped', { roomId: room.id, role: 'host' });
      if (this.hostGraceMs <= 0) return this.closeRoom(room);
      // Its direct link to the phone may well work on: keep the room, and everybody in it.
      room.host = undefined;
      room.hostAwayUntil = this.now() + this.hostGraceMs;
      for (const p of [room.phone, room.pending?.peer]) p?.send({ type: 'peer_left', reason });
      return;
    }
    if (room.pending?.peer === peer) {
      room.host?.send({ type: 'join_cancelled', requestId: room.pending.requestId });
      room.pending = undefined;
      return;
    }
    if (room.phone === peer) {
      this.log('phone_left', { roomId: room.id, role: 'phone' });
      room.phone = undefined;
      room.heldUntil = reason === 'left' ? -Infinity : this.now() + this.phoneHoldMs;
      room.expiresAt = this.now() + this.ttlMs; // without a phone again: TTL restarts
      room.host?.send({ type: 'peer_left', reason });
    }
  }

  /** Expire rooms without a phone past their TTL, and rooms whose host stayed away. */
  sweep(): void {
    const t = this.now();
    for (const room of [...this.rooms.values()]) {
      if (!room.phone && t >= room.expiresAt) this.expireRoom(room);
      else if (!room.host && t >= room.hostAwayUntil) this.closeRoom(room);
    }
  }

  /** Close everything (shutdown). */
  closeAll(): void {
    for (const room of [...this.rooms.values()]) {
      this.rooms.delete(room.id);
      for (const p of [room.host, room.phone, room.pending?.peer]) {
        if (p) {
          p.roomId = undefined;
          p.close();
        }
      }
    }
  }

  /** The host is gone for good. */
  private closeRoom(room: Room): void {
    this.rooms.delete(room.id);
    this.log('room_closed', { roomId: room.id });
    for (const p of [room.phone, room.pending?.peer]) {
      if (!p) continue;
      p.roomId = undefined;
      p.send({ type: 'peer_left', reason: 'room_closed' });
      p.close();
    }
    const host = room.host;
    if (host) {
      host.roomId = undefined;
      host.close();
    }
  }

  private expireRoom(room: Room): void {
    this.rooms.delete(room.id);
    this.log('room_expired', { roomId: room.id });
    for (const p of [room.host, room.phone, room.pending?.peer]) {
      if (!p) continue;
      p.roomId = undefined;
      this.error(p, 'expired_room', 'room expired', true);
    }
  }

  private roomOf(peer: Peer): Room | undefined {
    return peer.roomId === undefined ? undefined : this.rooms.get(peer.roomId);
  }

  private error(peer: Peer, code: ErrorCode, message: string, fatal = false): void {
    peer.send({ type: 'error', code, message, fatal });
    if (fatal) peer.close();
  }
}
