import { describe, expect, it } from 'vitest';
import { createCommands } from '../../packages/game-kit/src/commands/engine';
import { COMMANDS, COMMAND_IDS } from '../../packages/game-kit/src/commands/ids';
import { createMatcher, type Match } from '../../packages/game-kit/src/assistant/matcher';
import { hearPhone, readCommand } from '../../packages/game-kit/src/assistant/companion';
import { distance, wordsOf } from '../../packages/game-kit/src/assistant/normalise';
import { VOCABULARY } from '../../packages/game-kit/src/assistant/vocabulary';
import {
  createAssistant,
  type AssistantView,
  type Result,
} from '../../packages/game-kit/src/assistant/assistant';
import { commandNames } from '../../packages/game-kit/src/assistant/words';
import { troubleOf, type VoiceTrouble } from '../../packages/game-kit/src/input/voice';
import type { GameInfo } from '../../packages/game-kit/src/game/types';

const infos = import.meta.glob<{ default: GameInfo }>('../../apps/web/src/games/*/info.ts', {
  eager: true,
});
const games = Object.entries(infos).map(([path, m]) => ({
  id: path.split('/').at(-2)!,
  names: [m.default.title, ...(m.default.calledAlso ?? [])],
}));
const matcher = createMatcher(games);
const short = (m: Match): string =>
  m.kind === 'command'
    ? [m.meaning.command, m.meaning.context.game ?? m.meaning.context.level ?? ''].join(' ').trim()
    : m.kind;
const said = (...texts: string[]): string => short(matcher.match(texts));

describe('what players say', () => {
  // The whole list of the brief, section 8.
  it.each([
    ['Hey Moti, play Skybound', 'OPEN_GAME skybound'],
    ['Open Cricket', 'OPEN_GAME cricket'],
    ["Let's play Wall Volley", 'OPEN_GAME wall-volley'],
    ['Start Brain Jump', 'OPEN_GAME brain-jump'],
    ['I want to dance', 'OPEN_GAME dance-twin'],
    ['Open Paint Your World', 'OPEN_GAME paint-your-world'],
    ['Play Motion Warriors', 'OPEN_GAME motion-warriors'],
    ['Open Ring Rivals', 'OPEN_GAME ring-rivals'],
    ['Go home', 'GO_HOME'],
    ['Back', 'GO_BACK'],
    ['Show games', 'SHOW_GAMES'],
    ['Next game', 'NEXT_GAME'],
    ['Previous game', 'PREVIOUS_GAME'],
    ['Start game', 'START_GAME'],
    ['Pause', 'PAUSE_GAME'],
    ['Hey Moti, pause game', 'PAUSE_GAME'],
    ['Continue', 'RESUME_GAME'],
    ['Resume game', 'RESUME_GAME'],
    ['Play again', 'RESTART_GAME'],
    ['Restart', 'RESTART_GAME'],
    ['End game', 'END_GAME'],
    ['Make it easier', 'DECREASE_DIFFICULTY'],
    ['Make it harder', 'INCREASE_DIFFICULTY'],
    ['Easy mode', 'SET_DIFFICULTY easy'],
    ['Normal mode', 'SET_DIFFICULTY normal'],
    ['Hard mode', 'SET_DIFFICULTY advanced'],
    ['Help me', 'SHOW_HELP'],
    ['How do I play?', 'SHOW_INSTRUCTIONS'],
    ['Show instructions', 'SHOW_INSTRUCTIONS'],
    ['Show my score', 'SHOW_SCORE'],
    ['Change player', 'CHANGE_PLAYER'],
    ['Reconnect camera', 'OPEN_CAMERA_SETUP'],
    ['Volume up', 'INCREASE_VOLUME'],
    ['Volume down', 'DECREASE_VOLUME'],
    ['Mute', 'MUTE_AUDIO'],
    ['Unmute', 'UNMUTE_AUDIO'],
    ['Stop listening', 'DISABLE_VOICE'],
    ['Turn off voice control', 'DISABLE_VOICE'],
    ['மோதி, கிரிக்கெட் விளையாடலாம்', 'OPEN_GAME cricket'],
    ['விளையாட்டை ஆரம்பி', 'START_GAME'],
    ['விளையாட்டை நிறுத்து', 'PAUSE_GAME'],
    ['தொடர்ந்து விளையாடு', 'RESUME_GAME'],
    ['மறுபடியும் விளையாடலாம்', 'RESTART_GAME'],
    ['அடுத்த விளையாட்டு', 'NEXT_GAME'],
    ['முந்தைய விளையாட்டு', 'PREVIOUS_GAME'],
    ['முகப்புக்குப் போ', 'GO_HOME'],
    ['எப்படி விளையாடுவது', 'SHOW_INSTRUCTIONS'],
    ['உதவி செய்', 'SHOW_HELP'],
    ['எளிதாக மாற்று', 'DECREASE_DIFFICULTY'],
    ['கடினமாக மாற்று', 'INCREASE_DIFFICULTY'],
    ['என் மதிப்பெண்ணைக் காட்டு', 'SHOW_SCORE'],
    ['ஒலியைக் குறை', 'DECREASE_VOLUME'],
    ['ஒலியை அதிகரி', 'INCREASE_VOLUME'],
    ['Moti, Cricket open பண்ணு', 'OPEN_GAME cricket'],
    ['Game start பண்ணு', 'START_GAME'],
    ['Pause பண்ணு', 'PAUSE_GAME'],
    ['Next game போ', 'NEXT_GAME'],
    ['Home போ', 'GO_HOME'],
    ['Easy mode போடு', 'SET_DIFFICULTY easy'],
    ['Restart பண்ணு', 'RESTART_GAME'],
    // A Tamil recogniser writes English words in Tamil letters, an English one the other way round.
    ['கேம் ஸ்டார்ட் பண்ணுங்க', 'START_GAME'],
    ['பாஸ் பண்ணு', 'PAUSE_GAME'],
    ['நெக்ஸ்ட் கேம்', 'NEXT_GAME'],
    ['cricket vilaiyadalam', 'OPEN_GAME cricket'],
    ['PLEASE PAUSE THE GAME!', 'PAUSE_GAME'],
  ])('%s', (text, command) => expect(said(text)).toBe(command));

  it('takes a name that was heard a little wrong', () => {
    expect(said('open skybownd')).toBe('OPEN_GAME skybound');
    expect(said('play moshon warriors')).toBe('OPEN_GAME motion-warriors');
  });
  it('looks at the other guesses when the first one is nothing', () =>
    expect(said('paws', 'pause')).toBe('PAUSE_GAME'));
  it.each([
    'and now the weather for tomorrow',
    'the home team won the game yesterday',
    'he said pause and then he went on',
    "don't stop",
    'do not end the game',
    'நிறுத்த வேண்டாம்',
    'buy the premium plan',
    'delete my account',
    'cancel my subscription',
    'sign out',
    '',
    '!!!',
    'கணக்கை அழி',
  ])('does nothing for "%s"', (text) => expect(said(text)).toBe('none'));
  it('asks which one', () => {
    const m = matcher.match(['cricket or wall volley']);
    expect(m.kind === 'unclear' && m.options.map((o) => o.context.game)).toEqual([
      'cricket',
      'wall-volley',
    ]);
  });
  it('knows yes and no, and nothing else for them', () => {
    expect(['yes', 'ok', 'ஆமாம்', 'சரி'].map((t) => matcher.yesOrNo([t]))).toEqual(
      Array(4).fill(true),
    );
    expect(['no', 'cancel', 'வேண்டாம்', "don't"].map((t) => matcher.yesOrNo([t]))).toEqual(
      Array(4).fill(false),
    );
    expect(matcher.yesOrNo(['maybe'])).toBe(null);
  });
  it('has no phrase that means two things', () => {
    for (const { command, context, lines } of VOCABULARY)
      for (const l of lines)
        expect([l, said(l)]).toEqual([l, `${command} ${context.level ?? ''}`.trim()]);
  });
  it('has words for every command', () =>
    expect(COMMAND_IDS.filter((c) => !commandNames[c]?.en || !commandNames[c].ta)).toEqual([]));
  it('offers nothing that pays, deletes or signs out', () =>
    expect(
      Object.keys(COMMANDS).filter((c) => /BUY|PAY|DELETE|SIGN|CANCEL|ACCOUNT|ADMIN|DESK/.test(c)),
    ).toEqual([]));
  it('counts letters, not bytes', () => {
    expect(distance('pause', 'pause', 2)).toBe(0);
    expect(distance('pause', 'paws', 3)).toBe(2);
    expect(wordsOf('  Hey  Moti!  ')).toEqual([]);
  });
});

describe('the command engine', () => {
  it('asks the newest page first, and gives back what it does not know', () => {
    const c = createCommands(() => 0);
    const log: string[] = [];
    c.register({ GO_HOME: () => void log.push('app'), MUTE_AUDIO: () => void log.push('app') });
    const leave = c.register({ GO_HOME: () => void log.push('page') });
    c.dispatch('GO_HOME', {}, 'touch');
    leave();
    c.dispatch('GO_HOME', {}, 'touch');
    expect(log).toEqual(['page', 'app']);
    expect(c.dispatch('SHOW_SCORE', {}, 'touch').status).toBe('not_here');
    expect([c.has('MUTE_AUDIO'), c.has('SHOW_SCORE')]).toEqual([true, false]);
  });
  it('asks whoever is only heard before a round is lost; a button never', () => {
    const c = createCommands(() => 0);
    let ended = 0;
    c.register(
      {
        GO_HOME: () => void ended++,
        CHANGE_PLAYER: () => void ended++,
        SHOW_SCORE: () => undefined,
      },
      () => true,
    );
    expect(c.dispatch('GO_HOME', {}, 'voice').status).toBe('confirm');
    expect(c.dispatch('CHANGE_PLAYER', {}, 'companion').status).toBe('confirm');
    expect(c.dispatch('SHOW_SCORE', {}, 'voice').status).toBe('done');
    expect(ended).toBe(0);
    expect(c.dispatch('GO_HOME', { sure: true }, 'voice').status).toBe('done');
    expect(c.dispatch('GO_HOME', {}, 'gesture').status).toBe('done');
    expect(ended).toBe(2);
  });
  it('hears an echo once, and every step of a volume', () => {
    const t = { ms: 0 };
    const c = createCommands(() => t.ms);
    let n = 0;
    c.register({ PAUSE_GAME: () => void n++, INCREASE_VOLUME: () => void n++ });
    c.dispatch('PAUSE_GAME', {}, 'voice');
    t.ms = 500;
    expect(c.dispatch('PAUSE_GAME', {}, 'voice').status).toBe('repeated');
    t.ms = 2000;
    expect(c.dispatch('PAUSE_GAME', {}, 'voice').status).toBe('done');
    c.dispatch('INCREASE_VOLUME', {}, 'voice');
    c.dispatch('INCREASE_VOLUME', {}, 'voice');
    expect(n).toBe(4);
  });
  it('survives a handler that fails', () => {
    const c = createCommands(() => 0);
    c.register({
      SHOW_HELP() {
        throw new Error('x');
      },
    });
    const { error } = console;
    console.error = () => undefined;
    expect(c.dispatch('SHOW_HELP', {}, 'voice').status).toBe('failed');
    console.error = error;
  });
});

/** Everybody answers at once, and the waits are as long as the test says. */
function desk(heard: (string[] | 'never')[], trouble: VoiceTrouble | null = null, can = true) {
  const view: AssistantView = {
    stage: 'off',
    ears: false,
    heard: '',
    words: null,
    trouble: false,
    options: [],
  };
  const commands = createCommands(() => 0);
  const done: string[] = [];
  const counted: [Result, string | null][] = [];
  const shown: string[] = [];
  let opened = 0;
  let stops = 0;
  let round = false;
  commands.register(
    {
      GO_HOME: () => void done.push('home'),
      PAUSE_GAME: () => void done.push('pause'),
      OPEN_GAME: ({ game }) => void done.push(`open ${game}`),
      RESUME_GAME: () => false,
    },
    () => round,
  );
  const a = createAssistant({
    view,
    language: () => 'en',
    canListen: () => can,
    listen() {
      opened++;
      const next = heard.shift() ?? [];
      return next === 'never' ? new Promise(() => undefined) : Promise.resolve(next);
    },
    trouble: () => trouble,
    say: (w) => (shown.push(w.en), Promise.resolve()),
    stop: () => void stops++,
    match: matcher.match,
    yesOrNo: matcher.yesOrNo,
    dispatch: commands.dispatch,
    now: () => 0,
    // An answer of Moti is read at once; whoever holds the phone takes their time.
    wait: (ms) => (ms > 10_000 ? new Promise(() => undefined) : Promise.resolve()),
    count: (r, c) => void counted.push([r, c]),
  });
  return {
    a,
    view,
    done,
    counted,
    shown,
    opened: () => opened,
    stops: () => stops,
    inRound: () => void (round = true),
  };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('Moti listens', () => {
  it('once, does it, says so and is gone', async () => {
    const d = desk([['pause']]);
    await d.a.talk();
    expect([d.done, d.opened(), d.view.stage, d.view.ears]).toEqual([['pause'], 1, 'off', false]);
    expect(d.counted).toEqual([['done', 'PAUSE_GAME']]);
  });
  it('never opens the microphone again by itself after silence or trouble', async () => {
    for (const trouble of [null, 'denied', 'offline', 'language', 'failed'] as const) {
      const d = desk([], trouble);
      await d.a.talk();
      expect([d.opened(), d.view.stage]).toEqual([1, 'off']);
      expect(d.counted).toEqual([[trouble ? 'failed' : 'silence', null]]);
    }
  });
  it('says so where nothing can listen', async () => {
    const d = desk([], null, false);
    await d.a.talk();
    expect([d.opened(), d.shown]).toEqual([
      0,
      ['This device cannot listen. A phone that is your camera can.'],
    ]);
  });
  it('tells us which command, never which words', async () => {
    const d = desk([['call my mother']]);
    await d.a.talk();
    expect(d.counted).toEqual([['unknown', null]]);
    expect(d.view.heard).toBe('');
  });
  it.each([
    [['yes'], ['home']],
    [['no'], []],
    [[], []],
    [['what did you say'], []],
  ])('asks before a round is lost: %j', async (answer, done) => {
    const d = desk([['go home'], answer]);
    d.inRound();
    await d.a.talk();
    expect([d.done, d.opened()]).toEqual([done, 2]);
  });
  it('takes a press for an answer, and closes the microphone', async () => {
    const d = desk([['go home'], 'never']);
    d.inRound();
    const talk = d.a.talk();
    await settle();
    expect([d.view.stage, d.view.ears]).toEqual(['confirming', true]);
    d.a.press(true);
    await talk;
    expect([d.done, d.view.ears, d.view.stage]).toEqual([['home'], false, 'off']);
  });
  it('asks which game', async () => {
    const d = desk([['cricket or wall volley'], ['wall volley']]);
    await d.a.talk();
    expect([d.done, d.counted]).toEqual([
      ['open wall-volley'],
      [
        ['unclear', null],
        ['done', 'OPEN_GAME'],
      ],
    ]);
  });
  it('says when something does not work here', async () => {
    const d = desk([['continue']]);
    await d.a.talk();
    expect(d.shown).toEqual(["That doesn't work right now."]);
    const e = desk([['show my score']]);
    await e.a.talk();
    expect(e.shown).toEqual(["That option isn't available here."]);
  });
  it('stops at once, and what was heard by then does nothing', async () => {
    const d = desk(['never']);
    void d.a.talk();
    await settle();
    expect([d.view.stage, d.view.ears]).toEqual(['listening', true]);
    d.a.stop();
    expect([d.view.stage, d.view.ears, d.stops() > 0]).toEqual(['off', false, true]);
    // A second press while it listens ends it too.
    const e = desk(['never', ['pause']]);
    void e.a.talk();
    await settle();
    await e.a.talk();
    expect([e.view.stage, e.opened(), e.done]).toEqual(['off', 1, []]);
  });
  it('asks back for a command from the phone as well', async () => {
    const d = desk(['never']);
    d.inRound();
    void d.a.fromPhone({ command: 'GO_HOME', context: {} });
    await settle();
    expect([d.view.stage, d.done, d.opened()]).toEqual(['confirming', [], 0]); // no second microphone
    d.a.press(false);
    await settle();
    expect(d.done).toEqual([]);
  });
});

describe('the phone as a microphone', () => {
  const ids = games.map((g) => g.id);
  it('may say what the app knows, and nothing else', () => {
    const read = (command: string, more = {}) => readCommand({ command, ...more }, ids);
    expect(read('PAUSE_GAME', { game: 'x', level: 'easy' })).toEqual({
      command: 'PAUSE_GAME',
      context: {},
    });
    expect(read('OPEN_GAME', { game: 'cricket' })).toEqual({
      command: 'OPEN_GAME',
      context: { game: 'cricket' },
    });
    expect([read('YES'), read('NO')]).toEqual([true, false]);
    for (const [c, more] of [
      ['OPEN_GAME', {}],
      ['OPEN_GAME', { game: 'poker' }],
      ['SET_DIFFICULTY', { level: 'god' }],
      ['DELETE_ACCOUNT', {}],
      ['CONSTRUCTOR', {}],
    ] as const)
      expect(read(c, more)).toBe(null);
  });
  it('is offered while somebody listens here, and follows a new phone', () => {
    const offers: string[] = [];
    const phone = (name: string) => {
      let to: (m: never) => void = () => undefined;
      return {
        say: (command: string) => to({ command } as never),
        pairing: {
          offerVoice: (o: { on: boolean; lang: string }) =>
            void offers.push(`${name} ${o.on} ${o.lang}`),
          subscribeCommands: (l: typeof to) => ((to = l), () => void (to = () => undefined)),
        },
      };
    };
    let follow: (c: never) => void = () => undefined;
    const did: unknown[] = [];
    const a = phone('a');
    const b = phone('b');
    const h = hearPhone({
      follow: (l) => ((follow = l as typeof follow), () => undefined),
      now: () => a as never,
      games: ids,
      assistant: {
        fromPhone: (m) => (did.push(m.command), Promise.resolve()),
        press: (y) => void did.push(y),
      },
    });
    h.speaks('ta');
    a.say('PAUSE_GAME');
    a.say('YES');
    follow(b as never);
    a.say('GO_HOME');
    h.stop();
    b.say('GO_HOME');
    expect(did).toEqual(['PAUSE_GAME', true]);
    expect(offers).toEqual(['a true en', 'a true ta', 'b true ta', 'b false ta']);
  });
});

it('tells a closed microphone from a missing language or net', () =>
  expect(
    ['permission_denied', 'code_9', 'not-allowed', 'code_12', 'network', 'code_2', 'x'].map(
      troubleOf,
    ),
  ).toEqual(['denied', 'denied', 'denied', 'language', 'offline', 'offline', 'failed']));
