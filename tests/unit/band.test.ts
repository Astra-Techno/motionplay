import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Conductor,
  createBand,
  type PlannedNote,
  type Song,
} from '../../packages/game-kit/src/game/band';
import { danceSong, instruments, rallySong } from '../../apps/web/src/games/wall-volley/songs';

const song: Song = {
  bpm: 120,
  stepsPerBeat: 2,
  steps: 4,
  parts: [
    { sound: 'low', notes: [{ step: 0 }, { step: 2 }] },
    { sound: 'high', from: 0.5, notes: [{ step: 1, rate: 2, volume: 0.5 }] },
  ],
};

describe('the band', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('plans every note once, on its step, over and over', () => {
    const c = new Conductor(song, 10);
    const notes = [...c.due(10, 10.6, 1), ...c.due(10.4, 11.6, 1)];
    expect(notes.map((n) => [n.sound, Number(n.at.toFixed(2))])).toEqual([
      ['low', 10],
      ['high', 10.25],
      ['low', 10.5],
      ['low', 11],
      ['high', 11.25],
      ['low', 11.5],
    ]);
    expect(notes[1]).toMatchObject({ rate: 2, volume: 0.5, pan: 0 });
    expect(c.beatAt(11)).toBeCloseTo(2);
  });
  it('lets parts join with the energy, from the next beat on', () => {
    const c = new Conductor(song, 0);
    expect(c.due(0, 0.2, 0).map((n) => n.sound)).toEqual(['low']);
    expect(c.due(0.1, 0.4, 1)).toEqual([]);
    expect(c.due(0.4, 1.4, 1).map((n) => n.sound)).toEqual(['low', 'low', 'high']);
  });
  it('drops what was missed while the page slept', () => {
    const c = new Conductor(song, 0);
    c.due(0, 0.3, 0);
    expect(c.due(60.1, 60.6, 0).map((n) => n.at)).toEqual([60.5]);
  });
  it('plays, keeps the beat without sound, and stops', () => {
    let now: number | null = 5;
    const out: PlannedNote[] = [];
    const cut = vi.fn();
    const band = createBand({ now: () => now, start: (n) => out.push(n), cut });
    band.play(song);
    expect(out.map((n) => n.sound)).toEqual(['low']);
    const before = out.length;
    band.play(song);
    expect(out).toHaveLength(before);
    now = null;
    vi.advanceTimersByTime(1000);
    expect(band.beat).toBeCloseTo(2, 1);
    band.play(null);
    expect(band.beat).toBeNull();
    expect(cut).toHaveBeenCalledTimes(2);
    band.dispose();
  });
  it.each([
    ['dance', danceSong],
    ['rally', rallySong],
  ])('has only notes the %s song’s instruments can play', (_, song) => {
    for (const part of song.parts) {
      expect(Object.keys(instruments)).toContain(part.sound);
      for (const n of part.notes) {
        expect(Number.isInteger(n.step) && n.step >= 0 && n.step < song.steps).toBe(true);
        expect(n.volume!).toBeGreaterThan(0);
        expect(n.volume!).toBeLessThanOrEqual(1);
      }
    }
  });
});
