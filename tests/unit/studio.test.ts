// @vitest-environment jsdom
/** The studio: formats, sizes, the song's beat, the countdown, saving, and that nothing stays. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NativeLink, NativeMessage } from '../../packages/game-kit/src/input/nativeApp';
import { parseNativeMessage } from '../../packages/game-kit/src/input/nativeApp';
import { findBeat } from '../../packages/game-kit/src/studio/beat';
import { chooseFormat, chooseSize, clipName, cover } from '../../packages/game-kit/src/studio/clip';
import { createClipRecorder, type Clip } from '../../packages/game-kit/src/studio/recorder';
import { PART_BYTES, saveInApp } from '../../packages/game-kit/src/studio/save';
import { readSong, songName } from '../../packages/game-kit/src/studio/song';
import { beatsAt } from '../../packages/game-kit/src/studio/studio';
import { Shelf, Take, countFrom, studio } from '../../apps/web/src/games/dance-twin/studio';

describe('the format of a clip', () => {
  it('is MP4 where the browser can write it, else WebM, else none', () => {
    expect(chooseFormat(() => true)?.extension).toBe('mp4');
    const webm = chooseFormat((m) => m.includes('webm') && m.includes('vp8'));
    expect(webm).toEqual({ mime: 'video/webm;codecs="vp8,opus"', extension: 'webm' });
    expect(chooseFormat(() => false)).toBeNull();
    expect(chooseFormat(null)).toBeNull();
  });
});

describe('the size of a clip', () => {
  const tv = { width: 1920, height: 1080 };
  const phone = { width: 1080, height: 2400 };
  it('follows the screen and stays within 9 to 16, with even sides', () => {
    expect(chooseSize(tv, { fps: 60, trackingHz: 0 })).toMatchObject({ width: 1280, height: 720 });
    expect(chooseSize(phone, { fps: 60, trackingHz: 25 })).toMatchObject({
      width: 720,
      height: 1280,
    });
    for (const width of [333, 777, 1001]) {
      const s = chooseSize({ width, height: 640 }, { fps: 30, trackingHz: 0 });
      expect([s.width % 2, s.height % 2]).toEqual([0, 0]);
    }
  });
  it('gets smaller on a busy device, and most of all when the dancer is followed slowly', () => {
    const side = (fps: number, trackingHz: number) => chooseSize(tv, { fps, trackingHz }).height;
    expect([side(60, 30), side(30, 30), side(12, 30), side(60, 7)]).toEqual([720, 540, 360, 360]);
  });
  it('cuts evenly at the edges', () => {
    expect(cover({ width: 640, height: 480 }, { width: 1280, height: 720 })).toEqual([
      0, 60, 640, 360,
    ]);
    const [x, y, w, h] = cover({ width: 640, height: 480 }, { width: 720, height: 1280 });
    expect([x, y, w, h]).toEqual([185, 0, 270, 480]);
  });
  it('gives the file a name that says when, not who', () => {
    const at = new Date(2027, 0, 8, 9, 5);
    expect(clipName('Dance Twin', at, { mime: '', extension: 'mp4' })).toBe(
      'motionplay-dance-twin-2027-01-08-0905.mp4',
    );
  });
});

/** Kick drums at this speed, the first after `offset` seconds. */
function drums(bpm: number, offset: number, seconds = 20, rate = 8000): Float32Array {
  const out = new Float32Array(rate * seconds);
  const period = 60 / bpm;
  let noise = 7;
  for (let i = 0; i < out.length; i++) {
    noise = (noise * 16807) % 2147483647;
    const t = i / rate - offset;
    const into = t < 0 ? 9 : t % period;
    out[i] =
      Math.exp(-into * 16) * Math.sin(2 * Math.PI * 65 * into) + 0.06 * (noise / 2 ** 30 - 1);
  }
  return out;
}

describe('the beat of an own song', () => {
  it('is found, with its first beat', () => {
    for (const [bpm, offset] of [
      [90, 0.3],
      [116, 0.1],
      [128, 0.22],
      [150, 0.05],
    ] as const) {
      const beat = findBeat(drums(bpm, offset), 8000)!;
      expect(Math.abs(beat.bpm - bpm), `${bpm}`).toBeLessThan(1.6);
      const period = 60 / bpm;
      const off = Math.abs(((beat.offset - offset + period * 1.5) % period) - period / 2);
      expect(off, `${bpm} offset`).toBeLessThan(0.06);
      expect(beat.sure).toBeGreaterThan(0.3);
    }
  });
  it('is not made up for silence or a short noise', () => {
    expect(findBeat(new Float32Array(8000 * 10), 8000)).toBeNull();
    expect(findBeat(drums(120, 0, 2), 8000)).toBeNull();
  });
  it('counts from the first beat, or at a usual pace without one', () => {
    expect(beatsAt(1.5, { bpm: 120, offset: 0.5, sure: 1 })).toBeCloseTo(2);
    expect(beatsAt(0.2, { bpm: 120, offset: 0.5, sure: 1 })).toBe(0);
    expect(beatsAt(60, null)).toBeCloseTo(110);
  });
});

describe('reading a song', () => {
  const file = (size = 1000) => ({
    name: 'Rowdy_Baby (remix).mp3',
    size,
    arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
  });
  const buffer = (duration: number) =>
    ({ duration, sampleRate: 8000, getChannelData: () => drums(120, 0) }) as unknown as AudioBuffer;
  it('gives its name and beat, or says what is wrong', async () => {
    const good = await readSong(file(), () => Promise.resolve(buffer(180)));
    expect(good.ok && [good.song.name, Math.round(good.song.beat!.bpm)]).toEqual([
      'Rowdy Baby (remix)',
      120,
    ]);
    const bad = async (size: number, decode: () => Promise<AudioBuffer>) => {
      const r = await readSong(file(size), decode);
      return r.ok ? 'ok' : r.problem;
    };
    expect(await bad(1e9, () => Promise.resolve(buffer(180)))).toBe('too_big');
    expect(await bad(10, () => Promise.resolve(buffer(3600)))).toBe('too_long');
    expect(await bad(10, () => Promise.reject(new Error('no audio track')))).toBe('no_sound');
    expect(songName('.mp3')).toBe('My song');
    expect(songName('a'.repeat(60) + '.m4a')).toHaveLength(28);
  });
});

describe('a take', () => {
  it('counts down, records for its length and ends once', () => {
    const take = new Take(3, 15);
    const events: [string, number][] = [];
    let t = 0;
    for (; t < 25; t += 0.05) {
      const now = take.advance(0.05);
      if (now.event) events.push([now.event, Math.round(t)]);
      if (now.event === 'end') break;
    }
    expect(events).toEqual([
      ['tick', 1],
      ['tick', 2],
      ['start', 3],
      ['end', 18],
    ]);
  });
  it('still begins and ends right with very long frames', () => {
    const take = new Take(3, 15);
    const events = [4, 4, 4, 4, 4].map((dt) => take.advance(dt).event);
    expect(events).toEqual(['start', null, null, null, 'end']);
  });
  it('leaves time to step back from a camera', () => {
    expect(countFrom(true)).toBeGreaterThan(countFrom(false));
  });
});

describe('the finished clip', () => {
  it('gives its address back when it is deleted or replaced', () => {
    const given: string[] = [];
    let n = 0;
    const shelf = new Shelf(
      () => `blob:${++n}`,
      (u) => given.push(u),
    );
    const clip = { blob: new Blob(['x']) } as Clip;
    shelf.put(clip);
    expect(studio.url).toBe('blob:1');
    shelf.put(clip);
    expect([studio.url, given]).toEqual(['blob:2', ['blob:1']]);
    shelf.clear();
    expect([studio.url, given, shelf.clip]).toEqual(['', ['blob:1', 'blob:2'], null]);
  });

  /** The app: puts the parts together as ClipSaver.java does. */
  function app(answer: (id: number) => NativeMessage | null) {
    const listeners = new Set<(m: NativeMessage) => void>();
    const sent: Record<string, unknown>[] = [];
    const link = {
      send(m: Record<string, unknown>) {
        sent.push(m);
        if (!m['last']) return;
        const a = answer(m['id'] as number);
        if (a) queueMicrotask(() => listeners.forEach((l) => l(a)));
      },
      subscribe(l: (m: NativeMessage) => void) {
        listeners.add(l);
        return () => listeners.delete(l);
      },
    } as unknown as NativeLink;
    return { link, sent, listeners };
  }
  const bytes = new Uint8Array(PART_BYTES * 2 + 100).map((_, i) => (i * 31) % 251);
  const clip = { blob: new Blob([bytes]), name: 'a.mp4', mime: 'video/mp4' };

  it('goes to the app in parts that make the same file again', async () => {
    const a = app((id) => ({ t: 'saved', id, ok: true, where: 'Movies/MotionPlay' }));
    expect(await saveInApp(clip, a.link)).toEqual({ ok: true, where: 'Movies/MotionPlay' });
    expect(a.sent.map((m) => [m['part'], m['last']])).toEqual([
      [0, false],
      [1, false],
      [2, true],
    ]);
    const all = Buffer.concat(a.sent.map((m) => Buffer.from(m['data'] as string, 'base64')));
    expect(all.equals(Buffer.from(bytes))).toBe(true);
    expect(a.listeners.size).toBe(0);
  });
  it('is not said to be saved when the app says no, or nothing', async () => {
    const no = app((id) => ({ t: 'saved', id, ok: false }));
    expect(await saveInApp(clip, no.link)).toEqual({ ok: false });
    const silent = app(() => null);
    expect(await saveInApp(clip, silent.link, 20)).toEqual({ ok: false });
    expect(parseNativeMessage('{"t":"saved","id":3,"ok":true,"where":"Movies"}')).toEqual({
      t: 'saved',
      id: 3,
      ok: true,
      where: 'Movies',
    });
    expect(parseNativeMessage('{"t":"saved","ok":true}')).toBeNull();
  });
});

describe('the recorder', () => {
  afterEach(() => vi.unstubAllGlobals());
  function setUp() {
    let drawn = 0;
    const ctx = new Proxy(
      {},
      { get: (_t, k) => (k === 'drawImage' ? () => void drawn++ : () => {}), set: () => true },
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    const tracks = { video: 0, audio: 0 };
    const track = (kind: 'video' | 'audio') => ({ stop: () => void tracks[kind]++ });
    const video = [track('video')];
    Object.assign(HTMLCanvasElement.prototype, {
      captureStream: () => ({ getVideoTracks: () => video, addTrack: () => undefined }),
    });
    class FakeRecorder {
      state = 'inactive';
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      start() {
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        this.ondataavailable?.({ data: new Blob(['film']) });
        this.onstop?.();
      }
    }
    vi.stubGlobal('MediaRecorder', FakeRecorder);
    let t = 0;
    const picture = document.createElement('canvas');
    const recorder = createClipRecorder({
      picture,
      sound: { getAudioTracks: () => [track('audio')] } as never,
      format: { mime: 'video/webm;codecs="vp8,opus"', extension: 'webm' },
      size: { width: 640, height: 360, fps: 20, bitsPerSecond: 1e6 },
      label: 'Dance Twin',
      now: () => t,
    });
    return { recorder, tracks, frames: () => drawn, wait: (ms: number) => (t += ms) };
  }

  it('draws at its own pace, and leaves the sound of the game alone', async () => {
    const r = setUp();
    r.recorder.drawn(); // nothing before the start
    expect(r.frames()).toBe(0);
    r.recorder.start();
    for (let i = 0; i < 120; i++) {
      r.recorder.drawn();
      r.wait(1000 / 60);
    }
    expect(r.frames()).toBeGreaterThanOrEqual(38);
    expect(r.frames()).toBeLessThanOrEqual(42);
    const clip = await r.recorder.stop();
    expect(clip).toMatchObject({ mime: 'video/webm', width: 640, height: 360 });
    expect(clip!.seconds).toBeCloseTo(2, 1);
    expect(r.tracks).toEqual({ video: 1, audio: 0 });
    expect(await r.recorder.stop()).toBeNull();
  });
  it('keeps nothing of a clip that is thrown away', async () => {
    const r = setUp();
    r.recorder.start();
    r.recorder.drawn();
    r.recorder.cancel();
    expect(await r.recorder.stop()).toBeNull();
    expect(r.tracks.video).toBe(1);
  });
});
