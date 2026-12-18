import {
  CLIENT_MESSAGE_SENDERS,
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
}

interface Room {
  id: string;
  token: string;
  host: Peer;
  phone: Peer | undefined;
  /** Join request awaiting host approval. */
  requestId: string | undefined;
  paired: boolean;
  /** Only meaningful while !paired. */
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
]);

export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly now: () => number;
  private readonly ttlMs: number;
  private readonly log: RoomLogger;
  private readonly maxRooms: number;

  constructor(private readonly options: RoomManagerOptions) {
    this.now = options.now ?? (() => performance.now());
    this.ttlMs = options.ttlSeconds * 1000;
    this.log = options.log ?? (() => undefined);
    this.maxRooms = options.maxRooms ?? 100;
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  /** Dispatch one validated client message from `peer`. The sender's role comes from the peer, never the payload. */
  handle(peer: Peer, message: ClientMessage): void {
    if (!CLIENT_MESSAGE_SENDERS[message.type].includes(peer.role)) {
      const roleBearing = peer.role !== 'unassigned';
      const code: ErrorCode =
        roleBearing && (message.type === 'create_room' || message.type === 'join_room')
          ? 'duplicate_role'
          : 'unauthorized';
      this.error(peer, code, 'message not permitted');
      return;
    }
    switch (message.type) {
      case 'create_room':
        return this.createRoom(peer);
      case 'join_room':
        return this.joinRoom(peer, message.token);
      case 'approve_join':
        return this.approve(peer, message.requestId, message.approved);
      case 'offer':
      case 'answer':
      case 'ice_candidate':
      case 'track_request':
      case 'track_status':
      case 'track':
        return this.relay(peer, message);
      case 'ping':
      case 'pong':
        return; // heartbeat is handled by the transport layer
    }
  }

  private createRoom(peer: Peer): void {
    if (this.rooms.size >= this.maxRooms) {
      this.error(peer, 'rate_limited', 'too many rooms', true);
      return;
    }
    const room: Room = {
      id: generatePublicId(),
      token: generateRoomToken(),
      host: peer,
      phone: undefined,
      requestId: undefined,
      paired: false,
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
      ttlSeconds: this.options.ttlSeconds,
    });
  }

  private findByToken(token: string): Room | undefined {
    let found: Room | undefined;
    // Compare against every room in constant time per comparison; no early exit.
    for (const room of this.rooms.values()) {
      if (tokensEqual(room.token, token)) found = room;
    }
    return found;
  }

  private joinRoom(peer: Peer, token: string): void {
    if (!isRoomToken(token)) {
      this.error(peer, 'invalid_token', 'invalid token', true);
      return;
    }
    const room = this.findByToken(token);
    if (!room) {
      this.error(peer, 'invalid_token', 'invalid token', true);
      return;
    }
    if (!room.paired && this.now() >= room.expiresAt) {
      this.expireRoom(room);
      this.error(peer, 'expired_room', 'room expired', true);
      return;
    }
    if (room.phone) {
      // Newest valid join wins: a phone whose socket died silently (screen lock, Wi-Fi blip) must be
      // able to rejoin at once instead of waiting for the heartbeat timeout. Still one phone per room.
      this.evictPhone(room, room.phone);
    }
    peer.role = 'phone';
    peer.roomId = room.id;
    room.phone = peer;
    room.requestId = generatePublicId();
    this.log('join_requested', { roomId: room.id, role: 'phone' });
    room.host.send({ type: 'join_requested', requestId: room.requestId });
  }

  /** Removes the current phone in favour of a newer join with the same token. */
  private evictPhone(room: Room, old: Peer): void {
    room.phone = undefined;
    room.requestId = undefined;
    room.paired = false;
    room.expiresAt = this.now() + this.ttlMs;
    old.role = 'unassigned';
    old.roomId = undefined;
    this.log('phone_replaced', { roomId: room.id, role: 'phone' });
    this.error(old, 'room_full', 'replaced by a newer connection', true);
    room.host.send({ type: 'peer_left', reason: 'disconnected' });
  }

  private approve(peer: Peer, requestId: string, approved: boolean): void {
    const room = this.roomOf(peer);
    if (!room || room.host !== peer || !room.phone || room.requestId !== requestId || room.paired) {
      this.error(peer, 'unauthorized', 'no matching join request');
      return;
    }
    const phone = room.phone;
    room.requestId = undefined;
    if (!approved) {
      room.phone = undefined;
      phone.role = 'unassigned';
      phone.roomId = undefined;
      this.log('join_rejected', { roomId: room.id, role: 'host' });
      this.error(phone, 'join_rejected', 'host declined', true);
      return;
    }
    room.paired = true;
    this.log('paired', { roomId: room.id });
    room.host.send({ type: 'joined', roomId: room.id, role: 'host' });
    phone.send({ type: 'joined', roomId: room.id, role: 'phone' });
  }

  private relay(peer: Peer, message: ClientMessage): void {
    const room = this.roomOf(peer);
    if (!room || !RELAYED.has(message.type)) {
      this.error(peer, 'unauthorized', 'not in a room');
      return;
    }
    if (!room.paired) {
      this.error(peer, 'unauthorized', 'room not paired');
      return;
    }
    const target = peer === room.host ? room.phone : room.host;
    if (!target) {
      // Tracking results are a stream: one that finds no host is simply dropped.
      if (message.type === 'track') return;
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
      this.log('host_left', { roomId: room.id, role: 'host' });
      this.rooms.delete(room.id);
      const phone = room.phone;
      if (phone) {
        phone.roomId = undefined;
        phone.send({ type: 'peer_left', reason: reason === 'timeout' ? 'timeout' : 'room_closed' });
        phone.close();
      }
      return;
    }
    if (room.phone === peer) {
      this.log('phone_left', { roomId: room.id, role: 'phone' });
      room.phone = undefined;
      room.requestId = undefined;
      room.paired = false;
      room.expiresAt = this.now() + this.ttlMs; // unpaired again: TTL restarts
      room.host.send({ type: 'peer_left', reason });
    }
  }

  /** Expire unpaired rooms past their TTL. Call periodically. */
  sweep(): void {
    const t = this.now();
    for (const room of [...this.rooms.values()]) {
      if (!room.paired && t >= room.expiresAt) this.expireRoom(room);
    }
  }

  /** Close everything (shutdown). */
  closeAll(): void {
    for (const room of [...this.rooms.values()]) {
      this.rooms.delete(room.id);
      for (const p of [room.host, room.phone]) {
        if (p) {
          p.roomId = undefined;
          p.close();
        }
      }
    }
  }

  private expireRoom(room: Room): void {
    this.rooms.delete(room.id);
    this.log('room_expired', { roomId: room.id });
    for (const p of [room.host, room.phone]) {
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
