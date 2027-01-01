/** Moti, the studio's small companion: a few kind words at the right moment, never many. */
import {
  createMoti,
  readClips,
  shownText,
  speakingNow,
  voiceSettings,
  type Game,
} from '@mp/game-kit';
import { settings, tools, view, type MotiMood } from '../state';
import { Chooser, type MotiMoment } from './chooser';
import { lines, type LineKey } from './lines';

export type { MotiMoment } from './chooser';

/** Recordings: `art/voice/<en|ta>/<line>.(mp3|ogg|wav|m4a)`; adding a file is enough. */
export const voiceClips = readClips(
  import.meta.glob<string>('../art/voice/{en,ta}/*.{mp3,ogg,wav,m4a}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
  lines,
);

/** Seconds the words stay: long enough for a child to read them. */
export const readingTime = (text: string): number => Math.min(8, 2.4 + text.length * 0.055);
/** Seconds without a stroke until Moti says that there is no hurry. */
const IDLE = 28;
/** Seconds of painting with one hand, or with the same brush, until a small idea. */
const ONE_HAND = 45;
const SAME_BRUSH = 75;

/** The studio's own choice, and the one for every game on top: it can only make him quieter. */
export function moodNow(own: MotiMood, talk: typeof voiceSettings.talk): MotiMood {
  if (talk === 'off') return 'silent';
  return talk === 'little' && own !== 'silent' ? 'calm' : own;
}

export class Moti {
  private readonly chooser: Chooser;
  private readonly voice: ReturnType<typeof createMoti<LineKey>>;
  private now = 0;
  private left = 0;
  private stroke: number | null = null;
  private idle = 0;
  private oneHand = 0;
  private sameBrush = 0;
  private lost = false;
  private erasing = false;
  private welcomed = false;
  private brush = '';
  private spoken = settings.language;

  constructor(game: Game) {
    this.chooser = new Chooser(game.random);
    this.voice = createMoti<LineKey>({
      lines,
      clips: voiceClips,
      muted: () => game.muted,
      // The studio's own choice of language; its caption shows the words.
      language: () => settings.language,
      ownWords: () => true,
    });
  }

  /** Something happened; Moti decides whether it is worth a word (shown in `view.moti`). */
  moment(name: MotiMoment): void {
    if (name === 'lost') {
      if (!this.lost) this.chooser.tell('lost', this.now);
      this.lost = true;
      return;
    }
    if (name === 'both') this.oneHand = -1e9;
    this.chooser.tell(name, this.now);
  }

  /** `painting`: a brush is down. */
  frame(dt: number, painting = false): void {
    this.now += dt;
    this.stroke = painting ? (this.stroke ?? 0) + dt : null;
    this.notice(dt, painting);
    if (this.spoken !== settings.language) {
      this.spoken = settings.language;
      this.hush();
    }
    const mood = moodNow(settings.moti, voiceSettings.talk);
    if (view.moti) {
      this.left -= dt;
      const heard = speakingNow.value?.heard === true;
      if (mood === 'silent') this.hush();
      else if (this.left <= 0 && !heard) view.moti = '';
    }
    const line = this.chooser.next(this.now, mood, tools.mode, this.stroke);
    if (line) this.say(line);
  }

  /** What nobody tells Moti: a new visitor, a quiet canvas, the same brush for a long time. */
  private notice(dt: number, painting: boolean): void {
    if (view.screen === 'welcome') {
      if (!this.welcomed) {
        this.chooser.reset();
        this.oneHand = this.sameBrush = this.idle = 0;
        this.chooser.tell('welcome', this.now);
      }
      this.welcomed = true;
      return;
    }
    this.welcomed = false;
    if (!view.lost && this.lost) {
      this.lost = false;
      this.chooser.forget('lost');
    }
    if (view.screen !== 'create' || view.panel) return;
    if (tools.erase && !this.erasing) this.chooser.tell('erase', this.now);
    this.erasing = tools.erase;
    this.idle = painting || this.lost ? 0 : this.idle + dt;
    if (this.idle > IDLE) {
      this.idle = 0;
      this.chooser.tell('idle', this.now);
    }
    if (!painting) return;
    const brush = `${tools.brush} ${tools.palette}`;
    if (brush !== this.brush) this.sameBrush = 0;
    this.brush = brush;
    if (settings.both && !settings.single) this.oneHand += dt;
    this.sameBrush += dt;
    if (this.oneHand > ONE_HAND) {
      this.oneHand = 0;
      this.chooser.tell('tryBoth', this.now);
    } else if (this.sameBrush > SAME_BRUSH) {
      this.sameBrush = 0;
      this.chooser.tell('colour', this.now);
    }
  }

  private say(line: LineKey): void {
    view.moti = shownText(lines[line], settings.language);
    this.left = readingTime(view.moti);
    this.voice.say(line, { level: 'call' });
  }
  private hush(): void {
    view.moti = '';
    this.voice.hush();
  }

  dispose(): void {
    view.moti = '';
    this.voice.dispose();
  }
}
