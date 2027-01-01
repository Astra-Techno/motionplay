import { describe, expect, it, vi } from 'vitest';
import {
  addResult,
  emptyParty,
  keepPhotos,
  loadParty,
  loadPhotos,
  nameFromSpeech,
  nightGapMs,
  partyKey,
  photosKey,
  prunePhotos,
  savePhotos,
  startNight,
  type PartyData,
} from '../../apps/web/src/games/skybound/party';
import {
  Greeter,
  listenMs,
  type GreetHooks,
  type GreetState,
  type VoiceLike,
} from '../../apps/web/src/games/skybound/greeter';

const jpeg = (n: number) => `data:image/jpeg;base64,${'A'.repeat(8)}${n}`;
const memory = () => {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
};

describe('names from speech', () => {
  it.each([
    [['my name is anu'], 'Anu'],
    [["I'm ravi kumar"], 'Ravi Kumar'],
    [['no, it is Meena.'], 'Meena'],
    [['Hi, this is Karthik here'], 'Karthik'],
    [['call me deepa please'], 'Deepa'],
    [['Arun'], 'Arun'],
    [['um my name is Priya'], 'Priya'],
    [['முருகன்'], 'முருகன்'],
    [['what', 'Vijay'], 'Vijay'], // a non-name first guess falls to the next one
  ])('%j -> %s', (texts, name) => {
    expect(nameFromSpeech(texts)).toBe(name);
  });
  it('gives up on noise, numbers and long sentences', () => {
    expect(nameFromSpeech([])).toBeNull();
    expect(nameFromSpeech([''])).toBeNull();
    expect(nameFromSpeech(['yes'])).toBeNull();
    expect(nameFromSpeech(['player 3'])).toBeNull();
    expect(nameFromSpeech(['turn the music down it is too loud'])).toBeNull();
  });
});

describe('party nights and photos', () => {
  const result = (at: number, photo?: number) => ({
    name: 'A',
    score: at,
    metres: 1,
    coins: 0,
    at,
    ...(photo ? { photo } : {}),
  });
  it('starts a new night by itself 12 hours after the last round', () => {
    const night: PartyData = {
      ...addResult(emptyParty, result(1000, 1)).data,
      feedbackUrl: 'https://f.io/x',
      askPhotos: true,
    };
    expect(startNight(night, 1000 + nightGapMs - 1)).toBe(night);
    const next = startNight(night, 1000 + nightGapMs + 1);
    expect(next.entries).toEqual([]);
    expect(next.rounds).toBe(0);
    expect(next.feedbackUrl).toBe('https://f.io/x');
    expect(next.askPhotos).toBe(true);
    expect(startNight(emptyParty, 1e15)).toBe(emptyParty);
  });
  it('keeps photos only for the best scores and the newest rounds', () => {
    let d: PartyData = emptyParty;
    const photos: Record<number, string> = {};
    for (let i = 1; i <= keepPhotos + 20; i++) {
      // Older rounds score higher, so the newest ten are kept for being new.
      d = addResult(d, { ...result(i, i), score: 10_000 - i }).data;
      photos[i] = jpeg(i);
    }
    const kept = prunePhotos(photos, d.entries, [999]);
    const ids = Object.keys(kept).map(Number);
    expect(ids).toHaveLength(keepPhotos + 10);
    expect(ids).toContain(1);
    expect(ids).toContain(keepPhotos + 20);
    expect(ids).not.toContain(keepPhotos + 5);
  });
  it('asks for no photos until the organiser wants them, saves photos and drops bad ones', () => {
    const s = memory();
    expect(loadParty(s).askPhotos).toBe(false);
    // An older save had photos on without anybody choosing it.
    s.map.set(partyKey, JSON.stringify({ ...emptyParty, askPhotos: undefined, photos: true }));
    expect(loadParty(s).askPhotos).toBe(false);
    s.map.set(partyKey, JSON.stringify({ ...emptyParty, askPhotos: true }));
    expect(loadParty(s).askPhotos).toBe(true);
    expect(savePhotos(s, { 3: jpeg(3) })).toBe(true);
    expect(loadPhotos(s)).toEqual({ 3: jpeg(3) });
    s.map.set(photosKey, JSON.stringify({ 4: 'https://example.com/x.jpg' }));
    expect(loadPhotos(s)).toEqual({});
    s.map.set(photosKey, '[oops');
    expect(loadPhotos(s)).toEqual({});
  });
});

function fakeVoice(heard: string[][], canListen = true) {
  const said: string[] = [];
  let cancelled = 0;
  const voice: VoiceLike = {
    canListen: () => canListen,
    say: async (t) => void said.push(t),
    listen: async (o) => {
      expect(o?.ms).toBe(listenMs);
      return heard.shift() ?? [];
    },
    cancel: () => void cancelled++,
  };
  return { voice, said, cancelled: () => cancelled };
}
function hooks(over: Partial<GreetHooks> = {}) {
  const got = { name: '', photo: '', waits: 0 };
  const h: GreetHooks = {
    wantName: () => true,
    wantPhoto: () => true,
    photoYes: async () => true,
    setName: (n) => void (got.name = n),
    setPhoto: (p) => void (got.photo = p),
    takePhoto: async () => jpeg(1),
    wait: async () => void got.waits++,
    ...over,
  };
  return { h, got };
}
const fresh = (): GreetState => ({ step: 'idle', heard: '', count: 0 });

describe('greeting a new player', () => {
  it('asks the name once, says hello and takes a photo after 3-2-1', async () => {
    const v = fakeVoice([['my name is anu']]);
    const { h, got } = hooks();
    const state = fresh();
    const g = new Greeter(state, v.voice, h);
    await g.greet();
    expect(got.name).toBe('Anu');
    expect(got.photo).toBe(jpeg(1));
    expect(got.waits).toBe(3);
    expect(state).toMatchObject({ step: 'done', heard: 'Anu', count: 0 });
    expect(v.said).toEqual([
      "What's your name?",
      'Hi Anu!',
      'A photo for the board? Raise a hand for yes.',
      'Smile!',
    ]);
  });
  it('keeps Player N when it hears nothing, and still takes the photo', async () => {
    const v = fakeVoice([[]]);
    const { h, got } = hooks();
    const state = fresh();
    await new Greeter(state, v.voice, h).greet();
    expect(got.name).toBe('');
    expect(got.photo).toBe(jpeg(1));
    expect(state.step).toBe('done');
  });
  it('skips the question without speech recognition, or with a picked name', async () => {
    for (const [canListen, wantName] of [
      [false, true],
      [true, false],
    ] as const) {
      const v = fakeVoice([['Anu']], canListen);
      const { h, got } = hooks({ wantName: () => wantName });
      await new Greeter(fresh(), v.voice, h).greet();
      expect(got.name).toBe('');
      expect(v.said).toEqual(['A photo for the board? Raise a hand for yes.', 'Smile!']);
    }
  });
  it('takes no photo without a raised hand', async () => {
    const takePhoto = vi.fn(async () => jpeg(1));
    const v = fakeVoice([['Anu']]);
    const { h, got } = hooks({ photoYes: async () => false, takePhoto });
    const state = fresh();
    await new Greeter(state, v.voice, h).greet();
    expect(takePhoto).not.toHaveBeenCalled();
    expect(got.photo).toBe('');
    expect(v.said).not.toContain('Smile!');
    expect(state.step).toBe('done');
  });
  it('takes no photo when photos are off or the camera gives none', async () => {
    const off = hooks({ wantPhoto: () => false });
    await new Greeter(fresh(), fakeVoice([['Anu']]).voice, off.h).greet();
    expect(off.got.photo).toBe('');
    expect(off.got.waits).toBe(0);
    const none = hooks({ takePhoto: async () => null });
    const state = fresh();
    await new Greeter(state, fakeVoice([['Anu']]).voice, none.h).greet();
    expect(none.got.photo).toBe('');
    expect(state.step).toBe('done');
  });
  it('stops at once when the round starts', async () => {
    let release = () => {};
    const v = fakeVoice([]);
    v.voice.listen = () => new Promise((r) => (release = () => r(['Anu'])));
    const { h, got } = hooks();
    const state = fresh();
    const g = new Greeter(state, v.voice, h);
    const run = g.greet();
    await Promise.resolve();
    await Promise.resolve();
    expect(state.step).toBe('listening');
    expect(g.busy).toBe(true);
    g.cancel();
    expect(state.step).toBe('idle');
    expect(v.cancelled()).toBe(1);
    release();
    await run;
    expect(got.name).toBe('');
    expect(got.photo).toBe('');
    expect(state.step).toBe('idle');
  });
});
