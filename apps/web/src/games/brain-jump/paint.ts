/** Everything painted on a canvas: the slates with their answers and the kolams on the floor. */
import type { Answer, Colour, Shape, Thing } from './content';
import { piecesOf } from './drawings';
import { boardFont } from './font';

type Ctx = CanvasRenderingContext2D;
export const slateSize = { width: 512, height: 360 } as const;
export const kolamSize = 512;

export const shapeColours: Readonly<Record<Shape, string>> = {
  circle: '#ff8a5c',
  triangle: '#ffd15c',
  square: '#7fd3ff',
  star: '#ffe066',
  rectangle: '#9be38a',
  heart: '#ff8fae',
  oval: '#c9b2ff',
  hexagon: '#ffc06b',
  pentagon: '#8fd8c8',
  diamond: '#ffa3d1',
  moon: '#fff0a8',
};
export const paints: Readonly<Record<Colour, string>> = {
  red: '#e0312f',
  orange: '#ff8a1f',
  yellow: '#ffd91f',
  green: '#2f9e44',
  blue: '#2f7de0',
  purple: '#8a3fc0',
  pink: '#ff7fb0',
  brown: '#8a5a33',
  black: '#1f1d22',
  white: '#ffffff',
  grey: '#9aa0a8',
};
/** A splash of paint on a 100 x 100 sheet. */
export const blob =
  'M50 8C64 4 72 16 82 20C94 26 92 40 90 50C94 62 90 76 78 80C70 90 58 86 48 92C36 96 28 86 20 80C8 74 10 60 10 50C4 38 12 26 24 22C32 14 40 10 50 8Z';

/** The corners of a shape around 0,0 with this "radius"; the circle has none. */
export function corners(shape: Shape, r: number): [number, number][] {
  const round = (count: number, radius: (i: number) => number, turn = -Math.PI / 2) =>
    Array.from({ length: count }, (_, i): [number, number] => {
      const a = turn + (i / count) * Math.PI * 2;
      return [Math.cos(a) * radius(i), Math.sin(a) * radius(i)];
    });
  switch (shape) {
    case 'triangle':
      return round(3, () => r * 1.12).map(([x, y]) => [x, y + r * 0.2]);
    case 'square':
      return round(4, () => r * 1.2, -Math.PI / 4);
    case 'star':
      return round(10, (i) => (i % 2 ? r * 0.5 : r * 1.12)).map(([x, y]) => [x, y + r * 0.06]);
    case 'rectangle':
      return [
        [-r * 1.35, -r * 0.72],
        [r * 1.35, -r * 0.72],
        [r * 1.35, r * 0.72],
        [-r * 1.35, r * 0.72],
      ];
    case 'hexagon':
      return round(6, () => r * 1.1, 0);
    case 'pentagon':
      return round(5, () => r * 1.12).map(([x, y]) => [x, y + r * 0.06]);
    case 'diamond':
      return [
        [0, -r * 1.2],
        [r * 0.85, 0],
        [0, r * 1.2],
        [-r * 0.85, 0],
      ];
    case 'moon': {
      // Two arcs between the same tips: the outer one wide, the inner one flat.
      const arc = (bulge: number) =>
        Array.from({ length: 21 }, (_, i): [number, number] => {
          const a = -Math.PI / 2 + (i / 20) * Math.PI;
          return [r * (0.55 - bulge * Math.cos(a)), r * 1.15 * Math.sin(a)];
        });
      return [...arc(1.55), ...arc(0.7).reverse()];
    }
    case 'oval':
      return round(36, () => 1).map(([x, y]) => [x * r * 0.82, y * r * 1.2]);
    case 'heart':
      return Array.from({ length: 40 }, (_, i): [number, number] => {
        const a = (i / 40) * Math.PI * 2;
        const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
        return [(16 * Math.sin(a) ** 3 * r) / 14, (-(y + 2) * r) / 14];
      });
    case 'circle':
      return [];
  }
}

function trace(ctx: Ctx, shape: Shape, r: number): void {
  ctx.beginPath();
  if (shape === 'circle') ctx.arc(0, 0, r, 0, Math.PI * 2);
  else corners(shape, r).forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

export type SlateLook = 'plain' | 'chosen' | 'right' | 'out';
export type SlateFace = Answer | { readonly practice: boolean } | null;

const slate: Readonly<Record<SlateLook, readonly [string, string]>> = {
  plain: ['#2a4a45', '#1c3532'],
  chosen: ['#2f5a6e', '#1d3d50'],
  right: ['#2f8a4c', '#1c6136'],
  out: ['#5d6b66', '#4d5955'],
};

export function paintSlate(ctx: Ctx, face: SlateFace, look: SlateLook): void {
  const { width: w, height: h } = slateSize;
  const [light, dark] = slate[look];
  const ground = ctx.createLinearGradient(0, 0, 0, h);
  ground.addColorStop(0, light);
  ground.addColorStop(1, dark);
  ctx.globalAlpha = 1;
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);
  // Old chalk, wiped away.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffffff';
  for (let i = 0; i < 7; i++) {
    ctx.globalAlpha = 0.018 + 0.008 * (i % 3);
    ctx.lineWidth = 26 + 9 * (i % 4);
    ctx.beginPath();
    ctx.moveTo(-20 + 40 * (i % 2), 40 + i * 50);
    ctx.quadraticCurveTo(w / 2, i * 50 + (i % 2 ? 90 : -10), w + 20, 60 + i * 46);
    ctx.stroke();
  }
  ctx.restore();
  if (!face) return;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.globalAlpha = look === 'out' ? 0.32 : 1;
  ctx.lineJoin = ctx.lineCap = 'round';
  if ('practice' in face) {
    if (face.practice) paintShape(ctx, 'star', 108);
  } else if ('shape' in face) paintShape(ctx, face.shape, 110);
  else if ('colour' in face) paintBlob(ctx, paints[face.colour]);
  else if ('thing' in face) paintThing(ctx, face.thing);
  else {
    ctx.fillStyle = '#efeddc'; // chalk: bright white would glow on phones
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const digits = /^\d+$/.test(face.text);
    const font = (px: number) => (ctx.font = `700 ${px}px ${boardFont}`);
    const px = digits ? 316 : 262;
    font(px);
    // A word is written smaller, so that it stays on the slate.
    const wide = ctx.measureText(face.text).width;
    if (wide > w * 0.84) font((px * w * 0.84) / wide);
    // Centred by what is really drawn, so letters with tails and hooks sit right.
    const m = ctx.measureText(face.text);
    const up = m.actualBoundingBoxAscent ?? 180;
    const down = m.actualBoundingBoxDescent ?? 0;
    const side = ((m.actualBoundingBoxRight ?? 0) - (m.actualBoundingBoxLeft ?? 0)) / 2;
    ctx.fillText(face.text, -side, (up - down) / 2);
  }
  ctx.restore();
}

function paintShape(ctx: Ctx, shape: Shape, r: number): void {
  trace(ctx, shape, r);
  ctx.fillStyle = shapeColours[shape];
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#efeddc';
  ctx.stroke();
}

/** The sheet of a small picture (100 x 100) in the middle of the slate, `size` high. */
function onSheet(ctx: Ctx, size: number, paint: () => void): void {
  ctx.save();
  ctx.scale(size / 100, size / 100);
  ctx.translate(-50, -50);
  paint();
  ctx.restore();
}
function paintBlob(ctx: Ctx, colour: string): void {
  onSheet(ctx, 330, () => {
    const path = new Path2D(blob);
    ctx.fillStyle = colour;
    ctx.fill(path);
    // Chalk around it: black and brown would be lost on the dark slate.
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#efeddc';
    ctx.stroke(path);
  });
}
/** A picture on a light card, since it is drawn for paper. */
function paintThing(ctx: Ctx, thing: Thing): void {
  ctx.fillStyle = '#fff3d9';
  ctx.beginPath();
  ctx.roundRect(-206, -164, 412, 328, 46);
  ctx.fill();
  onSheet(ctx, 292, () => {
    for (const piece of piecesOf(thing) ?? []) {
      let path: Path2D;
      if (typeof piece.at === 'string') path = new Path2D(piece.at);
      else {
        path = new Path2D();
        path.ellipse(...(piece.at as [number, number, number, number]), 0, 0, Math.PI * 2);
      }
      if (piece.fill) {
        ctx.fillStyle = piece.fill;
        ctx.fill(path);
      }
      if (piece.line) {
        ctx.strokeStyle = piece.line;
        ctx.lineWidth = piece.wide ?? 1;
        ctx.stroke(path);
      }
    }
  });
}

/** A kolam: rice flour loops around a grid of dots, drawn on a coloured round. */
export function paintKolam(ctx: Ctx, colour: string): void {
  const s = kolamSize;
  const c = s / 2;
  ctx.clearRect(0, 0, s, s);
  ctx.save();
  ctx.translate(c, c);
  ctx.beginPath();
  ctx.arc(0, 0, c - 4, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.strokeStyle = ctx.fillStyle = '#fff8ea';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(0, 0, c - 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 9;
  // Eight petals, and between them loops that cross.
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(0, -46);
    ctx.bezierCurveTo(76, -96, 60, -176, 0, -204);
    ctx.bezierCurveTo(-60, -176, -76, -96, 0, -46);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -138, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(Math.PI / 8);
    ctx.beginPath();
    ctx.arc(0, -196, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
