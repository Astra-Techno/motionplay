// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import {
  createNativeLink,
  parseNativeMessage,
  requestNativePhoto,
  type NativeBridgeLike,
} from '../../packages/game-kit/src/input/nativeApp';
import {
  createNativeVoice,
  createWebVoice,
  quietInHalls,
} from '../../packages/game-kit/src/input/voice';
import { headBox } from '../../packages/game-kit/src/body/photo';

function fakeApp() {
  const sent: Record<string, unknown>[] = [];
  let listener: ((e: { data: unknown }) => void) | null = null;
  const bridge: NativeBridgeLike = {
    postMessage: (m) => sent.push(JSON.parse(m)),
    addEventListener: (_t, l) => {
      listener = l;
    },
  };
  return { bridge, sent, answer: (m: unknown) => listener?.({ data: JSON.stringify(m) }) };
}
const jpeg = 'data:image/jpeg;base64,/9j/4AAQ';

describe('app voice and photo messages', () => {
  it('reads voice and photo messages and refuses anything else', () => {
    expect(parseNativeMessage({ t: 'voice', state: 'ready', speak: true, listen: false })).toEqual({
      t: 'voice',
      state: 'ready',
      speak: true,
      listen: false,
    });
    expect(
      parseNativeMessage({
        t: 'voice',
        state: 'ready',
        speak: true,
        listen: false,
        langs: ['en', 'ta', 7, 'not a language'],
      }),
    ).toMatchObject({ langs: ['en', 'ta'] });
    expect(
      parseNativeMessage({ t: 'voice', state: 'heard', id: 2, texts: ['Anu', 5, 'anu'] }),
    ).toEqual({ t: 'voice', state: 'heard', id: 2, texts: ['Anu', 'anu'] });
    expect(parseNativeMessage({ t: 'voice', state: 'heard' })).toBeNull();
    expect(parseNativeMessage({ t: 'voice', state: 'shout', id: 1 })).toBeNull();
    expect(parseNativeMessage({ t: 'photo', id: 3, data: jpeg })).toEqual({
      t: 'photo',
      id: 3,
      data: jpeg,
    });
    for (const data of [
      null,
      'https://x.io/a.jpg',
      'data:image/png;base64,AAA',
      'data:image/jpeg;base64,<b>',
    ])
      expect(parseNativeMessage({ t: 'photo', id: 3, data })).toEqual({
        t: 'photo',
        id: 3,
        data: null,
      });
  });

  it('speaks and listens through the app, and ends a request that gets no answer', async () => {
    vi.useFakeTimers();
    const app = fakeApp();
    const voice = createNativeVoice(createNativeLink(app.bridge, () => 0));
    expect(voice.canListen()).toBe(false); // not before the app says so
    expect(await voice.listen()).toEqual([]);
    app.answer({ t: 'voice', state: 'ready', speak: true, listen: true });
    expect(voice.canListen()).toBe(true);
    // An app that does not name its languages speaks English.
    expect(voice.canSpeakIn('en-IN')).toBe(true);
    expect(voice.canSpeakIn('ta-IN')).toBe(false);
    app.answer({ t: 'voice', state: 'ready', speak: true, listen: true, langs: ['en', 'ta'] });
    expect(voice.canSpeakIn('ta-IN')).toBe(true);
    const said = voice.say("What's your name?");
    expect(app.sent.at(-1)).toMatchObject({ t: 'say', text: "What's your name?", lang: 'en-IN' });
    app.answer({ t: 'voice', state: 'spoken', id: app.sent.at(-1)!['id'] });
    await said;
    const heard = voice.listen({ ms: 4000 });
    const ask = app.sent.at(-1)!;
    expect(ask).toMatchObject({ t: 'listen', lang: 'en-IN', ms: 4000 });
    app.answer({ t: 'voice', state: 'heard', id: Number(ask['id']) + 99, texts: ['wrong'] });
    app.answer({ t: 'voice', state: 'heard', id: ask['id'], texts: ['my name is Anu'] });
    expect(await heard).toEqual(['my name is Anu']);
    const lost = voice.listen({ ms: 4000 });
    vi.advanceTimersByTime(7001);
    expect(await lost).toEqual([]);
    const cancelled = voice.listen();
    voice.cancel();
    expect(await cancelled).toEqual([]);
    expect(app.sent.at(-1)).toEqual({ t: 'hush' });
    vi.useRealTimers();
  });

  it('gets one camera frame from the app, or null in time', async () => {
    vi.useFakeTimers();
    const app = fakeApp();
    const link = createNativeLink(app.bridge, () => 0);
    const got = requestNativePhoto(link);
    const id = app.sent.at(-1)!['id'];
    expect(app.sent.at(-1)).toEqual({ t: 'photo', id });
    app.answer({ t: 'photo', id, data: jpeg });
    expect(await got).toBe(jpeg);
    const late = requestNativePhoto(link, 500);
    vi.advanceTimersByTime(501);
    expect(await late).toBeNull();
    vi.useRealTimers();
  });

  it('has no browser voice where the Web Speech API is missing', async () => {
    const voice = createWebVoice(window);
    expect(voice.canListen()).toBe(false);
    expect(await voice.listen()).toEqual([]);
    await voice.say('hello'); // resolves without speech
  });
});

describe('player photo box', () => {
  const placement = {
    x: 0.4,
    home: 0.5,
    unit: 0.2,
    roomLeft: 0.2,
    roomRight: 0.2,
    roomTop: 0.1,
    roomBottom: 0.2,
    aspect: 16 / 9,
  };
  it('frames head and shoulders, square in pixels, in the unmirrored picture', () => {
    const b = headBox(placement)!;
    const torso = 0.2 * (16 / 9);
    expect(b.h).toBeCloseTo(torso * 1.05);
    expect(b.w * (16 / 9)).toBeCloseTo(b.h); // square in pixels
    expect(b.x + b.w / 2).toBeCloseTo(0.6); // mirrored back
    expect(b.y + b.h / 2).toBeCloseTo(0.1 + torso * 0.42);
    expect(headBox(placement, false)!.x + b.w / 2).toBeCloseTo(0.4);
  });
  it('stays inside the picture and needs a measured player', () => {
    const b = headBox({ ...placement, x: 0.99, roomTop: -0.2 })!;
    expect(b.x).toBe(0);
    expect(b.y).toBe(0);
    expect(headBox({ ...placement, unit: null })).toBeNull();
  });
});

it('listens to nobody in a hall or a studio, and goes on speaking there', async () => {
  const app = fakeApp();
  let hall = true;
  const voice = quietInHalls(createNativeVoice(createNativeLink(app.bridge, () => 0)), () => hall);
  app.answer({ t: 'voice', state: 'ready', speak: true, listen: true });
  expect(voice.canListen()).toBe(false);
  expect(voice.canSpeak()).toBe(true);
  expect(await voice.listen()).toEqual([]);
  expect(app.sent.some((m) => m['t'] === 'listen')).toBe(false);
  hall = false;
  expect(voice.canListen()).toBe(true);
});
