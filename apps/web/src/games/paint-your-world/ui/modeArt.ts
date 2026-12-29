/** What each experience feels like, as a small painting that moves. Every picture is a function of
 * time alone, so a resting card shows one fine moment and a chosen one simply goes on from there. */
import { colourAt, paletteOf } from '../core/palettes';
import { apply, copiesOf } from '../core/symmetry';
import type { PaintMode, PaletteId, RGB } from '../core/types';
import { css, cellCanvas, tintOf, type Three } from './pictures';

export const SIZE = 460;
const T = Math.PI * 2;
type G = CanvasRenderingContext2D;
type Things = Readonly<Record<string, HTMLCanvasElement>>;
interface Art {
  /** Name, cell, and colours of its own. */
  readonly things: readonly (readonly [string, number, Three?])[];
  /** The moment a resting card shows. */
  readonly rest: number;
  draw(g: G, t: number, things: Things): void;
}
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const smooth = (u: number): number => u * u * (3 - 2 * u);
/** 0..1, the same for the same number. */
const dice = (n: number): number => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
function ground(g: G, ...stops: string[]): void {
  const v = g.createRadialGradient(SIZE * 0.5, SIZE * 0.45, 0, SIZE * 0.5, SIZE * 0.5, SIZE * 0.75);
  stops.forEach((c, i) => v.addColorStop(i / (stops.length - 1), c));
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.fillStyle = v;
  g.fillRect(0, 0, SIZE, SIZE);
}
function light(g: G, x: number, y: number, radius: number, c: RGB, a: number): void {
  const v = g.createRadialGradient(x, y, 0, x, y, radius);
  v.addColorStop(0, css(c, a));
  v.addColorStop(0.35, css(c, a * 0.35));
  v.addColorStop(1, css(c, 0));
  g.fillStyle = v;
  g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
/** A ribbon of light: a wide soft pass, a body, and a white heart. */
function ribbon(
  g: G,
  at: (u: number) => readonly [number, number],
  palette: PaletteId,
  width: number,
  options: { from?: number; to?: number; hue?: number; glow?: number } = {},
): void {
  const { from = 0, to = 1, hue = 0, glow = 1 } = options;
  const n = 46;
  const p = paletteOf(palette);
  const points = Array.from({ length: n + 1 }, (_, i) => at(from + ((to - from) * i) / n));
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const [wide, alpha, white] of [
    [5.5, 0.07 * glow, 0],
    [2.6, 0.15 * glow, 0],
    [1, 0.85, 0.12],
    [0.34, 0.8, 0.8],
  ] as const) {
    for (let i = 0; i < n; i += 2) {
      const u = i / n;
      const taper = Math.min(1, Math.sin(clamp01(u) * Math.PI) * 2.4 + 0.12);
      const c = colourAt(p, hue + u * 0.8).map((v) => v + (1 - v) * white) as [
        number,
        number,
        number,
      ];
      g.strokeStyle = css(c, alpha);
      g.lineWidth = Math.max(0.5, width * wide * taper);
      g.beginPath();
      g.moveTo(...points[i]!);
      g.lineTo(...points[i + 1]!);
      g.lineTo(...points[Math.min(n, i + 2)]!);
      g.stroke();
    }
  }
}
function put(
  g: G,
  thing: HTMLCanvasElement | undefined,
  x: number,
  y: number,
  size: number,
  turn = 0,
  options: { alpha?: number; squeeze?: number; add?: boolean } = {},
): void {
  if (!thing || size <= 0) return;
  g.save();
  g.globalCompositeOperation = options.add ? 'lighter' : 'source-over';
  g.globalAlpha = options.alpha ?? 1;
  g.translate(x, y);
  g.rotate(turn);
  g.scale(options.squeeze ?? 1, 1);
  g.drawImage(thing, -size / 2, -size / 2, size, size);
  g.restore();
}

const M = SIZE / 2;
const free: Art = {
  things: [
    ['glint', 2],
    ['dot', 0, tintOf(1)],
  ],
  rest: 2.2,
  draw(g, t, things) {
    ground(g, '#101a3a', '#0a1024', '#05070f');
    const palettes: PaletteId[] = ['sunset', 'ocean', 'galaxy'];
    palettes.forEach((p, k) => {
      const a = t * 0.34 + k * 2.1;
      const at = (u: number): [number, number] => [
        M + Math.sin(u * 3.5 + a) * M * (0.62 - k * 0.09),
        M + Math.cos(u * 2.7 + a * 1.25 + k) * M * 0.62 + (u - 0.5) * 60,
      ];
      ribbon(g, at, p, 9 - k * 1.8, { hue: t * 0.03 + k * 0.3 });
      const [x, y] = at(0.96);
      put(g, things['glint'], x, y, 74 + 12 * Math.sin(t * 2 + k), 0, { add: true });
    });
    for (let i = 0; i < 26; i++) {
      const u = (dice(i) + t * 0.035 * (0.5 + dice(i + 40))) % 1;
      const s = 5 + dice(i + 90) * 10;
      put(g, things['dot'], dice(i + 7) * SIZE, SIZE * (1.05 - u * 1.1), s, 0, {
        add: true,
        alpha: Math.sin(u * Math.PI) * 0.8,
      });
    }
  },
};

const flowers = [
  ['rose', 0.2, 0.66, 104],
  ['lotus', 0.5, 0.79, 120],
  ['gerbera', 0.72, 0.6, 100],
  ['jasmine', 0.4, 0.52, 78],
  ['marigold', 0.6, 0.4, 82],
  ['frangipani', 0.33, 0.32, 72],
] as const;
const livingArt: Art = {
  things: [
    ['rose', 8],
    ['gerbera', 9],
    ['lotus', 10],
    ['frangipani', 11],
    ['marigold', 12],
    ['jasmine', 13],
    ['leaf', 17],
    ['fern', 18],
    ['blue', 22],
    ['orange', 20],
    ['dot', 0, tintOf(50)],
  ],
  rest: 6.4,
  draw(g, t, things) {
    ground(g, '#1d4a3c', '#0d2822', '#050f0d');
    g.globalCompositeOperation = 'lighter';
    light(g, SIZE * 0.72, SIZE * 0.1, 260, [1, 0.86, 0.5], 0.4);
    const age = t % 11;
    const gone = clamp01((age - 10) / 1);
    const stem = (u: number): [number, number] => [
      SIZE * (0.52 + 0.2 * Math.sin(u * 5.2 + 0.4) * (0.4 + u)),
      SIZE * (0.98 - u * 0.78),
    ];
    const grown = smooth(clamp01(age / 2.6));
    g.globalAlpha = 1 - gone;
    if (grown > 0.02) ribbon(g, (u) => stem(u * grown), 'forest', 4, { glow: 1.2 });
    flowers.forEach(([name, x, y, size], i) => {
      const k = clamp01((age - 0.5 - i * 0.42) / 1.1);
      if (!k) return;
      const pop = 1 - Math.pow(1 - k, 3) * Math.cos(k * 5);
      const sway = 0.08 * Math.sin(t * 1.1 + i);
      const a = 1 - gone;
      const [px, py] = [x * SIZE, y * SIZE];
      put(g, things['leaf'], px - 34, py + 26, size * 0.72 * pop, -1.1 + sway, { alpha: a });
      put(g, things['fern'], px + 36, py + 22, size * 0.8 * pop, 1.2 + sway, { alpha: a });
      put(g, things[name], px, py, size * pop, (1 - k) * 1.4 + sway, { alpha: a });
    });
    for (const [name, k] of [
      ['blue', 0],
      ['orange', 1],
    ] as const) {
      const a = t * 0.5 + k * 2.6;
      const x = M + Math.sin(a) * SIZE * 0.27;
      const y = SIZE * 0.34 + Math.sin(a * 1.7 + k) * SIZE * 0.15;
      put(g, things[name], x, y, 92 - k * 20, 0.3 * Math.cos(a), {
        squeeze: 0.42 + 0.58 * Math.abs(Math.sin(t * 4.2 + k * 2)),
      });
    }
    for (let i = 0; i < 18; i++) {
      const x = dice(i + 3) * SIZE + Math.sin(t * 0.6 + i) * 18;
      const y = dice(i + 21) * SIZE + Math.cos(t * 0.5 + i * 2) * 16;
      const a = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(t * 1.1 + i * 1.9)), 2);
      put(g, things['dot'], x, y, 9 + dice(i) * 14, 0, { add: true, alpha: a });
    }
  },
};

const galaxyArt: Art = {
  things: [
    ['violet', 43],
    ['spiral', 45, tintOf(43)],
    ['teal', 44],
    ['dot', 0, tintOf(41)],
    ['glint', 2],
    ['comet', 41],
  ],
  rest: 3.4,
  draw(g, t, things) {
    ground(g, '#141031', '#0a0a1e', '#040409');
    put(g, things['violet'], M * 0.8, M * 1.1, 520, t * 0.02, { add: true, alpha: 0.5 });
    put(g, things['teal'], M * 1.35, M * 0.65, 440, -t * 0.02, { add: true, alpha: 0.32 });
    put(g, things['spiral'], M, M, 470, t * 0.09, { add: true, alpha: 0.95 });
    for (let i = 0; i < 150; i++) {
      const arm = i % 2;
      const r = Math.pow(dice(i), 0.7);
      const a = r * 4.6 + arm * Math.PI + t * 0.09 * (1.5 - r) + (dice(i + 200) - 0.5) * 0.7;
      const s = 3 + dice(i + 31) * 8;
      put(g, things['dot'], M + Math.cos(a) * r * M * 1.05, M + Math.sin(a) * r * M * 0.95, s, 0, {
        add: true,
        alpha: 0.35 + 0.65 * Math.abs(Math.sin(t * 0.8 + i)),
      });
    }
    // A planet on its way round.
    const a = t * 0.28 + 0.6;
    const [x, y] = [M + Math.cos(a) * M * 0.44, M + Math.sin(a) * M * 0.34];
    const r = 46 + Math.sin(a) * 9;
    const ring = (from: number, to: number): void => {
      g.save();
      g.translate(x, y);
      g.rotate(-0.42);
      g.globalCompositeOperation = 'source-over';
      for (const [k, c] of [
        [1.95, 'rgba(255,214,150,.75)'],
        [1.72, 'rgba(255,160,120,.6)'],
        [1.52, 'rgba(190,120,255,.5)'],
      ] as const) {
        g.strokeStyle = c;
        g.lineWidth = r * 0.13;
        g.beginPath();
        g.ellipse(0, 0, r * k, r * k * 0.3, 0, from, to);
        g.stroke();
      }
      g.restore();
    };
    g.globalAlpha = 1;
    ring(Math.PI, T);
    const body = g.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r * 1.02);
    body.addColorStop(0, '#ffe9c4');
    body.addColorStop(0.35, '#ff9a6a');
    body.addColorStop(0.7, '#a83c8c');
    body.addColorStop(1, '#250f3c');
    g.fillStyle = body;
    g.beginPath();
    g.arc(x, y, r, 0, T);
    g.fill();
    ring(0, Math.PI);
    const c = (t % 7) / 7;
    if (c < 0.6) {
      const u = c / 0.6;
      put(g, things['comet'], SIZE * (1.1 - u * 1.3), SIZE * (u * 0.62 - 0.05), 130, -2.2, {
        add: true,
        alpha: Math.sin(u * Math.PI),
      });
    }
    put(g, things['glint'], M, M, 120 + 14 * Math.sin(t * 1.5), 0, { add: true });
  },
};

const mandala: Art = {
  things: [
    ['glint', 2, [colourAt(paletteOf('gold'), 0), [1, 0.9, 0.7], [1, 1, 1]]],
    ['lotus', 10],
    ['jasmine', 13],
  ],
  rest: 6.2,
  draw(g, t, things) {
    ground(g, '#241226', '#120a17', '#060409');
    const age = t % 10;
    const gone = smooth(clamp01((age - 9) / 1));
    g.save();
    g.translate(M, M);
    g.rotate(t * 0.045);
    g.globalAlpha = 1 - gone;
    const lines = [
      { from: 0, palette: 'gold', w: 3.4, r: 0.2, wave: 0.12, k: 1 },
      { from: 1.4, palette: 'festival', w: 4.4, r: 0.46, wave: 0.16, k: 1 },
      { from: 2.9, palette: 'gold', w: 3.6, r: 0.74, wave: 0.13, k: 2 },
    ] as const;
    for (const l of lines) {
      const grown = smooth(clamp01((age - l.from) / 1.7));
      if (!grown) continue;
      for (const turn of copiesOf('mandala')) {
        ribbon(
          g,
          (u) => {
            const a = u * (T / 16) * 1.02;
            const r = M * (l.r + l.wave * Math.sin(u * Math.PI * l.k - 0.3));
            return apply(turn, Math.cos(a) * r, Math.sin(a) * r);
          },
          l.palette,
          l.w,
          { to: grown, glow: 0.8, hue: 0.1 },
        );
      }
    }
    for (let i = 0; i < 8; i++) {
      const k = clamp01((age - 3.6 - i * 0.12) / 0.8);
      const a = (i * T) / 8 + T / 16;
      const pop = 1 - Math.pow(1 - k, 3) * Math.cos(k * 5);
      if (k)
        put(g, things['jasmine'], Math.cos(a) * M * 0.62, Math.sin(a) * M * 0.62, 58 * pop, a, {
          alpha: 1 - gone,
        });
    }
    put(g, things['lotus'], 0, 0, 92 * smooth(clamp01(age / 1.2)), -t * 0.045, {
      alpha: 1 - gone,
    });
    g.restore();
    for (let i = 0; i < 9; i++) {
      const a = (i * T) / 9 + t * 0.045;
      const r = M * (0.3 + 0.6 * dice(i));
      const s = 60 * Math.pow(Math.max(0, Math.sin(t * 1.4 + i * 2.2)), 3);
      put(g, things['glint'], M + Math.cos(a) * r, M + Math.sin(a) * r, s, 0, { add: true });
    }
  },
};

const confetti = ['pink', 'gold', 'green', 'blue'] as const;
const party: Art = {
  things: [
    ['lantern', 36],
    ['balloon', 35],
    ['violet', 35, [[0.55, 0.36, 1], [0.8, 0.6, 1], [1, 0.95, 1]]], // prettier-ignore
    ['pink', 32],
    ['gold', 32, [[1, 0.72, 0.2], [1, 0.86, 0.5], [1, 1, 0.9]]], // prettier-ignore
    ['green', 32, [[0.1, 0.8, 0.6], [0.4, 0.95, 0.8], [1, 1, 1]]], // prettier-ignore
    ['blue', 32, [[0.25, 0.5, 1], [0.5, 0.75, 1], [1, 1, 1]]], // prettier-ignore
    ['glint', 2],
  ],
  rest: 3,
  draw(g, t, things) {
    ground(g, '#4a1a34', '#260d22', '#0d050c');
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++)
      light(g, dice(i) * SIZE, dice(i + 5) * SIZE, 26 + dice(i + 9) * 46, [1, 0.6, 0.25], 0.13);
    for (let i = 0; i < 7; i++) {
      const u = (dice(i + 2) + t * 0.045 * (0.7 + 0.5 * dice(i + 8))) % 1;
      const x = SIZE * (0.12 + 0.76 * ((i * 0.37) % 1)) + Math.sin(t * 0.7 + i) * 12;
      const y = SIZE * (1.12 - u * 1.25);
      const s = 74 + dice(i + 12) * 56;
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 1;
      light(g, x, y + 8, s * 0.9, [1, 0.6, 0.2], 0.34);
      put(g, things['lantern'], x, y, s, 0.07 * Math.sin(t + i));
    }
    const at = (u: number): [number, number] => [
      SIZE * (-0.06 + 1.12 * u),
      SIZE * (0.62 + 0.15 * Math.sin(u * 7 + t * 0.7)),
    ];
    ribbon(g, at, 'gold', 7, { hue: t * 0.05 });
    put(g, things['balloon'], SIZE * 0.24, SIZE * 0.36 + Math.sin(t * 0.8) * 10, 150, 0.06);
    put(g, things['violet'], SIZE * 0.76, SIZE * 0.31 + Math.sin(t * 0.8 + 2) * 12, 168, -0.08);
    for (let i = 0; i < 34; i++) {
      const u = (dice(i + 60) + t * (0.07 + dice(i) * 0.05)) % 1;
      const x = dice(i + 17) * SIZE + Math.sin(t * 1.2 + i) * 16;
      put(g, things[confetti[i % 4]!], x, SIZE * (u * 1.15 - 0.08), 20 + dice(i) * 12, i + t, {
        squeeze: Math.cos(t * 2.2 + i * 1.3),
      });
    }
    put(g, things['glint'], SIZE * 0.5, SIZE * 0.6, 80 + 24 * Math.sin(t * 1.6), 0, { add: true });
  },
};

const arts: Readonly<Record<PaintMode, Art>> = {
  free,
  living: livingArt,
  galaxy: galaxyArt,
  symmetry: mandala,
  celebration: party,
};

/** Paints one mode; `at` is seconds since the card was chosen. */
export async function modePainter(mode: PaintMode, g: G): Promise<(at: number) => void> {
  const art = arts[mode];
  const made = await Promise.all(art.things.map(([, cell, tint]) => cellCanvas(cell, tint)));
  const things: Record<string, HTMLCanvasElement> = {};
  art.things.forEach(([name], i) => (things[name] = made[i]!));
  return (at) => art.draw(g, art.rest + at, things);
}
