/**
 * Saving, keeping, films and replays: what the buttons around a finished picture do. While a film is
 * made or a kept picture paints itself again, a replay stands on the stage in place of the strokes.
 */
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Scene } from '@babylonjs/core/scene';
import type { Clip, Game } from '@mp/game-kit';
import type { Sway } from '../core/planes';
import type { BackgroundId } from '../core/types';
import { canvasToBlob, dropCanvas } from '../export/canvas';
import { JPEG_QUALITY, largeSize, pictureName, type Strength } from '../export/exportPlan';
import { filmFormat, filmSize, planFilm, type FilmLength } from '../export/filmPlan';
import { takePicture, type PictureSource } from '../export/picture';
import { Replay, type ReplayHost } from '../export/replay';
import { loadSignature, paintSignature } from '../export/signature';
import { inShow } from '../exhibition/event';
import { loadEventMark, paintEventMark } from '../exhibition/mark';
import { modeOf } from '../modes';
import type { Background } from '../render/background';
import type { Display } from '../render/display';
import type { Depths } from '../render/depth';
import type { CanvasSize, Limits } from '../render/painting';
import type { Press } from '../render/press';
import type { Sparks } from '../render/sparks';
import { settings, tools, view, type Acts, type Screen } from '../state';
import { cardOf, filesOf, gallery, keepPicture, openGallery } from './gallery';
import { readArtwork, writeArtwork } from './serialize';
import { said } from './words';

export interface KeeperHost {
  readonly game: Game;
  readonly press: Press;
  readonly scene: Scene;
  readonly atlas: BaseTexture;
  readonly noise: BaseTexture;
  readonly sparks: Sparks;
  readonly painting: Depths;
  readonly ground: Background;
  readonly display: Display;
  readonly sway: Sway;
  /** The mode's own pictures, as they are now. */
  readonly layers: readonly { readonly where: 'behind' | 'front'; readonly display: Display }[];
  readonly limits: () => Limits;
  readonly size: () => CanvasSize;
  readonly detail: () => 0 | 1 | 2 | 3;
  readonly now: () => number;
  readonly say: (text: string, ms?: number) => void;
  /** Something was saved. */
  readonly done: () => void;
}
type KeeperActs = Pick<
  Acts,
  'savePicture' | 'keep' | 'makeFilm' | 'saveFilm' | 'download' | 'replay' | 'stopReplay'
>;
export interface Keeper {
  readonly acts: KeeperActs;
  /** Another picture stands where the player's strokes are: they need not be drawn. */
  readonly hides: boolean;
  /** The picture that paints itself again has sheets behind each other. */
  readonly deep: boolean;
  /** The ground of the picture that paints itself again. */
  readonly background: BackgroundId | null;
  /** Every frame, before the ground and the strokes are shown. */
  frame(): void;
  /** Another screen opens. */
  left(to: Screen): void;
  /** Another visitor: nothing of the last one stays. */
  forget(): void;
  dispose(): void;
}

const LABEL = 'Paint Your World';
const REPLAY_SECONDS = 20;
const THUMB = 480;
/** Screens on which a finished film stays ready. */
const besideFilm: readonly Screen[] = ['finish', 'gallery', 'settings'];

const noFilm = { state: 'idle', progress: 0, seconds: 0, url: '' } as const;
type NavigatorWithMemory = Navigator & { readonly deviceMemory?: number };

export function createKeeper(o: KeeperHost): Keeper {
  const { game, press, painting, display, ground } = o;
  /** What stands on the stage now. */
  let replay: Replay | null = null;
  let filming = false;
  let recording = false;
  let revision = 0;
  let clip: Clip | null = null;
  let background: BackgroundId | null = null;
  let pictureUrl = '';
  /** Grows with everything that makes an earlier wait worthless. */
  let turn = 0;
  let last = performance.now();
  /** The picture that is in the gallery already. */
  let kept = -1;
  let gone = false;

  const host: ReplayHost = { ...o };
  const strength = (): Strength => ({
    tier: game.stage.getTier(),
    maxTexture: press.engine.getCaps().maxTextureSize,
    memory: (navigator as NavigatorWithMemory).deviceMemory,
  });
  const source = (): PictureSource => {
    const of = (where: string): Display[] =>
      o.layers.filter((l) => l.where === where).map((l) => l.display);
    const [behind, front] = [of('behind'), of('front')];
    return { press, painting, ground, behind, front, now: o.now() };
  };
  const idleFilm = (): void => {
    if (view.film.url) URL.revokeObjectURL(view.film.url);
    clip = null;
    Object.assign(view.film, noFilm, game.studio.canRecord ? {} : { state: 'unsupported' });
  };

  /** The player's own strokes come back. */
  function takeDown(): void {
    turn++;
    if (recording) game.studio.cancel();
    filming = recording = false;
    replay?.dispose();
    replay = null;
    background = null;
    view.replaying = null;
    if (pictureUrl) URL.revokeObjectURL(pictureUrl);
    pictureUrl = '';
    display.fade = 1;
    for (const l of o.layers) l.display.fade = 1;
  }
  const failed = (why: string): void => {
    takeDown();
    idleFilm();
    view.film.state = 'failed';
    o.say(why, 5000);
  };
  const onHidden = (): void => {
    if (document.hidden && filming) failed(said('filmHidden'));
  };
  document.addEventListener('visibilitychange', onHidden);

  function startFilm(length: FilmLength): void {
    if (filming || view.empty) return;
    if (!game.studio.canRecord) {
      view.film.state = 'unsupported';
      return o.say(said('noFilm'), 5000);
    }
    takeDown();
    idleFilm();
    painting.endAll(o.now());
    const { strokes } = painting.document();
    const plan = planFilm(strokes, length);
    replay = new Replay(host, { strokes, extent: null, picture: null, givesWay: true }, plan);
    filming = true;
    revision = painting.revision;
    void loadEventMark();
    Object.assign(view.film, { state: 'making', seconds: Math.round(plan.seconds) });
  }
  function startRecording(seconds: number): boolean {
    const strong = o.detail() >= 2;
    const format = filmFormat((mime) => MediaRecorder.isTypeSupported(mime), strong);
    const canvas = press.engine.getRenderingCanvas()!;
    return game.studio.record(LABEL, {
      ...(format ? { format } : {}),
      size: filmSize(canvas, strong, seconds),
      brand(ctx, size) {
        paintEventMark(ctx, size, ground.isLight);
        paintSignature(ctx, size, ground.isLight);
      },
    });
  }
  async function endFilm(): Promise<void> {
    const mine = turn;
    recording = false;
    const made = await game.studio.finish();
    if (mine !== turn || gone) return;
    if (!made) return failed(said('filmFailed'));
    takeDown();
    clip = made;
    Object.assign(view.film, {
      state: 'ready',
      progress: 1,
      seconds: Math.round(made.seconds),
      url: URL.createObjectURL(made.blob),
    });
  }

  async function savePicture(
    format: 'png' | 'jpeg',
    options: { signed?: boolean; large?: boolean } = {},
  ): Promise<void> {
    if (view.saving) return;
    view.saving = true;
    view.saved = '';
    try {
      if (options.signed) await loadSignature();
      const large = options.large ? largeSize(painting.shown, strength()) : null;
      const taken = await takePicture(source(), { signed: options.signed === true, large });
      if (!taken || gone) return gone ? undefined : o.say(said('notSaved'), 4000);
      const { canvas } = taken;
      const { width, height } = canvas;
      const mime = `image/${format}`;
      const blob = await canvasToBlob(canvas, mime, JPEG_QUALITY);
      dropCanvas(canvas);
      const name = pictureName(new Date(), format);
      const saved = blob
        ? await game.studio.save({ blob, name, mime, seconds: 0, width, height })
        : { ok: false };
      if (gone) return;
      if (!saved.ok) return o.say(said('notSaved'), 4000);
      view.saved = saved.where ?? 'gallery';
      if (options.large && !taken.large) o.say(said('normalSize'), 5000);
      o.done();
    } finally {
      view.saving = false;
    }
  }

  async function keep(): Promise<void> {
    if (view.saving || view.empty) return;
    if (inShow()) return o.say(said('off'), 4000);
    // A mode's own things don't count as strokes: after them there is something new to keep.
    const news = o.layers.length > 0 && view.unsaved;
    if (kept === painting.revision && !news) return o.say(said('keptAlready'));
    view.saving = true;
    try {
      const { strokes, truncated } = painting.document();
      const about = painting.revision;
      const taken = await takePicture(source());
      if (!taken || gone) return gone ? undefined : o.say(said('notSaved'), 4000);
      const { canvas } = taken;
      const picture = await canvasToBlob(canvas, 'image/jpeg', JPEG_QUALITY);
      const thumb = smaller(canvas);
      dropCanvas(canvas);
      if (!picture || gone) return;
      const { mode } = tools;
      const { x, y } = painting.size;
      const extent = { x, y };
      const art = { mode, background: ground.current, extent, strokes, truncated };
      const answer = await keepPicture({
        title: modeOf(mode).name[settings.language],
        at: Date.now(),
        mode,
        background: ground.current,
        thumb,
        whole: !truncated && !o.layers.length,
        settings: { ...tools },
        picture,
        strokes: strokes.length ? writeArtwork(art).buffer : null,
      });
      if (gone) return;
      if (typeof answer === 'string') return o.say(said(answer), 6000);
      kept = about;
      o.say(said('kept'));
      o.done();
    } finally {
      view.saving = false;
    }
  }

  async function startReplay(id: string): Promise<void> {
    if (filming || view.replaying === id) return;
    takeDown();
    const mine = turn;
    const card = cardOf(id);
    const files = card?.canReplay ? await filesOf(id) : null;
    if (mine !== turn || gone) return;
    const art = files?.strokes ? readArtwork(files.strokes) : null;
    if (!card || !files || !art?.strokes.length) return o.say(said('noReplay'), 4000);
    // What the strokes can't show comes at the end, with the kept picture.
    const whole = card.whole && !art.truncated;
    if (!whole) pictureUrl = URL.createObjectURL(files.picture);
    const { strokes, extent } = art;
    const plan = planFilm(strokes, REPLAY_SECONDS);
    const picture = pictureUrl || null;
    replay = new Replay(host, { strokes, extent, picture, givesWay: false }, plan);
    background = art.background;
    view.replaying = id;
  }

  async function download(id: string): Promise<void> {
    const card = cardOf(id);
    const blob = (await filesOf(id))?.picture;
    if (gone) return;
    if (!card || !blob) return o.say(said('notSaved'), 4000);
    const name = pictureName(new Date(card.at), 'jpeg');
    const saved = await game.studio.save({
      blob,
      name,
      mime: 'image/jpeg',
      seconds: 0,
      width: 0,
      height: 0,
    });
    if (gone) return;
    if (!saved.ok) return o.say(said('notSaved'), 4000);
    view.saved = saved.where ?? 'gallery';
    o.done();
  }
  async function saveFilm(): Promise<void> {
    if (!clip || view.saving) return;
    view.saving = true;
    try {
      const saved = await game.studio.save(clip);
      if (gone) return;
      if (!saved.ok) return o.say(said('filmFailed'), 4000);
      view.saved = saved.where ?? 'gallery';
      o.done();
    } finally {
      view.saving = false;
    }
  }

  idleFilm();
  view.replaying = null;
  void loadSignature();
  void openGallery();

  return {
    acts: {
      savePicture: (format, options) => void savePicture(format, options),
      keep: () => void keep(),
      makeFilm: startFilm,
      saveFilm: () => void saveFilm(),
      download: (id) => void download(id),
      replay: (id) => void startReplay(id),
      stopReplay() {
        if (view.replaying !== null) takeDown();
      },
    },
    get hides() {
      // They are back in time for the end of the film, where they take over.
      return replay !== null && !(filming && replay.arrival > 0);
    },
    get deep() {
      return replay?.deep === true;
    },
    get background() {
      return background;
    },
    frame() {
      const clock = performance.now();
      const dt = Math.min(1, (clock - last) / 1000);
      last = clock;
      if (!replay) return;
      // The player goes on painting: that is worth more than the film.
      const goesOn = view.screen === 'create' && !view.panel;
      if (filming && (goesOn || painting.revision !== revision)) {
        takeDown();
        return idleFilm();
      }
      if (filming && !recording && replay.ready && !replay.ended) {
        recording = startRecording(replay.plan.seconds);
        if (!recording) return failed(said('filmFailed'));
      }
      replay.frame(dt);
      ground.dim = 1;
      display.fade = filming ? replay.arrival : 0;
      // The mode's own world comes alive along with the strokes.
      const { painted } = replay;
      for (const l of o.layers)
        l.display.fade = filming ? painted * painted * (3 - 2 * painted) : 0;
      if (!filming) return;
      const progress = Math.floor(replay.progress * 100) / 100;
      if (progress !== view.film.progress) view.film.progress = progress;
      if (recording && replay.ended) void endFilm();
    },
    left(to) {
      if (replay) {
        takeDown();
        if (view.film.state === 'making') idleFilm();
      }
      if (!besideFilm.includes(to)) idleFilm();
    },
    forget() {
      takeDown();
      idleFilm();
      kept = -1;
      view.saved = '';
      if (inShow() !== gallery.off) void openGallery();
    },
    dispose() {
      gone = true;
      takeDown();
      idleFilm();
      document.removeEventListener('visibilitychange', onHidden);
    },
  };
}

function smaller(from: HTMLCanvasElement): string {
  const canvas = document.createElement('canvas');
  const k = THUMB / Math.max(from.width, from.height);
  canvas.width = Math.round(from.width * k);
  canvas.height = Math.round(from.height * k);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(from, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL('image/jpeg', 0.82);
  dropCanvas(canvas);
  return url;
}
