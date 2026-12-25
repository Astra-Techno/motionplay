/**
 * The night stadium round the pitch: sky, grass, stands full of people, boards and floodlights.
 * Everything is built from coloured points, so there is no picture to load and the whole place
 * costs the TV about ten drawing calls. Only the crowd moves, and only after a four or a six.
 */
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Stage } from '@mp/game-kit';
import { boardFont, whenBoardFontReady } from './font';
import { rope } from './flight';
import { rgb, Sculpt, type P3 } from './sculpt';

const up: P3 = [0, 1, 0];
/** From the right-hand side of the field round behind the bowler to the left-hand side. */
const from = -0.12,
  to = Math.PI + 0.12;
/** A place `off` outside the rope, at angle `a` (0 right, half way straight ahead). */
const round = (a: number, off: number, y: number): P3 => [
  Math.cos(a) * (rope.across + off),
  y,
  rope.z + Math.sin(a) * (rope.along + off),
];
const shade = (c: P3, k: number): P3 => [c[0] * k, c[1] * k, c[2] * k];

/** The same crowd and the same grass every time. */
function dice(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A figure bent over with the hands on the knees, waiting for the ball. */
function fielder(s: Sculpt, x: number, z: number) {
  const size = 1.3;
  const d = Math.hypot(x, z);
  const [fx, fz] = [-x / d, -z / d]; // he looks at the batter
  const at = (r: number, y: number, f: number): P3 => [
    x + (fz * r + fx * f) * size,
    y * size,
    z + (-fx * r + fz * f) * size,
  ];
  const [red, white, skin, capRed] = ['#f2363a', '#f1f4fb', '#8d5a30', '#c8262b'];
  for (const r of [-1, 1]) {
    s.stick(at(r * 0.12, 0.72, -0.08), at(r * 0.24, 0.4, 0.1), 0.15, 0.12, white, 7);
    s.stick(at(r * 0.24, 0.4, 0.1), at(r * 0.25, 0.04, 0), 0.12, 0.1, white, 7);
    s.egg(at(r * 0.25, 0.05, 0.05), [0.12, 0.08, 0.14], '#ffffff', { around: 8 });
    s.stick(at(r * 0.2, 1.1, 0.12), at(r * 0.33, 0.78, 0.16), 0.11, 0.08, red, 7);
    s.stick(at(r * 0.33, 0.78, 0.16), at(r * 0.22, 0.45, 0.24), 0.07, 0.06, skin, 6);
  }
  s.stick(at(0, 0.66, -0.1), at(0, 1.16, 0.14), 0.22, 0.27, red, 10);
  s.egg(at(0, 1.14, 0.13), [0.29, 0.12, 0.29], red, { around: 10 });
  s.egg(at(0, 1.4, 0.24), [0.21, 0.23, 0.21], skin, { around: 12 });
  s.egg(at(0, 1.48, 0.23), [0.23, 0.18, 0.23], capRed, { around: 12 });
  s.egg(at(0, 1.46, 0.42), [0.14, 0.03, 0.14], capRed, { around: 8 });
}

export function stadium(stage: Stage) {
  const { scene, reducedMotion } = stage;
  const made: { dispose(): void }[] = [];
  const random = dice(11);

  const painted = new StandardMaterial('cr painted', scene);
  painted.disableLighting = true;
  painted.backFaceCulling = false;
  painted.emissiveColor.setAll(1);
  painted.specularColor.setAll(0);
  made.push(painted);
  function mesh(name: string, s: Sculpt, material: StandardMaterial = painted, still = true) {
    const m = new Mesh('cr ' + name, scene);
    const data = new VertexData();
    Object.assign(data, {
      positions: s.positions,
      normals: s.normals,
      colors: s.colors,
      indices: s.indices,
    });
    data.applyToMesh(m);
    m.material = material;
    m.isPickable = false;
    if (still) m.freezeWorldMatrix();
    return m;
  }

  // ---- Sky: lighter over the stands, dark blue above.
  const sky = new Sculpt();
  {
    const rows: readonly (readonly [y: number, colour: string])[] = [
      [-2, '#3472c8'],
      [9, '#2f6cc2'],
      [24, '#1d4a94'],
      [48, '#12305f'],
      [95, '#0a1628'],
    ];
    const around = 24;
    for (const [y, colour] of rows)
      for (let i = 0; i <= around; i++) {
        const a = -0.6 + (i / around) * (Math.PI + 1.2);
        sky.point([Math.cos(a) * 115, y, 8 + Math.sin(a) * 105], up, rgb(colour));
      }
    for (let r = 0; r < rows.length - 1; r++)
      for (let i = 0; i < around; i++) {
        const k = r * (around + 1) + i;
        sky.indices.push(k, k + 1, k + around + 2, k, k + around + 2, k + around + 1);
      }
  }
  mesh('sky', sky);

  // ---- Grass in mown bands, and the strip of dry clay with its worn patches.
  const field = new Sculpt();
  {
    const bands = ['#2fa03e', '#258535'].map(rgb);
    const deep = 3.6,
      wide = 4;
    for (let r = 0; r < 20; r++)
      for (let i = 0; i < 32; i++) {
        const x = -64 + i * wide,
          z = -11 + r * deep;
        const c = shade(bands[r % 2]!, 0.98 + 0.04 * random());
        field.quad(
          [
            [x, 0, z],
            [x + wide, 0, z],
            [x + wide, 0, z + deep],
            [x, 0, z + deep],
          ],
          up,
          c,
        );
      }
    // The strip: patches of two clays that run into each other.
    const light = rgb('#d6b277'),
      dark = rgb('#b48a54');
    const [nx, nz] = [14, 76];
    const [x0, z0, w, d] = [-1.8, -3.2, 3.6, 17.6];
    const rough = Array.from({ length: 24 * 8 }, random);
    const patch = (u: number, v: number) => {
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [fu, fv] = [u - i, v - j].map((t) => t * t * (3 - 2 * t)) as [number, number];
      const at = (p: number, q: number) => rough[(q % 24) * 8 + (p % 8)]!;
      const a = at(i, j) * (1 - fu) + at(i + 1, j) * fu;
      const b = at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu;
      return a * (1 - fv) + b * fv;
    };
    const first = field.points;
    for (let r = 0; r <= nz; r++)
      for (let i = 0; i <= nx; i++) {
        const [u, v] = [i / nx, r / nz];
        const n = 0.62 * patch(u * 3.2, v * 15) + 0.38 * patch(u * 7 + 0.4, v * 22 + 0.7);
        const t = Math.min(1, Math.max(0, (n - 0.25) * 2));
        field.point([x0 + u * w, 0.006, z0 + v * d], up, [
          dark[0] + (light[0] - dark[0]) * t,
          dark[1] + (light[1] - dark[1]) * t,
          dark[2] + (light[2] - dark[2]) * t,
        ]);
      }
    for (let r = 0; r < nz; r++)
      for (let i = 0; i < nx; i++) {
        const k = first + r * (nx + 1) + i;
        field.indices.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1);
      }
    // Creases at both ends.
    const line = (x: number, z: number, lx: number, lz: number) =>
      field.quad(
        [
          [x - lx / 2, 0.012, z - lz / 2],
          [x + lx / 2, 0.012, z - lz / 2],
          [x + lx / 2, 0.012, z + lz / 2],
          [x - lx / 2, 0.012, z + lz / 2],
        ],
        up,
        [1, 1, 1],
      );
    for (const [z, k] of [
      [0.62, -1],
      [11.7, 1],
    ] as const) {
      line(0, z, 3.7, 0.09);
      line(0, z + k * 1.5, 2.7, 0.07);
      for (const x of [-1.35, 1.35]) line(x, z + k * 1.35, 0.075, 2.7);
    }
  }

  // ---- The rope, and the boards behind it.
  const edge = new Sculpt();
  const ring = (
    s: Sculpt,
    steps: number,
    near: readonly [off: number, y: number],
    far: readonly [off: number, y: number],
    colour: (i: number) => P3 | readonly [P3, P3, P3, P3],
  ) => {
    for (let i = 0; i < steps; i++) {
      const [a, b] = [i, i + 1].map((k) => from + ((to - from) * k) / steps) as [number, number];
      s.quad(
        [round(a, ...near), round(b, ...near), round(b, ...far), round(a, ...far)],
        up,
        colour(i),
      );
    }
  };
  ring(edge, 72, [-0.25, 0.02], [0.35, 0.42], () => [1, 1, 1]);
  const navy = rgb('#0d2a52');
  const boardColours = [navy, rgb('#00b863'), navy, rgb('#e8b400')];
  const boards = 28;
  ring(edge, boards, [3, 0.1], [3, 1.75], (i) => boardColours[i % 4]!);
  mesh('field', field);
  mesh('edge', edge);

  // Our own name on every dark board: one small picture painted here.
  const picture = new DynamicTexture('cr board', { width: 512, height: 96 }, scene, true);
  const paint = () => {
    const c = picture.getContext() as unknown as CanvasRenderingContext2D;
    c.fillStyle = '#0d2a52';
    c.fillRect(0, 0, 512, 96);
    c.fillStyle = '#ffffff';
    c.font = `62px ${boardFont}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('MOTIONPLAY', 256, 52, 480);
    picture.update();
  };
  paint();
  whenBoardFontReady(paint);
  const printed = new StandardMaterial('cr board', scene);
  // Unlit: the picture times this white is the picture as painted.
  printed.diffuseTexture = picture;
  printed.emissiveColor.setAll(1);
  printed.disableLighting = true;
  printed.backFaceCulling = false;
  printed.specularColor.setAll(0);
  made.push(printed, picture);
  {
    const s = new Sculpt();
    const uvs: number[] = [];
    for (let i = 0; i < boards; i += 2) {
      const [a, b] = [i + 0.08, i + 0.92].map((k) => from + ((to - from) * k) / boards) as [
        number,
        number,
      ];
      s.quad(
        [round(b, 2.95, 0.3), round(a, 2.95, 0.3), round(a, 2.95, 1.55), round(b, 2.95, 1.55)],
        up,
        [1, 1, 1],
      );
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    }
    const names = mesh('names', s, printed);
    names.setVerticesData('uv', uvs);
  }

  // ---- The stand: steps going up, a rail with a green light, and the people.
  const low = stage.isLowDetail();
  const stand = new Sculpt();
  const rows = 11;
  const row = (r: number) => ({ off: 5.5 + r * 0.95, y: 1.5 + r * 0.66 });
  for (let r = 0; r < rows; r++) {
    const { off, y } = row(r);
    ring(stand, 28, [off - 0.55, y - 0.75], [off - 0.55, y + 0.12], () => rgb('#101d34'));
  }
  const top = row(rows);
  ring(stand, 40, [top.off, top.y - 0.6], [top.off, top.y + 0.95], () => rgb('#14356b'));
  ring(stand, 40, [top.off - 0.05, top.y + 0.95], [top.off - 0.05, top.y + 1.14], () =>
    rgb('#19e6a0'),
  );
  mesh('stand', stand);

  const shirts = [
    '#ffd600',
    '#ffd600',
    '#00c767',
    '#f4f6ff',
    '#2f6fe0',
    '#ff5449',
    '#ff8f2a',
    '#2148a0',
  ].map(rgb);
  const skins = ['#8d5524', '#a86b3c', '#c68642', '#6b3e1e'].map(rgb);
  /** Two halves of the crowd, and the arms that only go up for a four or a six. */
  const people = [new Sculpt(), new Sculpt()];
  const arms = [new Sculpt(), new Sculpt()];
  // Flat cut-outs that face the pitch, darker at the bottom: from here they look round.
  const cutout = (
    s: Sculpt,
    [x, y, z]: P3,
    [ax, az]: readonly [number, number],
    rx: number,
    ry: number,
    c: P3,
    sides: number,
  ) => {
    const first = s.points;
    for (let i = 0; i < sides; i++) {
      const t = (i / sides) * Math.PI * 2 + 0.3;
      const [h, v] = [Math.cos(t) * rx, Math.sin(t) * ry];
      s.point([x + ax * h, y + v, z + az * h], up, shade(c, 0.84 + 0.22 * Math.sin(t)));
      if (i > 1) s.indices.push(first, first + i - 1, first + i);
    }
  };
  for (let r = 0; r < rows; r++) {
    const { off, y } = row(r);
    const seats = Math.round((low ? 0.95 : 1.35) * 230 * (1 + off / 50));
    for (let i = 0; i < seats; i++) {
      if (random() < 0.1) continue;
      const a = from + ((to - from) * (i + 0.5 * (r % 2) + 0.25 * random())) / seats;
      const [x, , z] = round(a, off, 0);
      const k = (low ? 1.15 : 1) * (0.9 + 0.25 * random());
      // Along the row, as seen from the pitch.
      const side = [-Math.sin(a), Math.cos(a)] as const;
      const half = random() < 0.5 ? 0 : 1;
      const s = people[half]!;
      const skin = skins[Math.floor(random() * 4)]!;
      cutout(
        s,
        [x, y + 0.52 * k, z],
        side,
        0.3 * k,
        0.45 * k,
        shirts[Math.floor(random() * 8)]!,
        8,
      );
      cutout(s, [x, y + 1.14 * k, z], side, 0.2 * k, 0.22 * k, skin, 6);
      const mood = random();
      if (mood > 0.75) continue;
      const lifted = mood < 0.28 ? s : arms[half]!;
      for (const h of [-1, 1]) {
        const at = (along: number, y2: number): P3 => [
          x + side[0] * along * h * k,
          y + y2 * k,
          z + side[1] * along * h * k,
        ];
        lifted.quad([at(0.2, 0.86), at(0.3, 0.8), at(0.46, 1.52), at(0.35, 1.55)], up, skin);
      }
    }
  }
  const crowd = people.map((s, i) => mesh('crowd ' + i, s, painted, false));
  const cheering = arms.map((s, i) => {
    const m = mesh('cheer ' + i, s, painted, false);
    m.parent = crowd[i]!;
    m.isVisible = false;
    return m;
  });

  // ---- Floodlights: masts, lamps, and a soft shine that does not change.
  const masts = new Sculpt(),
    shine = new Sculpt();
  for (const [x, z] of [
    [-9.4, 78],
    [24, 78],
    [-60, 58],
    [62, 58],
  ] as const) {
    const d = Math.hypot(x, z);
    const [rx, rz] = [z / d, -x / d];
    const at = (h: number, v: number, f = 0): P3 => [
      x + rx * h - (x / d) * f,
      21 + v,
      z + rz * h - (z / d) * f,
    ];
    const box = (h: number, v: number, f: number, c: P3) =>
      masts.quad([at(-h, -v, f), at(h, -v, f), at(h, v, f), at(-h, v, f)], up, c);
    masts.quad([at(-0.42, -21), at(0.42, -21), at(0.3, -2), at(-0.3, -2)], up, [
      rgb('#4d6690'),
      rgb('#6c83a8'),
      rgb('#8296b8'),
      rgb('#5d7298'),
    ]);
    box(3.6, 2.3, 0.1, rgb('#a9bcd8'));
    box(3.4, 2.1, 0.2, rgb('#dfeaff'));
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 4; j++)
        cutout(
          masts,
          at((i - 2.5) * 1.1, (j - 1.5) * 1.02, 0.35),
          [rx, rz],
          0.46,
          0.46,
          [1.25, 1.25, 1.15],
          8,
        );
    for (const [size, strength] of [
      [6.5, 0.6],
      [15, 0.3],
    ] as const) {
      const mid = shine.point(at(0, 0, 0.5), up, [0.8, 0.9, 1], strength);
      const sides = 28;
      for (const [k, share] of [
        [0.45, 0.42],
        [1, 0],
      ] as const)
        for (let i = 0; i < sides; i++) {
          const t = (i / sides) * Math.PI * 2;
          shine.point(
            at(Math.cos(t) * size * k * 1.15, Math.sin(t) * size * k, 0.5),
            up,
            [0.8, 0.9, 1],
            strength * share,
          );
        }
      for (let i = 0; i < sides; i++) {
        const [a, b] = [mid + 1 + i, mid + 1 + ((i + 1) % sides)];
        shine.indices.push(mid, a, b, a, a + sides, b + sides, a, b + sides, b);
      }
    }
  }
  mesh('masts', masts);
  const soft = painted.clone('cr shine');
  soft.disableDepthWrite = true;
  made.push(soft);
  mesh('shine', shine, soft).hasVertexAlpha = true;

  // ---- Fielders, in the field's light like the two players.
  const team = new Sculpt(),
    shadows = new Sculpt();
  for (const [x, z] of [
    [-17, 27],
    [15, 31],
    [28, 17],
    [-29, 13],
  ] as const) {
    fielder(team, x, z);
    cutoutFlat(shadows, x, z, 0.95);
  }
  const lit = new StandardMaterial('cr fielders', scene);
  lit.diffuseColor = Color3.White();
  lit.emissiveColor.setAll(0.14);
  lit.specularColor.setAll(0.05);
  made.push(lit);
  mesh('fielders', team, lit);
  mesh('fielder shadows', shadows);

  let hop = 0;
  return {
    painted,
    /** `age`: seconds since a four or a six; anything over 3 is a quiet crowd. */
    draw(age: number) {
      const loud = age >= 0 && age < 3;
      for (const m of cheering) m.isVisible = loud;
      const want = loud && !reducedMotion ? Math.min(1, age * 5, (3 - age) * 2) : 0;
      if (want === 0 && hop === 0) return;
      hop = want;
      crowd.forEach((m, i) => {
        m.position.y = 0.3 * hop * Math.abs(Math.sin(age * 5.5 + i * 1.57));
      });
    },
    mesh,
    dispose() {
      for (const m of made) m.dispose();
    },
  };
}

/** A dark patch on the grass under somebody. */
function cutoutFlat(s: Sculpt, x: number, z: number, r: number) {
  const mid = s.point([x, 0.02, z], up, rgb('#1a6128'));
  const sides = 14;
  for (let i = 0; i < sides; i++) {
    const t = (i / sides) * Math.PI * 2;
    s.point([x + Math.cos(t) * r, 0.02, z + Math.sin(t) * r * 0.7], up, rgb('#1f7230'));
    s.indices.push(mid, mid + 1 + i, mid + 1 + ((i + 1) % sides));
  }
}
