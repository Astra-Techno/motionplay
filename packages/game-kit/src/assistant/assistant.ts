/**
 * Moti listens once, does one thing, and says what came of it. The microphone opens only when
 * somebody asked for it, never by itself after an error, and closes after a few seconds whatever
 * happens. At most two more questions follow: which one, and whether to end the round.
 * Pure: the voice, the commands and the clock come in.
 */
import type { CommandContext, CommandId, CommandSource, Outcome, Words } from '../commands';
import type { VoiceTrouble } from '../input/voice';
import type { Language } from '../voice/lines';
import type { Match } from './matcher';
import type { Meaning } from './vocabulary';
import { assistantWords as say, doneWords } from './words';

/** `off`: nothing is shown and nothing listens. */
export type Stage = 'off' | 'listening' | 'thinking' | 'choosing' | 'confirming' | 'answering';
export interface AssistantView {
  stage: Stage;
  /** The microphone is open at this moment. */
  ears: boolean;
  /** What was heard, as it was understood; only shown, never kept. */
  heard: string;
  words: Words | null;
  /** Nothing came of it. */
  trouble: boolean;
  /** To press or to say, while choosing. */
  options: readonly Meaning[];
}
export type Result =
  'done' | 'asked' | 'not_now' | 'not_here' | 'unclear' | 'unknown' | 'silence' | 'failed';

export interface AssistantOptions {
  /** Reactive in the app. */
  readonly view: AssistantView;
  readonly language: () => Language;
  readonly canListen: () => boolean;
  /** Opens the microphone for so long; what was heard, best guess first. */
  readonly listen: (ms: number) => Promise<readonly string[]>;
  readonly trouble: () => VoiceTrouble | null;
  /** Resolves when it has been said, or at once when it is only shown. */
  readonly say: (words: Words) => Promise<void>;
  readonly stop: () => void;
  readonly match: (heard: readonly string[]) => Match;
  readonly yesOrNo: (heard: readonly string[]) => boolean | null;
  readonly dispatch: (
    command: CommandId,
    context: CommandContext,
    source: CommandSource,
  ) => Outcome;
  readonly now: () => number;
  readonly wait: (ms: number) => Promise<void>;
  /** One for each wish: which command, never the words. */
  readonly count: (
    result: Result,
    command: CommandId | null,
    ms: number | null,
    from: CommandSource,
  ) => void;
}

const LISTEN_MS = 6000;
const ANSWER_MS = 5000;
/** The phone has to be looked at and pressed again. */
const PHONE_ANSWER_MS = 14_000;
/** An answer stays as long as it takes to read. */
const readMs = (words: Words): number => 1600 + Math.max(words.en.length, words.ta.length) * 35;

export function createAssistant(o: AssistantOptions) {
  const v = o.view;
  /** Each wish has its own number; one that was ended does nothing any more. */
  let run = 0;
  let pending: Meaning | null = null;
  let from: CommandSource = 'voice';
  let waiting: ((pressed: Meaning | boolean | null) => void) | null = null;

  function show(stage: Stage, words: Words | null, trouble = false): void {
    Object.assign(v, { stage, words, trouble });
    if (stage !== 'choosing') v.options = [];
  }
  /** Ends whatever goes on: pressed, switched off, in the background. */
  function stop(): void {
    run++;
    pending = null;
    waiting?.(null);
    waiting = null;
    if (v.ears) v.ears = false;
    if (v.stage === 'off') return;
    o.stop();
    show('off', null);
    v.heard = '';
  }
  async function hear(ms: number, mine: number): Promise<readonly string[] | null> {
    v.ears = true;
    const heard = await o.listen(ms).catch((): readonly string[] => []);
    if (mine !== run) return null;
    v.ears = false;
    return heard;
  }
  async function answer(words: Words | null, trouble: boolean, mine: number): Promise<void> {
    if (!words) return stop();
    show('answering', words, trouble);
    await Promise.all([o.say(words), o.wait(readMs(words))]);
    if (mine === run) stop();
  }

  /** A question of ours: answered by a word, a press, or not at all. */
  async function ask<T>(
    stage: 'choosing' | 'confirming',
    words: Words,
    understand: (heard: readonly string[]) => T | null,
    mine: number,
  ): Promise<T | Meaning | boolean | null> {
    show(stage, words);
    const pressed = new Promise<Meaning | boolean | null>((resolve) => (waiting = resolve));
    const spoken = (async () => {
      await o.say(words);
      // Asked from the phone it is answered there, or with a press: this microphone stays closed.
      if (mine !== run || !waiting || from === 'companion' || !o.canListen()) return null;
      const heard = await hear(ANSWER_MS, mine);
      return heard ? understand(heard) : null;
    })();
    // Not understood: the buttons stay a little longer, then it counts as a no.
    const late = spoken.then(async (s) => {
      if (s !== null) return s;
      await o.wait(from === 'companion' ? PHONE_ANSWER_MS : ANSWER_MS);
      return null;
    });
    const result = await Promise.race([pressed, late]);
    if (mine === run) {
      waiting = null;
      if (v.ears) {
        v.ears = false;
        o.stop();
      }
    }
    return result;
  }

  async function carryOut(
    meaning: Meaning,
    source: CommandSource,
    since: number,
    mine: number,
  ): Promise<void> {
    const { command, context } = meaning;
    let outcome = o.dispatch(command, context, source);
    if (outcome.status === 'confirm') {
      o.count('asked', command, null, from);
      pending = meaning;
      const yes = await ask('confirming', say.sure, o.yesOrNo, mine);
      if (mine !== run) return;
      pending = null;
      if (yes !== true) return answer(say.stays, false, mine);
      since = o.now();
      outcome = o.dispatch(command, { ...context, sure: true }, source);
    }
    // It may have closed this very page, or switched the voice off.
    if (mine !== run && command !== 'DISABLE_VOICE') return;
    mine = run;
    const ms = Math.max(0, Math.round(o.now() - since));
    switch (outcome.status) {
      case 'done':
        o.count('done', command, ms, from);
        return answer(outcome.words ?? doneWords[command] ?? null, false, mine);
      case 'repeated':
        return stop();
      case 'not_here':
        o.count('not_here', command, ms, from);
        return answer(say.notHere, true, mine);
      case 'failed':
        o.count('failed', command, ms, from);
        return answer(say.failed, true, mine);
      default:
        o.count('not_now', command, ms, from);
        return answer(say.notNow, true, mine);
    }
  }

  async function understand(heard: readonly string[], mine: number): Promise<void> {
    const since = o.now();
    v.heard = heard[0] ?? '';
    show('thinking', say.thinking);
    const m = o.match(heard);
    if (m.kind === 'none') {
      o.count('unknown', null, null, from);
      return answer(say.unknown, true, mine);
    }
    if (m.kind === 'command') return carryOut(m.meaning, 'voice', since, mine);
    o.count('unclear', null, null, from);
    v.options = m.options;
    const same = (a: Meaning, b: Meaning): boolean =>
      a.command === b.command &&
      a.context.game === b.context.game &&
      a.context.level === b.context.level;
    const chosen = await ask(
      'choosing',
      say.which,
      (again) => {
        const found = o.match(again);
        return found.kind === 'command'
          ? (m.options.find((x) => same(x, found.meaning)) ?? null)
          : null;
      },
      mine,
    );
    if (mine !== run) return;
    if (chosen && typeof chosen === 'object') return carryOut(chosen, 'voice', o.now(), mine);
    stop();
  }

  return {
    /** Opens the microphone for one wish. Asked while it goes on, it ends; an answer makes room. */
    async talk(): Promise<void> {
      const answers = v.stage === 'answering';
      if (v.stage !== 'off') {
        stop();
        if (!answers) return;
      }
      const mine = ++run;
      from = 'voice';
      v.heard = '';
      if (!o.canListen()) return answer(say.nobody, true, mine);
      o.stop(); // whoever speaks would be heard
      show('listening', say.listening);
      const heard = await hear(LISTEN_MS, mine);
      if (!heard) return;
      if (heard.length) return understand(heard, mine);
      const trouble = o.trouble();
      o.count(trouble ? 'failed' : 'silence', null, null, from);
      return answer(trouble ? say[trouble] : say.silence, true, mine);
    },
    /** A phone that is paired heard it: only which command it is arrives here. */
    async fromPhone(meaning: Meaning): Promise<void> {
      if (v.stage === 'confirming' && pending && from === 'companion') return;
      stop();
      const mine = ++run;
      from = 'companion';
      return carryOut(meaning, 'companion', o.now(), mine);
    },
    /** An answer pressed on the screen, or sent by the phone. */
    press(what: Meaning | boolean): void {
      waiting?.(what);
    },
    stop,
  };
}
export type Assistant = ReturnType<typeof createAssistant>;
