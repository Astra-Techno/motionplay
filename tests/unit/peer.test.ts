import { describe, expect, it, vi } from 'vitest';
import { TRACK_CHANNEL_LABEL } from '../../packages/shared/src/index';
import {
  DATA_CHANNEL_MAX_BUFFERED,
  HostPeer,
  PhonePeer,
  type PeerEvents,
  type PeerSignal,
  type DataChannelLike,
  type RtcPeerConnectionLike,
} from '../../packages/game-kit/src/transport/peer';

class FakePc implements RtcPeerConnectionLike {
  connectionState = 'new';
  iceConnectionState = 'new';
  remoteDescription: unknown = null;
  onicecandidate: RtcPeerConnectionLike['onicecandidate'] = null;
  ontrack: RtcPeerConnectionLike['ontrack'] = null;
  onconnectionstatechange: (() => void) | null = null;
  oniceconnectionstatechange: (() => void) | null = null;
  log: string[] = [];
  transceivers: { kind: string; direction: string }[] = [];
  addedTracks: unknown[] = [];
  candidates: unknown[] = [];
  closeCount = 0;
  sender = { replaceTrack: vi.fn(async () => undefined) };
  options: { iceServers?: unknown } | undefined;

  addTransceiver(kind: 'video', init: { direction: 'recvonly' }): unknown {
    this.transceivers.push({ kind, direction: init.direction });
    this.log.push('addTransceiver');
    return {};
  }
  addTrack(track: MediaStreamTrack): { replaceTrack(t: MediaStreamTrack | null): Promise<void> } {
    this.addedTracks.push(track);
    this.log.push('addTrack');
    return this.sender;
  }
  async createOffer(): Promise<{ sdp?: string }> {
    this.log.push('createOffer');
    return { sdp: 'offer-sdp' };
  }
  async createAnswer(): Promise<{ sdp?: string }> {
    this.log.push('createAnswer');
    return { sdp: 'answer-sdp' };
  }
  async setLocalDescription(): Promise<void> {
    this.log.push('setLocal');
  }
  async setRemoteDescription(d: { type: string }): Promise<void> {
    this.log.push(`setRemote:${d.type}`);
    this.remoteDescription = d;
  }
  async addIceCandidate(c: { candidate: string }): Promise<void> {
    if (!this.remoteDescription) throw new Error('no remote description');
    this.log.push(`addIce:${c.candidate}`);
    this.candidates.push(c);
  }
  close(): void {
    this.closeCount++;
  }
  setState(s: string): void {
    this.connectionState = s;
    this.onconnectionstatechange?.();
  }
  localCandidate(c: string | null): void {
    this.onicecandidate?.({ candidate: c === null ? null : { toJSON: () => ({ candidate: c }) } });
  }
}

function events() {
  const signals: PeerSignal[] = [];
  const states: string[] = [];
  const errors: string[] = [];
  const ev: PeerEvents = {
    onSignal: (s) => signals.push(s),
    onState: (s) => states.push(s),
    onError: (e) => errors.push(e.code),
  };
  return { ev, signals, states, errors };
}

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('HostPeer', () => {
  it('adds a recvonly video transceiver, offers, and applies the answer', async () => {
    const pc = new FakePc();
    const { ev, signals } = events();
    const host = new HostPeer(ev, () => pc);
    await host.start();
    expect(pc.transceivers).toEqual([{ kind: 'video', direction: 'recvonly' }]);
    expect(pc.log).toEqual(['addTransceiver', 'createOffer', 'setLocal']);
    expect(signals).toEqual([{ type: 'offer', sdp: 'offer-sdp' }]);
    await host.handleSignal({ type: 'answer', sdp: 'a' });
    expect(pc.log.at(-1)).toBe('setRemote:answer');
  });

  it('buffers remote candidates until the answer is applied, in order', async () => {
    const pc = new FakePc();
    const host = new HostPeer(events().ev, () => pc);
    await host.start();
    await host.handleSignal({ type: 'ice_candidate', candidate: { candidate: 'c1' } });
    await host.handleSignal({ type: 'ice_candidate', candidate: { candidate: 'c2' } });
    expect(pc.candidates).toHaveLength(0);
    await host.handleSignal({ type: 'answer', sdp: 'a' });
    expect(pc.log.slice(-3)).toEqual(['setRemote:answer', 'addIce:c1', 'addIce:c2']);
    await host.handleSignal({ type: 'ice_candidate', candidate: { candidate: 'c3' } });
    expect(pc.log.at(-1)).toBe('addIce:c3');
    // end-of-candidates marker is not passed to the connection
    await host.handleSignal({ type: 'ice_candidate', candidate: null });
    expect(pc.candidates).toHaveLength(3);
  });

  it('sends local candidates only after the offer, then the end marker', async () => {
    const pc = new FakePc();
    const { ev, signals } = events();
    const host = new HostPeer(ev, () => pc);
    pc.localCandidate('early'); // before start: buffered
    pc.localCandidate(null);
    expect(signals).toEqual([]);
    await host.start();
    expect(signals.map((s) => s.type)).toEqual(['offer', 'ice_candidate', 'ice_candidate']);
    expect(signals[1]).toEqual({ type: 'ice_candidate', candidate: { candidate: 'early' } });
    expect(signals[2]).toEqual({ type: 'ice_candidate', candidate: null });
    pc.localCandidate('late');
    expect(signals.at(-1)).toEqual({ type: 'ice_candidate', candidate: { candidate: 'late' } });
  });

  it('maps connection states and surfaces ICE failure as an error', () => {
    const pc = new FakePc();
    const { ev, states, errors } = events();
    new HostPeer(ev, () => pc);
    pc.setState('connecting');
    pc.setState('connected');
    pc.setState('connected'); // duplicate ignored
    pc.setState('disconnected');
    pc.setState('failed');
    expect(states).toEqual(['connecting', 'connected', 'disconnected', 'failed']);
    expect(errors).toEqual(['connection_failed']);
  });

  it('exposes the remote stream via ontrack', () => {
    const pc = new FakePc();
    const onTrack = vi.fn();
    new HostPeer({ ...events().ev, onTrack }, () => pc);
    const stream = { id: 's' } as unknown as MediaStream;
    pc.ontrack?.({ track: {} as MediaStreamTrack, streams: [stream] });
    expect(onTrack).toHaveBeenCalledWith(stream);
  });

  it('dispose is idempotent, closes once and removes handlers', async () => {
    const pc = new FakePc();
    const { ev, signals } = events();
    const host = new HostPeer(ev, () => pc);
    host.dispose();
    host.dispose();
    expect(pc.closeCount).toBe(1);
    expect(pc.onicecandidate).toBeNull();
    expect(pc.ontrack).toBeNull();
    expect(pc.onconnectionstatechange).toBeNull();
    await host.start();
    expect(signals).toEqual([]);
  });
});

describe('PhonePeer', () => {
  const track = { kind: 'video' } as unknown as MediaStreamTrack;

  it('answers only after an offer, with the camera track attached', async () => {
    const pc = new FakePc();
    const { ev, signals } = events();
    const phone = new PhonePeer(ev, () => pc);
    await phone.setTrack(track);
    await flush();
    expect(signals).toEqual([]);
    expect(pc.log).toEqual([]);
    await phone.handleSignal({ type: 'offer', sdp: 'o' });
    expect(pc.log).toEqual(['setRemote:offer', 'addTrack', 'createAnswer', 'setLocal']);
    expect(pc.addedTracks).toEqual([track]);
    expect(signals).toEqual([{ type: 'answer', sdp: 'answer-sdp' }]);
  });

  it('waits for the camera track before answering', async () => {
    const pc = new FakePc();
    const { ev, signals } = events();
    const phone = new PhonePeer(ev, () => pc);
    const pending = phone.handleSignal({ type: 'offer', sdp: 'o' });
    await flush();
    expect(signals).toEqual([]);
    await phone.setTrack(track);
    await pending;
    expect(signals.map((s) => s.type)).toEqual(['answer']);
  });

  it('buffers candidates that arrive before the offer, then flushes them', async () => {
    const pc = new FakePc();
    const phone = new PhonePeer(events().ev, () => pc);
    await phone.setTrack(track);
    await phone.handleSignal({ type: 'ice_candidate', candidate: { candidate: 'c1' } });
    expect(pc.candidates).toHaveLength(0);
    await phone.handleSignal({ type: 'offer', sdp: 'o' });
    expect(pc.log.indexOf('addIce:c1')).toBeGreaterThan(pc.log.indexOf('setRemote:offer'));
    expect(pc.candidates).toHaveLength(1);
  });

  it('ignores answers and a second offer; replaceTrack on later setTrack', async () => {
    const pc = new FakePc();
    const phone = new PhonePeer(events().ev, () => pc);
    await phone.setTrack(track);
    await phone.handleSignal({ type: 'answer', sdp: 'x' });
    expect(pc.log).toEqual([]);
    await phone.handleSignal({ type: 'offer', sdp: 'o' });
    await phone.handleSignal({ type: 'offer', sdp: 'o2' });
    expect(pc.log.filter((l) => l === 'setRemote:offer')).toHaveLength(1);
    const next = { kind: 'video', id: 'n' } as unknown as MediaStreamTrack;
    await phone.setTrack(next);
    expect(pc.sender.replaceTrack).toHaveBeenCalledWith(next);
  });

  it('pauses and resumes the video without renegotiating, also before the answer', async () => {
    const pc = new FakePc();
    const phone = new PhonePeer(events().ev, () => pc);
    await phone.setTrack(track);
    await phone.setVideoPaused(true); // the phone tracks: no video from the start
    await phone.handleSignal({ type: 'offer', sdp: 'o' });
    await flush();
    expect(pc.sender.replaceTrack).toHaveBeenLastCalledWith(null);
    const next = { kind: 'video', id: 'n' } as unknown as MediaStreamTrack;
    await phone.setTrack(next); // a camera switch while paused sends nothing
    expect(pc.sender.replaceTrack).toHaveBeenLastCalledWith(null);
    await phone.setVideoPaused(false);
    expect(pc.sender.replaceTrack).toHaveBeenLastCalledWith(next);
    expect(pc.log.filter((l) => l === 'createAnswer')).toHaveLength(1);
  });

  it('dispose is idempotent and does not stop the camera track', () => {
    const pc = new FakePc();
    const stop = vi.fn();
    const phone = new PhonePeer(events().ev, () => pc);
    void phone.setTrack({ stop } as unknown as MediaStreamTrack);
    phone.dispose();
    phone.dispose();
    expect(pc.closeCount).toBe(1);
    expect(stop).not.toHaveBeenCalled();
  });
});

class FakeChannel implements DataChannelLike {
  readyState = 'connecting';
  bufferedAmount = 0;
  onmessage: DataChannelLike['onmessage'] = null;
  sent: string[] = [];
  closed = false;
  constructor(readonly label: string) {}
  send(data: string): void {
    this.sent.push(data);
  }
  close(): void {
    this.closed = true;
    this.readyState = 'closed';
  }
}

/** A peer connection that also has data channels. */
class FakeDataPc extends FakePc {
  channels: Array<{ label: string; init: unknown }> = [];
  made: FakeChannel[] = [];
  ondatachannel: RtcPeerConnectionLike['ondatachannel'] = null;
  createDataChannel(label: string, init: { ordered: boolean; maxRetransmits: number }) {
    this.channels.push({ label, init });
    this.log.push('createDataChannel');
    const c = new FakeChannel(label);
    this.made.push(c);
    return c;
  }
}

describe('tracking data channel', () => {
  it('host opens one unordered channel without resends before the offer, and passes text on', async () => {
    const pc = new FakeDataPc();
    const data: string[] = [];
    const { ev } = events();
    const host = new HostPeer({ ...ev, onData: (t) => data.push(t) }, () => pc);
    await host.start();
    expect(pc.channels).toEqual([
      { label: TRACK_CHANNEL_LABEL, init: { ordered: false, maxRetransmits: 0 } },
    ]);
    expect(pc.log.indexOf('createDataChannel')).toBeLessThan(pc.log.indexOf('createOffer'));
    const channel = pc.made[0]!;
    channel.onmessage?.({ data: 'hello' });
    channel.onmessage?.({ data: new ArrayBuffer(4) }); // binary is ignored
    expect(data).toEqual(['hello']);
    host.dispose();
    expect(channel.closed).toBe(true);
    channel.onmessage?.({ data: 'late' });
    expect(data).toEqual(['hello']);
  });

  it('host without data channel support still offers video', async () => {
    const pc = new FakePc();
    const { ev, signals } = events();
    await new HostPeer(ev, () => pc).start();
    expect(signals).toEqual([{ type: 'offer', sdp: 'offer-sdp' }]);
  });

  it('phone sends only on an open, unclogged tracking channel', () => {
    const pc = new FakeDataPc();
    const phone = new PhonePeer(events().ev, () => pc);
    expect(phone.sendData('a')).toBe(false); // no channel yet
    const other = new FakeChannel('something-else');
    other.readyState = 'open';
    pc.ondatachannel?.({ channel: other });
    expect(phone.sendData('b')).toBe(false);
    const channel = new FakeChannel(TRACK_CHANNEL_LABEL);
    pc.ondatachannel?.({ channel });
    expect(phone.sendData('c')).toBe(false); // still connecting
    channel.readyState = 'open';
    expect(phone.sendData('d')).toBe(true);
    channel.bufferedAmount = DATA_CHANNEL_MAX_BUFFERED + 1;
    expect(phone.sendData('e')).toBe(false); // backed up: the server relay takes it
    channel.bufferedAmount = 0;
    expect(phone.sendData('f')).toBe(true);
    expect(channel.sent).toEqual(['d', 'f']);
    phone.dispose();
    expect(channel.closed).toBe(true);
    expect(phone.sendData('g')).toBe(false);
  });
});
