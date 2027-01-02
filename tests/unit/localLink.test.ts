import { describe, expect, it } from 'vitest';
import {
  LINK_NONE,
  LinkStatsTracker,
  encodeLinkPing,
  encodeLinkPong,
  parseLinkPing,
} from '../../packages/game-kit/src/transport/localLink';
import { linkModeWords } from '../../packages/game-kit/src/transport/pairingWords';

function fakeTracker(startMs = 0) {
  let t = startMs;
  const tracker = new LinkStatsTracker(() => t);
  return {
    tracker,
    set(ms: number) {
      t = ms;
    },
    advance(ms: number) {
      t += ms;
    },
  };
}

describe('LinkStatsTracker route mode', () => {
  it('starts as LINK_NONE', () => {
    const { tracker } = fakeTracker();
    expect(tracker.snapshot()).toEqual(LINK_NONE);
    expect(LINK_NONE).toEqual({
      mode: 'none',
      rttMs: null,
      jitterMs: null,
      directShare: 0,
      directCount: 0,
      relayCount: 0,
    });
  });

  it('follows the majority route in the window; a tie reads internet', () => {
    const { tracker } = fakeTracker();
    tracker.recordRoute('server');
    expect(tracker.snapshot().mode).toBe('internet');
    tracker.recordRoute('direct');
    expect(tracker.snapshot().mode).toBe('internet'); // 1 direct, 1 relay: tie
    tracker.recordRoute('direct');
    expect(tracker.snapshot().mode).toBe('local'); // 2 direct, 1 relay
    tracker.recordRoute('server');
    tracker.recordRoute('server');
    const snap = tracker.snapshot();
    expect(snap.mode).toBe('internet'); // 2 direct, 3 relay
    expect(snap.directCount).toBe(2);
    expect(snap.relayCount).toBe(3);
  });

  it('reports directShare over the window only, counts cumulative', () => {
    const { tracker, set } = fakeTracker();
    tracker.recordRoute('direct');
    tracker.recordRoute('direct');
    tracker.recordRoute('server');
    expect(tracker.snapshot().directShare).toBeCloseTo(2 / 3);
    set(1500);
    tracker.recordRoute('server');
    expect(tracker.snapshot().directShare).toBeCloseTo(2 / 4);
    set(2000); // the t=0 routes reach age 2000 and expire
    const snap = tracker.snapshot();
    expect(snap.directShare).toBe(0); // only the t=1500 relay route remains
    expect(snap.mode).toBe('internet');
    expect(snap.directCount).toBe(2);
    expect(snap.relayCount).toBe(2);
  });

  it('keeps the last mode when the window empties (no flicker)', () => {
    const { tracker, advance } = fakeTracker();
    tracker.recordRoute('direct');
    expect(tracker.snapshot().mode).toBe('local');
    advance(1999);
    expect(tracker.snapshot().mode).toBe('local');
    advance(1); // age exactly 2000: expired
    const snap = tracker.snapshot();
    expect(snap.mode).toBe('local');
    expect(snap.directShare).toBe(0);
    expect(snap.directCount).toBe(1);
  });

  it('accepts an explicit route timestamp and ignores non-finite ones', () => {
    const { tracker, set } = fakeTracker(5000);
    tracker.recordRoute('direct', Number.NaN);
    tracker.recordRoute('server', Number.POSITIVE_INFINITY);
    expect(tracker.snapshot()).toEqual(LINK_NONE);
    tracker.recordRoute('direct', 5000);
    expect(tracker.snapshot().mode).toBe('local');
    set(7000);
    expect(tracker.snapshot().directShare).toBe(0);
  });

  it('setConnecting overrides stale evidence until a route arrives', () => {
    const { tracker } = fakeTracker();
    tracker.recordRoute('direct');
    tracker.recordRtt(12);
    tracker.setConnecting();
    const snap = tracker.snapshot();
    expect(snap.mode).toBe('connecting');
    expect(snap.directShare).toBe(0);
    expect(snap.directCount).toBe(1); // cumulative counts and RTT are kept
    expect(snap.rttMs).toBe(12);
    tracker.recordRoute('server');
    expect(tracker.snapshot().mode).toBe('internet');
  });

  it('reset returns to LINK_NONE, channel flag included', () => {
    const { tracker } = fakeTracker();
    tracker.setChannelOpen(true);
    tracker.recordRoute('direct');
    tracker.recordRoute('server');
    tracker.recordRtt(30);
    tracker.reset();
    expect(tracker.snapshot()).toEqual(LINK_NONE);
  });
});

describe('LinkStatsTracker channel open/close', () => {
  it('open with no routes is local; close with no relay history is connecting', () => {
    const { tracker } = fakeTracker();
    tracker.setChannelOpen(true);
    expect(tracker.snapshot().mode).toBe('local');
    expect(tracker.snapshot().directShare).toBe(0);
    tracker.setChannelOpen(false);
    expect(tracker.snapshot().mode).toBe('connecting');
    tracker.recordRoute('server'); // fallback relay takes over
    expect(tracker.snapshot().mode).toBe('internet');
  });

  it('route traffic in the window wins over the open flag', () => {
    const { tracker } = fakeTracker();
    tracker.setChannelOpen(true);
    tracker.recordRoute('server');
    tracker.recordRoute('server');
    tracker.recordRoute('direct');
    expect(tracker.snapshot().mode).toBe('internet');
    tracker.setChannelOpen(false);
    expect(tracker.snapshot().mode).toBe('internet'); // route-derived fallback
  });

  it('close with an empty window but relay history falls back to internet', () => {
    const { tracker, advance } = fakeTracker();
    tracker.recordRoute('server');
    advance(5000); // window empty, relay history remains
    tracker.setChannelOpen(true);
    expect(tracker.snapshot().mode).toBe('local');
    tracker.setChannelOpen(false);
    expect(tracker.snapshot().mode).toBe('internet');
  });

  it('close before anything happened stays none', () => {
    const { tracker } = fakeTracker();
    tracker.setChannelOpen(false);
    expect(tracker.snapshot()).toEqual(LINK_NONE);
  });
});

describe('LinkStatsTracker RTT and jitter', () => {
  it('smooths RTT and jitter with EMA alpha 0.25', () => {
    const { tracker } = fakeTracker();
    tracker.recordRtt(100);
    expect(tracker.snapshot().rttMs).toBe(100);
    expect(tracker.snapshot().jitterMs).toBeNull(); // needs a previous sample
    tracker.recordRtt(140);
    expect(tracker.snapshot().rttMs).toBeCloseTo(110); // 0.25*140 + 0.75*100
    expect(tracker.snapshot().jitterMs).toBeCloseTo(40); // |140 - 100|
    tracker.recordRtt(120);
    expect(tracker.snapshot().rttMs).toBeCloseTo(112.5); // 0.25*120 + 0.75*110
    expect(tracker.snapshot().jitterMs).toBeCloseTo(35); // 0.25*20 + 0.75*40
  });

  it('ignores negative and non-finite samples without touching the previous', () => {
    const { tracker } = fakeTracker();
    tracker.recordRtt(-1);
    tracker.recordRtt(Number.NaN);
    tracker.recordRtt(Number.POSITIVE_INFINITY);
    expect(tracker.snapshot().rttMs).toBeNull();
    tracker.recordRtt(100);
    tracker.recordRtt(-50);
    tracker.recordRtt(140);
    expect(tracker.snapshot().jitterMs).toBeCloseTo(40); // still vs 100
    tracker.recordRtt(0); // zero is a valid sample
    expect(tracker.snapshot().rttMs).toBeCloseTo(0.25 * 0 + 0.75 * 110);
  });
});

describe('link ping codec', () => {
  it('encodes the exact wire format', () => {
    expect(encodeLinkPing(7)).toBe('{"type":"mp_ping","id":7}');
    expect(encodeLinkPong(7)).toBe('{"type":"mp_pong","id":7}');
    expect(encodeLinkPing(0)).toBe('{"type":"mp_ping","id":0}');
  });

  it('round-trips ping and pong', () => {
    expect(parseLinkPing(encodeLinkPing(0))).toEqual({ kind: 'ping', id: 0 });
    expect(parseLinkPing(encodeLinkPong(42))).toEqual({ kind: 'pong', id: 42 });
    expect(parseLinkPing(encodeLinkPing(Number.MAX_SAFE_INTEGER))).toEqual({
      kind: 'ping',
      id: Number.MAX_SAFE_INTEGER,
    });
  });

  it('rejects malformed text without throwing', () => {
    const malformed = [
      '',
      'not json',
      'null',
      '[]',
      '{}',
      '{"type":"mp_ping"}',
      '{"id":1}',
      '{"type":"mp_ping","id":1,"extra":2}',
      '{"type":"ping","id":1}',
      '{"type":"MP_PING","id":1}',
      '{"type":"mp_ping","id":-1}',
      '{"type":"mp_ping","id":1.5}',
      '{"type":"mp_ping","id":"1"}',
      '{"type":"mp_ping","id":null}',
      '{"type":"mp_ping","id":9007199254740993}',
      '{"type":"mp_ping","id":NaN}',
      ' '.repeat(50) + encodeLinkPing(1), // over the 64-char cap
    ];
    for (const text of malformed) {
      expect(parseLinkPing(text), text).toBeNull();
    }
  });
});

describe('linkModeWords', () => {
  it('gives the English line for each mode', () => {
    expect(linkModeWords('local', 'en')).toBe('Same Wi-Fi · direct link');
    expect(linkModeWords('internet', 'en')).toBe('Internet link');
    expect(linkModeWords('connecting', 'en')).toBe('Finding the fastest link…');
    expect(linkModeWords('none', 'en')).toBe('');
  });

  it('gives the Tamil line for each mode', () => {
    expect(linkModeWords('local', 'ta')).toBe('ஒரே Wi-Fi · நேரடி இணைப்பு');
    expect(linkModeWords('internet', 'ta')).toBe('இணைய இணைப்பு');
    expect(linkModeWords('connecting', 'ta')).toBe('வேகமான இணைப்பைத் தேடுகிறோம்…');
    expect(linkModeWords('none', 'ta')).toBe('');
  });
});
