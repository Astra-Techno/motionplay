// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';
import { defaultStyle } from '../../packages/game-kit/src/player/style';
import {
  ArmWatch,
  bestKeyOf,
  bestKeys,
  calmOf,
  extraOf,
  freshPlay,
  paceOf,
  play,
  wishesOf,
} from '../../apps/web/src/games/wall-volley/play';
import { Rally, heights, type Wishes } from '../../apps/web/src/games/wall-volley/rally';
import { words } from '../../apps/web/src/games/wall-volley/words';

/** Plays every ball with the right shot and looks at where the balls come. */
function balls(wishes: Wishes, n = 120) {
  const r = new Rally(seededRandom(8), undefined, wishes);
  const seen = { heights: new Set<number>(), far: 0, rings: new Set<number>() };
  for (let i = 0; i < 200_000 && r.hits < n; i++) {
    const was = r.phase;
    r.advance(1 / 60);
    if (was !== 'incoming' && r.phase === 'incoming') {
      seen.heights.add(r.arrival.y);
      seen.far = Math.max(seen.far, Math.abs(r.arrival.x - r.x));
    }
    for (const t of r.targets) if (!t.gold) seen.rings.add(t.r);
    r.steer(r.arrival.x);
    const cue = r.cue;
    if (cue?.now) r.show(cue.shot);
  }
  expect(r.hits).toBe(n);
  return seen;
}

describe('Wall Volley for every body', () => {
  it('sends no ball above the head with easy arms, and none to squat for where that is not wanted', () => {
    expect(balls({}).heights).toEqual(new Set([heights.high, heights.mid, heights.low]));
    expect(balls({ noHigh: true }).heights).toEqual(new Set([heights.mid, heights.low]));
    expect(balls(wishesOf({ ...defaultStyle, seated: true }, true)).heights).toEqual(
      new Set([heights.mid]),
    );
  });
  it('brings the balls to somebody on a chair, and makes the rings larger when asked', () => {
    expect(balls({ near: true }).far).toBeLessThan(0.6);
    expect(balls({}).far).toBeGreaterThan(1);
    const [usual] = balls({}, 20).rings;
    const [large] = balls({ bigger: true }, 20).rings;
    expect(large).toBeGreaterThan(usual! * 1.3);
  });
  it('costs no life in the short challenge and in free practice', () => {
    const r = new Rally(seededRandom(8), undefined, { endless: true });
    for (let i = 0; i < 6000; i++) r.advance(1 / 60); // plays nothing
    expect([r.lives, r.done]).toEqual([3, false]);
  });
});

describe('Wall Volley levels', () => {
  it('stay as fast as chosen, and only "Follows you" follows', () => {
    const tempo = (level: Parameters<typeof paceOf>[0], calm = 1) => {
      const p = paceOf(level, 0.9, calm);
      const before = p.tempo;
      for (let i = 0; i < 20; i++) p.hit(true);
      return [before, p.tempo];
    };
    for (const level of ['easy', 'normal', 'advanced'] as const) {
      const [a, b] = tempo(level);
      expect(a).toBe(b);
    }
    expect(tempo('easy')[0]).toBeLessThan(tempo('normal')[0]!);
    expect(tempo('normal')[0]).toBeLessThan(tempo('advanced')[0]!);
    const [from, to] = tempo('adaptive');
    expect(to).toBeGreaterThan(from!);
    expect(tempo('adaptive', 0.85)[0]).toBeCloseTo(0.9 * 0.85);
    expect(calmOf({ slower: true }, true)).toBeLessThan(calmOf({ slower: true }, false));
    expect([extraOf({ longerWindows: true }), extraOf({ longerWindows: false })]).toEqual([
      0.15, 0,
    ]);
  });
  it('have best lists of their own, and the old one stays what it was', () => {
    expect(new Set(bestKeys).size).toBe(4 * 4 * 2);
    expect(bestKeyOf('rally', 'adaptive', false)).toBe('wallvolley.rally.v1');
  });
  it('begin from the level chosen for all games', () => {
    Object.assign(play, { way: 'free', gentle: true });
    freshPlay({ ...defaultStyle, level: 'easy' });
    expect(play).toEqual({ way: 'rally', level: 'easy', gentle: false });
    freshPlay();
    expect(play.level).toBe('adaptive');
  });
});

describe('the arms', () => {
  it('are reminded of each other when one does nearly all, and not at every ball', () => {
    const a = new ArmWatch();
    const said = Array.from({ length: 30 }, () => a.swing('right'));
    expect(said[9]).toBe('left');
    expect(said.filter(Boolean)).toHaveLength(2);
    const b = new ArmWatch();
    for (let i = 0; i < 40; i++) expect(b.swing(i % 2 ? 'left' : 'right')).toBeNull();
  });
  it('hang for a moment now and then', () => {
    const a = new ArmWatch();
    let rests = 0;
    for (let t = 0; t < 240; t += 0.1) rests += +a.advance(0.1);
    expect(rests).toBe(3);
  });
});

it('the new words are there in both languages, with the same gaps', () => {
  for (const [key, { en, ta }] of Object.entries(words)) {
    expect(ta.match(/\{\w\}/g)?.length, key).toBe(en.match(/\{\w\}/g)?.length);
    expect(ta, key).toMatch(/[\u0b80-\u0bff]/);
  }
});
