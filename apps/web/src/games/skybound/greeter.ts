/**
 * Party mode's greeting for a new player in the box: the game asks their name out loud, listens
 * once and shows what it heard. Where the organiser wants photos it then asks for one: a raised hand
 * is the yes, and only then comes "Smile! 3-2-1". No hand means no photo. Quick and forgiving: a
 * missed name keeps "Player N" (fixed with the remote), and raising a hand starts the round, except
 * while it answers the question about the photo. Pure apart from the injected voice, camera and clock.
 */
import { inWords } from '@mp/game-kit';
import { nameFromSpeech } from './party';
import { fill, words } from './words';

export interface VoiceLike {
  canListen(): boolean;
  say(text: string): Promise<void>;
  listen(options?: { ms?: number }): Promise<string[]>;
  cancel(): void;
}

export type GreetStep =
  'idle' | 'asking' | 'listening' | 'heard' | 'missed' | 'ask' | 'smile' | 'done';

export interface GreetState {
  step: GreetStep;
  /** The name heard (step 'heard'). */
  heard: string;
  /** 3, 2, 1 before the photo. */
  count: number;
}

export interface GreetHooks {
  /** Ask the name (false: it was picked or typed already). */
  wantName(): boolean;
  /** Take a photo (false: photos are off, or this player has one). */
  wantPhoto(): boolean;
  setName(name: string): void;
  setPhoto(data: string): void;
  /** The player's own yes: resolves true as soon as they raise a hand, false when they do not. */
  photoYes(): Promise<boolean>;
  takePhoto(): Promise<string | null>;
  wait(ms: number): Promise<void>;
}

/** How long the game listens for a name. */
export const listenMs = 5000;

export class Greeter {
  private run = 0;
  constructor(
    readonly state: GreetState,
    private readonly voice: VoiceLike,
    private readonly hooks: GreetHooks,
  ) {}

  get busy(): boolean {
    return this.state.step !== 'idle' && this.state.step !== 'done';
  }

  /** Name, then photo. Ends early (silently) when cancelled. */
  async greet(): Promise<void> {
    const run = ++this.run;
    const live = () => run === this.run;
    const { state, voice, hooks } = this;
    if (hooks.wantName() && voice.canListen()) {
      state.step = 'asking';
      await voice.say(inWords(words.askName));
      if (!live()) return;
      state.step = 'listening';
      const name = nameFromSpeech(await voice.listen({ ms: listenMs }));
      if (!live()) return;
      if (name) {
        hooks.setName(name);
        state.heard = name;
        state.step = 'heard';
        await voice.say(fill(inWords(words.hello), name));
      } else {
        state.step = 'missed';
        await hooks.wait(2200);
      }
      if (!live()) return;
    }
    if (hooks.wantPhoto()) {
      state.step = 'ask';
      void voice.say(inWords(words.askPhoto));
      const yes = await hooks.photoYes();
      if (!live()) return;
      if (!yes) {
        state.step = 'done';
        return;
      }
      state.step = 'smile';
      void voice.say(inWords(words.smile));
      for (let n = 3; n > 0; n--) {
        state.count = n;
        await hooks.wait(800);
        if (!live()) return;
      }
      state.count = 0;
      const photo = await hooks.takePhoto();
      if (!live()) return;
      if (photo) hooks.setPhoto(photo);
    }
    state.step = 'done';
  }

  /** The round started, or the player left: stop at once. */
  cancel(): void {
    if (!this.busy) return;
    this.run++;
    this.voice.cancel();
    this.state.step = 'idle';
    this.state.count = 0;
  }

  /** Back to waiting for the next player. */
  reset(): void {
    this.cancel();
    this.state.step = 'idle';
    this.state.heard = '';
  }
}
