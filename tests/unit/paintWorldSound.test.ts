/** Paint Your World's notes, music and own songs: what plays when. How it sounds is for ears. */
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Conductor } from '../../packages/game-kit/src/game/band';
import { shiftFor } from '../../apps/web/src/games/paint-your-world/audio/key';
import {
  BEATS,
  chance,
  scaleOf,
  songOf,
  themeFor,
  themeIds,
} from '../../apps/web/src/games/paint-your-world/audio/music';
import {
  HandMusic,
  TONIC,
  Voices,
  harmony,
  instruments,
  noteAt,
  pitched,
  scales,
  stepFor,
  type HandSound,
  type PlayedNote,
} from '../../apps/web/src/games/paint-your-world/audio/notes';

const folder = 'apps/web/src/games/paint-your-world/audio/files';
const hand = (o: Partial<HandSound> = {}): HandSound => ({
  side: 'right',
  painting: true,
  x: 0,
  y: 0,
  pace: 5,
  voice: 'piano',
  ...o,
});
interface Heard extends PlayedNote {
  readonly at: number;
}
/** Plays `seconds` of painting at so many frames a second. */
function play(
  music: HandMusic,
  seconds: number,
  at: (t: number) => readonly HandSound[],
  { fps = 60, bpm = 66 } = {},
): Heard[] {
  const out: Heard[] = [];
  for (let i = 0; i < seconds * fps; i++) {
    const t = 5 + i / fps;
    music.frame(t);
    for (const h of at(t - 5)) {
      const n = music.hand(h, t, { beat: (t * bpm) / 60, bpm });
      if (n) out.push({ ...n, at: t + n.delay });
    }
  }
  return out;
}
const pitchOf = (n: PlayedNote): number =>
  Math.round(Number(/\d+$/.exec(n.sound)![0]) + 12 * Math.log2(n.rate));
const inScale = (note: number, scale: readonly number[]): boolean =>
  scale.includes((((note - TONIC) % 12) + 12) % 12);

describe('the notes of the hands', () => {
  it('counts a scale through its octaves', () => {
    expect([0, 1, 4, 5, 6, -1].map((s) => noteAt(scales.mohanam, s))).toEqual([
      50, 52, 59, 62, 64, 47,
    ]);
    expect(stepFor(-1)).toBe(0);
    expect(stepFor(1)).toBe(10);
  });
  it('gives higher notes higher up, always of the scale', () => {
    for (const scale of Object.values(scales)) {
      const music = new HandMusic(chance(3));
      music.scale = scale;
      const notes = play(music, 20, (t) => [hand({ y: -1 + t / 10, pace: 3 })]);
      expect(notes.length).toBeGreaterThan(20);
      const pitch = notes.map(pitchOf);
      expect(pitch.every((p) => inScale(p, scale))).toBe(true);
      const third = Math.floor(pitch.length / 3);
      const mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length;
      expect(mean(pitch.slice(-third))).toBeGreaterThan(mean(pitch.slice(0, third)) + 9);
    }
  });
  it('plays no more than six notes a second a hand, at any frame rate and pace', () => {
    for (const fps of [12, 30, 60, 144])
      for (const bpm of [60, 72, 88]) {
        const notes = play(
          new HandMusic(chance(1)),
          20,
          (t) => [hand({ y: Math.sin(t * 9), pace: 40 })],
          { fps, bpm },
        );
        const at = notes.map((n) => n.at);
        const gaps = at.slice(1).map((v, i) => v - at[i]!);
        expect(Math.min(...gaps)).toBeGreaterThan(1 / 6);
        expect(notes.length).toBeGreaterThan(30);
      }
  });
  it('meets the beat, but answers the first touch at once', () => {
    const notes = play(new HandMusic(chance(5)), 10, (t) => [hand({ y: Math.sin(t) })]);
    expect(notes[0]!.at).toBeCloseTo(5, 3);
    for (const n of notes.slice(1)) {
      const quarter = ((n.at * 66) / 60) * 4;
      expect(Math.abs(quarter - Math.round(quarter))).toBeLessThan(1e-6);
    }
  });
  it('is louder and livelier for a quick hand, and silent for one at rest or lifted', () => {
    const run = (pace: number) =>
      play(new HandMusic(chance(2)), 12, (t) => [hand({ pace, y: Math.sin(t) })]);
    const loud = (l: Heard[]) => l.slice(3).reduce((a, n) => a + n.volume, 0) / (l.length - 3);
    expect(run(12).length).toBeGreaterThan(run(1).length * 1.5);
    expect(loud(run(12))).toBeGreaterThan(loud(run(1)));
    expect(run(0.1).length).toBe(1); // only the touch itself
    expect(play(new HandMusic(chance(2)), 5, () => [hand({ painting: false })])).toEqual([]);
    expect(play(new HandMusic(chance(2)), 5, () => [hand({ voice: 'none' })])).toEqual([]);
  });
  it('never jumps in loudness and follows the hand from side to side', () => {
    const notes = play(new HandMusic(chance(8)), 12, (t) => [
      hand({ pace: t % 2 < 1 ? 0.5 : 60, x: Math.sin(t) }),
    ]);
    notes.slice(1).forEach((n, i) => {
      expect(Math.abs(n.volume - notes[i]!.volume)).toBeLessThan(0.3);
      expect(n.volume).toBeLessThan(0.8);
      expect(Math.abs(n.pan)).toBeLessThanOrEqual(0.75);
    });
    expect(notes.some((n) => n.pan > 0.5) && notes.some((n) => n.pan < -0.5)).toBe(true);
  });
  it('keeps two hands in harmony, the left one below', () => {
    const heard = { left: [] as number[], right: [] as number[] };
    for (const [name, scale] of Object.entries(scales)) {
      const music = new HandMusic(chance(4));
      music.scale = scale;
      let other = { left: 0, right: 0 };
      for (let i = 0; i < 1800; i++) {
        const t = 5 + i / 60;
        music.frame(t);
        for (const side of ['right', 'left'] as const) {
          const y = Math.sin(t * (side === 'left' ? 0.7 : 1.1));
          const n = music.hand(hand({ side, y }), t, { beat: t * 1.1, bpm: 66 });
          if (!n) continue;
          const pitch = pitchOf(n);
          const beside = other[side === 'left' ? 'right' : 'left'];
          if (beside && t > 6)
            expect([0, 3, 4, 5, 7, 8, 9], name).toContain(Math.abs(pitch - beside) % 12);
          other = { ...other, [side]: pitch };
          if (t > 6) heard[side].push(pitch);
        }
      }
    }
    const mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length;
    expect(mean(heard.left)).toBeLessThan(mean(heard.right) - 8);
    expect(harmony(scales.mohanam, 1, TONIC)).not.toBe(1); // a whole tone apart: moved
  });
  it('has only so many voices', () => {
    const v = new Voices(3);
    expect([v.take(0, 1), v.take(0, 2), v.take(0, 3), v.take(0.5, 1)]).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(v.sounding(0.5)).toBe(3);
    expect(v.take(1.1, 1)).toBe(true);
    const music = new HandMusic(chance(6));
    const notes = play(music, 30, (t) => [
      hand({ voice: 'pad', pace: 30, y: Math.sin(t * 5) }),
      hand({ side: 'left', voice: 'pad', pace: 30, y: Math.cos(t * 4) }),
    ]);
    for (const n of notes)
      expect(
        notes.filter((m) => m.at <= n.at && m.at + m.seconds > n.at).length,
      ).toBeLessThanOrEqual(10);
  });
  it('uses recordings that exist, close to their own pitch', () => {
    for (const i of Object.values(instruments))
      for (let note = TONIC; note <= TONIC + 36; note++) {
        const { sound, rate } = pitched(i, note + 12 * i.octave);
        expect(existsSync(`${folder}/${sound}.ogg`), sound).toBe(true);
        expect(rate).toBeGreaterThan(0.45);
        expect(rate).toBeLessThan(2.3);
      }
  });
});

describe('the music', () => {
  it('has a theme for every mode and place', () => {
    expect(themeFor('free', null)).toBe('studio');
    expect(themeFor('symmetry', null)).toBe('kolam');
    expect(themeFor('galaxy', null)).toBe('galaxy');
    expect(themeFor('celebration', null)).toBe('celebration');
    const places = ['magical-forest', 'flower-garden', 'koi', 'underwater', 'rain', 'firefly'];
    expect([null, ...places].map((p) => themeFor('living', p))).toEqual([
      'forest',
      'forest',
      'garden',
      'pond',
      'under',
      'rain',
      'firefly',
    ]);
  });
  it.each(themeIds)('%s is a long song of our own files, in its scale, and never crowded', (id) => {
    const song = songOf(id);
    expect(songOf(id)).toBe(song);
    expect((song.steps / song.stepsPerBeat) * (60 / song.bpm)).toBeGreaterThan(120);
    for (const p of song.parts) {
      expect(existsSync(`${folder}/${p.sound}.ogg`), p.sound).toBe(true);
      for (const n of p.notes) {
        expect(Number.isInteger(n.step) && n.step >= 0 && n.step < song.steps).toBe(true);
        expect(n.volume).toBeLessThan(1.6);
        expect(n.rate ?? 1).toBeGreaterThan(0.45);
        expect(n.rate ?? 1).toBeLessThan(2.3);
        const pitch = /^(pad|space|piano|harp|chime|wood|deep|string)(\d\d)$/.exec(p.sound);
        if (pitch && p.sound !== 'deep38') {
          const note = Number(pitch[2]) + 12 * Math.log2(n.rate ?? 1);
          expect(note).toBeCloseTo(Math.round(note), 6);
          expect(inScale(Math.round(note), scaleOf(id)), `${id} ${p.sound} ${note}`).toBe(true);
        }
      }
    }
    // Everything at full energy: few enough notes for a small device.
    const c = new Conductor(song, 0);
    const beats = (BEATS * 60) / song.bpm;
    const notes = c.due(0, beats, 1);
    expect(notes.length / beats).toBeLessThan(7);
    expect(new Conductor(song, 0).due(0, beats, 0).length).toBeLessThan(notes.length * 0.8);
  });
});

describe("somebody's own song", () => {
  const song = (tonic: number, minor = false): Float32Array => {
    const rate = 22050;
    const out = new Float32Array(rate * 24);
    // I, V, vi, IV with a little tune: the most usual song there is.
    const chords = minor
      ? [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]] // prettier-ignore
      : [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [5, 9, 12]]; // prettier-ignore
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      for (const s of chords[Math.floor(t / 2) % 4]!)
        for (const n of [1, 2, 3])
          out[i]! += (Math.sin(2 * Math.PI * n * 440 * 2 ** ((tonic + s - 69) / 12) * t) * 0.1) / n;
    }
    return out;
  };
  it('moves the notes into its key', () => {
    for (const [tonic, shift] of [
      [62, 0],
      [64, 2],
      [60, -2],
      [67, 5],
      [57, -5],
    ] as const)
      // prettier-ignore
      expect(shiftFor(song(tonic), 22050), String(tonic)).toBe(shift);
  });
  it('plays a minor song with the tones of its major neighbour', () => {
    expect(shiftFor(song(59, true), 22050)).toBe(0); // B minor, D major
  });
  it('survives silence', () => {
    expect(Math.abs(shiftFor(new Float32Array(4000), 44100))).toBeLessThanOrEqual(6);
  });
});
