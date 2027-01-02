// @vitest-environment jsdom
/**
 * Brain Jump as a whole on Babylon's NullEngine: a made-up child is seen by a slow phone, through the
 * real tracker and the kit's real rounds. No screen, camera or sound: it checks that a round works.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, h, nextTick, reactive } from 'vue';
import type { Game } from '@mp/game-kit';
import { GameRuntime, NO_BODY } from '../../packages/game-kit/src/game/runtime';
import BrainHUD from '../../apps/web/src/games/brain-jump/BrainHUD.vue';
import game from '../../apps/web/src/games/brain-jump/game';
import {
  change,
  hud,
  loadSettings,
  settings,
  settingsKey,
  toggleTopic,
  wishes,
} from '../../apps/web/src/games/brain-jump/hud';
import {
  clearClassPage,
  noteRound,
  switchClassPage,
} from '../../apps/web/src/games/brain-jump/class';
import { nameOf, topics, weight } from '../../apps/web/src/games/brain-jump/content';
import info from '../../apps/web/src/games/brain-jump/info';
import { laneX } from '../../apps/web/src/games/brain-jump/stage';
import { shown } from '../../apps/web/src/games/brain-jump/words';
import { freshParts, gameParts, noteTo, reports, testStyle } from './helpers/gameParts';
import { fakeStage, noCanvas } from './helpers/nullStage';
import { slowPhone, type Phone, type Seen } from './helpers/slowPhone';

const bin = readFileSync(resolve(__dirname, '../../apps/web/src/games/dance-twin/art/twin.bin'));

async function start(camera: boolean, seed = 4) {
  const r = new GameRuntime(
    {},
    {
      seed,
      ...(camera ? { autoResumeMs: 1200 } : {}),
      onReport: noteTo,
      onError: (e) => {
        throw e;
      },
    },
  );
  const stage = fakeStage(true);
  const sounds: string[] = [];
  const g = {
    cameraControls: camera,
    scene: stage.scene,
    stage,
    muted: false,
    random: r.random,
    get player() {
      return r.player;
    },
    get phase() {
      return r.getView().phase;
    },
    onRoundStart: r.onRoundStart,
    onRoundEnd: r.onRoundEnd,
    onFrame: r.onFrame,
    onAnyFrame: r.onAnyFrame,
    onMove: r.onMove,
    onAnyMove: r.onAnyMove,
    addScore: r.addScore,
    finish: r.finish,
    ...gameParts(r),
    playSound: (name: string) => void sounds.push(name),
    loadSounds: () => Promise.resolve(),
  } as unknown as Game;
  const stop = (await game.setup(g)) as () => void;
  const moti = stage.scene.getTransformNodeByName('twin')!;
  return { r, stop, sounds, scene: stage.scene, moti, phase: () => r.getView().phase };
}

const usual = {
  language: 'ta',
  pick: 'mixed',
  jump: false,
  age: 'all',
  without: [],
  sit: false,
  reach: 'normal',
  hold: 'normal',
  length: 5,
} as const;

/** Where the right answer stands now. */
function rightLane(): number {
  const q = hud.question!;
  return hud.boards.indexOf(nameOf(q.answers[q.right])) - 1;
}

/** A child in front of the camera: goes somewhere, raises a hand, takes it down again. */
class Child {
  private x = 0;
  private goal = 0;
  private from = 0;
  private hand: [number, number] = [0, 0];
  t = 0;
  go(lane: number): void {
    // Measured from now, over half a second.
    this.x = this.where();
    this.goal = lane;
    this.from = this.t;
  }
  raise(after = 900, ms = 1700): void {
    this.hand = [this.t + after, this.t + after + ms];
  }
  get idle(): boolean {
    return this.t > this.hand[1] + 500;
  }
  private where(): number {
    const k = Math.max(0, Math.min(1, (this.t - this.from) / 500));
    return this.x + (this.goal - this.x) * k;
  }
  look(t: number): Seen {
    this.t = t;
    // The camera's picture is not mirrored.
    return { x: -this.where(), hand: t > this.hand[0] && t < this.hand[1] };
  }
}

/** Runs the game with a phone; `act` decides what the child does next, `here` whether it is there. */
function play(
  g: Awaited<ReturnType<typeof start>>,
  phone: Phone,
  act: (child: Child) => void,
  here: (t: number) => boolean = () => true,
) {
  const camera = slowPhone(phone, { dancing: true });
  const child = new Child();
  let due = 0;
  return (untilMs: number, stopWhen: () => boolean = () => false) => {
    let done = false;
    camera.run(
      untilMs,
      (t) => {
        const seen = child.look(t);
        if (!done) act(child);
        return here(t) ? seen : null;
      },
      (state) => {
        due += 5;
        if (due < 35 || done) return;
        due = 0;
        g.r.tick(state, 35);
        done = stopWhen();
      },
    );
    return child;
  };
}
/** Plays like somebody who knows the answers, but goes wrong first at the questions in `wrong`. */
function pupil(wrong: Readonly<Record<number, number>> = {}) {
  const tried = new Map<number, number>();
  return (child: Child, phase: string) => {
    if (!child.idle) return;
    if (phase === 'ready' && child.t > 2500) child.raise(0, 1900);
    if (phase !== 'playing') return;
    if (hud.step === 'practice') {
      // Tries the left star, then the right one.
      const at = (tried.get(-1) ?? 0) % 2 ? 1 : -1;
      tried.set(-1, (tried.get(-1) ?? 0) + 1);
      child.go(at);
      child.raise();
    } else if (hud.step === 'choose') {
      const right = rightLane();
      const n = tried.get(hud.at) ?? 0;
      const others = [-1, 0, 1].filter((l) => l !== right);
      tried.set(hud.at, n + 1);
      child.go(n < (wrong[hud.at] ?? 0) ? others[n]! : right);
      child.raise();
    }
  };
}

describe('Brain Jump, the game', () => {
  beforeAll(noCanvas);
  beforeEach(() => {
    localStorage.clear();
    freshParts();
    Object.assign(settings, usual);
    vi.stubGlobal('fetch', () =>
      Promise.resolve(
        new Response(
          bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer,
        ),
      ),
    );
  });

  for (const [name, phone] of [
    ['a quick phone', { every: 50, delay: 120 }],
    ['seven readings a second, late', { every: 143, delay: 300 }],
    ['four uneven readings a second', { every: [180, 260, 320], delay: [250, 420] }],
  ] as const) {
    it(`is played to the end with ${name}`, { timeout: 60_000 }, async () => {
      const g = await start(true);
      const act = pupil({ 1: 1, 3: 2 });
      const run = play(g, phone, (c) => act(c, g.phase()));
      run(110_000, () => g.phase() === 'finished');
      expect(g.phase()).toBe('finished');
      // Every answer was understood as it was meant: nothing extra, nothing lost.
      expect(hud.marks).toEqual(['first', 'helped', 'first', 'helped', 'first']);
      expect(hud.firstTry).toBe(3);
      expect(hud.again).toHaveLength(2);
      expect(g.r.score).toBe(5);
      expect(g.sounds).toContain('win');
      g.stop();
    });
  }

  it('lets Moti walk with the child, to the board they stand at', { timeout: 60_000 }, async () => {
    const g = await start(true);
    const act = pupil();
    const places = new Set<number>();
    const run = play(
      g,
      { every: 143, delay: 250 },
      (c) => act(c, g.phase()),
      () => true,
    );
    run(60_000, () => {
      if (g.phase() === 'playing' && hud.step === 'choose' && hud.hold > 0.6) {
        expect(Math.abs(g.moti.position.x - laneX[hud.lane + 1]!)).toBeLessThan(0.9);
        places.add(hud.lane);
      }
      return g.phase() === 'finished';
    });
    expect(places.size).toBeGreaterThan(1);
    g.stop();
  });

  it(
    'waits for a child who walks off and goes on where it was; gives up when nobody comes back',
    { timeout: 60_000 },
    async () => {
      const g = await start(true);
      let away = false;
      const act = pupil();
      const run = play(
        g,
        { every: 100, delay: 150 },
        (c) => {
          if (!away) act(c, g.phase());
        },
        () => !away,
      );
      run(60_000, () => hud.step === 'choose' && hud.at === 1);
      const question = hud.question;
      away = true;
      let t = 60_000;
      run((t += 4000));
      expect(g.phase()).toBe('paused');
      away = false;
      run((t += 12_000), () => g.phase() === 'playing');
      expect(g.phase()).toBe('playing');
      expect([hud.question, hud.at]).toEqual([question, 1]);
      away = true;
      run(t + 50_000, () => g.phase() === 'finished');
      expect(g.phase()).toBe('finished');
      expect(hud.rested).toBe(true); // the title again, no results
      g.stop();
    },
  );

  it('is played with the keys: steps stay, up answers', { timeout: 60_000 }, async () => {
    const g = await start(false);
    const run = (ms: number) => {
      for (let t = 0; t < ms; t += 33) g.r.tick({ ...NO_BODY, hint: 'ok', timestampMs: t }, 33);
    };
    let n = 0;
    const key = (move: object) => {
      g.r.move({ ...move, sequence: ++n, timestampMs: 0 } as never);
      run(100);
    };
    g.r.requestStart();
    run(3500);
    expect(g.phase()).toBe('playing');
    wishes.skip(); // the practice
    for (let i = 0; i < 5; i++) {
      // Longer where the slates are shown first, to be remembered.
      for (let t = 0; t < 9000 && hud.step !== 'choose'; t += 100) run(100);
      expect([hud.step, hud.at]).toEqual(['choose', i]);
      while (hud.lane !== rightLane())
        key({ type: 'dodge', side: hud.lane < rightLane() ? 'right' : 'left' });
      if (i % 2) wishes.answer();
      else key({ type: 'jump' });
      run(300);
      expect(hud.step).toBe('right');
    }
    run(4300);
    expect(g.phase()).toBe('finished');
    expect(hud.firstTry).toBe(5);
    g.r.requestStart();
    run(3500);
    expect(g.phase()).toBe('playing');
    expect(hud.marks).toEqual([]);
    g.stop();
  });

  it('shows a letter first, then asks for it without writing it', async () => {
    settings.pick = 'english';
    const g = await start(false);
    const run = (ms: number) => {
      for (let t = 0; t < ms; t += 33) g.r.tick({ ...NO_BODY, hint: 'ok', timestampMs: t }, 33);
    };
    g.r.requestStart();
    run(3500);
    wishes.skip(); // the practice
    run(300);
    const { id } = hud.question!;
    expect([hud.step, hud.line]).toEqual(['tell', `tell_${id}`]);
    wishes.answer(); // means nothing yet
    run(100);
    expect(hud.marks).toEqual([]);
    run(3400);
    expect(hud.line).toMatch(/^find_(letter|word)$/);
    run(1500);
    expect(hud.step).toBe('choose');
    g.stop();
  });

  it('is played sitting: the left, the right or both hands', { timeout: 60_000 }, async () => {
    settings.sit = true;
    const g = await start(true);
    let t = 0;
    /** The camera sees these hands up for a while; the body never moves. */
    const hands = (ms: number, raised: 'left' | 'right' | null = null, both = false) => {
      for (const end = t + ms; t < end; t += 33)
        g.r.tick(
          {
            ...NO_BODY,
            hint: 'ok',
            timestampMs: Math.floor(t / 100) * 100,
            raised,
            bothRaised: both,
          },
          33,
        );
    };
    const choose = (lane: number) => hands(1300, lane < 0 ? 'left' : 'right', lane === 0);
    hands(500);
    g.r.requestStart();
    hands(3500);
    expect(g.phase()).toBe('playing');
    expect(hud.line).toBe('practice_sit');
    choose(-1);
    hands(600);
    if (hud.step === 'practice') choose(1);
    for (let i = 0; i < 5; i++) {
      for (let k = 0; k < 90 && !(hud.step === 'choose' && hud.at === i); k++) hands(100);
      expect([hud.step, hud.at]).toEqual(['choose', i]);
      hands(500);
      choose(rightLane());
      expect(hud.marks).toHaveLength(i + 1);
      hands(300);
    }
    expect(hud.marks).toEqual(Array(5).fill('first'));
    g.stop();
  });

  describe('with the keys', () => {
    async function withKeys() {
      const g = await start(false);
      const run = (ms: number) => {
        for (let t = 0; t < ms; t += 33) g.r.tick({ ...NO_BODY, hint: 'ok', timestampMs: t }, 33);
      };
      const begin = () => {
        g.r.requestStart();
        run(3500);
        wishes.skip(); // the practice
      };
      const toQuestion = () => {
        for (let t = 0; t < 9000 && hud.step !== 'choose'; t += 100) run(100);
      };
      let n = 0;
      /** Goes to a board and answers there. */
      const answer = (lane: number) => {
        while (hud.lane !== lane) {
          const side = hud.lane < lane ? 'right' : 'left';
          g.r.move({ type: 'dodge', side, sequence: ++n, timestampMs: 0 } as never);
          run(66);
        }
        wishes.answer();
        run(100);
      };
      return { ...g, run, begin, toQuestion, answer };
    }

    it('tells the kit what came of the round', { timeout: 60_000 }, async () => {
      settings.pick = 'shapes';
      const g = await withKeys();
      g.begin();
      for (let i = 0; i < 5; i++) {
        g.toQuestion();
        if (i === 1) {
          g.answer([-1, 0, 1].find((l) => l !== rightLane())!);
          g.run(2500);
        }
        if (i === 2) wishes.skip();
        else g.answer(rightLane());
        g.run(300);
      }
      g.run(4500);
      expect(g.phase()).toBe('finished');
      expect(reports).toHaveLength(1);
      expect(reports[0]).toMatchObject({
        mode: 'shapes',
        level: 'adaptive',
        ended: 'done',
        score: 3,
        stats: { questions: 5, answered: 4, firstTry: 3, helped: 1, skipped: 1 },
      });
      g.stop();
    });

    it(
      'asks harder questions of a child who knows, and starts anew for the next',
      { timeout: 60_000 },
      async () => {
        settings.pick = 'numbers';
        settings.age = 'middle';
        const g = await withKeys();
        g.r.setPlayer('p1');
        /** How hard the five questions of a round were; every one is answered right at once. */
        const round = () => {
          g.begin();
          const weights: number[] = [];
          for (let i = 0; i < 5; i++) {
            g.toQuestion();
            expect(hud.question!.ages).toContain('middle');
            weights.push(weight(hud.question!, 'middle'));
            g.answer(rightLane());
            g.run(200);
          }
          g.run(4500);
          expect(g.phase()).toBe('finished');
          return weights;
        };
        // Two right at once: from the third on, none of the easy ones; nor in the next round.
        expect(Math.min(...round().slice(2))).toBeGreaterThan(0);
        expect(Math.min(...round())).toBeGreaterThan(0);
        // Somebody else: any question of the age may come first, here an easy one.
        g.r.setPlayer('p2');
        expect(Math.min(...round().slice(0, 2))).toBe(0);
        g.stop();
      },
    );

    it('turns the slates over before it asks what stood where', async () => {
      settings.pick = 'memory';
      const g = await withKeys();
      g.begin();
      g.run(600);
      expect([hud.step, hud.line]).toEqual(['tell', 'look']);
      g.toQuestion();
      expect(hud.line).toBe('where_was');
      g.answer(rightLane());
      expect([hud.step, hud.line]).toEqual(['right', 'yes_memory']);
      g.stop();
    });

    it('can have ten questions, and says so at the end', { timeout: 60_000 }, async () => {
      settings.length = 10;
      const g = await withKeys();
      g.begin();
      for (let i = 0; i < 10; i++) {
        g.toQuestion();
        g.answer(rightLane());
        g.run(200);
      }
      g.run(4500);
      expect(g.phase()).toBe('finished');
      expect([hud.marks.length, hud.line]).toEqual([10, 'done_ten']);
      g.stop();
    });

    it('sits with a player who sits in every game', async () => {
      testStyle.seated = true;
      const g = await withKeys();
      g.run(100);
      expect(hud.sit).toBe(true);
      testStyle.seated = false;
      g.run(100);
      expect(hud.sit).toBe(false);
      g.stop();
    });
  });

  it('asks the kit for what it needs, and draws little', async () => {
    expect(info).toMatchObject({ dancing: true, autoResume: true, crowd: true });
    const g = await start(true);
    g.r.tick(NO_BODY, 33);
    const meshes = g.scene.meshes.filter((m) => m.isEnabled());
    expect(meshes.length).toBeLessThan(45);
    const triangles = meshes.reduce((sum, m) => sum + m.getTotalIndices() / 3, 0);
    expect(triangles).toBeLessThan(75_000);
    g.stop();
  });
});

describe('the settings and the screens', () => {
  it('are remembered, and nonsense in the storage does no harm', () => {
    settings.language = 'ta';
    change('language');
    change('pick');
    change('jump');
    expect(JSON.parse(localStorage.getItem(settingsKey)!)).toEqual({
      ...usual,
      language: 'en',
      pick: 'numbers',
      jump: true,
    });
    for (const next of [
      'english',
      'letters',
      'shapes',
      'colours',
      'food',
      'animals',
      'objects',
      'puzzles',
      'memory',
    ]) {
      change('pick');
      expect(settings.pick).toBe(next);
    }
    change('pick');
    expect(settings.pick).toBe('mixed');
    for (const next of ['little', 'middle', 'big', 'all']) {
      change('age');
      expect(settings.age).toBe(next);
    }
    change('sit');
    change('reach');
    change('hold');
    toggleTopic('food');
    expect(loadSettings()).toMatchObject({
      sit: true,
      reach: 'big',
      hold: 'long',
      without: ['food'],
    });
    // The last topic of the mix stays.
    for (const topic of topics) if (!settings.without.includes(topic)) toggleTopic(topic);
    expect(settings.without).toHaveLength(topics.length - 1);
    const broken = { getItem: () => '{oops', setItem: () => undefined };
    expect(loadSettings(broken)).toEqual(usual);
    const odd = { getItem: () => '{"without":"food","age":9,"hold":{}}', setItem: () => undefined };
    expect(loadSettings(odd)).toEqual(usual);
    Object.assign(settings, usual);
  });

  it('have a class page that only a grown-up switches on, and that can be cleared', async () => {
    switchClassPage(false);
    clearClassPage();
    settings.language = 'en';
    const host = document.body.appendChild(document.createElement('div'));
    const app = createApp(() => h(BrainHUD, { phase: 'ready', source: 'webcam' }));
    app.mount(host);
    const by = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    const press = async (id: string) => {
      by(id)!.click();
      await nextTick();
    };
    await press('bj-grownups');
    expect(by('bj-class-open')!.textContent).toContain('Off');
    await press('bj-class-open');
    expect(by('bj-class')!.textContent).toContain('Nothing counted yet');
    await press('bj-class-on');
    noteRound(
      [2, 3].map((tries) => ({ id: 'oval', tries, skipped: false })),
      false,
    );
    await nextTick();
    expect(by('bj-class')!.textContent).toContain('0 / 2');
    expect(by('bj-class-help')!.textContent).toContain('Find the oval!');
    await press('bj-class-clear');
    expect(by('bj-class-help')).toBeNull();
    await press('bj-class-done');
    expect(by('bj-setup')).toBeTruthy();
    switchClassPage(false);
    app.unmount();
    settings.language = 'ta';
  });

  it('show the title, the question and the results, in the picked language', async () => {
    const props = reactive({ phase: 'ready', source: 'webcam', hint: 'no_body' });
    const host = document.body.appendChild(document.createElement('div'));
    const started = vi.fn();
    const app = createApp(() => h(BrainHUD, { ...props, onStart: started }));
    app.mount(host);
    const by = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    expect(by('bj-camera')!.textContent).toContain('கேமரா முன்னாடி வா');
    by('bj-start')!.click();
    expect(started).toHaveBeenCalledOnce();
    by('bj-language')!.click();
    await nextTick();
    expect(by('bj-start')!.textContent).toContain('PLAY');

    const { questions } = await import('../../apps/web/src/games/brain-jump/content');
    const q = questions.find((x) => x.id === 'ilai')!;
    Object.assign(hud, { step: 'choose', question: q, line: 'ask_ilai', at: 0, marks: [] });
    Object.assign(hud, { boards: ['இ', 'அ', 'ஏ'], hinted: false });
    props.phase = 'playing';
    props.hint = 'ok';
    await nextTick();
    expect(by('bj-line')!.textContent).toBe(shown('ask_ilai', 'en'));
    expect(by('bj-question')!.textContent).not.toContain('இ');
    expect(by('bj-boards')!.children).toHaveLength(3);
    hud.hinted = true;
    await nextTick();
    expect(by('bj-question')!.textContent!.replace(/\s/g, '')).toContain('இலை');

    // An English letter: shown with its word first, then only the picture stays.
    const apple = questions.find((x) => x.id === 'a')!;
    Object.assign(hud, { step: 'tell', question: apple, line: 'tell_a', hinted: false });
    await nextTick();
    expect(by('bj-line')!.textContent).toBe('A for apple!');
    expect(by('bj-boards')).toBeNull();
    Object.assign(hud, { step: 'choose', line: 'find_letter', boards: ['H', 'A', 'P'] });
    await nextTick();
    expect(by('bj-question')!.textContent).not.toContain('apple');
    hud.hinted = true;
    await nextTick();
    expect(by('bj-picture')!.textContent).toContain('apple');
    hud.hinted = false;
    expect(by('bj-picture')!.querySelectorAll('svg path, svg ellipse').length).toBeGreaterThan(3);
    // In the middle of a row of numbers.
    const between = questions.find((x) => x.id === 'between')!;
    Object.assign(hud, { question: between, line: 'ask_between', boards: ['2', '4', '7'] });
    await nextTick();
    expect(by('bj-picture')!.textContent!.replace(/\s/g, '')).toBe('3?5');

    // The grown-up's remote: OK says it again, Right goes on.
    const heard: string[] = [];
    Object.assign(wishes, { repeat: () => heard.push('repeat'), skip: () => heard.push('skip') });
    for (const key of ['Enter', 'ArrowRight', 'ArrowLeft'])
      window.dispatchEvent(new KeyboardEvent('keydown', { key }));
    expect(heard).toEqual(['repeat', 'skip']);

    Object.assign(hud, { again: [q], firstTry: 4, of: 5, rested: false });
    props.phase = 'finished';
    await nextTick();
    expect(by('bj-first')!.textContent).toContain('4 / 5');
    expect(by('bj-again-list')!.textContent).toContain('இ');
    hud.rested = true;
    await nextTick();
    expect(by('bj-title')).toBeTruthy();
    change('language');
    app.unmount();
  });
});
