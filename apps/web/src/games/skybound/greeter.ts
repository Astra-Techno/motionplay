/**
 * Party mode's greeting for a new player in the box: the game asks their name out loud, listens
 * once and shows what it heard, then takes a photo after a "Smile! 3-2-1". Quick and forgiving:
 * a missed name keeps "Player N" (fixed with the remote), and raising a hand at any point starts
 * the round. Pure apart from the injected voice, camera and clock.
 */
import { nameFromSpeech } from './party';

export interface VoiceLike {
  canListen(): boolean;
  say(text: string): Promise<void>;
  listen(options?: { ms?: number }): Promise<string[]>;
  cancel(): void;
}

export type GreetStep = 'idle' | 'asking' | 'listening' | 'heard' | 'missed' | 'smile' | 'done';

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
      await voice.say("What's your name?");
      if (!live()) return;
      state.step = 'listening';
      const name = nameFromSpeech(await voice.listen({ ms: listenMs }));
      if (!live()) return;
      if (name) {
        hooks.setName(name);
        state.heard = name;
        state.step = 'heard';
        await voice.say(`Hi ${name}!`);
      } else {
        state.step = 'missed';
        await hooks.wait(2200);
      }
      if (!live()) return;
    }
    if (hooks.wantPhoto()) {
      state.step = 'smile';
      void voice.say('Smile!');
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
