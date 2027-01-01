import { expect, it } from 'vitest';
import { RoomManager, type Outgoing, type Peer } from '../../apps/server/src/rooms';
import { PROTOCOL_VERSION } from '../../packages/shared/src/index';

function peer(): Peer & { got: Outgoing[]; closed: boolean } {
  const p = {
    role: 'unassigned' as const,
    roomId: undefined,
    got: [] as Outgoing[],
    closed: false,
    send: (m: Outgoing) => void p.got.push(m),
    close: () => void (p.closed = true),
  };
  return p;
}
const v = PROTOCOL_VERSION;

it('rooms that only wait for their host never keep new ones out', () => {
  const rooms = new RoomManager({ ttlSeconds: 300, maxRooms: 2, now: () => 0 });
  const [a, b, c, d] = [peer(), peer(), peer(), peer()];
  rooms.handle(a, { v, type: 'create_room' });
  rooms.handle(b, { v, type: 'create_room' });
  rooms.handle(c, { v, type: 'create_room' });
  expect(c.got).toMatchObject([{ type: 'error', code: 'rate_limited', fatal: true }]);
  rooms.disconnect(a);
  expect(rooms.roomCount).toBe(2); // it waits for its host
  rooms.handle(d, { v, type: 'create_room' });
  expect(d.got).toMatchObject([{ type: 'room_created' }]);
  expect(rooms.roomCount).toBe(2);
  expect(b.closed).toBe(false);
});

it('a room taken back on a new socket leaves the old one behind', () => {
  const rooms = new RoomManager({ ttlSeconds: 300, now: () => 0 });
  const [old, fresh] = [peer(), peer()];
  rooms.handle(old, { v, type: 'create_room' });
  const { resume } = old.got[0] as Extract<Outgoing, { type: 'room_created' }>;
  rooms.handle(fresh, { v, type: 'resume_room', resume });
  expect(fresh.got).toMatchObject([{ type: 'room_resumed', phone: false }]);
  expect(old.closed).toBe(true);
  rooms.disconnect(old); // its close arrives late and changes nothing
  expect(rooms.roomCount).toBe(1);
  rooms.handle(fresh, { v, type: 'leave_room' });
  expect(rooms.roomCount).toBe(0);
});
