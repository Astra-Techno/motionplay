/** The first time a mode is opened, a few quiet lines tell what its gestures do. Pure. */
import type { PaintMode } from './types';

export interface Hint {
  /** What makes the line needless: the player has done it already. */
  readonly id: string;
  readonly en: string;
  readonly ta: string;
  /** Only for hands in the air. */
  readonly air?: boolean;
}
export const hints: Readonly<Record<PaintMode, readonly Hint[]>> = {
  free: [
    { id: 'circle', en: 'Close a circle and it blossoms', ta: 'ஒரு வட்டம் போடுங்க, பூவாக மலரும்' },
  ],
  living: [
    {
      id: 'flowers',
      en: 'Move your hand along: flowers grow behind it',
      ta: 'கையை மெதுவாக நகர்த்துங்க, பின்னால் பூக்கள் மலரும்',
    },
    {
      id: 'wind',
      en: 'Sweep a hand quickly and the wind blows',
      ta: 'கையை வேகமாக வீசுங்க, காற்று அடிக்கும்',
    },
    {
      id: 'trees',
      en: 'Pick Trees in the brush panel, then raise a hand slowly',
      ta: 'தூரிகையில் மரங்களைத் தேர்ந்து, கையை மெதுவாக உயர்த்துங்க',
    },
  ],
  galaxy: [
    {
      id: 'star',
      en: 'Hold still for a star, draw a circle for a planet',
      ta: 'கையை அசையாமல் வைத்தால் நட்சத்திரம், வட்டம் போட்டால் கோள்',
    },
    { id: 'nebula', en: 'Sweep your arm for a nebula', ta: 'கையை வீசினால் விண்முகில் பரவும்' },
    {
      id: 'burst',
      en: 'Hands together, then wide apart: light bursts open',
      ta: 'கைகளைச் சேர்த்து, பிறகு அகல விரியுங்க, ஒளி வெடிக்கும்',
      air: true,
    },
  ],
  symmetry: [
    {
      id: 'paint',
      en: 'Move one hand: every line is copied around the middle',
      ta: 'ஒரு கையை அசைங்க, கோடு நடுவைச் சுற்றிப் பலவாகும்',
    },
    { id: 'circle', en: 'Close a circle and it blossoms', ta: 'ஒரு வட்டம் போடுங்க, பூவாக மலரும்' },
    {
      id: 'template',
      en: 'In the Symmetry panel you find patterns to trace',
      ta: 'கோலம் பகுதியில் வரைந்து பார்க்க மாதிரிகள் இருக்கு',
    },
  ],
  celebration: [
    {
      id: 'circle',
      en: 'Draw a circle and something flies up from it',
      ta: 'ஒரு வட்டம் போடுங்க, அதிலிருந்து ஏதோ பறக்கும்',
    },
    {
      id: 'apart',
      en: 'Hands together, then wide apart: confetti',
      ta: 'கைகளைச் சேர்த்து, பிறகு அகல விரியுங்க, வண்ணத் தூவல்',
      air: true,
    },
    {
      id: 'place',
      en: 'Under Scene another celebration is waiting',
      ta: 'காட்சியில் வேறு கொண்டாட்டங்களும் இருக்கு',
    },
  ],
};

/** Seconds: before the first line, a line stays, and between two lines. */
export const HINT = { first: 3, stays: 5.2, rest: 3 } as const;

/** Says one line after the other, and leaves out what the player does without being told. */
export class HintRun {
  private wait: number = HINT.first;
  private next = 0;
  private readonly done = new Set<string>();
  constructor(private readonly list: readonly Hint[]) {}

  /** Nothing is left to say. */
  get over(): boolean {
    return this.next >= this.list.length && this.wait <= 0;
  }
  /** `quiet`: the line can be seen now. Gives the line that begins in this frame. */
  update(dt: number, quiet: boolean, did: (id: string) => boolean): Hint | null {
    for (const { id } of this.list) if (!this.done.has(id) && did(id)) this.done.add(id);
    if (this.over || !quiet) return null;
    this.wait -= dt;
    if (this.wait > 0) return null;
    while (this.next < this.list.length) {
      const hint = this.list[this.next++]!;
      if (this.done.has(hint.id)) continue;
      this.wait = HINT.stays + (this.next < this.list.length ? HINT.rest : 0);
      return hint;
    }
    return null;
  }
}
