import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';
import { Announcer, type Said } from '../../apps/web/src/games/wall-volley/announcer';
import { Guide } from '../../apps/web/src/games/wall-volley/guide';
import { Usher } from '../../apps/web/src/games/wall-volley/usher';
import { Practice, lessons, type Lesson } from '../../apps/web/src/games/wall-volley/practice';
import { lines, textOf, type LineKey } from '../../apps/web/src/games/wall-volley/lines';
import { createSpeaker } from '../../apps/web/src/games/wall-volley/speaker';
import { readClips } from '../../apps/web/src/games/wall-volley/voiceClips';
import {
  Rally,
  perfectShot,
  startLives,
  type Effect,
} from '../../apps/web/src/games/wall-volley/rally';

/** A voice that takes `ms` per line on a clock the test moves. */
function fakeVoice() {
  let t = 0;
  let current: { done: () => void } | null = null;
  const said: string[] = [];
  const voice = new Announcer(
    (list: readonly Said[]) =>
      new Promise<void>((resolve) => {
        said.push(list.map((s) => s.key + (s.name ? ':' + s.name : '')).join('+'));
        current?.done();
        current = { done: resolve };
      }),
    () => current?.done(),
    () => t,
  );
  return {
    voice,
    said,
    wait: (ms: number) => (t += ms),
    async finish() {
      current?.done();
      current = null;
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    },
  };
}

describe('Wall Volley voice lines', () => {
  it('has every line in English and in Tamil script', () => {
    for (const [key, line] of Object.entries(lines)) {
      expect(line.en, key).toMatch(/[A-Za-z]/);
      expect(line.ta, key).toMatch(/[\u0B80-\u0BFF]/);
      expect(line.ta.includes('{name}'), key).toBe(line.en.includes('{name}'));
      expect(line.ta.length, key).toBeLessThan(60);
    }
    expect(textOf('yourTurn', 'ta', 'அனு')).toBe('அனு, உங்க முறை!');
  });
  it('finds recordings by language and line and ignores other files', () => {
    const clips = readClips({
      './art/voice/ta/callSet.mp3': 'a.mp3',
      './art/voice/en/callSet.wav': 'b.wav',
      './art/voice/ta/notALine.mp3': 'c.mp3',
      './art/voice/fr/callSet.mp3': 'd.mp3',
    });
    expect(clips).toEqual({ ta: { callSet: 'a.mp3' }, en: { callSet: 'b.wav' } });
  });
});

describe('Wall Volley announcer', () => {
  it('drops praise while it speaks, and lets a call about the ball cut in', async () => {
    const f = fakeVoice();
    expect(f.voice.say('perfect')).toBe(true);
    expect(f.voice.say('smash')).toBe(false);
    expect(f.voice.say('callSet', { level: 'call' })).toBe(true);
    expect(f.voice.say('paused', { level: 'must' })).toBe(true);
    expect(f.voice.say('callDig', { level: 'call' })).toBe(false);
    await f.finish();
    expect(f.voice.busy).toBe(false);
    expect(f.said).toEqual(['perfect', 'callSet', 'paused']);
  });
  it('does not repeat a line within its gap', async () => {
    const f = fakeVoice();
    expect(f.voice.say('gold', { gapMs: 5000 })).toBe(true);
    await f.finish();
    f.wait(4000);
    expect(f.voice.say('gold', { gapMs: 5000 })).toBe(false);
    f.wait(1500);
    expect(f.voice.say('gold', { gapMs: 5000 })).toBe(true);
  });
});

describe('Wall Volley speaker', () => {
  const speakerFor = (
    langs: string[],
    clips = readClips({}),
    choice: 'en' | 'ta' | 'off' = 'ta',
  ) => {
    const said: [string, string][] = [];
    const played: string[] = [];
    const speaker = createSpeaker({
      voice: {
        canListen: () => false,
        canSpeak: () => langs.length > 0,
        canSpeakIn: (l) => langs.includes(l.slice(0, 2)),
        say: (text, lang = '') => {
          said.push([text, lang]);
          return Promise.resolve();
        },
        listen: () => Promise.resolve([]),
        cancel: () => undefined,
      },
      clips,
      choice: () => choice,
      muted: () => false,
      play: (url) => {
        played.push(url);
        return { done: Promise.resolve(), stop: () => undefined };
      },
    });
    return { speaker, said, played };
  };
  const line = (key: LineKey, name = '') => ({ key, name });

  it('speaks Tamil with the device voice when there is one', async () => {
    const s = speakerFor(['en', 'ta']);
    expect(s.speaker.status()).toBe('ok');
    await s.speaker.speak([line('goLeft'), line('callSet')]);
    expect(s.said).toEqual([['இடது பக்கம்! கை மேல!', 'ta-IN']]);
  });
  it('says so and speaks English when there is no Tamil voice', async () => {
    const s = speakerFor(['en']);
    expect(s.speaker.status()).toBe('english');
    await s.speaker.speak([line('callSet')]);
    expect(s.said).toEqual([['Hands up!', 'en-IN']]);
  });
  it('plays recordings first, and leaves names to the device voice', async () => {
    const clips = readClips({
      './art/voice/ta/callSet.mp3': 'set.mp3',
      './art/voice/ta/yourTurn.mp3': 'turn.mp3',
    });
    const alone = speakerFor([], clips);
    expect(alone.speaker.status()).toBe('ok');
    await alone.speaker.speak([line('callSet')]);
    await alone.speaker.speak([line('yourTurn', 'Anu')]);
    expect(alone.played).toEqual(['set.mp3', 'turn.mp3']);
    const both = speakerFor(['ta'], clips);
    await both.speaker.speak([line('yourTurn', 'Anu')]);
    expect(both.said).toEqual([['Anu, உங்க முறை!', 'ta-IN']]);
  });
  it('is quiet when switched off', async () => {
    const s = speakerFor(['en', 'ta'], undefined, 'off');
    await s.speaker.speak([line('callSet')]);
    expect(s.said).toEqual([]);
  });
});

describe('Wall Volley practice', () => {
  function practise(play: (r: Rally, lesson: Lesson) => void, seconds = 120) {
    const taught: string[] = [];
    const effects: Effect[] = [];
    let practice: Practice | null = null;
    const r: Rally = new Rally(seededRandom(5), (e) => {
      effects.push(e);
      practice?.signal(e);
    });
    practice = new Practice(r, {
      teach: (l, again) => taught.push(l + (again ? '!' : '')),
      praise: () => undefined,
    });
    let t = 0;
    for (; t < seconds && !practice.done; t += 1 / 60) {
      play(r, practice.lesson);
      r.advance(1 / 60);
      practice.advance(1 / 60);
    }
    return { r, practice, taught, effects, t };
  }

  it('teaches each move once to a player who gets them right, without score or lives', () => {
    const { r, practice, taught, t } = practise((r) => {
      r.steer(r.arrival.x);
      if (r.phase === 'incoming' && r.timeToContact < 0.3)
        r.show(r.drill?.shot ?? perfectShot[r.height]);
    });
    expect(practice.done).toBe(true);
    expect(taught).toEqual(lessons.map((l) => l.id));
    expect(r.score).toBe(0);
    expect(r.hits).toBe(0);
    expect(r.lives).toBe(startLives);
    expect(t).toBeLessThan(45);
  });
  it('shows a missed move again, three times at most, and still costs no life', () => {
    const { r, practice, taught } = practise(() => undefined);
    expect(practice.done).toBe(true);
    expect(taught.filter((x) => x.startsWith('bump'))).toEqual(['bump', 'bump!', 'bump!']);
    expect(taught).toHaveLength(lessons.length * 3);
    expect(r.lives).toBe(startLives);
  });
  it('flies slowly and brings the step ball away from the player', () => {
    const r = new Rally(seededRandom(5));
    const normal = r.arrivalTime;
    r.setDrill(lessons.at(-1)!.drill);
    expect(Math.abs(r.arrival.x - r.x)).toBeGreaterThan(1.5);
    while (r.phase === 'serve') r.advance(1 / 60);
    expect(r.timeToContact).toBeGreaterThan(normal * 1.5);
  });
});

describe('Wall Volley guide and usher', () => {
  it('calls the way to run and the move, and stops repeating it once a rally settles', async () => {
    const f = fakeVoice();
    const guide = new Guide(f.voice);
    guide.startRound();
    const r = { rally: 0, lives: 3, cue: { shot: 'set', move: 'left', now: false } };
    guide.signal('throw', r as unknown as Rally, 0);
    await f.finish();
    r.cue = { shot: 'set', move: null as never, now: false };
    r.rally = 6;
    guide.signal('throw', r as unknown as Rally, 0);
    r.cue = { shot: 'dig', move: null as never, now: false };
    guide.signal('throw', r as unknown as Rally, 0);
    expect(f.said).toEqual(['goLeft+callSet', 'callDig']);
  });
  it('warns before the last life and says a new best once', async () => {
    const f = fakeVoice();
    const guide = new Guide(f.voice);
    guide.startRound();
    guide.signal('miss', { rally: 0, lives: 1 } as unknown as Rally, 5);
    await f.finish();
    guide.signal('perfect', { rally: 6, lives: 1 } as unknown as Rally, 5);
    await f.finish();
    guide.signal('perfect', { rally: 7, lives: 1 } as unknown as Rally, 5);
    expect(f.said).toEqual(['lastLife', 'best', 'perfect']);
  });
  it('asks an empty room once, then guides whoever stands there', async () => {
    const f = fakeVoice();
    const usher = new Usher(f.voice);
    const pass = async (ms: number, hint: 'no_body' | 'step_back' | 'ok') => {
      for (let t = 0; t < ms; t += 100) {
        f.wait(100);
        usher.waiting(100, hint, false);
        await f.finish();
      }
    };
    await pass(60_000, 'no_body');
    expect(f.said).toEqual(['stepIn']);
    await pass(1500, 'step_back');
    await pass(2000, 'ok');
    expect(f.said).toEqual(['stepIn', 'stepBack', 'raiseHand']);
  });
  it('calls a player back during a pause a few times only, then welcomes them', async () => {
    const f = fakeVoice();
    const usher = new Usher(f.voice);
    for (let t = 0; t < 120_000; t += 100) {
      f.wait(100);
      usher.paused(100, 'no_body');
      await f.finish();
    }
    usher.resumed();
    usher.resumed();
    expect(f.said).toEqual(['paused', 'paused', 'paused', 'welcomeBack']);
  });
});
