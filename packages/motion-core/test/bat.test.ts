import { describe, expect, it } from 'vitest';
import { BatReader, SwingReader, degreesBetween, type BodyDetection, type Swing } from '../src';
import { batter, quiet, seeded, swings, type Batter, type Key } from './fixtures/batter';

/** A bat pointing `deg` round from the player's right (90 = up), as the app reports it. */
function holding(d: BodyDetection, deg: number, sure = 0.7, roomKnown = true): BodyDetection {
  const a = (deg * Math.PI) / 180;
  const handle = { x: 0.5, y: 0.5 };
  const tip = { x: 0.5 - (Math.cos(a) * 0.3) / (16 / 9), y: 0.5 - Math.sin(a) * 0.3 };
  return { ...d, held: { handle, tip, sure, roomKnown } };
}
const body = batter(quiet['stand']!, 0, 0);
const nothing = (roomKnown = true) => holding(body, 0, 0, roomKnown);
/** Straight up at 90, straight down at -90. */
const at = (deg: number) => ({
  x: Math.cos((deg * Math.PI) / 180),
  y: Math.sin((deg * Math.PI) / 180),
});

describe('a real bat in the hands', () => {
  it('is there after three readings and stays while it is hidden for a moment', () => {
    const r = new BatReader();
    r.update(holding(body, -80), 0);
    r.update(holding(body, -80), 140);
    expect(r.getState(140).look).toBe('none');
    r.update(holding(body, -80), 280);
    expect(r.getState(280).look).toBe('seen');
    expect(
      degreesBetween(r.getState(280).readings.at(-1)!, { t: 0, ...at(-80) } as never),
    ).toBeLessThan(1);
    for (let t = 420; t < 3000; t += 140) r.update(nothing(), t);
    expect(r.getState(3000).look).toBe('seen');
    for (let t = 3000; t < 5000; t += 140) r.update(nothing(), t);
    expect(r.getState(5000).look).toBe('none');
  });

  it('is off without an app that looks for it, and asks for the empty room when it needs it', () => {
    const r = new BatReader();
    for (let t = 0; t < 2000; t += 100) r.update(body, t);
    expect(r.getState(2000).look).toBe('off');
    for (let t = 2000; t < 3000; t += 100) r.update(nothing(false), t);
    expect(r.getState(3000).look).toBe('room');
    r.update(nothing(true), 3100);
    expect(r.getState(3100).look).toBe('none');
  });

  it('does not believe one reading that points somewhere else', () => {
    const r = new BatReader();
    for (let t = 0; t < 600; t += 100) r.update(holding(body, -85), t);
    r.update(holding(body, 60), 600);
    expect(r.getState(600).readings.at(-1)!.y).toBeLessThan(-0.9);
    r.update(holding(body, 65), 700);
    expect(r.getState(700).readings.at(-1)!.y).toBeGreaterThan(0.8);
  });
});

/**
 * Where the bat points while a stroke is played, as [ms, degrees], for a right-hander; `null` from
 * then on: it points at the camera or is a blur, and the camera finds nothing.
 */
type Turn = readonly (readonly [ms: number, deg: number | null])[];
const turns: Readonly<Record<'drive' | 'pull' | 'cut', Turn>> = {
  drive: [
    [400, -75],
    [800, 70],
    [900, 75],
    [1000, -88],
    [1120, -200],
    [1250, -250],
  ],
  pull: [
    [400, -75],
    [800, 60],
    [900, 45],
    [930, 25],
    [935, null],
    [1010, null],
    [1015, 185],
    [1250, 150],
  ],
  cut: [
    [400, -75],
    [800, 70],
    [900, 65],
    [1020, 0],
    [1150, -25],
    [1300, -30],
  ],
};
const turnAt = (turn: Turn, ms: number): number | null => {
  const k = turn.findIndex((q) => q[0] >= ms);
  if (k === 0) return turn[0]![1];
  if (k < 0) return turn.at(-1)![1];
  const [a, b] = [turn[k - 1]!, turn[k]!];
  if (a[1] === null || b[1] === null) return null;
  return a[1] + ((b[1] - a[1]) * (ms - a[0])) / (b[0] - a[0]);
};

function play(keys: readonly Key[], turn: Turn, b: Batter = {}, hz = 20, start = 0, seed = 5) {
  const reader = new SwingReader();
  const rnd = seeded(seed);
  const found: Swing[] = [];
  for (let ms = -1500 + start; ms < 1400; ms += 1000 / hz) {
    const t = Math.max(0, ms);
    const deg = turnAt(turn, t);
    const d = batter(keys, t, ms + 5000, { noise: 1, ...b }, rnd);
    const now = (deg ?? 0) + rnd() * 6;
    const s = reader.update(
      holding(d, b.side === 'left' ? 180 - now : now, deg === null ? 0 : 0.7),
      ms + 5000,
    );
    if (s) found.push(s);
  }
  return { found, state: reader.getState() };
}

describe('a swing with a real bat', () => {
  it('plays the stroke that the bat played, for both hands', () => {
    let right = 0,
      all = 0;
    for (const name of ['drive', 'pull', 'cut'] as const)
      for (const side of ['right', 'left'] as const)
        for (const hz of [12, 20])
          for (let start = 0; start < 80; start += 20) {
            const { found, state } = play(swings[name]!, turns[name], { side }, hz, start);
            expect(found.length, `${name} ${side} ${hz}`).toBeGreaterThan(0);
            expect(state.bat?.look).toBe('seen');
            all++;
            if (found[0]!.stroke === name) right++;
          }
    expect(right / all).toBeGreaterThan(0.75);
  });

  it('counts a flick of the wrists that hardly moves the hands', () => {
    const hands: Key[] = [
      [0, 0.12, 0.1, 0.0],
      [900, 0.12, 0.1, 0.0],
      [1100, 0.02, 0.22, 0.12],
      [1300, 0.02, 0.24, 0.12],
    ];
    const flick: Turn = [
      [900, 60],
      [1100, -110],
      [1300, -120],
    ];
    expect(play(hands, flick).found.length).toBeGreaterThan(0);
    // The same hands with the bat held still are no swing.
    expect(
      play(hands, [
        [0, 60],
        [1300, 62],
      ]).found,
    ).toHaveLength(0);
  });

  it('never takes waiting, tapping or lifting the bat for a swing', () => {
    const lift: Record<string, Turn> = {
      stand: [
        [0, -80],
        [2000, -78],
      ],
      backlift: [
        [500, -75],
        [900, 70],
        [2000, 72],
      ],
      taps: [
        [300, -85],
        [500, -70],
        [700, -85],
        [900, -70],
        [1100, -85],
      ],
    };
    for (const [name, turn] of Object.entries(lift))
      for (let seed = 1; seed <= 15; seed++)
        for (const hz of [7, 20])
          expect(play(quiet[name]!, turn, {}, hz, 0, seed * 31).found, name).toHaveLength(0);
  });

  it('says no stroke without a bat', () => {
    const reader = new SwingReader();
    let swing: Swing | null = null;
    for (let ms = -1500; ms < 1400; ms += 50)
      swing =
        reader.update(batter(swings['drive']!, Math.max(0, ms), ms + 5000), ms + 5000) ?? swing;
    expect(swing).not.toBeNull();
    expect(swing!.stroke ?? null).toBeNull();
    expect(reader.getState().bat?.look ?? 'off').toBe('off');
  });
});
