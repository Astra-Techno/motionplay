/**
 * Celebration Art: the hands paint around the name of an event. What stands around the picture
 * opens little by little, a circle lets balloons or lanterns fly, and hands that go apart throw a
 * soft handful of confetti. Without any set-up it is a party for whoever comes.
 */
import { watch } from 'vue';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { SparkLook } from '../brushes/types';
import type { RGB } from '../core/types';
import { lineBelow, readColour } from '../exhibition/eventConfig';
import { event, openEvent } from '../exhibition/event';
import type { ModeContext, ModeDefinition, ModeLayer, ModeRun } from '../modes';
import { backgroundLooks } from '../render/backgrounds';
import { strideOf, type Shape } from '../render/press';
import { settings } from '../state';
import { decorFor, moves, tint, tintFrom, type Colours, type Decor } from './decor';
import { FLIGHT, decorLayout, decorProgram, titleLayout, titleProgram } from './shaders';
import { stages } from './stages';
import { plainLine, plainTitle, themeOf, themes, type Theme } from './themes';
import { TITLE_SHAPE, loadLetters, paintTitle } from './title';

const STRIDE = strideOf(decorLayout);
const MOST_DECOR = 900;
/** Balloons and lanterns in the air. */
const MOST_FREED = 48;
/** Seconds of painting until everything stands. */
const FULL = 45;
/** Seconds a guest's name stays. */
const TURN = 6.5;
const corners = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

const rgb = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const themeColours = (theme: Theme): Colours => {
  const own = event.colours?.map((c) => rgb(readColour(c) ?? '#ffffff'));
  return own ? [own[0]!, own[1]!] : theme.colours;
};
function write(shape: Shape, at: number, d: Decor, birth: number): void {
  corners.forEach((c, i) =>
    shape.data.set(
      [
        d.x,
        d.y,
        ...c,
        d.size,
        d.turn,
        d.cell,
        birth,
        moves[d.move],
        d.much,
        d.light,
        d.gain,
        ...d.tint[0],
        ...d.tint[1],
        ...d.tint[2],
      ],
      (at * 4 + i) * STRIDE,
    ),
  );
}

/** Words on their own small canvas, on the way in or out. */
class Words {
  readonly texture: DynamicTexture;
  written = 0;
  gone = 0;
  constructor(
    context: ModeContext,
    width: number,
    readonly shape: number,
    name: string,
  ) {
    const size = { width, height: Math.round(width / shape) };
    this.texture = new DynamicTexture(name, size, context.scene, false);
    this.texture.hasAlpha = true;
  }
  get g(): CanvasRenderingContext2D {
    return this.texture.getContext() as CanvasRenderingContext2D;
  }
}

function setup(context: ModeContext): ModeRun {
  const { press, tools, atlas, noise, sparks, extent, random } = context;
  const behind = context.layer('behind');
  const front = context.layer('front');
  const program = press.program('pw decor', decorProgram);
  const writer = press.program('pw words', titleProgram);
  const things = press.stamps(decorLayout, MOST_DECOR);
  const freed = press.stamps(decorLayout, MOST_FREED);
  const page = press.stamps(titleLayout, 1);
  corners.forEach(([x, y], i) => page.data.set([x, y, (x + 1) / 2, (y + 1) / 2], i * 4));
  page.count = 6;
  page.send(0, page.data.length);
  freed.data.fill(0);
  for (let i = 0; i < MOST_FREED * 4; i++) freed.data[i * STRIDE + 7] = 1e9;
  freed.count = MOST_FREED * 6;
  freed.send(0, freed.data.length);

  const wide = context.detail() === 0 ? 1280 : 1792;
  const title = new Words(context, wide, TITLE_SHAPE, 'pw title');
  /** Where the title stands; the guests in turn have a page of their own below it. */
  const guest = [0, 1].map((i) => new Words(context, wide, 9.5, `pw guest ${i}`));
  let guestAt = 0;
  let guestTurn = 0;
  let guestSince = 0;
  let high = 0.8;

  let theme: Theme = themes[0]!;
  let decor: readonly Decor[] = [];
  let next = 0;
  let order: number[] = [];
  let room = { x: 0, y: 0 };
  let began = context.now();
  let painted = 0;
  let freeAt = 0;
  let logo: HTMLImageElement | null = null;
  let light = false;
  let gone = false;

  // ---- What stands around the picture
  function plant(): void {
    room = { x: extent.x, y: extent.y };
    decor = decorFor(theme.id, room, themeColours(theme), [0.35, 0.65, 1, 1][context.detail()]);
    decor = decor.slice(0, MOST_DECOR);
    order = decor.map((_, i) => i).sort((a, b) => decor[a]!.at - decor[b]!.at);
    // What was open already stays open when only the screen turns.
    decor.forEach((d, i) => write(things, i, d, 1e9));
    things.count = decor.length * 6;
    next = 0;
    things.send(0, decor.length * 4 * STRIDE);
  }
  function openUp(now: number): void {
    const share = Math.max(Math.min(0.5, (now - began) / 9), Math.min(1, 0.5 + painted / FULL / 2));
    let some = 0;
    while (next < order.length && decor[order[next]!]!.at <= share + 0.001) {
      const i = order[next++]!;
      const from = i * 4 * STRIDE;
      for (let k = 0; k < 4; k++) things.data[from + k * STRIDE + 7] = now + (some % 7) * 0.05;
      things.send(from, from + 4 * STRIDE);
      // A turned screen brings everything back within a second, not all in one frame.
      if (++some > 40) return;
    }
  }

  // ---- The words
  const language = (): 'en' | 'ta' => settings.language;
  const isPlain = (): boolean => !tools.place && !event.theme;
  function below(turn: number): string {
    return lineBelow(event, turn);
  }
  async function readLogo(): Promise<void> {
    const url = event.logo?.url;
    logo = null;
    if (!url) return;
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      if (!gone && event.logo?.url === url) logo = image;
    } catch {
      /* the words are enough */
    }
  }
  async function letters(again: boolean): Promise<void> {
    const words = plainTitleWords();
    await loadLetters(`${words.line}${words.title}${event.guests.join('')}${event.company}`);
    await readLogo();
    if (gone) return;
    high = paintTitle(title.g, {
      ...words,
      below: '',
      ...badge(),
      ink: light,
      letters: theme.letters,
    });
    title.texture.update(true, true);
    if (again) title.written = settings.calmMotion ? 1 : 0;
    guestTurn = 0;
    showGuest();
  }
  function plainTitleWords(): { line: string; title: string } {
    const greeting = isPlain() ? plainTitle : theme.greeting;
    const line = isPlain() ? plainLine : theme.line;
    // A company with its logo needs no other name.
    const name = event.name || (event.logo && !event.welcome ? '' : greeting[language()]);
    return { title: name, line: event.welcome || line[language()] };
  }
  const badge = () => ({
    logo,
    logoShape: event.logo?.shape ?? 1,
    logoPlate: event.logo?.plate ?? false,
  });
  function showGuest(): void {
    guestAt = 1 - guestAt;
    const page_ = guest[guestAt]!;
    paintBelow(page_, below(guestTurn));
    page_.written = settings.calmMotion ? 1 : 0;
    page_.gone = 0;
    guestSince = context.now();
  }
  function paintBelow(page_: Words, words: string): void {
    const { g } = page_;
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    if (words)
      paintTitle(g, {
        ...{ line: '', title: words, below: '', logo: null, logoShape: 1, logoPlate: false },
        ...{ ink: light, letters: theme.letters },
      });
    page_.texture.update(true, true);
  }
  function drawWords(w: Words, x: number, y: number, half: number): void {
    if (w.written <= 0 || w.gone >= 1) return;
    press.shape(writer, page, 'over', 1, (e) => {
      e.setMatrices('view', front.view);
      e.setTexture('words', w.texture);
      e.setTexture('noiseMap', noise);
      e.setFloat4('box', x, y, half, half / w.shape);
      e.setFloat('written', w.written);
      e.setFloat('gone', w.gone);
      e.setFloat('gain', light ? 1 : 1.16);
      e.setFloat('flow', settings.calmMotion ? 0 : context.now());
    });
  }

  // ---- The theme
  let shown = '';
  function look(): void {
    const id = tools.place ?? event.theme ?? 'birthday';
    const key = `${id} ${tools.place === null}`;
    if (key === shown) return;
    const before = shown ? theme : null;
    theme = themeOf(id);
    shown = key;
    const own = event.colours ? 'event' : theme.palette;
    // A brush the player picked stays in the hand.
    if (!before || tools.brush === before.brush) tools.brush = theme.brush;
    if (!before || tools.palette === (event.colours ? 'event' : before.palette))
      tools.palette = own;
    tools.background = 'event';
    began = context.now();
    painted = 0;
    dress();
    plant();
    void letters(true);
  }
  function dress(): void {
    const { kind, glsl, more } = stages[theme.id];
    const colours = themeColours(theme);
    context.stage({ id: theme.id, kind, glsl, more, colours }, event.background);
  }
  look();
  void openEvent();
  const stop = watch(
    () => [event.revision, settings.language] as const,
    () => {
      dress();
      plant();
      void letters(false);
    },
  );

  // ---- What hands set free
  const freeTints = (): readonly Parameters<typeof tintFrom>[0][] => theme.burst.colours;
  function release(d: Omit<Decor, 'move' | 'at'>, birth: number): void {
    write(freed, freeAt, { ...d, move: 'freed', at: 0 }, birth);
    const from = freeAt * 4 * STRIDE;
    freed.send(from, from + 4 * STRIDE);
    freeAt = (freeAt + 1) % MOST_FREED;
  }
  function letFly(x: number, y: number, radius: number): void {
    const now = context.now();
    const n = context.detail() === 0 ? 4 : 6;
    const colours = freeTints();
    const paper = tint(theme.lantern?.paper ?? 'd2590f ffa53a fff0b8');
    const shine = tint(theme.lantern?.light ?? 'ff8a2a ffc46a fff2d0');
    const own = event.colours && themeColours(theme).map(tintFrom);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + random();
      const r = Math.min(1.5, 0.4 + radius * 0.55);
      const size = 0.36 + random() * 0.36;
      const at = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.75 };
      const same = { ...at, turn: (random() - 0.5) * 0.24, much: 0.4 + random() * 0.8 };
      const birth = now + i * 0.09;
      if (theme.frees === 'balloons') {
        const c = colours[Math.floor(random() * colours.length)]!;
        release({ ...same, size, cell: 35, tint: tintFrom(c), light: 0, gain: 1 }, birth);
      } else {
        const lantern = own ? own[i % 2]! : paper;
        const glow = own ? lantern : shine;
        release({ ...same, size: size * 1.9, cell: 0, tint: glow, light: 1, gain: 0.32 }, birth);
        release(
          { ...same, size: size * 0.92, cell: 36, tint: lantern, light: 0, gain: 1.15 },
          birth,
        );
      }
    }
  }
  const burst: SparkLook = {
    rate: 0,
    cells: [32],
    size: [0.07, 0.2],
    life: [2.2, 4.4],
    speed: 5.4,
    gravity: 0.62,
    swirl: 0.6,
    moves: 'paper',
    light: 0,
    gain: 1,
    tint: tintFrom,
  };
  function confetti(x: number, y: number): void {
    const { cells, colours } = theme.burst;
    const look_: SparkLook = {
      ...burst,
      cells,
      ...(theme.id === 'wedding' ? { speed: 3.6, gravity: 0.4 } : {}),
    };
    const n = [22, 44, 80, 110][context.detail()]! * (settings.calmMotion ? 0.4 : 1);
    for (let i = 0; i < n; i++) {
      const at = { x: x + (random() - 0.5) * 1.6, y: y + (random() - 0.5) * 0.5, vx: 0, vy: 4.4 };
      sparks.emit(look_, at, colours[i % colours.length]!, context.now(), random);
    }
  }
  /** Both hands close to each other a moment ago: going far apart now is meant. */
  const hands = { left: { x: 0, y: 0, t: -9 }, right: { x: 0, y: 0, t: -9 } };
  let near = -9;
  let restUntil = 0;
  /** A slow device draws what stands behind and what stands in front in turns. */
  let even = false;
  let seen: ModeLayer['picture'] | null = null;

  return {
    frame(now, dt) {
      look();
      if (extent.x !== room.x || extent.y !== room.y) {
        plant();
        began = Math.min(began, now - 9);
      }
      const wasLight = light;
      light = backgroundLooks[tools.background].light === true;
      if (light !== wasLight) void letters(false);
      openUp(now);
      const calm = settings.calmMotion;
      title.written = Math.min(1, title.written + dt / 2.6);
      const other = guest[1 - guestAt]!;
      const mine = guest[guestAt]!;
      if (title.written > 0.72) mine.written = Math.min(1, mine.written + dt / 1.2);
      other.gone = Math.min(1, other.gone + dt / 0.7);
      if (now - guestSince > TURN && below(guestTurn + 1) !== below(guestTurn)) {
        guestTurn++;
        showGuest();
      }

      // On a slow device each is drawn every other frame, and without soft light.
      behind.bloom = context.detail() === 0 ? 0 : 0.8;
      front.bloom = context.detail() === 0 ? 0 : 0.95;
      const flow = calm ? 0 : now;
      const draw = (shape: Shape, view: Float32Array): void =>
        press.shape(program, shape, 'over', 1, (e) => {
          e.setTexture('atlas', atlas);
          e.setMatrices('view', view);
          e.setFloat2('room', room.x, room.y);
          e.setFloat('now', now);
          e.setFloat('flow', flow);
          e.setFloat('strength', 1);
        });
      const slow = context.detail() === 0;
      even = !even;
      const turned = behind.picture !== seen;
      seen = behind.picture;
      behind.moved = !slow || even || turned;
      if (behind.moved) {
        press.clear(behind.picture);
        press.into(behind.picture, () => draw(things, behind.view));
      }
      front.moved = !slow || !even || turned;
      if (!front.moved) return;
      press.clear(front.picture);
      press.into(front.picture, () => {
        draw(freed, front.view);
        // The orb of the tools stands in the upper right corner: the words keep to the middle.
        const upright = room.y > room.x;
        const half = Math.min(room.x * (upright ? 0.8 : 0.6), room.y * (upright ? 0.8 : 1.12));
        const tall = (half / TITLE_SHAPE) * high;
        const top = room.y * (upright ? 0.8 : theme.id === 'festival' ? 0.8 : 0.9);
        drawWords(title, 0, top - tall, half);
        const y = top - tall * 2 - half * 0.075;
        for (const g of guest) drawWords(g, 0, y, half * 0.92);
      });
    },
    hand(hand, dt) {
      const now = context.now();
      Object.assign(hands[hand.side], { x: hand.x, y: hand.y, t: now });
      const { left, right } = hands;
      if (Math.abs(left.t - right.t) < 0.2 && !settings.single) {
        const apart = Math.hypot(left.x - right.x, left.y - right.y);
        if (apart < 2.6) near = now;
        else if (apart > 6 && now - near < 1.5 && now > restUntil) {
          restUntil = now + 2.4;
          near = -9;
          confetti((left.x + right.x) / 2, (left.y + right.y) / 2);
        }
      }
      if (hand.painting) painted += dt;
      return false;
    },
    did: (what) => (what === 'apart' ? restUntil > 0 : what === 'place' && tools.place !== null),
    circle: (circle) => letFly(circle.x, circle.y, circle.radius),
    clear() {
      painted = 0;
      letFly(0, -room.y * 0.6, 3);
    },
    dispose() {
      gone = true;
      stop();
      context.stage(null, null);
      for (const w of [title, ...guest]) w.texture.dispose();
      for (const s of [things, freed, page]) s.dispose();
    },
  };
}
/** So long after a circle nothing of it is left. */
export const flight = FLIGHT;

export const celebration: ModeDefinition = {
  id: 'celebration',
  name: { en: 'Celebration Art', ta: 'கொண்டாட்டக் கலை' },
  line: { en: 'A party painted by everyone', ta: 'எல்லோரும் வரையும் ஒரு விழா' },
  start: { brush: 'neon', palette: 'rainbow', background: 'event', symmetry: 'none' },
  places: themes.map(({ id, name }) => ({ id, name })),
  setup,
};
