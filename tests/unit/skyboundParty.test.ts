import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';
import {
  Run,
  easyDistance,
  easySpeed,
  partyRecover,
  partySeconds,
  partyTopSpeed,
} from '../../apps/web/src/games/skybound/run';
import { Demo } from '../../apps/web/src/games/skybound/demo';
import {
  IdleTimer,
  addResult,
  cleanName,
  clearBoard,
  defaultName,
  emptyParty,
  feedbackUrl,
  loadParty,
  nameLength,
  partyKey,
  rankOf,
  recentNames,
  saveParty,
  topTen,
  type PartyData,
} from '../../apps/web/src/games/skybound/party';

const party = (seed = 7, body = true) =>
  new Run(seededRandom(seed), undefined, body, false, false, true);

describe('Skybound party round', () => {
  it('ends after the round time, not at the Easy finish line', () => {
    const r = party();
    expect(r.easy).toBe(true);
    expect(r.timeLeft).toBe(partySeconds);
    // Run untouched: it crashes, gets up and keeps going until the time is up.
    while (!r.done && r.time < 200) r.advance(1 / 30);
    expect(r.time).toBeGreaterThanOrEqual(partySeconds);
    expect(r.time).toBeLessThan(partySeconds + 0.1);
    expect(r.timeLeft).toBe(0);
    expect(r.stumbles).toBeGreaterThan(0);
  });
  it('gets the runner up after a crash with the way ahead clear', () => {
    const r = party();
    r.objects.length = 0;
    r.objects.push({ kind: 'barrier', at: 6, x: 0, y: 0, taken: false });
    r.objects.push({ kind: 'hurdle', at: 12, x: 0, y: 0, taken: false });
    r.objects.push({ kind: 'coin', at: 9, x: 0, y: 0.88, taken: false });
    while (!r.hit) r.advance(1 / 60);
    const at = r.distance;
    r.advance(partyRecover - 0.05);
    expect(r.hit).toBe('barrier');
    expect(r.done).toBe(false);
    r.advance(0.1);
    expect(r.hit).toBeNull();
    expect(r.stumbles).toBe(1);
    expect(r.objects.map((o) => o.kind)).toEqual(['coin']);
    r.advance(1);
    expect(r.distance).toBeGreaterThan(at + 2);
    expect(r.hit).toBeNull();
  });
  it('speeds up slowly from the Easy pace and never stops at the Easy finish', () => {
    const r = party(3, false);
    expect(r.speed).toBe(easySpeed);
    const demo = new Demo(seededRandom(3));
    demo.run = r;
    let top = 0,
      late = 0;
    while (!r.done) {
      demo.advance(1 / 30);
      top = Math.max(top, r.speed);
      if (!r.rush && !r.hit && r.time > partySeconds - 5) late = r.speed;
    }
    expect(top).toBeLessThanOrEqual(partyTopSpeed + 2.01); // a sun rush adds 2 with the keyboard
    expect(late).toBeGreaterThan(easySpeed + 1.5);
    expect(r.distance).toBeGreaterThan(easyDistance * 0.8);
  });
  it('lets the attract demo play whole rounds without crashing', () => {
    for (const seed of [1, 42, 2026, 31_12]) {
      const demo = new Demo(seededRandom(seed));
      const first = demo.run;
      let crashes = 0,
        hit = false;
      while (demo.run === first && !first.done) {
        demo.advance(1 / 60);
        if (first.hit && !hit) crashes++;
        hit = !!first.hit;
      }
      expect(crashes).toBe(0);
      expect(first.score).toBeGreaterThan(500);
      demo.advance(1 / 60);
      expect(demo.run).not.toBe(first); // the loop starts over
    }
  });
});

describe('party scoreboard', () => {
  const result = (name: string, score: number, metres = score / 2, at = 0) => ({
    name,
    score,
    metres,
    coins: 3,
    at,
  });
  it('ranks scores, counts rounds and marks a new high score', () => {
    let d: PartyData = emptyParty;
    const first = addResult(d, result('Anu', 900));
    expect(first.rank).toBe(1);
    expect(first.highScore).toBe(false); // nobody to beat yet
    d = first.data;
    const second = addResult(d, result('Ravi', 700, 350, 1));
    expect(second.rank).toBe(2);
    d = second.data;
    const third = addResult(d, result('Meena', 1200, 600, 2));
    expect(third.rank).toBe(1);
    expect(third.highScore).toBe(true);
    d = third.data;
    expect(d.rounds).toBe(3);
    expect(topTen(d.entries).map((e) => e.name)).toEqual(['Meena', 'Anu', 'Ravi']);
    expect(rankOf(d.entries, second.entry.id)).toBe(3);
  });
  it('breaks ties by distance, then by who got there first', () => {
    let d: PartyData = emptyParty;
    d = addResult(d, result('A', 500, 200, 1)).data;
    d = addResult(d, result('B', 500, 300, 2)).data;
    d = addResult(d, result('C', 500, 300, 3)).data;
    expect(topTen(d.entries).map((e) => e.name)).toEqual(['B', 'C', 'A']);
  });
  it('shows only the top ten but ranks everyone', () => {
    let d: PartyData = emptyParty;
    for (let i = 0; i < 14; i++) d = addResult(d, result(`P${i}`, i * 10)).data;
    expect(topTen(d.entries)).toHaveLength(10);
    const low = addResult(d, result('Low', 5));
    expect(low.rank).toBe(14); // only the 0 score is lower
    expect(topTen(low.data.entries).some((e) => e.name === 'Low')).toBe(false);
  });
  it('gives unnamed players the round number and cleans typed names', () => {
    expect(defaultName(emptyParty)).toBe('Player 1');
    const placed = addResult(emptyParty, result('   ', 10));
    expect(placed.entry.name).toBe('Player 1');
    expect(defaultName(placed.data)).toBe('Player 2');
    expect(cleanName('  Big \n  Bro\u0007  ')).toBe('Big Bro');
    expect(cleanName('x'.repeat(40))).toHaveLength(nameLength);
  });
  it('offers recent typed names for quick picking, without repeats', () => {
    let d: PartyData = emptyParty;
    for (const [n, at] of [
      ['Anu', 1],
      ['Player 2', 2],
      ['ravi', 3],
      ['Anu', 4],
    ] as const)
      d = addResult(d, result(n, 10, 5, at)).data;
    expect(recentNames(d)).toEqual(['Anu', 'ravi']);
  });
  it('keeps the feedback link but starts a new night empty', () => {
    const d = { ...addResult(emptyParty, result('A', 10)).data, feedbackUrl: 'https://f.io/x' };
    const night = clearBoard(d);
    expect(night.entries).toEqual([]);
    expect(night.rounds).toBe(0);
    expect(night.feedbackUrl).toBe('https://f.io/x');
    expect(addResult(night, result('B', 1)).entry.id).not.toBe(d.entries[0]!.id);
  });
  it('saves on the device and ignores broken or foreign data', () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
    };
    expect(loadParty(storage)).toEqual(emptyParty);
    const d = addResult(emptyParty, result('Anu', 900)).data;
    expect(saveParty(storage, d)).toBe(true);
    expect(loadParty(storage)).toEqual(d);
    map.set(partyKey, '{"entries":[{"name":""}]}');
    expect(loadParty(storage)).toEqual(emptyParty);
    map.set(partyKey, 'not json');
    expect(loadParty(storage)).toEqual(emptyParty);
    expect(loadParty(null)).toEqual(emptyParty);
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(saveParty(full, d)).toBe(false);
  });
  it('accepts only web addresses as the feedback link', () => {
    expect(feedbackUrl('forms.gle/abc123')).toBe('https://forms.gle/abc123');
    expect(feedbackUrl(' https://docs.google.com/forms/d/x/viewform ')).toBe(
      'https://docs.google.com/forms/d/x/viewform',
    );
    expect(feedbackUrl('')).toBeNull();
    expect(feedbackUrl('javascript:alert(1)')).toBeNull();
    expect(feedbackUrl('hello')).toBeNull();
    expect(feedbackUrl('ftp://x.com/a')).toBeNull();
  });
});

describe('attract loop timer', () => {
  it('starts after a quiet while and stops when someone shows up', () => {
    const t = new IdleTimer(20_000);
    expect(t.update(19_000, false)).toBe(false);
    expect(t.update(1_000, false)).toBe(true);
    expect(t.update(16, false)).toBe(true);
    expect(t.update(16, true)).toBe(false);
    t.update(25_000, false);
    expect(t.active).toBe(true);
    t.poke();
    expect(t.active).toBe(false);
    expect(t.update(5_000, false)).toBe(false);
  });
});
