/** Paint Your World: hands in the air, light on the canvas. This file only puts the parts together. */
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { defineGame, newPlayerIn, type BodySide } from '@mp/game-kit';
import PaintHUD from './PaintHUD.vue';
import atlasUrl from './art/atlas.webp';
import atlasSmallUrl from './art/atlas-small.webp';
import { StudioSound } from './audio/sound';
import { brushOf, brushes } from './brushes';
import { Moti } from './moti/moti';
import { BLOOM_REST, bloomOf } from './core/bloom';
import { Demo, type DemoStep } from './core/demo';
import { figureOf } from './core/figure';
import { HandGlide } from './core/follow';
import { CircleFinder, Hold, PenControl, Still } from './core/gestures';
import { HINT, HintRun, hints } from './core/hints';
import { HandsReader, PX, ReachFinder, noHands, reachBoxes, sides } from './core/hands';
import { forgetHands } from './core/newPainter';
import { colourAt, hueAt, resolvePalette } from './core/palettes';
import { GROUND_SWAY, REACH, Sway } from './core/planes';
import type { PaletteId, StrokeStyle } from './core/types';
import { whatGoes } from './core/undo';
import type { Circle } from './core/gestures';
import { changeEvent, event, eventSong, inShow, openEvent } from './exhibition/event';
import { createShow } from './exhibition/host';
import { modeOf, type Hand, type ModeLayer, type ModeRun } from './modes';
import { Background } from './render/background';
import { Display } from './render/display';
import { Figure } from './render/figure';
import { createNoise } from './render/noise';
import { Depths, type Line } from './render/depth';
import { flatView, type CanvasSize } from './render/painting';
import { Press, type Picture } from './render/press';
import { makePreviews } from './render/previews';
import { Sparks } from './render/sparks';
import { createKeeper } from './gallery/actions';
import {
  act,
  anotherPainter,
  forgetPainter,
  freshTools,
  idleActs,
  pointers,
  settings,
  stageHalf,
  suitPainter,
  tools,
  view,
  type Screen,
} from './state';

/** The hands paint: also in the tutorial, which teaches on the real canvas. */
const paints = (screen: Screen): boolean => screen === 'create' || screen === 'tutorial';
const showsItself = (screen: Screen): boolean => screen === 'welcome' || screen === 'modes';

/** Seconds in which a cleared canvas goes. */
const CLEARING = 0.36;
/** ms the palms must stay together to open or close the menu. */
const PALMS_MS = 800;
/** Seconds of the reveal. */
const REVEAL = 3.4;

/** What each level of detail can afford. */
const budgets = [
  { undo: 14, alive: 5, points: 90_000, sparks: 260, bloom: 0.55, simple: true },
  { undo: 22, alive: 26, points: 160_000, sparks: 700, bloom: 0.8, simple: false },
  { undo: 30, alive: 70, points: 300_000, sparks: 1600, bloom: 0.9, simple: false },
  { undo: 40, alive: 160, points: 500_000, sparks: 3000, bloom: 0.95, simple: false },
] as const;

/** One brush in the air: a hand, or a finger or mouse on the picture. */
interface Emitter {
  readonly side: BodySide;
  drawing: Line | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  strokes: number;
  sparks: number;
  /** Its next circle may blossom from here on, seconds. */
  blooms: number;
}
const emitter = (side: BodySide): Emitter => ({
  side,
  drawing: null,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  strokes: 0,
  sparks: 0,
  blooms: 0,
});

export default defineGame({
  compactHud: true,
  overlay: PaintHUD,
  scoreName: 'strokes',
  async setup(game) {
    const { stage, scene } = game;
    stage.useGlow(false);
    const body = game.cameraControls === true;
    const canvas = scene.getEngine().getRenderingCanvas()!;
    const press = new Press(scene);
    const light = stage.isLowDetail();
    const atlas = new Texture(light ? atlasSmallUrl : atlasUrl, scene, false, false);
    atlas.wrapU = atlas.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
    const noise = createNoise(scene, light ? 128 : 256);

    const detail = (): 0 | 1 | 2 | 3 => {
      if (settings.fewerEffects) return 0;
      const tier = stage.getTier();
      if (tier === 'lite' || tier === 'low') return 0;
      return tier === 'medium' ? 1 : stage.hasSparePower() ? 3 : 2;
    };
    const budget = () => budgets[detail()];

    // ---- The canvas, as large as the screen is wide.
    function canvasSize(): CanvasSize {
      const { camera } = stage;
      const [x, y] = [camera.orthoRight ?? 8, camera.orthoTop ?? 4.5];
      const most = detail() === 0 ? 1280 : detail() === 1 ? 1600 : 1920;
      const long = Math.min(most, Math.max(960, Math.max(canvas.width, canvas.height)));
      const k = long / Math.max(x, y) / 2;
      const even = (v: number): number => Math.max(2, Math.round((v * 2 * k) / 2) * 2);
      return { width: even(x), height: even(y), x, y };
    }
    let size = canvasSize();
    const sparks = new Sparks(press, budget().sparks);
    /** The deep canvas moves a little; the flat one lies still. */
    const sway = new Sway();
    const parts = { size, atlas, noise, limits: budget, sparks, scene, sway };
    const painting = new Depths(press, { ...parts, order: 10 });
    const ground = new Background(press, scene, noise, size);
    const { display } = painting.middle;
    /** The mode's own pictures, behind and in front of the strokes. */
    interface Layer extends ModeLayer {
      picture: Picture;
      view: Float32Array;
      readonly display: Display;
      readonly where: 'behind' | 'front';
    }
    const layers: Layer[] = [];
    const place = (): void => {
      for (const mesh of [ground.mesh, ...layers.map((l) => l.display.mesh)])
        mesh.scaling.set(size.x * 2, size.y * 2, 1);
      painting.fit(size.x, size.y);
    };
    place();
    function addLayer(where: 'behind' | 'front'): ModeLayer {
      const picture = press.picture(`pw ${where}`, size.width, size.height);
      const shown = new Display(
        press,
        scene,
        picture,
        noise,
        (where === 'behind' ? 5 : 15) + layers.length,
      );
      const layer: Layer = {
        picture,
        view: flatView(size),
        display: shown,
        where,
        alive: 0,
        bloom: 1,
        blank: false,
        covers: false,
        moved: true,
      };
      layers.push(layer);
      place();
      return layer;
    }
    function dropLayers(): void {
      for (const l of layers) {
        l.display.dispose();
        l.picture.dispose();
      }
      layers.length = 0;
    }

    let now = 0;
    const extent = { x: size.x, y: size.y };
    Object.assign(stageHalf, extent);
    let run: ModeRun = {};
    const reader = new HandsReader();
    const pens = new PenControl();
    const palms = new Hold(PALMS_MS, 900);
    const glides = { left: new HandGlide(), right: new HandGlide() };
    const stills = { left: new Still(), right: new Still() };
    const circles = { left: new CircleFinder(), right: new CircleFinder() };
    const emitters = { left: emitter('left'), right: emitter('right') };
    let demo = new Demo(game.random);
    let demoDrawing: Line | null = null;
    const sound = new StudioSound(game);
    const moti = new Moti(game);
    /** Seconds painted in this picture, for Moti. */
    let painted = 0;
    const brushesUsed = new Set<string>();
    /** A hand made something of the mode's own in this frame. */
    let making = false;
    let finder: ReachFinder | null = null;
    let stretch = 1;
    let reveal = 1;
    let noteMs = 0;
    let telling: HintRun | null = null;
    let circled = false;
    /** Only made for somebody who wants to see it. */
    let figure: Figure | null = null;

    const say = (text: string, ms = 2600): void => {
      view.note = text;
      noteMs = ms;
    };

    /** Sessions that run by themselves, for an event or a hall. */
    const show = createShow(game);
    void openEvent();
    /** Saving, the gallery, films and replays. */
    const keeper = createKeeper({
      ...{
        game,
        press,
        scene,
        atlas,
        noise,
        sparks,
        painting,
        ground,
        display,
        sway,
        layers,
        detail,
        say,
      },
      limits: budget,
      size: () => size,
      now: () => now,
      done() {
        show.saved();
        sound.moment('save');
        moti.moment('save');
      },
    });

    function lift(e: Emitter): void {
      if (e.drawing) painting.end(e.drawing, now);
      e.drawing = null;
    }
    const liftAll = (): void => sides.forEach((s) => lift(emitters[s]));

    function styleFor(e: Emitter): StrokeStyle {
      const palette: PaletteId =
        e.side !== settings.hand && tools.secondPalette ? tools.secondPalette : tools.palette;
      return {
        brush: tools.brush,
        palette,
        width: tools.width * (settings.stretch ? stretch : 1),
        symmetry: tools.symmetry,
        hand: e.side,
        effects: tools.effects && !settings.fewerEffects,
        erase: tools.erase,
        seed: Math.floor(game.random() * 10_000) + e.strokes++,
      };
    }

    /** A brush moves over the canvas. */
    function paint(e: Emitter, x: number, y: number, dt: number, down: boolean): void {
      const [dx, dy] = [x - e.x, y - e.y];
      const k = 1 - Math.exp(-dt * 14);
      e.vx += (dx / Math.max(dt, 0.004) - e.vx) * k;
      e.vy += (dy / Math.max(dt, 0.004) - e.vy) * k;
      e.x = x;
      e.y = y;
      const hand: Hand = {
        side: e.side,
        x,
        y,
        vx: e.vx,
        vy: e.vy,
        painting: down,
        stillMs: stills[e.side].update(x, y, dt * 1000),
      };
      sound.hand({
        side: e.side,
        painting: down && !tools.erase,
        x: x / size.x,
        y: y / size.y,
        pace: Math.hypot(e.vx, e.vy),
        voice: brushOf(tools.brush).voice,
      });
      const own = !tools.erase && run.hand?.(hand, dt) === true;
      if (!down || own) {
        if (down) making = true;
        lift(e);
        return;
      }
      if (tools.erase) run.erase?.(x, y, 0.5 * tools.width);
      const plane = tools.canvas === 'immersive' ? tools.depth : 'middle';
      if (!tools.erase) brushesUsed.add(tools.brush);
      e.drawing ??= painting.begin(styleFor(e), plane);
      if (!painting.move(e.drawing, x, y, now)) e.drawing = null;
      const round = circles[e.side].add(x, y, now * 1000);
      if (round && !tools.erase) {
        circled = true;
        rounds++;
        if (run.circle) run.circle(round, e.side);
        else if (now >= e.blooms) blossom(e, round);
        sound.moment('circle');
        moti.moment('circle');
      }
      if (e.drawing && !tools.erase) fly(e, dx, dy);
    }
    /** A closed circle opens like a flower, in the light of the brush that drew it. */
    function blossom(e: Emitter, circle: Circle): void {
      if (!e.drawing) return;
      const { style, plane } = e.drawing;
      e.blooms = now + BLOOM_REST;
      const { ribbon } = brushOf(style.brush);
      painting.place(plane, circle.x, circle.y, now, (x, y, z, group) =>
        bloomOf({ ...circle, x, y }, style, { z, group, now }, !!ribbon),
      );
    }
    function fly(e: Emitter, dx: number, dy: number): void {
      const { style, view: line } = e.drawing!;
      const look = brushOf(style.brush).sparks;
      if (!look || !style.effects || line.empty) return;
      const share = [0.35, 0.7, 1, 1.5][detail()]!;
      e.sparks += Math.hypot(dx, dy) * look.rate * share;
      const wide = line.brush.width * style.width;
      const palette = resolvePalette(style);
      while (e.sparks >= 1) {
        e.sparks--;
        const off = (): number => (Math.random() - 0.5) * wide * 1.6;
        const u = Math.random();
        const at = { x: e.x - dx * u + off(), y: e.y - dy * u + off(), vx: e.vx, vy: e.vy };
        const colour = colourAt(palette, hueAt(style, palette, line.from + line.length));
        sparks.emit(look, { ...at, size: Math.sqrt(style.width) }, colour, now);
      }
    }

    // ---- A mouse or a finger on the picture paints as well, with and without a camera.
    const fingers = new Map<number, { side: BodySide; x: number; y: number; down: boolean }>();
    const toStage = (ev: PointerEvent): [number, number] => {
      const r = canvas.getBoundingClientRect();
      return [
        ((ev.clientX - r.left) / r.width - 0.5) * 2 * size.x,
        (0.5 - (ev.clientY - r.top) / r.height) * 2 * size.y,
      ];
    };
    const onDown = (ev: PointerEvent): void => {
      if (!paints(view.screen)) return;
      if (view.panel) return act.closeMenu();
      const taken = [...fingers.values()].some((f) => f.down && f.side === settings.hand);
      const side = taken ? (settings.hand === 'left' ? 'right' : 'left') : settings.hand;
      const [x, y] = toStage(ev);
      fingers.set(ev.pointerId, { side, x, y, down: true });
      Object.assign(emitters[side], { x, y, vx: 0, vy: 0 });
      canvas.setPointerCapture?.(ev.pointerId);
      ev.preventDefault();
    };
    const onMove = (ev: PointerEvent): void => {
      const f = fingers.get(ev.pointerId);
      if (f) [f.x, f.y] = toStage(ev);
    };
    const onUp = (ev: PointerEvent): void => {
      const f = fingers.get(ev.pointerId);
      if (!f) return;
      fingers.delete(ev.pointerId);
      lift(emitters[f.side]);
    };
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    // ---- What the screens can do.
    /** What is being cleared goes softly, never in one picture; `wipe()` ends it at once. */
    let clearing: { left: number; readonly done: () => void } | null = null;
    function wipe(): void {
      const what = clearing;
      clearing = null;
      display.fade = 1;
      what?.done();
    }
    function wipeSoftly(done: () => void): void {
      wipe();
      clearing = { left: CLEARING, done };
    }
    function go(screen: Screen): void {
      if (screen === view.screen) return;
      wipe();
      liftAll();
      keeper.left(screen);
      if (showsItself(view.screen)) {
        // The canvas showed itself; the player starts on a clean one.
        if (!showsItself(screen)) endDemo();
      } else if (showsItself(screen)) {
        run.dispose?.();
        run = {};
        dropLayers();
        demo = new Demo(game.random);
        painting.reset();
        view.unsaved = false;
        if (event.on) dressUp();
      }
      if (screen === 'event') dressUp();
      else if (view.screen === 'event' && !event.on && !paints(screen)) undress();
      if (view.screen === 'reach') {
        finder = null;
        view.reach = null;
      }
      view.screen = screen;
      view.panel = null;
      if (screen === 'finish') reveal = settings.calmMotion ? 1 : 0;
      if (paints(screen)) pens.rest(700);
      if (screen === 'welcome' && !event.on) ground.set('blue');
    }
    /** An event waits for its guests with its own stage and its own name. */
    function dressUp(): void {
      tools.mode = 'celebration';
      setMode();
    }
    function undress(): void {
      run.dispose?.();
      run = {};
      dropLayers();
      Object.assign(tools, freshTools());
    }
    /** The organiser's own song, once; the studio's music is the answer to everything else. */
    async function eventMusic(): Promise<void> {
      if (!event.on || !event.song || view.song.name || view.song.loading) return;
      const song = await eventSong();
      if (song && event.on && !gone) await sound.useOwnSong(song);
    }
    let gone = false;
    function endDemo(): void {
      if (demoDrawing) painting.end(demoDrawing, now);
      demoDrawing = null;
      painting.reset();
    }
    function setMode(): void {
      run.dispose?.();
      dropLayers();
      const mode = modeOf(tools.mode);
      Object.assign(tools, freshTools(), { mode: mode.id }, mode.start);
      run =
        mode.setup?.({
          layer: addLayer,
          stage(stage, picture) {
            ground.setStage(stage);
            ground.setPicture(picture);
          },
          scene,
          press,
          painting,
          sparks,
          atlas,
          noise,
          tools,
          extent,
          now: () => now,
          detail,
          calm: () => settings.calmMotion,
          random: game.random,
        }) ?? {};
      ground.set(tools.background);
    }
    Object.assign(act, {
      go,
      begin(mode) {
        endDemo();
        tools.mode = mode;
        setMode();
        painted = 0;
        brushesUsed.clear();
        countAnew();
        circled = false;
        const told = settings.hinted.includes(mode) || inShow();
        telling = told
          ? null
          : new HintRun(hints[mode].filter((h) => !h.air || (body && !settings.single)));
        view.unsaved = false;
        go('create');
        sound.moment('start');
        moti.moment('start');
        if (mode === 'celebration') void eventMusic();
      },
      next: () => show.next(),
      startEvent() {
        changeEvent({ on: true });
        // Nothing painted before the event is ever seen in it.
        show.next();
        if (view.screen === 'welcome') dressUp();
      },
      endEvent() {
        changeEvent({ on: false });
        sound.stopOwnSong();
        show.next();
        undress();
        keeper.forget();
      },
      openMenu() {
        if (!paints(view.screen) || view.panel) return;
        liftAll();
        view.panel = 'tools';
        sound.moment('open');
      },
      closeMenu() {
        if (!view.panel) return;
        view.panel = null;
        pens.rest(600);
        sound.moment('close');
      },
      undo() {
        wipe();
        liftAll();
        // The newest thing first, whether the brush or the mode made it.
        for (let gone = false; !gone;) {
          const own = run.canUndo?.() ? (run.last?.() ?? null) : null;
          const goes = whatGoes(painting.last, own);
          if (!goes.own && !goes.stroke) break;
          if (goes.own && run.undo?.()) gone = true;
          if (goes.stroke && painting.undo(now)) gone = true;
        }
        sound.moment('undo');
      },
      redo() {
        painting.redo();
        sound.moment('redo');
      },
      clear() {
        sound.moment('clear');
        wipeSoftly(() => {
          painting.clear(now);
          run.clear?.();
        });
        view.unsaved = false;
        act.closeMenu();
      },
      finish() {
        go('finish');
        sound.moment('reveal');
        moti.moment('finish');
        game.finish();
      },
      again() {
        painting.clear(now);
        run.clear?.();
        view.unsaved = false;
        go('create');
      },
      ...keeper.acts,
      findReach() {
        finder = new ReachFinder();
        view.reach = 0;
      },
      useOwnSong: (file) => void sound.useOwnSong(file),
      stopOwnSong: () => sound.stopOwnSong(),
      pick() {
        sound.moment('pick');
      },
    } satisfies Partial<typeof act>);

    // The reach, the hand and the chair of one player are not the next one's.
    if (newPlayerIn('paint-your-world')) anotherPainter(game.style);
    else suitPainter(game.style);
    game.onPlayerChange(({ previous }) => {
      // Nobody goes on with somebody else's line, nor with their brush held down.
      liftAll();
      forgetHands({ reader, pens, glides, circles });
      // In a show the organiser's settings come back by themselves with every visitor.
      if (previous !== null && !inShow()) forgetPainter(game.style);
    });
    /** What was made since the last report: strokes, circles that bloomed, and seconds of painting. */
    let [from, rounds, paintedFrom] = [0, 0, 0];
    const strokes = (): number => emitters.left.strokes + emitters.right.strokes;
    const made = (): number => strokes() - from;
    function countAnew(): void {
      from = strokes();
      rounds = 0;
      paintedFrom = painted;
    }
    game.onRoundEnd(() => {
      const seconds = painted - paintedFrom;
      game.report({
        mode: tools.mode,
        level: 'easy', // nothing here can be lost, and nothing gets harder
        ended: seconds > 0 ? 'done' : 'left',
        score: made(),
        stats: {
          strokes: made(),
          circles: rounds,
          painted: Math.round(seconds),
          brushes: brushesUsed.size, // of the whole picture, also after "Keep painting"
        },
      });
      countAnew(); // "Keep painting" and the next picture count only what is new
    });
    /** The kit starts afresh: another visitor, or "Start again". */
    game.onRoundStart(() => {
      if (game.phase !== 'ready') return;
      keeper.forget();
      if (inShow()) {
        show.reset();
        painting.reset();
        for (const f of fingers.keys()) fingers.delete(f);
      }
      go('welcome');
    });

    // Asking the page for a size makes it work out its whole layout: only when it changed.
    const seenAs = { width: canvas.clientWidth, height: canvas.clientHeight };
    const watcher = new ResizeObserver(
      () => void Object.assign(seenAs, { width: canvas.clientWidth, height: canvas.clientHeight }),
    );
    watcher.observe(canvas);
    const toCss = (x: number, y: number): [number, number] => [
      ((x / size.x) * 0.5 + 0.5) * seenAs.width,
      (0.5 - (y / size.y) * 0.5) * seenAs.height,
    ];

    /** In an event the canvas shows itself in the event's colours, below its name. */
    function forEvent(step: DemoStep): DemoStep {
      if (!event.on) return step;
      const { style, point } = step;
      const middle = style?.symmetry === 'none' && size.x > size.y ? size.x * 0.3 : 0;
      return {
        clear: step.clear,
        background: tools.background,
        style: style && { ...style, palette: tools.palette, symmetry: 'mirror-x' },
        point: point && { x: point.x - middle, y: point.y * 0.72 - size.y * 0.24 },
      };
    }
    /** Between the hands on the canvas, -1..1. */
    const middle = { x: 0, y: 0 };
    function middleOf(): { x: number; y: number } | null {
      let n = 0;
      middle.x = middle.y = 0;
      for (const side of sides) {
        if (!pointers[side].active && !emitters[side].drawing) continue;
        middle.x += emitters[side].x / size.x;
        middle.y += emitters[side].y / size.y;
        n++;
      }
      if (n === 2) {
        middle.x /= 2;
        middle.y /= 2;
      }
      return n && view.screen !== 'finish' ? middle : null;
    }
    /** A quiet line about what this mode's gestures do, when nothing else is said. */
    let hinted = '';
    function tell(hintRun: HintRun, dt: number): void {
      const quiet = !view.panel && !view.lost && !view.note && view.penOn;
      const hint = hintRun.update(dt, quiet, (id) =>
        id === 'circle'
          ? circled
          : id === 'paint'
            ? painted > 4
            : id === 'template'
              ? tools.template !== null
              : run.did?.(id) === true,
      );
      if (hint) say(hint[settings.language], HINT.stays * 1000);
      hinted = hint ? view.note : hinted;
      if (view.panel && view.note && view.note === hinted) view.note = '';
      if (!hintRun.over) return;
      telling = null;
      settings.hinted = [...settings.hinted, tools.mode];
    }
    let previewsDue = true;
    game.onAnyFrame((ms, player) => {
      const dt = Math.min(0.1, ms / 1000);
      now += dt;
      const clock = performance.now();
      noteMs -= ms;
      if (view.note && noteMs <= 0) view.note = '';

      // The screen turned, or the device needs a lighter picture.
      const wanted = canvasSize();
      if (wanted.width !== size.width || wanted.height !== size.height) {
        size = wanted;
        painting.resize(size);
        ground.resize(size.width, size.height);
        extent.x = size.x;
        extent.y = size.y;
        Object.assign(stageHalf, extent);
        for (const l of layers) {
          l.picture.dispose();
          l.picture = press.picture(`pw ${l.where}`, size.width, size.height);
          l.view = flatView(size);
        }
        place();
      }

      // ---- The depth
      view.canDeep = detail() > 0;
      if (!view.canDeep && tools.canvas === 'immersive') tools.canvas = 'flat';
      const immersive = tools.canvas === 'immersive' && !showsItself(view.screen);
      sway.wanted = keeper.deep || immersive || (view.screen === 'finish' && painting.deep);
      sway.update(dt, now, middleOf(), settings.calmMotion);

      // ---- Hands
      reader.box = settings.reach ?? reachBoxes[settings.range];
      reader.sensitivity = settings.sensitivity;
      const hands = body ? reader.update(player, clock) : noHands;
      const creating = paints(view.screen) && !view.show.held;
      const touching = fingers.size > 0;
      view.lost = body && !touching && !hands.left.seen && !hands.right.seen;
      const lifted = hands.left.active || hands.right.active;
      show.frame(ms, { body: body && (player.hint !== 'no_body' || lifted), lifted });
      if (finder) {
        finder.add(hands, ms);
        view.reach = finder.progress;
        if (finder.progress >= 1) {
          const box = finder.box();
          if (box) settings.reach = box;
          finder = box ? null : new ReachFinder();
          view.reach = box ? 1 : 0;
        }
      }
      if (creating && !settings.single) {
        if (palms.update(hands.together, ms)) {
          if (view.panel) act.closeMenu();
          else act.openMenu();
        }
        view.menuProgress = palms.progress;
      } else view.menuProgress = 0;

      if (hands.spread !== null) {
        const wish = Math.max(0.55, Math.min(2, hands.spread / 0.95));
        stretch += (wish - stretch) * (1 - Math.exp(-dt * 4));
      }
      const pen = pens.update(hands, settings, ms, {
        left: stills.left.update(emitters.left.x, emitters.left.y, 0),
        right: stills.right.update(emitters.right.x, emitters.right.y, 0),
      });
      view.penOn = pen.on;
      view.penProgress = pen.progress;

      for (const side of sides) {
        const h = hands[side];
        const e = emitters[side];
        const p = pointers[side];
        const finger = [...fingers.values()].find((f) => f.side === side);
        if (finger) {
          paint(e, finger.x, finger.y, dt, creating && !view.panel);
          p.active = false;
          continue;
        }
        const goal = h.active ? { x: h.u * size.x, y: h.v * size.y } : null;
        const at = glides[side].update(goal, hands.timestampMs, ms);
        p.sure += ((at ? 1 : 0) - p.sure) * (1 - Math.exp(-dt * 9));
        if (!at) {
          lift(e);
          circles[side].reset();
          p.active = false;
          p.painting = false;
          continue;
        }
        const { x, y } = at;
        if (!p.active) Object.assign(e, { x, y, vx: 0, vy: 0 });
        const down = creating && !view.panel && !p.over && pen[side] && game.phase === 'playing';
        paint(e, x, y, dt, down);
        p.active = true;
        p.painting = down;
        [p.x, p.y] = toCss(x, y);
        const style = e.drawing?.style ?? { palette: tools.palette, seed: 3, hand: side };
        const [r, g, b] = colourAt(resolvePalette(style), e.drawing ? now * 0.05 : 0.1);
        p.colour = tools.erase ? '#ffffff' : `rgb(${r * 255} ${g * 255} ${b * 255})`;
      }

      // ---- Nobody is painting: the canvas paints by itself.
      if (showsItself(view.screen)) {
        const step = forEvent(demo.frame(dt, { x: size.x, y: size.y }));
        if (step.clear) {
          if (demoDrawing) painting.end(demoDrawing, now);
          demoDrawing = null;
          wipeSoftly(() => painting.clear(now));
          ground.set(step.background);
        }
        if (step.point && step.style) {
          demoDrawing ??= painting.begin(step.style);
          if (!painting.move(demoDrawing, step.point.x, step.point.y, now)) demoDrawing = null;
        } else if (demoDrawing) {
          painting.end(demoDrawing, now);
          demoDrawing = null;
        }
      } else ground.set(keeper.background ?? tools.background);

      if (creating) {
        const [l, r] = [emitters.left.drawing, emitters.right.drawing];
        const before = painted;
        if (l || r || making) {
          painted += dt;
          view.unsaved = true;
        }
        making = false;
        if (before === 0 && painted > 0) moti.moment('first');
        if (l && r) moti.moment('both');
        if (Math.floor(painted / 20) > Math.floor(before / 20)) moti.moment('praise');
        if (view.lost) moti.moment('lost');
      }
      if (telling && view.screen === 'create') tell(telling, dt);
      if (settings.outline || figure) {
        figure ??= new Figure(press, scene, noise);
        const { box, sensitivity: k } = reader;
        const unit = Math.min(size.x / box.halfWidth, (size.y * 2) / (box.bottom - box.top));
        const wanted = body && settings.outline && creating;
        const room = { ...extent, onLight: ground.isLight };
        figure.frame(now, dt, wanted, room, unit, (out) =>
          figureOf(player, box, k, extent, PX, out),
        );
      }
      sound.frame(now, dt, tools, creating);
      moti.frame(dt, !!(emitters.left.drawing || emitters.right.drawing));
      for (const l of layers) l.moved = true;
      run.frame?.(now, dt);
      if (view.screen === 'finish') reveal = Math.min(1, reveal + dt / REVEAL);
      else reveal = 1;
      const rise = reveal * reveal * (3 - 2 * reveal);
      const b = budget();
      display.bloom = b.bloom * (view.screen === 'finish' ? 1.25 : 1);
      display.bright = 0.06 + 0.94 * rise;
      display.alive = settings.calmMotion ? 0 : tools.effects ? 1 : 0.35;
      display.onLight = ground.isLight ? 1 : 0;
      painting.onLight = ground.isLight;
      ground.calm = settings.calmMotion ? 0 : 1;
      ground.dim = view.screen === 'finish' ? 0.35 + 0.65 * rise : 1;
      keeper.frame();
      ground.frame(now, dt);
      if (clearing) {
        clearing.left -= dt;
        display.fade = Math.max(0, clearing.left / CLEARING);
        if (clearing.left <= 0) wipe();
      }
      if (!keeper.hides)
        painting.frame(now, demoDrawing?.style.symmetry ?? tools.symmetry, immersive);
      display.blank = !immersive && !keeper.hides && painting.isEmpty && !sparks.alive(now);
      painting.show(now, detail() === 0);
      // By itself it paints beside the title, not under it.
      const aside = showsItself(view.screen) && size.x > size.y && demo.round ? size.x * 0.42 : 0;
      display.mesh.position.x = aside;
      // The wall is the farthest: it goes the other way.
      const [gx, gy] = sway.offset(GROUND_SWAY, size);
      const wall = 1 + sway.open * REACH * 1.05;
      ground.mesh.position.set(gx, gy, ground.mesh.position.z);
      ground.mesh.scaling.set(size.x * 2 * wall, size.y * 2 * wall, 1);
      ground.mesh.isVisible = !layers.some((l) => l.covers && l.display.fade > 0.999);
      for (const l of layers) {
        l.display.bloom = b.bloom * l.bloom;
        l.display.alive = settings.calmMotion ? 0 : l.alive;
        l.display.bright = display.bright;
        l.display.onLight = display.onLight;
        l.display.blank = l.blank;
        l.display.show(l.picture);
        l.display.frame(now, l.moved);
      }
      view.canUndo = painting.canUndo || !!run.canUndo?.();
      view.canRedo = painting.canRedo;
      view.empty = painting.isEmpty && run.empty?.() !== false;

      if (previewsDue && press.ready && atlas.isReady() && now > 0.4) {
        previewsDue = false;
        void makePreviews(press, atlas, noise, brushes, (id, url) => {
          view.previews = { ...view.previews, [id]: url };
        });
      }
    });

    if (import.meta.env.DEV)
      Object.assign(window, {
        __paint: {
          ...{ painting, tools, view, act, say, press, settings, pointers, reader, sway },
          ...{ stage, detail },
          clock: () => now,
          run: () => run,
          made,
          ...{ show, event, changeEvent },
        },
      });

    if (event.on) dressUp();

    return () => {
      gone = true;
      watcher.disconnect();
      show.dispose();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      Object.assign(act, idleActs);
      Object.assign(view, { screen: 'welcome', panel: null, previews: {}, reach: null, note: '' });
      keeper.dispose();
      run.dispose?.();
      sound.dispose();
      moti.dispose();
      dropLayers();
      figure?.dispose();
      ground.dispose();
      painting.dispose();
      sparks.dispose();
      noise.dispose();
      atlas.dispose();
      press.dispose();
    };
  },
});
