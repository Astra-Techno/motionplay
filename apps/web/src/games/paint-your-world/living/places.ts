/**
 * The six places. Each says where the ground and the water are, what grows there, and how its far
 * view, its ground and its air are painted. Colours are calm and rather dark: what the hands make
 * is the brightest thing in the picture.
 */
import { darker, lighter, mixed } from '../brushes/tints';
import type { RGB } from '../core/types';
import { shade, tuft, type FlowerLook } from './flowers';
import { BARK, type PathPoint, type Quads } from './quads';
import type { Kind } from './life';
import { growTree, type TreeLook } from './trees';

export type PlaceId = 'forest' | 'garden' | 'pond' | 'underwater' | 'rain' | 'fireflies';

/** Half of what is seen. */
export interface Size {
  readonly x: number;
  readonly y: number;
}
/** A strip of ground seen from the side: roots stand between these heights. */
export interface Band {
  readonly near: number;
  readonly far: number;
}
export interface Land {
  readonly flowers: Band;
  readonly trees: Band;
  /** The surface of still water, seen flat. */
  readonly water?: { readonly bottom: number; readonly top: number };
}

export type Sheet = 'far' | 'near' | 'frame';
export interface Dresser {
  readonly size: Size;
  /** Everything is larger on a tall screen. */
  readonly unit: number;
  readonly land: Land;
  /** 0..1: how much a device can carry. */
  readonly rich: number;
  /** Draws pieces into a sheet; `fog` is the colour and share of the air before them. */
  quads(
    to: Sheet,
    fog: readonly [number, number, number, number],
    draw: (q: Quads, random: () => number) => void,
  ): void;
  /** A veil of mist: its middle and its height in units. */
  haze(to: Sheet, tone: RGB, y: number, tall: number, strength: number): void;
}

export interface Place {
  readonly id: PlaceId;
  readonly name: { readonly en: string; readonly ta: string };
  /** Shares of half the height. */
  readonly land: {
    readonly flowers: readonly [near: number, far: number];
    readonly trees: readonly [near: number, far: number];
    readonly water?: readonly [bottom: number, top: number];
  };
  readonly flowerKind: 'flower' | 'lily' | 'anemone';
  readonly flower: FlowerLook;
  readonly trees: readonly TreeLook[];
  /** Colours of the flowers unless the player chose others. */
  readonly colours: readonly RGB[];
  readonly stream: RGB;
  /** Towards the light, and how strongly edges catch it. */
  readonly sun: readonly [number, number, number];
  /** The air before what stands further back. */
  readonly fog: RGB;
  /** Light of the hands. */
  readonly lamp: RGB;
  readonly glowfly: RGB;
  /** Who flies when butterflies are chosen, and who lives here anyway. */
  readonly flyers: Kind;
  readonly home: Partial<Record<Kind, number>>;
  readonly koi: boolean;
  readonly rains: boolean;
  readonly sky: string;
  readonly ground: string;
  readonly air: string;
  dress(d: Dresser): void;
}

const c = (r: number, g: number, b: number): RGB => [r, g, b];

const forestTree: TreeLook = {
  kind: 'broad',
  bark: [c(0.34, 0.3, 0.22), c(0.035, 0.05, 0.05), c(0.95, 0.85, 0.5)],
  leaves: {
    cells: [16, 16, 17],
    size: 0.037,
    lit: c(0.6, 0.84, 0.34),
    dark: c(0.02, 0.16, 0.13),
    count: 330,
  },
};
const glowTree: TreeLook = {
  ...forestTree,
  leaves: { ...forestTree.leaves, lit: c(0.36, 0.9, 0.62), dark: c(0.02, 0.17, 0.2) },
  glow: c(0.4, 1, 0.8),
};
const cherry = (lit: RGB, dark: RGB): TreeLook => ({
  kind: 'broad',
  bark: [c(0.4, 0.28, 0.24), c(0.07, 0.04, 0.06), c(1, 0.72, 0.5)],
  leaves: {
    cells: [16, 17],
    size: 0.034,
    lit: c(0.6, 0.72, 0.36),
    dark: c(0.08, 0.2, 0.14),
    count: 50,
  },
  blossom: { cells: [11, 13, 11], size: 0.038, lit, dark, count: 190, heart: c(1, 0.82, 0.4) },
  spread: 1.1,
});
const maple: TreeLook = {
  kind: 'broad',
  bark: [c(0.26, 0.2, 0.2), c(0.03, 0.03, 0.05), c(0.7, 0.8, 1)],
  leaves: { cells: [39], size: 0.046, lit: c(1, 0.45, 0.2), dark: c(0.42, 0.05, 0.1), count: 200 },
  spread: 1.2,
};
const coconut: TreeLook = {
  kind: 'palm',
  bark: [c(0.5, 0.44, 0.36), c(0.08, 0.09, 0.09), c(0.8, 0.9, 0.8)],
  leaves: { cells: [17], size: 0.1, lit: c(0.56, 0.82, 0.32), dark: c(0.05, 0.24, 0.17), count: 0 },
};
const rainTree: TreeLook = {
  ...forestTree,
  bark: [c(0.36, 0.34, 0.3), c(0.05, 0.06, 0.07), c(0.8, 0.9, 0.85)],
  leaves: { ...forestTree.leaves, lit: c(0.5, 0.8, 0.36), dark: c(0.04, 0.22, 0.18) },
};
const corals = (light: RGB, dark: RGB): TreeLook => ({
  kind: 'coral',
  bark: [light, dark, lighter(light, 0.55)],
  leaves: { cells: [0], size: 0, lit: light, dark, count: 0 },
  glow: lighter(light, 0.35),
  spread: 1,
});
const seaGrass: TreeLook = {
  kind: 'kelp',
  bark: [c(0.3, 0.7, 0.4), c(0.02, 0.2, 0.2), c(0.7, 1, 0.7)],
  leaves: { cells: [17], size: 0.1, lit: c(0.5, 0.92, 0.45), dark: c(0.02, 0.26, 0.27), count: 0 },
  glow: c(0.6, 1, 0.7),
};
const nightTree: TreeLook = {
  kind: 'broad',
  bark: [c(0.26, 0.24, 0.36), c(0.03, 0.03, 0.08), c(0.6, 0.65, 1)],
  leaves: {
    cells: [16, 17],
    size: 0.044,
    lit: c(0.34, 0.5, 0.62),
    dark: c(0.03, 0.09, 0.2),
    count: 170,
  },
  blossom: {
    cells: [13, 11],
    size: 0.032,
    lit: c(0.86, 0.8, 1),
    dark: c(0.4, 0.34, 0.8),
    count: 60,
    heart: c(1, 0.9, 0.55),
  },
  glow: c(1, 0.82, 0.4),
};

/** Straight trunks of very old trees, their tops far above the picture. */
function trunks(
  q: Quads,
  random: () => number,
  many: number,
  size: Size,
  foot: number,
  wide: number,
  bark: TreeLook['bark'],
): void {
  for (let i = 0; i < many; i++) {
    const x = ((i + 0.15 + random() * 0.7) / many) * 2 * size.x * 1.08 - size.x * 1.08;
    trunk(q, random, x, foot + random() * 0.4, size.y * 1.15, wide * (0.55 + random() * 0.9), bark);
  }
}
function trunk(
  q: Quads,
  random: () => number,
  x: number,
  foot: number,
  top: number,
  w: number,
  bark: TreeLook['bark'],
): void {
  q.cell = BARK;
  q.light = q.sway = q.warp = 0;
  q.alpha = q.gain = 1;
  q.birth = 0;
  q.grow = 0.01;
  q.tint(...bark);
  const lean = (random() - 0.5) * 0.9 * w * 3;
  const turn = random() * 6;
  const line: PathPoint[] = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    line.push({
      x: x + lean * u + Math.sin(u * 5 + turn) * w * 0.35,
      y: foot + (top - foot) * u,
      w: w * (1 - 0.35 * u + 0.55 * Math.exp(-u * 11)),
      t: 0,
    });
  }
  for (const side of [-1, 1, 0.3]) {
    const reach = w * (1.6 + random() * 1.5);
    const root: PathPoint[] = [];
    for (let i = 0; i <= 5; i++) {
      const u = i / 5;
      root.push({
        x: x + side * (w * 0.5 + reach * u),
        y: foot + w * 1.5 * (1 - u) ** 2 - 0.12 * w * u,
        w: w * 0.55 * (1 - 0.85 * u),
        t: 0,
      });
    }
    q.limb(root, () => 0, random() * 9);
  }
  q.limb(line, () => 0, random() * 9);
  for (let i = 0; i < 3; i++) {
    // A bough here and there.
    const p = line[5 + Math.floor(random() * 6)]!;
    const side = random() < 0.5 ? -1 : 1;
    const long = w * (4 + random() * 5);
    const bough: PathPoint[] = [];
    for (let k = 0; k <= 5; k++) {
      const u = k / 5;
      bough.push({
        x: p.x + side * long * u,
        y: p.y + long * (0.35 * u + 0.25 * u * u),
        w: w * 0.26 * (1 - 0.8 * u),
        t: 0,
      });
    }
    q.limb(bough, () => 0, random() * 9);
  }
}
/** Leaves in the dark, as a mass: the edge of a wood, a bush, the roof of the forest. */
function foliage(
  q: Quads,
  random: () => number,
  many: number,
  at: () => readonly [x: number, y: number],
  size: readonly [number, number],
  dark: RGB,
  lit: RGB,
  sun: readonly [number, number],
  cells: readonly number[] = [16, 17, 16],
): void {
  q.light = q.sway = q.warp = 0;
  q.alpha = q.gain = 1;
  q.birth = 0;
  q.grow = 0.01;
  for (let i = 0; i < many; i++) {
    const [x, y] = at();
    const k = random();
    const tone = mixed(dark, lit, k * k * 0.9);
    q.cell = cells[Math.floor(random() * cells.length)]!;
    q.tint(tone, lighter(tone, 0.1 * k), lighter(tone, 0.25));
    const s = size[0] + (size[1] - size[0]) * random();
    q.stamp(x, y, s, s, Math.atan2(sun[0], 1) * -1 + (random() - 0.5) * 3.4);
  }
}
/** Rows of grass from the back to the front, lighter where the light falls. */
function meadow(
  q: Quads,
  random: () => number,
  many: number,
  size: Size,
  band: Band,
  tall: number,
  back: RGB,
  front: RGB,
): void {
  for (let i = 0; i < many; i++) {
    const u = i / many;
    const y = band.far + (band.near - band.far) * u + (random() - 0.5) * 0.15;
    const x = (random() * 2 - 1) * size.x * 1.06;
    const own = mixed(back, front, Math.min(1, u * 0.9 + random() * 0.25));
    tuft(q, x, y, tall * (0.45 + 0.75 * u) * (0.7 + random() * 0.6), own, random, 0, 0.01);
  }
}
/** Small flowers that were here before anybody came. */
function wildflowers(
  q: Quads,
  random: () => number,
  many: number,
  size: Size,
  band: Band,
  tall: number,
  colours: readonly RGB[],
  dim: number,
): void {
  q.light = q.sway = q.warp = 0;
  q.birth = 0;
  q.grow = 0.01;
  for (let i = 0; i < many; i++) {
    const u = i / many;
    const colour = darker(colours[Math.floor(random() * colours.length)]!, dim);
    // In patches, like wild ones grow.
    const patch = Math.floor(random() * 7);
    const x = (Math.sin(patch * 2.4 + 1) * 0.9 + (random() - 0.5) * 0.5) * size.x;
    const y = band.far + (band.near - band.far) * u + tall * (0.2 + 0.3 * random());
    q.cell = [9, 13, 11, 12][Math.floor(random() * 4)]!;
    q.tint(colour, lighter(colour, 0.25), [0.8, 0.6, 0.25]);
    const s = tall * (0.13 + 0.17 * u) * (0.7 + random() * 0.6);
    q.stamp(x, y, s, s * 0.8, random() * 6);
  }
}
/** Leaves right in front of the viewer, in the corners. */
function corners(
  d: Dresser,
  dark: RGB,
  cells: readonly number[],
  size: readonly [number, number],
  where: readonly (readonly [x: number, y: number, rx: number, ry: number])[],
): void {
  d.quads('frame', [dark[0] * 0.6, dark[1] * 0.6, dark[2] * 0.6, 0.7], (q, random) => {
    q.light = q.sway = q.warp = 0;
    q.alpha = q.gain = 1;
    q.birth = 0;
    q.grow = 0.01;
    for (const [x, y, rx, ry] of where)
      for (let i = 0; i < 36; i++) {
        const tone = mixed(darker(dark, 0.6), dark, random());
        const cell = cells[Math.floor(random() * cells.length)]!;
        q.cell = cell;
        q.tint(tone, lighter(tone, 0.05), lighter(tone, 0.1));
        const [px, py] = [random() * 2 - 1, random() * 2 - 1];
        const s = (size[0] + (size[1] - size[0]) * random()) * d.unit * 0.72;
        const at = [(x + px * rx) * d.size.x, (y + py * ry) * d.size.y] as const;
        // Towards the middle of the picture.
        const turn = Math.atan2(at[0], -at[1]) + (random() - 0.5) * 1.6;
        // A broad leaf this close would be a dark patch: slim ones.
        q.stamp(at[0], at[1], s * (cell === 16 ? 0.5 : 0.85), s, turn, 1, -1, 1, 0.4);
      }
  });
}

const flowerColours: readonly RGB[] = [
  c(1, 0.36, 0.52),
  c(1, 0.6, 0.25),
  c(0.95, 0.45, 0.85),
  c(1, 0.82, 0.32),
  c(0.62, 0.5, 1),
  c(1, 0.5, 0.42),
];
const standing = { cells: [8, 9, 11, 12, 13] };

const forest: Place = {
  id: 'forest',
  name: { en: 'Magical forest', ta: 'மாயக் காடு' },
  land: { flowers: [-1.03, -0.55], trees: [-0.86, -0.5] },
  flowerKind: 'flower',
  flower: {
    heads: [8, 11, 13, 9, 11],
    green: c(0.36, 0.72, 0.34),
    greenDark: c(0.05, 0.24, 0.17),
    glow: 0.35,
  },
  trees: [forestTree, glowTree],
  colours: [c(1, 0.45, 0.6), c(1, 0.72, 0.36), c(0.72, 0.6, 1), c(0.45, 0.85, 1), c(1, 0.55, 0.85)],
  stream: c(0.25, 0.75, 0.85),
  sun: [0.6, 0.8, 0.8],
  fog: c(0.1, 0.24, 0.2),
  lamp: c(1, 0.85, 0.5),
  glowfly: c(0.95, 1, 0.45),
  flyers: 'butterfly',
  home: { firefly: 12, butterfly: 1 },
  koi: false,
  rains: false,
  sky: `vec2 n = p / size; float k = min(size.x, size.y * 1.4) / 6.;
    vec2 sun = vec2(.40, .80) * size; vec2 d = (p - sun) / k; float r = length(d * vec2(.8, 1.));
    vec3 c = mix(vec3(.012, .050, .055), vec3(.035, .135, .120), smoothstep(-1., .9, n.y));
    c += vec3(.30, .40, .20) * exp(-r * .34) * .95;
    c += vec3(.95, .82, .44) * exp(-r * r * .10) * .62;
    float leaves = cloud(p * .13); c *= .62 + .75 * leaves;
    // Light that finds its way through the leaves, far out of focus.
    for (int i = 0; i < 40; i++) {
      float f = float(i); vec2 at = vec2(hash(vec2(f, 1.)) * 2. - 1., .05 + .95 * hash(vec2(f, 2.))) * size;
      float s = (.10 + .26 * hash(vec2(f, 3.))) * k; float near = exp(-length((at - sun) / k) * .26);
      float e = length(p - at) / s;
      c += mix(vec3(.45, .75, .35), vec3(1., .85, .45), hash(vec2(f, 4.))) * (1. - smoothstep(.75, 1., e)) * (.35 + .65 * smoothstep(.3, .9, e)) * near * .20;
    }
    return c;`,
  ground: `float edge = land.y + (noise(vec2(p.x * .035, .3)).r - .5) * .9 + (noise(vec2(p.x * .16, .8)).g - .5) * .22;
    float a = 1. - smoothstep(-.05, .10, p.y - edge);
    float u = clamp((land.y - p.y) / (land.y + size.y), 0., 1.);
    vec3 c = mix(vec3(.075, .175, .115), vec3(.008, .030, .026), pow(u, .7));
    float moss = cloud(p * vec2(.16, .42)); c *= .55 + .95 * moss;
    // A pool of light on the ground.
    c += vec3(.36, .36, .14) * glow(p, vec2(.18 * size.x, land.y - .55), 3.4) * (.35 + .9 * moss) * .7;
    return vec4(c * a, a);`,
  air: `vec2 sun = vec2(.46, 1.25) * size;
    vec3 c = farAt(uv);
    float ray = shafts(p, sun, .25, .75) * exp(-length(p - sun) / size.x * .85);
    c += vec3(.62, .60, .30) * ray * .62;
    float m = mist(p, land.y + 1.1, 1.3, .0030, .2);
    c = mix(c, vec3(.17, .31, .25), m * .55);
    vec4 n = nearAt(uv); c = n.rgb + c * (1. - n.a);
    c += vec3(.50, .48, .24) * ray * .26;
    float low = mist(p, land.y - .35, .75, -.0042, .7);
    c = mix(c, vec3(.16, .28, .22), low * .34);
    float v = length(p / size * vec2(.62, .7)); return c * (1. - .42 * smoothstep(.45, 1.15, v));`,
  dress(d) {
    const { size, unit } = d;
    const foot = d.land.trees.far;
    const old: TreeLook['bark'] = [c(0.3, 0.28, 0.2), c(0.03, 0.05, 0.045), c(0.95, 0.85, 0.5)];
    d.quads('far', [0.2, 0.36, 0.27, 0.78], (q, r) =>
      trunks(q, r, 13, size, foot - 0.3, 0.15 * unit, old),
    );
    d.haze('far', c(0.22, 0.36, 0.26), foot + 1.4, 2.6 * unit, 0.42);
    d.quads('far', [0.11, 0.24, 0.19, 0.62], (q, r) => {
      trunks(q, r, 7, size, foot - 0.4, 0.26 * unit, old);
      for (let i = 0; i < 5; i++)
        growTree(q, forestTree, {
          x: (((i + 0.5) / 5) * 2 - 1) * size.x + (r() - 0.5) * 2,
          y: foot - 0.2,
          height: (2.2 + r() * 1.6) * unit,
          seed: 40 + i,
          birth: 0,
          time: 0,
          sun: [0.6, 0.8],
          rich: 0.5 * d.rich,
        });
    });
    d.haze('far', c(0.16, 0.3, 0.23), foot + 0.4, 1.5 * unit, 0.5);
    d.quads('near', [0.05, 0.12, 0.1, 0.35], (q, r) => {
      const bark: TreeLook['bark'] = [c(0.3, 0.26, 0.18), c(0.02, 0.035, 0.035), c(1, 0.88, 0.5)];
      trunk(q, r, -0.86 * size.x, foot - 0.5, size.y * 1.2, 0.62 * unit, bark);
      trunk(q, r, -0.52 * size.x, foot - 0.1, size.y * 1.2, 0.3 * unit, bark);
      trunk(q, r, 0.9 * size.x, foot - 0.3, size.y * 1.2, 0.5 * unit, bark);
    });
    d.quads('near', [0.03, 0.09, 0.08, 0.3], (q, r) => {
      foliage(
        q,
        r,
        Math.round(420 * d.rich),
        () => {
          const x = r() * 2 - 1;
          const hang = 0.3 + 0.5 * Math.abs(x + 0.1) ** 1.6 + 0.12 * Math.sin(x * 9);
          return [x * size.x * 1.05, size.y * (1.06 - hang * r() * r() * 0.95)];
        },
        [0.16 * unit, 0.36 * unit],
        c(0.01, 0.05, 0.05),
        c(0.2, 0.42, 0.18),
        [0.6, 0.8],
      );
    });
    d.quads('near', [0.03, 0.08, 0.06, 0.15], (q, r) => {
      const band = { near: -size.y * 1.02, far: d.land.flowers.far };
      for (let i = 0; i < 26; i++) {
        const x = (r() * 2 - 1) * size.x;
        const y = band.far + (band.near - band.far) * (i / 26);
        const s = (0.35 + 0.5 * (i / 26)) * unit;
        const tone = mixed(c(0.03, 0.15, 0.1), c(0.12, 0.34, 0.18), r());
        for (let k = 0; k < 5; k++) {
          q.cell = 18;
          q.tint(tone, lighter(tone, 0.1), lighter(tone, 0.25));
          q.stamp(x, y, s * 0.8, s, (k - 2) * 0.55 + (r() - 0.5) * 0.3, 1, -1, 1, 0.9);
        }
      }
      meadow(
        q,
        r,
        Math.round(120 * d.rich),
        size,
        band,
        0.36 * unit,
        c(0.1, 0.24, 0.13),
        c(0.03, 0.12, 0.08),
      );
    });
    corners(
      d,
      c(0.012, 0.045, 0.04),
      [16, 17, 18],
      [0.8, 1.6],
      [
        [-1.02, 0.95, 0.2, 0.2],
        [1.02, 1, 0.24, 0.16],
        [-1.02, -1.05, 0.2, 0.14],
        [1.02, -1.05, 0.22, 0.16],
      ],
    );
  },
};

const garden: Place = {
  id: 'garden',
  name: { en: 'Flower garden', ta: 'பூந்தோட்டம்' },
  land: { flowers: [-1.03, -0.45], trees: [-0.72, -0.4] },
  flowerKind: 'flower',
  flower: {
    ...standing,
    heads: [8, 9, 11, 12, 13, 8],
    green: c(0.42, 0.74, 0.34),
    greenDark: c(0.09, 0.27, 0.16),
    glow: 0.18,
  },
  trees: [
    cherry(c(1, 0.78, 0.86), c(0.86, 0.3, 0.55)),
    cherry(c(1, 0.92, 0.82), c(0.9, 0.52, 0.4)),
    cherry(c(0.9, 0.82, 1), c(0.55, 0.36, 0.85)),
  ],
  colours: flowerColours,
  stream: c(0.35, 0.72, 0.95),
  sun: [-0.55, 0.6, 0.9],
  fog: c(0.42, 0.26, 0.34),
  lamp: c(1, 0.78, 0.5),
  glowfly: c(1, 0.86, 0.42),
  flyers: 'butterfly',
  home: { butterfly: 3 },
  koi: false,
  rains: false,
  sky: `vec2 n = p / size; float k = min(size.x, size.y * 1.4) / 6.;
    float h = (p.y - land.y) / (size.y - land.y);
    vec2 sun = vec2(-.44 * size.x, land.y + .95 * k); float r = length((p - sun) / k);
    vec3 c = mix(vec3(.50, .26, .24), vec3(.17, .13, .29), smoothstep(-.05, .52, h));
    c = mix(c, vec3(.050, .060, .165), smoothstep(.35, 1.05, h));
    c += vec3(.62, .30, .12) * exp(-r * .42) * .85;
    c += vec3(1., .74, .40) * exp(-r * r * .9) * .75;
    float cl = cloud(vec2(p.x * .045, p.y * .20) + .1); float hi = cloud(vec2(p.x * .045 + .012, p.y * .20 + .022) + .1);
    float veil = smoothstep(.46, .80, cl) * smoothstep(.02, .30, h) * (1. - .6 * smoothstep(.6, 1., h));
    c = mix(c, mix(vec3(.46, .20, .31), vec3(1., .62, .46), clamp((cl - hi) * 7. + .45, 0., 1.)) * (.50 + .55 * exp(-r * .16)), veil * .62);
    float h1 = land.y + 1.05 * k + ridge(p.x / k, .15, .5) * .62 * k; float a1 = 1. - smoothstep(-.02, .035, p.y - h1);
    c = mix(c, mix(vec3(.40, .23, .29), vec3(.62, .36, .30), exp(-r * .4)), a1 * .92);
    float h2 = land.y + .55 * k + ridge(p.x / k, .62, .8) * .52 * k; float a2 = 1. - smoothstep(-.02, .03, p.y - h2);
    c = mix(c, mix(vec3(.21, .17, .21), vec3(.46, .30, .22), exp(-r * .5)) * (.8 + .4 * cloud(p * .3)), a2 * .95);
    return c;`,
  ground: `float edge = land.y + (noise(vec2(p.x * .03, .55)).r - .5) * .7;
    float a = 1. - smoothstep(-.03, .05, p.y - edge);
    float u = clamp((edge - p.y) / (land.y + size.y), 0., 1.);
    float m = cloud(p * vec2(.12, .5));
    vec3 c = mix(vec3(.30, .26, .13), vec3(.075, .155, .075), smoothstep(0., .28, u));
    c = mix(c, vec3(.012, .045, .035), smoothstep(.2, 1., u)); c *= .55 + .95 * m;
    c += vec3(.42, .24, .10) * glow(p, vec2(-.42 * size.x, land.y - .1), 4.) * (.4 + m) * .5;
    return vec4(c * a, a);`,
  air: `vec2 sun = vec2(-.44 * size.x, land.y + size.y * .22);
    vec3 c = farAt(uv);
    float m = mist(p, land.y + .55, .75, .0028, .4);
    c = mix(c, vec3(.62, .36, .30), m * .45);
    vec4 n = nearAt(uv); c = n.rgb + c * (1. - n.a);
    float low = mist(p, land.y - .15, .65, -.0036, .1);
    c = mix(c, vec3(.52, .32, .26), low * .30);
    c += vec3(.55, .28, .12) * exp(-length(p - sun) / size.x * 1.9) * .20;
    float v = length(p / size * vec2(.62, .7)); return c * (1. - .40 * smoothstep(.45, 1.15, v));`,
  dress(d) {
    const { size, unit } = d;
    const foot = d.land.trees.far;
    const pink = cherry(c(0.95, 0.66, 0.72), c(0.55, 0.22, 0.38));
    d.quads('far', [0.42, 0.25, 0.28, 0.55], (q, r) => {
      foliage(
        q,
        r,
        Math.round(520 * d.rich),
        () => {
          const x = r() * 2 - 1;
          const tall = 0.35 + 0.35 * Math.abs(Math.sin(x * 7.3) * Math.sin(x * 3.1 + 1));
          return [x * size.x * 1.05, foot - 0.2 + tall * unit * 1.7 * Math.sqrt(r())];
        },
        [0.07 * unit, 0.16 * unit],
        c(0.12, 0.13, 0.14),
        c(0.5, 0.4, 0.24),
        [-0.55, 0.6],
      );
      for (let i = 0; i < 6; i++)
        growTree(q, i % 2 ? pink : forestTree, {
          x: (((i + 0.5) / 6) * 2 - 1) * size.x + (r() - 0.5) * 1.6,
          y: foot - 0.05,
          height: (1.3 + r() * 1) * unit,
          seed: 60 + i,
          birth: 0,
          time: 0,
          sun: [-0.55, 0.6],
          rich: 0.45 * d.rich,
        });
    });
    d.haze('far', c(0.6, 0.34, 0.28), foot + 0.1, 0.9 * unit, 0.4);
    d.quads('near', [0.2, 0.14, 0.15, 0.32], (q, r) => {
      for (const [x, h, seed] of [
        [-0.95, 4.6, 71],
        [0.93, 5.4, 72],
      ] as const)
        growTree(q, x < 0 ? cherry(c(1, 0.7, 0.62), c(0.5, 0.16, 0.3)) : pink, {
          x: x * size.x,
          y: foot - 0.55,
          height: h * unit,
          seed,
          birth: 0,
          time: 0,
          sun: [-0.55, 0.6],
          rich: 1.4 * d.rich,
        });
      void r;
    });
    d.quads('near', [0.1, 0.09, 0.09, 0.12], (q, r) => {
      const band = { near: -size.y * 1.02, far: d.land.flowers.far };
      const half = (band.near + band.far) / 2;
      meadow(
        q,
        r,
        Math.round(260 * d.rich),
        size,
        { near: half, far: band.far },
        0.26 * unit,
        c(0.34, 0.34, 0.15),
        c(0.13, 0.3, 0.12),
      );
      wildflowers(
        q,
        r,
        Math.round(240 * d.rich),
        size,
        { near: half, far: band.far - 0.1 },
        0.4 * unit,
        flowerColours,
        0.36,
      );
      meadow(
        q,
        r,
        Math.round(170 * d.rich),
        size,
        { near: band.near, far: half },
        0.52 * unit,
        c(0.12, 0.28, 0.12),
        c(0.02, 0.09, 0.06),
      );
      wildflowers(
        q,
        r,
        Math.round(70 * d.rich),
        size,
        { near: band.near, far: half },
        0.55 * unit,
        flowerColours,
        0.5,
      );
    });
    corners(
      d,
      c(0.05, 0.05, 0.045),
      [16, 17, 19],
      [0.7, 1.4],
      [
        [-1.03, -1.05, 0.2, 0.16],
        [1.03, -1.05, 0.24, 0.18],
        [1.03, 1.03, 0.2, 0.14],
      ],
    );
  },
};

const pond: Place = {
  id: 'pond',
  name: { en: 'Koi pond', ta: 'வண்ண மீன் குளம்' },
  land: { flowers: [-0.98, 0.08], trees: [0.2, 0.25], water: [-1.1, 0.2] },
  flowerKind: 'lily',
  flower: { heads: [10], green: c(0.3, 0.62, 0.36), greenDark: c(0.03, 0.2, 0.19), glow: 0.5 },
  trees: [maple, cherry(c(1, 0.8, 0.88), c(0.75, 0.28, 0.5))],
  colours: [c(1, 0.46, 0.68), c(1, 0.72, 0.8), c(0.82, 0.62, 1), c(1, 0.68, 0.42)],
  stream: c(0.4, 0.8, 1),
  sun: [0.5, 0.75, 0.5],
  fog: c(0.12, 0.2, 0.28),
  lamp: c(1, 0.8, 0.5),
  glowfly: c(1, 0.85, 0.42),
  flyers: 'butterfly',
  home: { koi: 4, firefly: 5 },
  koi: true,
  rains: false,
  sky: `vec2 n = p / size; float k = min(size.x, size.y * 1.4) / 6.; float wt = land.y;
    float h = (p.y - wt) / (size.y - wt); vec2 moon = vec2(.36 * size.x, wt + (size.y - wt) * .70);
    vec3 c = mix(vec3(.13, .23, .30), vec3(.030, .050, .115), smoothstep(0., 1.05, h));
    float r = length(p - moon) / k; float disc = 1. - smoothstep(.62, .66, r);
    c += vec3(.36, .46, .52) * exp(-r * .62) * .75; c += vec3(.30, .30, .34) * exp(-r * r * .35) * .6;
    c = mix(c, vec3(1.18, 1.12, .96) * (.84 + .22 * cloud(p * .55 + .2)), disc);
    float cl = cloud(vec2(p.x * .05, p.y * .24) + .43); float veil = smoothstep(.45, .85, cl);
    c = mix(c, vec3(.20, .28, .36) + vec3(.35, .36, .34) * exp(-r * .9), veil * .55);
    float h1 = wt + .95 * k + ridge(p.x / k, .37, .7) * .75 * k; float a1 = 1. - smoothstep(-.02, .05, p.y - h1);
    c = mix(c, mix(vec3(.115, .195, .255), vec3(.20, .29, .34), exp(-abs(p.x - moon.x) / k * .4)), a1 * .85);
    float h2 = wt + .50 * k + ridge(p.x / k, .81, .9) * .5 * k; float a2 = 1. - smoothstep(-.02, .04, p.y - h2);
    c = mix(c, vec3(.060, .115, .150), a2 * .9);
    return c;`,
  ground: `float edge = land.y + .10 + (noise(vec2(p.x * .05, .2)).r - .5) * .22; float low = land.y - .06 + (noise(vec2(p.x * .20, .9)).g - .5) * .12;
    float a = (1. - smoothstep(-.03, .05, p.y - edge)) * smoothstep(-.03, .02, p.y - low);
    vec3 c = vec3(.045, .080, .075) * (.5 + cloud(p * vec2(.4, 1.1)));
    return vec4(c * a, a);`,
  air: `float wt = land.y; vec3 c;
    if (p.y > wt - .02) {
      c = farAt(uv);
      c = mix(c, vec3(.24, .33, .38), mist(p, wt + .6, .7, .0032, .3) * .5);
      vec4 n = nearAt(uv); c = n.rgb + c * (1. - n.a);
      c = mix(c, vec3(.22, .31, .35), mist(p, wt + .12, .38, -.004, .8) * .45);
    } else {
      // Seen flat: far ripples are small and close together.
      float d = (wt - p.y) / (wt + size.y); float z = 1. / (.10 + d);
      vec2 q = vec2(p.x * z * .055, z * .62);
      vec4 a = noise(q + vec2(now * .010, now * .016)); vec4 b = noise(q * 2.1 + vec2(-now * .014, now * .021) + a.rg * .1);
      float wave = (a.r + b.g - 1.) * (.25 + d);
      vec2 mirror = vec2(uv.x + wave * .020 * calm, (wt + (wt - p.y) * .82) / size.y * .5 + .5 + wave * .050);
      vec3 r = farAt(mirror); vec4 n = nearAt(mirror); r = n.rgb + r * (1. - n.a);
      float net = pow(noise(q * .85 + a.rg * .12).b, 1.3) * noise(q * .7 - b.rg * .10 + .4).b;
      vec3 deep = mix(vec3(.022, .080, .100), vec3(.008, .042, .058), d) * (.7 + .6 * a.g);
      deep += vec3(.05, .22, .22) * net * (.35 + d) * 1.1;
      float shine = mix(.78, .24, smoothstep(0., .9, d));
      c = mix(deep, r, shine);
      c += vec3(.75, .80, .80) * smoothstep(.80, 1.12, b.r * .6 + a.g * .62) * .16 * exp(-abs(p.x - .36 * size.x) / size.x * 2.6);
      c = mix(c, vec3(.20, .30, .34), mist(p, wt - .1, .45, .005, .5) * .35);
    }
    float v = length(p / size * vec2(.62, .7)); return c * (1. - .40 * smoothstep(.45, 1.15, v));`,
  dress(d) {
    const { size, unit } = d;
    const foot = d.land.trees.near;
    d.quads('far', [0.09, 0.16, 0.2, 0.7], (q, r) => {
      foliage(
        q,
        r,
        Math.round(420 * d.rich),
        () => {
          const x = r() * 2 - 1;
          const tall = 0.35 + 0.6 * Math.abs(Math.sin(x * 5.3 + 1) * Math.sin(x * 2.3));
          return [x * size.x * 1.05, foot - 0.1 + tall * unit * 1.5 * Math.sqrt(r())];
        },
        [0.07 * unit, 0.17 * unit],
        c(0.03, 0.08, 0.1),
        c(0.16, 0.3, 0.26),
        [0.5, 0.75],
      );
    });
    d.haze('far', c(0.22, 0.32, 0.37), foot + 0.3, 0.8 * unit, 0.42);
    d.quads('near', [0.07, 0.11, 0.15, 0.3], (q, r) => {
      for (const [x, h, seed] of [
        [-0.84, 3.1, 81],
        [0.9, 2.5, 84],
        [-0.5, 1.6, 83],
      ] as const)
        growTree(q, seed === 83 ? forestTree : maple, {
          x: x * size.x,
          y: foot,
          height: h * unit,
          seed,
          birth: 0,
          time: 0,
          sun: [0.5, 0.75],
          rich: 1.2 * d.rich,
        });
      foliage(
        q,
        r,
        Math.round(260 * d.rich),
        () => {
          const x = r() * 2 - 1;
          return [
            x * size.x * 1.05,
            foot - 0.02 + (0.12 + 0.2 * Math.abs(Math.sin(x * 9))) * unit * r(),
          ];
        },
        [0.05 * unit, 0.13 * unit],
        c(0.02, 0.06, 0.06),
        c(0.14, 0.3, 0.2),
        [0.5, 0.75],
        [16, 17, 19],
      );
      // Stones along the water.
      for (let i = 0; i < 26; i++) {
        q.cell = 42;
        const tone = mixed(c(0.2, 0.24, 0.26), c(0.34, 0.38, 0.38), r());
        q.tint(darker(tone, 0.3), tone, lighter(tone, 0.2));
        const s = (0.07 + 0.15 * r() * r()) * unit;
        q.stamp((r() * 2 - 1) * size.x, foot - 0.04 + r() * 0.08, s * 1.4, s, (r() - 0.5) * 0.6);
      }
    });
    d.quads('near', [0, 0, 0, 0], (q) => {
      // Lanterns on the bank; their light lies on the water.
      for (const [x, s] of [
        [-0.63, 0.2],
        [-0.36, 0.16],
        [0.6, 0.2],
        [0.74, 0.15],
      ] as const) {
        const y = foot + 0.34 * unit;
        q.cell = 0;
        q.light = 1;
        q.gain = 0.34;
        q.tint([1, 0.5, 0.2], [1, 0.6, 0.25], [1, 0.8, 0.5]);
        q.stamp(x * size.x, y, s * 4.5 * unit, s * 4.5 * unit);
        q.light = 0;
        q.gain = 1.15;
        q.cell = 36;
        q.tint([0.95, 0.42, 0.14], [1, 0.68, 0.3], [1, 0.94, 0.7]);
        q.stamp(x * size.x, y, s * unit, s * unit);
      }
    });
    corners(
      d,
      c(0.01, 0.032, 0.036),
      [17, 17, 18, 39],
      [0.7, 1.5],
      [
        [-1.04, 1.02, 0.18, 0.2],
        [1.04, -1.06, 0.24, 0.18],
        [-1.04, -1.06, 0.18, 0.14],
      ],
    );
  },
};

const underwater: Place = {
  id: 'underwater',
  name: { en: 'Underwater world', ta: 'கடலுக்கு அடியில்' },
  land: { flowers: [-1.02, -0.62], trees: [-0.92, -0.58] },
  flowerKind: 'anemone',
  flower: { heads: [9, 10], green: c(0.3, 0.8, 0.55), greenDark: c(0.02, 0.26, 0.3), glow: 0.8 },
  trees: [
    corals(c(1, 0.42, 0.42), c(0.34, 0.05, 0.16)),
    seaGrass,
    corals(c(0.75, 0.46, 1), c(0.18, 0.08, 0.4)),
    corals(c(1, 0.66, 0.3), c(0.42, 0.13, 0.08)),
  ],
  colours: [c(1, 0.42, 0.6), c(0.45, 0.9, 1), c(1, 0.65, 0.35), c(0.75, 0.5, 1), c(0.5, 1, 0.7)],
  stream: c(0.45, 0.85, 1),
  sun: [-0.25, 0.95, 0.5],
  fog: c(0.03, 0.2, 0.32),
  lamp: c(0.6, 0.95, 1),
  glowfly: c(0.45, 1, 0.9),
  flyers: 'fish',
  home: { fish: 4, jelly: 2 },
  koi: false,
  rains: false,
  sky: `vec2 n = p / size; float k = min(size.x, size.y * 1.4) / 6.;
    vec2 sun = vec2(-.22, 1.15) * size; float r = length((p - sun) / k * vec2(.72, 1.));
    vec3 c = mix(vec3(.006, .045, .115), vec3(.020, .190, .330), smoothstep(-1., 1., n.y));
    c += vec3(.16, .52, .56) * exp(-r * .36) * .95; c += vec3(.40, .52, .46) * exp(-r * r * .10) * .5;
    c *= .82 + .36 * cloud(p * .10);
    for (int i = 0; i < 3; i++) {
      float f = float(i); float h = land.y + (1.55 - f * .55) * k + ridge(p.x / k * (1. + f * .3), .23 + f * .31, 1.5) * (.95 - f * .16) * k;
      h += (noise(vec2(p.x * .22, f * .3)).b - .3) * .5 * k;
      float a = 1. - smoothstep(-.03, .10 - f * .02, p.y - h);
      vec3 rock = mix(vec3(.030, .185, .300), vec3(.010, .075, .145), f * .5) * (.72 + .6 * cloud(p * (.2 + f * .1)));
      c = mix(c, rock, a * (.62 + .14 * f));
    }
    return c;`,
  ground: `float edge = land.y + (noise(vec2(p.x * .04, .7)).r - .5) * .8 + (noise(vec2(p.x * .15, .2)).g - .5) * .16;
    float a = 1. - smoothstep(-.04, .10, p.y - edge);
    float u = clamp((edge - p.y) / (land.y + size.y), 0., 1.);
    float m = cloud(p * vec2(.10, .55)); float fine_ = noise(p * vec2(.35, 1.6)).g;
    vec3 c = mix(vec3(.070, .250, .310), vec3(.018, .075, .120), smoothstep(0., .9, u)); c *= .60 + .55 * m + .28 * fine_;
    return vec4(c * a, a);`,
  air: `vec2 sun = vec2(-.22, 1.5) * size;
    vec4 w = noise(p * .05 + vec2(now * .010, -now * .007));
    vec3 c = farAt(uv + (w.rg - .5) * .012 * calm);
    float ray = shafts(p, sun, .1, 1.0) * exp(-length(p - sun) / size.y * .62);
    c += vec3(.22, .62, .66) * ray * .85;
    vec4 n = nearAt(uv + (w.gr - .5) * vec2(.004, .001) * calm); c = n.rgb + c * (1. - n.a);
    // Light that plays over the sand.
    float floor_ = 1. - smoothstep(land.y - .6, land.y + .5, p.y);
    vec2 q = vec2(p.x, (p.y - land.y) * 2.6) * .085;
    float net = noise(q + w.rg * .10 + vec2(now * .006, 0.)).b * noise(q * 1.13 - w.gr * .10 - vec2(0., now * .007) + .37).b;
    c += vec3(.28, .75, .72) * net * floor_ * .75 * fine;
    c = mix(c, vec3(.030, .170, .260), mist(p, land.y + .8, 1.5, .0026, .6) * .40);
    c += vec3(.12, .34, .36) * ray * .30;
    float v = length(p / size * vec2(.60, .7)); return c * (1. - .45 * smoothstep(.45, 1.15, v));`,
  dress(d) {
    const { size, unit } = d;
    const foot = d.land.trees.far;
    const reef = (q: Quads, r: () => number, many: number, tall: number, dim: number): void => {
      for (let i = 0; i < many; i++) {
        const look = underwater.trees[Math.floor(r() * 4)]!;
        const [a, b, e] = look.bark;
        // Few in the middle: that is the player's place.
        const u = ((i + 0.5) / many) * 2 - 1;
        const x = Math.sign(u) * Math.abs(u) ** 0.62;
        growTree(
          q,
          {
            ...look,
            bark: [darker(a, dim), darker(b, dim), darker(e, dim)],
            leaves: {
              ...look.leaves,
              lit: darker(look.leaves.lit, dim),
              dark: darker(look.leaves.dark, dim),
            },
            glow: undefined,
          } as TreeLook,
          {
            x: x * size.x * 1.02,
            y: foot - 0.1 - r() * 0.4,
            height: tall * (0.6 + r() * 0.8) * unit,
            seed: 90 + i * 3 + many,
            birth: 0,
            time: 0,
            sun: [-0.25, 0.95],
            rich: d.rich,
          },
        );
      }
    };
    d.quads('far', [0.03, 0.19, 0.3, 0.78], (q, r) => reef(q, r, 16, 1.7, 0.2));
    d.haze('far', c(0.04, 0.24, 0.35), foot + 0.6, 1.4 * unit, 0.42);
    d.quads('near', [0.02, 0.13, 0.21, 0.5], (q, r) => reef(q, r, 9, 2.1, 0.25));
    d.quads('near', [0.015, 0.09, 0.15, 0.4], (q, r) => {
      for (let i = 0; i < 34; i++) {
        const u = i / 34;
        const tone = mixed(c(0.14, 0.24, 0.28), c(0.24, 0.34, 0.38), r());
        const s = (0.1 + 0.34 * r() * r()) * (0.6 + 0.8 * u) * unit;
        const x = (r() * 2 - 1) * size.x;
        const y = foot - 0.2 + (-size.y - foot) * u;
        shade(q, x, y - s * 0.6, s * 1.9, 0, 0.45);
        q.cell = 42;
        q.tint(darker(tone, 0.35), tone, lighter(tone, 0.2));
        q.grow = 0.01;
        q.stamp(x, y - s * 0.1, s * 1.5, s, (r() - 0.5) * 0.7);
      }
    });
    corners(
      d,
      c(0.004, 0.035, 0.055),
      [53, 17, 18],
      [0.8, 1.7],
      [
        [-1.03, -1.02, 0.16, 0.2],
        [1.03, -1.02, 0.18, 0.22],
      ],
    );
  },
};

const rain: Place = {
  id: 'rain',
  name: { en: 'Rainy hills', ta: 'மழைச் சாரல்' },
  land: { flowers: [-1.03, -0.6], trees: [-0.8, -0.55], water: [-0.56, -0.17] },
  flowerKind: 'flower',
  flower: {
    heads: [11, 13, 8, 11, 12],
    green: c(0.46, 0.82, 0.38),
    greenDark: c(0.05, 0.28, 0.2),
    glow: 0.22,
  },
  trees: [coconut, rainTree, coconut],
  colours: [c(1, 0.45, 0.5), c(1, 0.82, 0.36), c(1, 0.6, 0.78), c(0.95, 0.95, 1), c(1, 0.6, 0.28)],
  stream: c(0.5, 0.82, 0.95),
  sun: [-0.45, 0.8, 0.45],
  fog: c(0.3, 0.42, 0.44),
  lamp: c(1, 0.88, 0.62),
  glowfly: c(1, 0.92, 0.5),
  flyers: 'butterfly',
  home: {},
  koi: false,
  rains: true,
  sky: `vec2 n = p / size; float k = min(size.x, size.y * 1.4) / 6.; float wt = land.y;
    float h = (p.y - wt) / (size.y - wt); vec2 sun = vec2(-.40 * size.x, wt + (size.y - wt) * .74); float r = length((p - sun) / k * vec2(.7, 1.));
    vec3 c = mix(vec3(.34, .44, .45), vec3(.13, .19, .235), smoothstep(0., 1., h));
    float cl = cloud(vec2(p.x * .040, p.y * .12) + .2); float up = cloud(vec2(p.x * .040 - .010, p.y * .12 + .025) + .2);
    c *= .62 + .72 * cl; c += vec3(.13, .15, .14) * clamp((cl - up) * 6., 0., 1.);
    c += vec3(.55, .48, .30) * exp(-r * .55) * (.35 + .9 * cl) * .85;
    vec2 bow = (p - vec2(.30 * size.x, wt - .6 * k)) / k; float b = length(bow) - 4.5; float at = b / .42;
    vec3 hue = clamp(vec3(smoothstep(-.1, .55, at) - .25 * smoothstep(1., 1.3, at), 1. - abs(at - .45) * 2.2, smoothstep(.55, -.15, at)), 0., 1.);
    c += hue * smoothstep(-.35, .05, at) * smoothstep(1.25, .8, at) * .15 * smoothstep(-.02, .3, h) * smoothstep(1.1, .5, h);
    for (int i = 0; i < 4; i++) {
      float f = float(i); float top = wt + (2.15 - f * .58) * k + ridge(p.x / k * (.8 + f * .22), .12 + f * .27, .9) * (1.05 - f * .2) * k;
      float a = 1. - smoothstep(-.02, .06 - f * .012, p.y - top);
      float slope = cloud(p * (.10 + f * .06) + f * .2);
      vec3 hill = mix(vec3(.27, .37, .39), vec3(.055, .135, .105), f / 3.) * (.68 + .65 * slope);
      hill = mix(hill, vec3(.36, .45, .45), clamp((top - p.y) / k * -.30 + .10 + .42 * smoothstep(top - .2 * k, top - 1.3 * k, p.y), 0., .6));
      c = mix(c, hill, a);
    }
    return c;`,
  ground: `float shore = -.545 * size.y + (noise(vec2(p.x * .03, .4)).r - .5) * .55 + (noise(vec2(p.x * .14, .1)).g - .5) * .14;
    float a = 1. - smoothstep(-.03, .06, p.y - shore);
    float u = clamp((shore - p.y) / (shore + size.y), 0., 1.); float m = cloud(p * vec2(.14, .5));
    vec3 c = mix(vec3(.115, .230, .125), vec3(.010, .050, .040), smoothstep(0., .95, u)); c *= .55 + .95 * m;
    // Water that stands in the grass.
    float wet = smoothstep(.60, .72, noise(vec2(p.x * .06, p.y * .30) + .15).g) * smoothstep(.05, .25, u);
    c = mix(c, vec3(.17, .25, .27) * (.6 + .7 * m), wet * .55);
    return vec4(c * a, a);`,
  air: `float wt = land.y; vec3 c;
    if (p.y > wt) {
      c = farAt(uv);
      c = mix(c, vec3(.40, .50, .50), mist(p, wt + 1.5, 1.0, .0032, .15) * .50);
      c = mix(c, vec3(.42, .52, .52), mist(p, wt + .25, .45, -.0040, .55) * .55);
    } else {
      float d = (wt - p.y) / (.42 * size.y); float z = 1. / (.14 + d);
      vec2 q = vec2(p.x * z * .055, z * .52);
      vec4 a = noise(q + vec2(now * .012, now * .020)); vec4 b = noise(q * 2.3 + vec2(-now * .016, now * .026));
      float wave = (a.r + b.g - 1.) * (.3 + d);
      vec3 r = farAt(vec2(uv.x + wave * .014 * calm, (wt + (wt - p.y) * 1.05) / size.y * .5 + .5 + wave * .034));
      c = mix(vec3(.06, .13, .14), r * .88, .80); c += vec3(.55, .62, .60) * smoothstep(.78, 1.1, a.g * .6 + b.r * .6) * .11;
    }
    // The far bank is lost in the rain.
    c = mix(c, vec3(.36, .45, .45), exp(-abs(p.y - wt) * 2.6) * .62);
    vec4 n = nearAt(uv); c = n.rgb + c * (1. - n.a);
    c = mix(c, vec3(.34, .44, .43), mist(p, -.52 * size.y, .5, .005, .3) * .34);
    if (fine > .3) {
      // Rain, falling in three depths.
      for (int i = 0; i < 3; i++) {
        float f = float(i); float s = 3.4 - f * .9; vec2 q = vec2(p.x + p.y * .10, p.y) * s;
        float col = floor(q.x); float fall = q.y * .20 + now * (1.15 + f * .28) + hash(vec2(col, f)) * 9.; float id = floor(fall);
        float on = step(.72, hash(vec2(col + f * 17., id))); float y = fract(fall);
        float x = abs(fract(q.x) - .5 - (hash(vec2(col, id)) - .5) * .7);
        c += vec3(.60, .72, .76) * on * (1. - smoothstep(.02, .06 + .015 * f, x)) * smoothstep(0., .5, y) * (1. - smoothstep(.55, .62, y)) * (.055 + .035 * f) * calm;
      }
    }
    float v = length(p / size * vec2(.60, .7)); return c * (1. - .42 * smoothstep(.45, 1.15, v));`,
  dress(d) {
    const { size, unit } = d;
    const shore = d.land.water!.top;
    d.quads('far', [0.17, 0.28, 0.27, 0.55], (q, r) => {
      foliage(
        q,
        r,
        Math.round(460 * d.rich),
        () => {
          const x = r() * 2 - 1;
          const tall = 0.2 + 0.4 * Math.abs(Math.sin(x * 6.1 + 2) * Math.sin(x * 2.9));
          return [x * size.x * 1.05, shore + 0.02 + tall * unit * 1.4 * Math.sqrt(r())];
        },
        [0.05 * unit, 0.13 * unit],
        c(0.03, 0.12, 0.09),
        c(0.24, 0.44, 0.22),
        [-0.45, 0.8],
      );
      for (let i = 0; i < 9; i++) {
        const u = i / 8 - 0.5;
        growTree(q, coconut, {
          x: (Math.sign(u) * Math.abs(u * 2) ** 0.7 + (r() - 0.5) * 0.1) * size.x,
          y: shore + 0.02,
          height: (1.1 + r() * 0.8) * unit,
          seed: 20 + i,
          birth: 0,
          time: 0,
          sun: [-0.45, 0.8],
          rich: 1,
        });
      }
    });
    d.haze('far', c(0.36, 0.46, 0.46), shore + 0.3, 0.6 * unit, 0.35);
    d.quads('near', [0.1, 0.17, 0.17, 0.3], (q) => {
      const foot = d.land.trees.near;
      for (const [x, h, seed] of [
        [-0.96, 6.6, 31],
        [-0.8, 5.2, 34],
        [0.97, 6, 33],
      ] as const)
        growTree(q, coconut, {
          x: x * size.x,
          y: foot,
          height: h * unit,
          seed,
          birth: 0,
          time: 0,
          sun: [-0.45, 0.8],
          rich: 1,
        });
    });
    d.quads('near', [0.08, 0.14, 0.13, 0.12], (q, r) => {
      const band = { near: -size.y * 1.02, far: d.land.flowers.far + 0.05 };
      meadow(
        q,
        r,
        Math.round(300 * d.rich),
        size,
        band,
        0.42 * unit,
        c(0.24, 0.46, 0.2),
        c(0.03, 0.16, 0.1),
      );
      wildflowers(
        q,
        r,
        Math.round(46 * d.rich),
        size,
        band,
        0.42 * unit,
        [c(1, 0.9, 0.7), c(1, 0.6, 0.6)],
        0.35,
      );
    });
    corners(
      d,
      c(0.015, 0.05, 0.04),
      [17, 18, 16],
      [0.8, 1.7],
      [
        [-1.03, -1.05, 0.2, 0.16],
        [1.03, -1.05, 0.22, 0.18],
        [1.04, 1.04, 0.2, 0.16],
      ],
    );
  },
};

const fireflies: Place = {
  id: 'fireflies',
  name: { en: 'Firefly garden', ta: 'மின்மினித் தோட்டம்' },
  land: { flowers: [-1.03, -0.52], trees: [-0.8, -0.48] },
  flowerKind: 'flower',
  flower: {
    heads: [13, 11, 10, 13],
    green: c(0.26, 0.56, 0.5),
    greenDark: c(0.03, 0.15, 0.2),
    glow: 0.85,
  },
  trees: [nightTree],
  colours: [c(0.7, 0.62, 1), c(0.5, 0.8, 1), c(1, 0.62, 0.86), c(1, 0.82, 0.5)],
  stream: c(0.4, 0.62, 1),
  sun: [0.5, 0.8, 0.4],
  fog: c(0.09, 0.1, 0.24),
  lamp: c(1, 0.84, 0.42),
  glowfly: c(1, 0.92, 0.36),
  flyers: 'butterfly',
  home: { firefly: 26 },
  koi: false,
  rains: false,
  sky: `vec2 n = p / size; float k = min(size.x, size.y * 1.4) / 6.; float h = (p.y - land.y) / (size.y - land.y);
    vec3 c = mix(vec3(.150, .165, .300), vec3(.055, .060, .175), smoothstep(-.05, .42, h)); c = mix(c, vec3(.016, .020, .075), smoothstep(.3, 1.05, h));
    c += vec3(.20, .15, .20) * exp(-abs(h) * 5.) * .8;
    vec4 a = noise(p * .045 + .2); vec4 b = noise(p * .11 + a.rg * .10);
    float way = exp(-pow(((p.y - land.y) * .62 - p.x * .42 - 1.5 * k + (a.g - .5) * 2.4 * k) / k * .62, 2.));
    c += mix(vec3(.16, .13, .34), vec3(.10, .20, .38), a.r) * way * (.35 + .85 * b.r) * .75; c += vec3(.36, .26, .30) * pow(b.g * way, 2.4) * .55;
    c *= 1. - .35 * smoothstep(.5, .75, noise(p * .16 + .4).g) * way;
    for (int i = 0; i < 3; i++) {
      float f = float(i); float s = (6.5 + 6. * f) / k; vec2 q = p * s; vec2 cell = floor(q); vec2 at = vec2(hash(cell + f * 7.), hash(cell.yx + 3.));
      float on = step(.86 - way * .22, hash(cell + 11.)); float r = length(fract(q) - .2 - at * .6);
      c += on * smoothstep(.17 - .02 * f, .0, r) * (.35 + .9 * hash(cell + 5.)) * mix(vec3(.75, .85, 1.), vec3(1., .88, .74), hash(cell + 9.)) * smoothstep(.02, .3, h) * (f < .5 ? 1.05 : .6);
    }
    for (int i = 0; i < 3; i++) {
      float f = float(i); float top = land.y + (1.25 - f * .42) * k + ridge(p.x / k * (1. + f * .3), .44 + f * .21, 1.2) * (.6 - f * .08) * k;
      float w = 1. - smoothstep(-.02, .05, p.y - top);
      c = mix(c, mix(vec3(.110, .120, .235), vec3(.035, .045, .105), f * .5) * (.8 + .4 * cloud(p * .3)), w * .92);
    }
    return c;`,
  ground: `float edge = land.y + (noise(vec2(p.x * .035, .15)).r - .5) * .6; float a = 1. - smoothstep(-.03, .06, p.y - edge);
    float u = clamp((edge - p.y) / (land.y + size.y), 0., 1.); float m = cloud(p * vec2(.13, .5));
    vec3 c = mix(vec3(.060, .085, .130), vec3(.007, .014, .032), smoothstep(0., .9, u)); c *= .55 + .95 * m;
    return vec4(c * a, a);`,
  air: `vec3 c = farAt(uv);
    c = mix(c, vec3(.16, .17, .30), mist(p, land.y + .7, .8, .0026, .35) * .48);
    vec4 n = nearAt(uv); c = n.rgb + c * (1. - n.a);
    c = mix(c, vec3(.13, .16, .27), mist(p, land.y - .3, .75, -.0036, .75) * .34);
    float v = length(p / size * vec2(.60, .7)); return c * (1. - .38 * smoothstep(.45, 1.15, v));`,
  dress(d) {
    const { size, unit } = d;
    const foot = d.land.trees.far;
    d.quads('far', [0.075, 0.085, 0.18, 0.72], (q, r) => {
      foliage(
        q,
        r,
        Math.round(500 * d.rich),
        () => {
          const x = r() * 2 - 1;
          const tall = 0.35 + 0.55 * Math.abs(Math.sin(x * 4.7 + 0.4) * Math.sin(x * 2.1 + 2));
          return [x * size.x * 1.05, foot - 0.2 + tall * unit * 1.9 * Math.sqrt(r())];
        },
        [0.07 * unit, 0.17 * unit],
        c(0.03, 0.05, 0.1),
        c(0.2, 0.26, 0.4),
        [0.5, 0.8],
      );
    });
    d.haze('far', c(0.15, 0.16, 0.29), foot + 0.3, 0.9 * unit, 0.4);
    d.quads('near', [0.05, 0.06, 0.14, 0.42], (q) => {
      const dark: TreeLook = { ...nightTree, glow: undefined, blossom: undefined } as TreeLook;
      for (const [x, h, seed] of [
        [-0.93, 5.6, 53],
        [0.95, 4.6, 52],
      ] as const)
        growTree(q, dark, {
          x: x * size.x,
          y: foot - 0.5,
          height: h * unit,
          seed,
          birth: 0,
          time: 0,
          sun: [0.5, 0.8],
          rich: 1.6 * d.rich,
        });
    });
    d.quads('near', [0.03, 0.04, 0.1, 0.2], (q, r) => {
      const band = { near: -size.y * 1.02, far: d.land.flowers.far };
      meadow(
        q,
        r,
        Math.round(330 * d.rich),
        size,
        band,
        0.62 * unit,
        c(0.17, 0.24, 0.34),
        c(0.02, 0.06, 0.09),
      );
      wildflowers(
        q,
        r,
        Math.round(60 * d.rich),
        size,
        band,
        0.6 * unit,
        [c(0.7, 0.7, 1), c(0.9, 0.7, 1)],
        0.45,
      );
    });
    corners(
      d,
      c(0.01, 0.014, 0.04),
      [17, 19, 16],
      [0.8, 1.6],
      [
        [-1.03, -1.04, 0.22, 0.18],
        [1.03, -1.04, 0.24, 0.2],
        [-1.04, 1.03, 0.16, 0.14],
      ],
    );
  },
};

export const places: readonly Place[] = [forest, garden, pond, underwater, rain, fireflies];
export const placeOf = (id: string | null): Place => places.find((p) => p.id === id) ?? places[0]!;

/** Where everything is on a screen of this shape. */
export function landOf(place: Place, size: Size): Land {
  const band = ([near, far]: readonly [number, number]): Band => ({
    near: near * size.y,
    far: far * size.y,
  });
  const { water } = place.land;
  return {
    flowers: band(place.land.flowers),
    trees: band(place.land.trees),
    ...(water ? { water: { bottom: water[0] * size.y, top: water[1] * size.y } } : {}),
  };
}
/** Tall screens show more: everything on them is a little larger. */
export const unitOf = (size: Size): number => Math.max(1, Math.min(1.7, Math.sqrt(size.y / 4.5)));
/** How large something at this depth is: 0 near, 1 far. */
export const scaleAt = (z: number): number => 1.12 - 0.52 * z;
