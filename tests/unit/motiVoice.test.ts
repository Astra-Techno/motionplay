/** Moti's shared voice: what is said, when, in which voice, and what the mouth does. */
import { afterEach, describe, expect, it } from 'vitest';
import { Announcer } from '../../packages/game-kit/src/voice/announcer';
import { setTalk } from '../../packages/game-kit/src/voice/chatter';
import { hushAll } from '../../packages/game-kit/src/voice/hush';
import { envelopeOf, loudnessAt, syllables } from '../../packages/game-kit/src/voice/mouth';
import { loadVoiceSettings } from '../../packages/game-kit/src/voice/settings';
import type { SpeakingNow } from '../../packages/game-kit/src/voice/speaking';
import { createVoiceBox, type VoiceBoxOptions } from '../../packages/game-kit/src/voice/voiceBox';
import { Expression } from '../../apps/web/src/games/dance-twin/twin/face';
import { lines as dance } from '../../apps/web/src/games/dance-twin/lines';
import { lines as sky } from '../../apps/web/src/games/skybound/lines';
import { motiLines as cricket } from '../../apps/web/src/games/cricket/moti';

type Key = 'hello' | 'six' | 'apple';
const lines = {
  hello: { en: 'Hello {name}!', ta: 'வணக்கம் {name}!' },
  six: { en: 'Six!', ta: 'ஆறு!', taSaid: 'ஆறு ரன்!' },
  apple: { en: 'A for apple!', ta: 'A for apple!', only: 'en' },
} as const;
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

function box(langs: string[], more: Partial<VoiceBoxOptions<Key>> = {}) {
  const heard: string[] = [];
  const shown: (SpeakingNow | null)[] = [];
  let cancelled = 0;
  const b = createVoiceBox<Key>({
    lines,
    clips: { en: {}, ta: {} },
    voice: {
      canListen: () => false,
      canSpeak: () => langs.length > 0,
      canSpeakIn: (l) => langs.includes(l.slice(0, 2)),
      say: (text, lang) => (heard.push(`${lang} ${text}`), Promise.resolve()),
      listen: () => Promise.resolve([]),
      cancel: () => void cancelled++,
    },
    language: () => 'ta',
    muted: () => false,
    without: 'silence',
    play: (url) => (heard.push(url), { done: Promise.resolve(), stop: () => undefined }),
    speaking: (s) => shown.push(s),
    subtitles: () => true,
    wait: () => Promise.resolve(),
    now: () => 0,
    ...more,
  });
  const say = (...keys: Key[]) => b.speak(keys.map((key) => ({ key, name: '' })));
  return { b, say, heard, shown, cancels: () => cancelled };
}

describe('a pause', () => {
  it('ends what is said, its second line, and what waits behind it', async () => {
    const ends: (() => void)[] = [];
    const clips = { en: {}, ta: { hello: 'hello.mp3', six: 'six.mp3' } };
    const v = box(['ta', 'en'], {
      clips,
      play: (url) => {
        v.heard.push(url);
        let end = (): void => undefined;
        const done = new Promise<void>((resolve) => (end = resolve));
        ends.push(end);
        return { done, stop: end };
      },
    });
    const announcer = new Announcer<Key>(v.b.speak, v.b.stop, () => 0);
    announcer.say(['hello', 'six'], { level: 'must' });
    announcer.say('apple', { level: 'call', waitMs: 9000 });
    await tick();
    expect(v.heard).toEqual(['hello.mp3']);
    hushAll(); // the recording "ends", which must not be taken for the turn of the next line
    await tick();
    expect(v.heard).toEqual(['hello.mp3']);
    expect(v.shown.at(-1)).toBeNull();
    expect(announcer.busy).toBe(false);
    announcer.say('six', { level: 'must' }); // after the pause it speaks as before
    await tick();
    expect(v.heard).toEqual(['hello.mp3', 'six.mp3']);
  });
});

describe('the shared voice', () => {
  it('says what is meant for the ear and shows what is meant for the eye', async () => {
    const v = box(['ta', 'en']);
    await v.say('six');
    expect(v.heard).toEqual(['ta-IN ஆறு ரன்!']);
    expect(v.shown.filter(Boolean)).toMatchObject([{ text: 'ஆறு!', language: 'ta', heard: true }]);
    expect(v.shown.at(-1)).toBeNull();
  });

  it('keeps English words English in Tamil', async () => {
    const v = box(['ta', 'en']);
    await v.say('apple');
    expect(v.heard).toEqual(['en-IN A for apple!']);
  });

  it('shows the words where nobody can say them, and claims no sound', async () => {
    const v = box([]);
    await v.say('six');
    expect(v.heard).toEqual([]);
    expect(v.shown[1]).toMatchObject({ text: 'ஆறு!', heard: false });
    expect(v.b.status()).toBe('none');
  });

  it('speaks English instead only where the game wants that', async () => {
    const v = box(['en'], { without: 'english' });
    await v.say('six');
    expect(v.heard).toEqual(['en-IN Six!']);
    expect(v.b.status()).toBe('english');
    const silent = box(['en']);
    await silent.say('six');
    expect(silent.heard).toEqual([]);
  });

  it('mixes no recording with the device in one breath', async () => {
    const clips = { en: {}, ta: { six: 'six.mp3' } };
    const mixed = box(['ta'], { clips, oneVoice: true });
    await mixed.say('hello', 'six');
    expect(mixed.heard).toEqual(['ta-IN வணக்கம் ! ஆறு ரன்!']);
    const alone = box([], { clips, oneVoice: true });
    await alone.say('hello', 'six');
    expect(alone.heard).toEqual(['six.mp3']);
  });

  it('stops in the middle when the sound is switched off', async () => {
    let muted = false;
    const v = box(['ta'], {
      clips: { en: {}, ta: { hello: 'hello.mp3', six: 'six.mp3' } },
      muted: () => muted,
      play: (url) => {
        v.heard.push(url);
        muted = true;
        return { done: Promise.resolve(), stop: () => undefined };
      },
    });
    await v.say('hello', 'six');
    expect(v.heard).toEqual(['hello.mp3']);
  });

  it('does not stop somebody listening for an answer unless told to', async () => {
    const v = box(['ta']);
    await v.say('six');
    await v.say('six');
    expect(v.cancels()).toBe(0);
    v.b.stop();
    expect(v.cancels()).toBe(1);
  });
});

describe('the announcer', () => {
  function announcer() {
    let t = 0;
    let end: () => void = () => undefined;
    const said: string[] = [];
    const a = new Announcer<string>(
      (list) => (
        said.push(list.map((s) => s.key).join('+')),
        new Promise<void>((resolve) => (end = resolve))
      ),
      () => end(),
      () => t,
    );
    return {
      a,
      said,
      wait: (ms: number) => (t += ms),
      finish: async () => {
        end();
        await tick();
      },
    };
  }

  it('lets a line wait its turn, the more important one first', async () => {
    const v = announcer();
    v.a.say('go', { level: 'call' });
    expect(v.a.say('nice', { waitMs: 2000 })).toBe(true);
    expect(v.a.say('smile')).toBe(false); // praise that may not wait is dropped
    expect(v.a.say('best', { level: 'praise', waitMs: 2000 })).toBe(true);
    v.wait(500);
    await v.finish();
    await v.finish();
    await v.finish();
    expect(v.said).toEqual(['go', 'nice', 'best']);
    expect(v.a.busy).toBe(false);
  });

  it('forgets a line that has waited too long', async () => {
    const v = announcer();
    v.a.say('go', { level: 'must' });
    v.a.say('late', { waitMs: 300 });
    v.wait(400);
    await v.finish();
    expect(v.said).toEqual(['go']);
    expect(v.a.busy).toBe(false);
  });

  it('never says the same words twice in a row, nor a whole speech', () => {
    const v = announcer();
    v.a.say('go', { level: 'must' });
    expect(v.a.say('go', { waitMs: 5000 })).toBe(false);
    expect(v.a.say('one', { waitMs: 5000 })).toBe(true);
    expect(v.a.say('one', { waitMs: 5000 })).toBe(false);
    expect(v.a.say('two', { waitMs: 5000 })).toBe(true);
    expect(v.a.say('three', { waitMs: 5000 })).toBe(false);
  });

  it('drops everything that waits when it is hushed', async () => {
    const v = announcer();
    v.a.say('go', { level: 'must' });
    v.a.say('one', { waitMs: 5000 });
    v.a.hush();
    await tick();
    expect(v.said).toEqual(['go']);
    expect(v.a.busy).toBe(false);
  });
});

describe('the mouth', () => {
  it('follows how loud a recording is', () => {
    const rate = 8000;
    const samples = new Float32Array(rate).map((_, i) => (i < rate / 2 ? 0 : Math.sin(i * 0.3)));
    const e = envelopeOf(samples, rate);
    expect(e).toHaveLength(25);
    expect(loudnessAt(e, 0.2)).toBe(0);
    expect(loudnessAt(e, 0.8)).toBeGreaterThan(0.9);
    expect(loudnessAt(e, 9)).toBe(0);
  });

  it('opens and closes a few times a second when only the words are known', () => {
    let openings = 0;
    let was = 0;
    for (let t = 0; t < 4; t += 0.02) {
      const now = syllables(t);
      expect(now).toBeGreaterThanOrEqual(0);
      expect(now).toBeLessThanOrEqual(1);
      if (now > 0.45 && was <= 0.45) openings++;
      was = now;
    }
    expect(openings).toBeGreaterThan(8);
    expect(openings).toBeLessThan(24);
  });

  it('talks on the face and smiles again afterwards', () => {
    const face = new Expression();
    const seen = new Set<string>();
    for (let t = 0; t < 2; t += 1 / 30) seen.add(face.advance(1 / 30, 0, syllables(t)).mouth);
    expect(seen.size).toBeGreaterThanOrEqual(3);
    expect(face.advance(1 / 30, 0).mouth).toBe('smile');
  });
});

describe('how much Moti talks', () => {
  const talker = () => {
    let t = 0;
    const said: string[] = [];
    const a = new Announcer<string>(
      (l) => (said.push(...l.map((x) => x.key)), Promise.resolve()),
      () => undefined,
      () => t,
    );
    return {
      said,
      async say(key: string, level: 'praise' | 'call' | 'must', at: number, gapMs = 0) {
        t = at;
        const heard = a.say(key, { level, gapMs });
        await new Promise((r) => setTimeout(r, 0));
        return heard;
      },
    };
  };
  afterEach(() => setTalk('normal'));

  it('off says only what must be said', async () => {
    setTalk('off');
    const m = talker();
    expect(await m.say('nice', 'praise', 0)).toBe(false);
    expect(await m.say('left', 'call', 1)).toBe(false);
    expect(await m.say('last_round', 'must', 2)).toBe(true);
  });
  it('little leaves out praise and keeps some quiet; much comes back sooner', async () => {
    setTalk('little');
    const m = talker();
    expect(await m.say('nice', 'praise', 0)).toBe(false);
    expect(await m.say('left', 'call', 1)).toBe(true);
    expect(await m.say('right', 'call', 2000)).toBe(false);
    expect(await m.say('stop', 'must', 2100)).toBe(true);
    expect(await m.say('right', 'call', 9000)).toBe(true);
    setTalk('much');
    expect(await m.say('go', 'call', 20_000, 10_000)).toBe(true);
    expect(await m.say('go', 'call', 27_000, 10_000)).toBe(true);
    setTalk('normal');
    expect(await m.say('go', 'call', 34_000, 10_000)).toBe(false);
  });
  it('the same praise does not come again within the last few lines', async () => {
    const m = talker();
    expect(await m.say('nice', 'praise', 0)).toBe(true);
    expect(await m.say('great', 'praise', 3000)).toBe(true);
    expect(await m.say('nice', 'praise', 6000)).toBe(false);
    expect(await m.say('wow', 'praise', 7000)).toBe(true);
    expect(await m.say('super', 'praise', 9000)).toBe(true);
    expect(await m.say('nice', 'praise', 12_000)).toBe(true);
  });
});

describe('voice settings and lines', () => {
  it('ignore nonsense in the storage', () => {
    const read = (value: string | null) =>
      loadVoiceSettings({ getItem: () => value, setItem: () => undefined });
    expect(read(null)).toEqual({ language: 'ta', volume: 1, subtitles: true, talk: 'normal' });
    expect(read('{"language":"fr","volume":7,"subtitles":false}')).toEqual({
      language: 'ta',
      volume: 1,
      subtitles: false,
      talk: 'normal',
    });
    expect(read('{"talk":"little"}').talk).toBe('little');
    expect(read('{"language":"en","volume":0.5}').volume).toBe(0.5);
    expect(read('{{')).toEqual({ language: 'ta', volume: 1, subtitles: true, talk: 'normal' });
  });

  it('have words in both languages, and Tamil in Tamil letters', () => {
    for (const [key, line] of Object.entries({ ...dance, ...sky, ...cricket })) {
      expect(line.en, key).toMatch(/[a-z]/);
      expect(line.ta, key).toMatch(/[\u0b80-\u0bff]/);
      expect(line.en + line.ta, key).not.toMatch(/[—–]/);
    }
  });
});
