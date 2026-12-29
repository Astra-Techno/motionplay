/** Small pictures for the menu, painted once on a 2D canvas: things from the atlas, scenes, paint. */
import { reactive } from 'vue';
import type { BackgroundId, RGB } from '../core/types';
import { colourAt, type PaletteDefinition } from '../core/palettes';
import atlasUrl from '../art/atlas-small.webp';

export const css = ([r, g, b]: RGB, a = 1): string =>
  `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a})`;
const sheet = (width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d', { willReadFrequently: true })!];
};

// ---- Things from the atlas: r shade, g which of three colours, b cover.
const hex = (h: string): RGB => {
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
/** The colours of each kind of thing; a cell without its own takes those of the one before it. */
const tints: Readonly<Record<number, string>> = {
  0: 'ff8fc8 ffd1a0 fff2c0',
  1: '8fd0ff d8c0ff fff0c8',
  5: '9fdcff d9f0ff ffffff',
  8: 'e8264f ff7f8a ffd27a',
  9: 'ff8a3c ff4f6e ffc93c',
  10: 'ff7fb4 ffd8e6 ffc94a',
  11: 'fff1e2 ffb84a ff7a2e',
  12: 'ff9d0a ff5f0a ffd84a',
  13: 'eef4ff cfe0ff ffe08a',
  14: 'ff5f9e 4fae5a ffd0e0',
  15: 'ff7fa8 ffc7d8 ffe6c0',
  16: '2fae62 9fe06a eaffb0',
  20: 'ff8a1e ffc23c fff3d6',
  21: 'ffd84a 3f9cff ff5a3c',
  22: '1f8fff 38e0ff e8fbff',
  23: 'd8437a ff9a4a 7fe8ff',
  24: '6fd0ff b48cff fff0fb',
  28: '5fc8ff bfeaff ffffff',
  32: 'ff4f7a ffa040 ffe070',
  34: 'ff2f55 ff7f8f ffd0c0',
  36: 'ff8a2e ffc05a fff0b0',
  37: 'b5562a ffb03c fff3b8',
  38: '48b8d8 6f7fe8 ffd890',
  39: 'e8501e ffa52e ffe08a',
  40: 'cfdcf2 f4f8ff ffe2d0',
  41: '5fb8ff c8e8ff ffffff',
  42: '8a7f78 b89f86 ffcf90',
  43: '7a3cff ff4fa8 ffd8a0',
  44: '1f7fff 36e0d0 f0fff0',
  45: 'ff5a3c c040ff ffe0b0',
  46: 'ff4a10 ffa51e fff2b0',
  48: 'fff3ea ff5a24 ffc04a',
  49: 'ffb030 f4f0ea ff6a2a',
  50: '4a5a50 cfe8d8 e8ff5a',
  51: '5fc8ff bfeaff ffffff',
  52: '2f9a5a 8fd46a ff9ac0',
  53: 'ff5f5a ff9f7a ffe0c8',
  54: 'ffc21e 2f6fff ffffff',
  55: 'a06cff ff8fd8 ffe8ff',
  56: 'fff4e0 ffd890 ff8fb0',
  57: 'e8306a ffb03c 4fe0d0',
  58: 'ff3f8f ff9a2e fff0a0',
  59: 'ffb84a ff5f8f 7fe0ff',
  60: 'e8a52a ffd76a fff4c8',
  62: 'cfe0f4 ffffff ffe8d8',
  63: 'ff5a14 ffb03c fff6d0',
};
export type Three = readonly [RGB, RGB, RGB];
export function tintOf(cell: number): Three {
  let at = cell;
  while (!tints[at]) at--;
  const [a, b, c] = tints[at]!.split(' ');
  return [hex(a!), hex(b!), hex(c!)];
}

let atlas: Promise<CanvasRenderingContext2D> | null = null;
const readAtlas = (): Promise<CanvasRenderingContext2D> =>
  (atlas ??= (async () => {
    const image = new Image();
    image.src = atlasUrl;
    await image.decode();
    const [, g] = sheet(image.naturalWidth, image.naturalHeight);
    g.drawImage(image, 0, 0);
    return g;
  })());

/** One thing of the atlas in its colours, with a clear ground. */
const cells = new Map<string, Promise<HTMLCanvasElement>>();
export function cellCanvas(cell: number, tint: Three = tintOf(cell)): Promise<HTMLCanvasElement> {
  const key = `${cell} ${tint.join(' ')}`;
  let made = cells.get(key);
  if (!made) cells.set(key, (made = paintCell(cell, tint)));
  return made;
}
async function paintCell(cell: number, [a, b, c]: Three): Promise<HTMLCanvasElement> {
  const g = await readAtlas();
  const size = g.canvas.width / 8;
  const image = g.getImageData((cell % 8) * size, Math.floor(cell / 8) * size, size, size);
  const px = image.data;
  for (let i = 0; i < px.length; i += 4) {
    const shade = (px[i]! / 255) * 2;
    const hue = (px[i + 1]! / 255) * 2;
    const cover = px[i + 2]!;
    const [from, to, u] = hue < 1 ? [a, b, hue] : [b, c, hue - 1];
    for (let k = 0; k < 3; k++) {
      const base = from[k]! + (to[k]! - from[k]!) * u;
      px[i + k] = 255 * (shade < 1 ? base * shade : base + (1 - base) * (shade - 1));
    }
    px[i + 3] = cover;
  }
  const [canvas, out] = sheet(size, size);
  out.putImageData(image, 0, 0);
  return canvas;
}
/** The same as addresses for `<img>`; empty until painted. */
export const cellPictures = reactive<Record<number, string>>({});
export function wantCells(list: readonly number[]): void {
  for (const cell of list) {
    if (cellPictures[cell] !== undefined) continue;
    cellPictures[cell] = '';
    cellCanvas(cell)
      .then((canvas) => (cellPictures[cell] = canvas.toDataURL()))
      .catch(() => delete cellPictures[cell]);
  }
}

// ---- Paint: a dry brush stroke as a mask, filled with a palette's colours.
const random = (seed: number): (() => number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};
let strokeUrl = '';
export function strokeMask(): string {
  if (strokeUrl) return strokeUrl;
  const [w, h] = [480, 128];
  const [canvas, g] = sheet(w, h);
  const r = random(41);
  g.lineCap = 'round';
  for (let i = 0; i < 130; i++) {
    const v = i / 129;
    const edge = Math.abs(v - 0.5) * 2;
    const y = 15 + v * (h - 30) + (r() - 0.5) * 3;
    const from = 14 + edge * edge * 16 + r() * 13;
    const to = w - 16 - edge * edge * 26 - r() * 42;
    g.strokeStyle = `rgba(255,255,255,${0.5 + r() * 0.5})`;
    g.lineWidth = 0.9 + r() * 2.1;
    g.beginPath();
    g.moveTo(from, y + 4);
    g.bezierCurveTo(w * 0.3, y - 5, w * 0.65, y + 5, to, y - 3);
    g.stroke();
  }
  return (strokeUrl = canvas.toDataURL());
}
/** The colours of a palette from left to right. */
export function strip(palette: PaletteDefinition, turn = '90deg'): string {
  const n = Math.max(8, palette.stops.length * 2);
  const stops = Array.from({ length: n + 1 }, (_, i) => css(colourAt(palette, (i / n) * 0.92)));
  return `linear-gradient(${turn}, ${stops.join(', ')})`;
}

// ---- Scenes: small paintings of the backgrounds.
const [W, H] = [320, 180];
type Paint = (g: CanvasRenderingContext2D, r: () => number) => void;
const fill = (g: CanvasRenderingContext2D, ...stops: string[]): void => {
  const v = g.createLinearGradient(0, 0, 0, H);
  stops.forEach((c, i) => v.addColorStop(i / Math.max(1, stops.length - 1), c));
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
};
const glow = (
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rgb: string,
  a: number,
): void => {
  const v = g.createRadialGradient(x, y, 0, x, y, radius);
  v.addColorStop(0, `rgba(${rgb},${a})`);
  v.addColorStop(0.4, `rgba(${rgb},${a * 0.36})`);
  v.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = v;
  g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
};
const scenes: Readonly<Record<BackgroundId, Paint>> = {
  black(g) {
    fill(g, '#0b0c11', '#050508');
    glow(g, W / 2, H * 0.4, 170, '70,74,96', 0.32);
  },
  blue(g) {
    fill(g, '#12284f', '#0a1734', '#060d20');
    glow(g, W * 0.24, H * 0.2, 170, '104,70,170', 0.42);
    glow(g, W * 0.74, H * 0.62, 190, '34,110,190', 0.42);
  },
  studio(g) {
    fill(g, '#fbfaf7', '#eceef2', '#cfd4dd');
    glow(g, W * 0.36, H * 0.3, 190, '255,255,255', 0.95);
  },
  space(g, r) {
    fill(g, '#070914', '#0a0a1c');
    for (let i = 0; i < 16; i++) {
      const u = i / 15;
      const hue = i % 3 ? '92,60,190' : '40,110,200';
      glow(g, W * u, H * (0.9 - u * 0.85) + (r() - 0.5) * 34, 34 + r() * 46, hue, 0.24);
    }
    glow(g, W * 0.5, H * 0.47, 70, '255,150,190', 0.3);
    for (let i = 0; i < 230; i++) {
      g.fillStyle = `rgba(${r() > 0.7 ? '255,224,190' : '214,228,255'},${0.25 + r() * 0.7})`;
      const s = r() > 0.93 ? 1.6 : 0.8;
      g.fillRect(r() * W, r() * H, s, s);
    }
  },
  nature(g, r) {
    fill(g, '#3c6a57', '#1d4238', '#0b1f1b');
    glow(g, W * 0.72, H * 0.12, 180, '255,226,140', 0.75);
    for (let z = 0; z < 4; z++) {
      const dark = 1 - z / 4;
      g.fillStyle = `rgb(${10 + 34 * dark},${26 + 58 * dark},${24 + 44 * dark})`;
      for (let i = 0; i < 6 + z; i++) {
        const [x, wide] = [r() * W, 3 + z * 3 + r() * 5];
        g.beginPath();
        g.moveTo(x, 0);
        g.quadraticCurveTo(x + (r() - 0.5) * 16, H / 2, x - 2, H);
        g.lineTo(x + wide + 3, H);
        g.quadraticCurveTo(x + wide + (r() - 0.5) * 12, H / 2, x + wide, 0);
        g.fill();
      }
      glow(g, W * 0.7, H * 0.2, 170, '255,232,160', 0.12);
    }
    g.fillStyle = '#06120f';
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) g.lineTo(x, H - 20 - 9 * Math.sin(x * 0.024) - r() * 7);
    g.lineTo(W, H);
    g.fill();
  },
  water(g, r) {
    fill(g, '#0f5a6e', '#073a50', '#04202f');
    g.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const v = Math.pow(r(), 1.3);
      const [x, y, long] = [r() * W, v * H, (10 + r() * 40) * (0.4 + v)];
      g.strokeStyle = `rgba(150,240,240,${(1 - v) * 0.3 + 0.05})`;
      g.lineWidth = 0.6 + v * 1.6;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + long / 2, y - 4 - v * 6, x + long, y);
      g.stroke();
    }
    glow(g, W * 0.3, H * 0.1, 150, '190,240,235', 0.4);
  },
  festival(g, r) {
    fill(g, '#3a1230', '#260a22', '#160612');
    for (let i = 0; i < 34; i++) {
      const top = r() > 0.4;
      const [x, y] = [r() * W, top ? r() * H * 0.42 : H * (0.68 + r() * 0.32)];
      const hue = ['255,176,72', '255,84,110', '255,214,130'][Math.floor(r() * 3)]!;
      const size = 6 + r() * 15;
      g.fillStyle = `rgba(${hue},${0.12 + r() * 0.16})`;
      g.beginPath();
      g.arc(x, y, size, 0, 7);
      g.fill();
      g.strokeStyle = `rgba(${hue},.36)`;
      g.lineWidth = 0.8;
      g.stroke();
      glow(g, x, y, size * 1.8, hue, 0.16);
    }
  },
  event(g) {
    fill(g, '#2a2036', '#17111f');
    glow(g, W / 2, H / 2, 170, '233,196,106', 0.36);
  },
};
const painted = new Map<BackgroundId, string>();
export function scenePicture(id: BackgroundId): string {
  let url = painted.get(id);
  if (!url) {
    const [canvas, g] = sheet(W, H);
    scenes[id](g, random(77));
    painted.set(id, (url = canvas.toDataURL('image/jpeg', 0.9)));
  }
  return url;
}
