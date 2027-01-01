/**
 * The sound of painting: every movement adds a note that fits, quietly, over the studio's own music
 * or somebody's own song. The notes and the music are worked out in `notes.ts` and `music.ts`; this
 * only plays them through the kit, which mutes, pauses and mixes everything.
 */
import type { Game } from '@mp/game-kit';
import { brushOf } from '../brushes';
import { settings, view, type Screen, type Tools } from '../state';
import { shiftFor } from './key';
import { chance, scaleOf, songOf, themeFor, type ThemeId } from './music';
import { HandMusic, instruments, pitched, scales, type HandSound, type Pulse } from './notes';

export type { HandSound } from './notes';
export type SoundMoment =
  'start' | 'open' | 'close' | 'pick' | 'undo' | 'redo' | 'clear' | 'circle' | 'save' | 'reveal';

/** How loud a moment is, and how long until it may sound again (s). */
const moments: Readonly<Record<SoundMoment, readonly [gain: number, gap: number]>> = {
  start: [0.8, 1],
  open: [0.6, 0.2],
  close: [0.55, 0.2],
  pick: [0.55, 0.12],
  undo: [0.65, 0.2],
  redo: [0.65, 0.2],
  clear: [0.75, 0.6],
  circle: [0.5, 1.2],
  save: [0.75, 0.6],
  reveal: [0.95, 3],
};

const files = import.meta.glob<string>('./files/*.ogg', {
  eager: true,
  query: '?url',
  import: 'default',
});
const urls: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [/(\w+)\.ogg$/.exec(path)![1]!, url]),
);
/** What must answer at once; the music's long tones are read when their place opens. */
const atOnce = Object.keys(urls).filter((n) => !/^(bed_|pad|space|deep|string|bird)/.test(n));

/** Screens with the studio's own quiet theme, whatever was painted before. */
const lobby: ReadonlySet<Screen> = new Set<Screen>(['welcome', 'modes', 'finish', 'gallery']);
/** Seconds of painting until the whole band plays, and until it has left again. */
const GROW = 28;
const REST = 45;

export class StudioSound {
  private readonly hands = new HandMusic(chance(Math.floor(performance.now()) + 1));
  private readonly loaded = new Set<string>();
  private readonly last = new Map<SoundMoment, number>();
  private theme: ThemeId | null = null;
  private wanted: ThemeId | null = null;
  private energy = 0;
  private busy = false;
  private picked = '';
  private disposed = false;
  private readonly pulse = { beat: 0, bpm: 66 };

  constructor(private readonly game: Game) {
    void this.load(atOnce);
    game.setMusicVolume(settings.music);
    this.show();
  }

  private async load(names: readonly string[]): Promise<void> {
    const fresh = names.filter((n) => urls[n] && !this.loaded.has(n));
    for (const n of fresh) this.loaded.add(n);
    if (fresh.length)
      await this.game.loadSounds(Object.fromEntries(fresh.map((n) => [n, urls[n]!])));
  }

  private get clock(): number {
    return performance.now() / 1000;
  }
  /** Where the music is, so that a note can meet its beat. */
  private find(): Pulse {
    const { game, pulse } = this;
    const { song, songBeat } = game.studio;
    pulse.bpm = this.theme ? songOf(this.theme).bpm : 66;
    if (view.song.playing && song && songBeat !== null) {
      pulse.bpm = song.beat?.bpm ?? 110;
      pulse.beat = songBeat;
      // Four notes in every beat of a quick song would be a rattle.
      while (pulse.bpm > 88) {
        pulse.bpm /= 2;
        pulse.beat /= 2;
      }
    } else pulse.beat = game.band.beat ?? (this.clock * pulse.bpm) / 60;
    return pulse;
  }

  hand(hand: HandSound): void {
    if (hand.painting) this.busy = true;
    const note = this.hands.hand(hand, this.clock, this.find());
    if (!note || settings.sounds <= 0) return;
    const { sound, rate, pan, delay } = note;
    // Beside somebody's own song the hands only add a little.
    const volume = note.volume * settings.sounds * (view.song.playing ? 0.7 : 1);
    this.game.playSound(sound, { rate, pan, delay, volume });
  }

  moment(name: SoundMoment): void {
    const now = this.clock;
    const [gain, gap] = moments[name];
    if (settings.sounds <= 0 || now - (this.last.get(name) ?? -99) < gap) return;
    this.last.set(name, now);
    this.game.playSound(`m_${name}`, { volume: gain * settings.sounds });
  }

  /** A new brush introduces itself; any other choice gives a small tick. */
  private choices(tools: Tools): void {
    const { mode, brush, palette, secondPalette, width, effects, background } = tools;
    const { symmetry, guides, erase, element, place, canvas, depth } = tools;
    const rest = [palette, secondPalette, width, effects, background, symmetry, guides, erase];
    const now = `${mode}|${brush}|${rest.join()}|${[element, place, canvas, depth].join()}`;
    if (now === this.picked) return;
    const [mode0, brush0] = this.picked.split('|');
    this.picked = now;
    if (mode0 !== mode || !view.panel) return;
    this.moment('pick');
    const { voice } = brushOf(brush);
    if (brush0 === brush || voice === 'none' || settings.sounds <= 0) return;
    if (voice === 'percussion')
      return this.game.playSound('drum_mid', { volume: 0.4 * settings.sounds, delay: 0.12 });
    const instrument = instruments[voice];
    [62, 69, 74].forEach((n, i) => {
      const { sound, rate } = pitched(instrument, n + 12 * instrument.octave);
      const volume = 0.4 * instrument.gain * settings.sounds;
      this.game.playSound(sound, { rate, volume, delay: 0.1 + i * 0.13 });
    });
  }

  /** Every frame; `tools` tells the mode and the place. */
  frame(_now: number, dt: number, tools: Tools, creating: boolean): void {
    this.hands.frame(this.clock);
    this.choices(tools);
    this.game.setMusicVolume(settings.music);
    const painting = creating && this.busy;
    this.busy = false;
    this.energy += painting ? dt / GROW : -dt / REST;
    this.energy = Math.max(0, Math.min(1, this.energy));
    this.game.band.energy = this.energy;

    const theme = lobby.has(view.screen) ? 'studio' : themeFor(tools.mode, tools.place);
    const wish = settings.music > 0 && !view.song.playing ? theme : null;
    this.hands.scale = view.song.playing ? scales.mohanam : scaleOf(theme);
    if (wish !== this.wanted) void this.change(wish);
  }

  /** Reads the new theme first, so that its first chord is whole. */
  private async change(theme: ThemeId | null): Promise<void> {
    this.wanted = theme;
    if (!theme) {
      this.theme = null;
      this.game.band.play(null, 1.2);
      return;
    }
    const song = songOf(theme);
    await this.load([...new Set(song.parts.map((p) => p.sound))]);
    if (this.disposed || this.wanted !== theme) return;
    this.theme = theme;
    this.game.band.play(song, 3);
  }

  // ---- Somebody's own song: read here, kept in memory only, never sent.
  private show(): void {
    const { song } = this.game.studio;
    Object.assign(view.song, { name: song?.name ?? '', playing: song !== null, loading: false });
  }
  async useOwnSong(file: File): Promise<void> {
    if (view.song.loading) return;
    Object.assign(view.song, { loading: true, problem: '' });
    const result = await this.game.studio.useSong(file);
    if (this.disposed) return this.game.studio.dropSong();
    if (result.ok) {
      const { buffer } = result.song;
      this.hands.shift = shiftFor(buffer.getChannelData(0), buffer.sampleRate);
      this.game.studio.playSong();
    } else view.song.problem = result.problem;
    this.show();
  }
  stopOwnSong(): void {
    this.game.studio.dropSong();
    this.hands.shift = 0;
    this.show();
  }

  dispose(): void {
    this.disposed = true;
    this.game.band.play(null);
    this.game.studio.dropSong();
    this.game.setMusicVolume(1);
    Object.assign(view.song, { name: '', playing: false, loading: false, problem: '' });
  }
}
