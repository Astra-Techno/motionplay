/**
 * The night stadium round the pitch: sky, grass, two stands full of people, boards, a big screen
 * and floodlights. The people, the grass and the clay are pictures painted once when the game
 * opens (`paint.ts`), so there is nothing to download and the whole place costs the TV about
 * twenty drawing calls and few triangles. After a four or a six the crowd puts its arms up and the
 * umpire gives his sign; nothing jumps, because a jumping crowd looks like a shaking picture.
 */
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Stage } from '@mp/game-kit';
import { boardFont, whenBoardFontReady } from './font';
import { fireworks } from './fireworks';
import { rope } from './flight';
import { crowdSeats, dice, paintCrowd, paintGrass, paintPitch, type Pen } from './paint';
import { fielder, umpire, type Signal } from './people';
import { rgb, Sculpt, type P3 } from './sculpt';
import { groundShadows } from './shadows';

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

/** What the big screen over the stand shows. */
export interface BigScreen {
  readonly small: string;
  readonly large: string;
  /** Colour of the large words. */
  readonly colour: string;
}
/** Where the umpire stands, for a right-handed batter; the bowler runs past his other side. */
export const umpireAt = { x: -1.75, z: 15.6 } as const;

/** How strongly the floodlights light the grass here, 1 at the pitch. */
export function lightOn(x: number, z: number): number {
  const near = Math.exp(-((x / 17) ** 2 + ((z - 7) / 15) ** 2));
  const wide = Math.exp(-((x / 52) ** 2 + ((z - 14) / 44) ** 2));
  return 0.5 + 0.22 * near + 0.38 * wide;
}

export function stadium(stage: Stage, light: Vector3) {
  const { scene } = stage;
  const made: { dispose(): void }[] = [];
  const random = dice(11);
  const low = stage.isLowDetail();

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
  /** A picture painted here, and an unlit material that shows it as painted. */
  function printed(
    name: string,
    [width, height]: readonly [number, number],
    paint: (c: Pen) => void,
    tiled = false,
  ) {
    const picture = new DynamicTexture('cr ' + name, { width, height }, scene, true);
    picture.wrapU = picture.wrapV = tiled ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE;
    picture.anisotropicFilteringLevel = low ? 4 : 8;
    const repaint = () => {
      const pen = picture.getContext() as unknown as Pen | null;
      if (!pen) return; // the font arrived after the game was left
      paint(pen);
      picture.update();
    };
    repaint();
    const m = new StandardMaterial('cr ' + name, scene);
    // Unlit: the picture times this white (and the points' own colours) is what shows.
    m.diffuseTexture = picture;
    m.emissiveColor.setAll(1);
    m.disableLighting = true;
    m.backFaceCulling = false;
    m.specularColor.setAll(0);
    made.push(m, picture);
    return { material: m, repaint };
  }

  // ---- Sky: a little lighter over the stands, dark above, with a few stars.
  const sky = new Sculpt();
  {
    const rows: readonly (readonly [y: number, colour: string])[] = [
      [-2, '#2a62b8'],
      [12, '#2a5fb4'],
      [24, '#1a438a'],
      [42, '#0f2757'],
      [95, '#070f22'],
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
    for (let i = 0; i < 70; i++) {
      const a = 0.35 + random() * 2.4;
      const y = 24 + random() * 34;
      const r = 0.1 + 0.12 * random();
      const [x, z] = [Math.cos(a) * 113, 8 + Math.sin(a) * 103];
      const star = shade([0.75, 0.85, 1], 0.5 + 0.5 * random());
      sky.quad(
        [
          [x - r, y, z],
          [x, y - r, z],
          [x + r, y, z],
          [x, y + r, z],
        ],
        up,
        star,
      );
    }
  }
  mesh('sky', sky);

  // ---- Grass, mown in squares, brighter where the floodlights meet.
  {
    const field = new Sculpt();
    const uvs: number[] = [];
    const greens = ['#48b152', '#3b9d47', '#318c3f'].map(rgb);
    const [wide, deep] = [4.6, 4.6];
    for (let r = 0; r < 17; r++)
      for (let i = 0; i < 28; i++) {
        const x = -14 * wide + i * wide,
          z = -11 + r * deep;
        const c = greens[(r % 2) + (i % 2)]!;
        const corners: [P3, P3, P3, P3] = [
          [x, 0, z],
          [x + wide, 0, z],
          [x + wide, 0, z + deep],
          [x, 0, z + deep],
        ];
        field.quad(
          corners,
          up,
          corners.map((p) => shade(c, 1.14 * lightOn(p[0], p[2]))) as unknown as [P3, P3, P3, P3],
        );
        // The blades lean the other way in every second square, as after a roller.
        const turn = (r + i) % 2 ? 1 : -1;
        for (const [u, v] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ] as const)
          uvs.push((i + u) * 1.0 * turn, (r + v) * 1.0);
      }
    const size = low ? 512 : 1024;
    const grass = printed('grass', [size, size], (c) => paintGrass(c, size), true);
    mesh('field', field, grass.material).setVerticesData('uv', uvs);
  }

  // ---- The clay strip, its lines, the ring of dots and the rope.
  {
    const strip = new Sculpt();
    const uvs: number[] = [];
    const [x0, z0, w, d] = [-1.85, -3.6, 3.7, 18.6];
    const steps = 12;
    for (let r = 0; r <= steps; r++)
      for (const u of [0, 1]) {
        const z = z0 + (r / steps) * d;
        const bright = 0.93 + 0.12 * lightOn(0, z);
        strip.point([x0 + u * w, 0.006, z], up, [bright, bright, bright]);
        uvs.push(u, r / steps);
      }
    for (let r = 0; r < steps; r++) {
      const k = r * 2;
      strip.indices.push(k, k + 1, k + 3, k, k + 3, k + 2);
    }
    const [pw, ph] = low ? [512, 1024] : [1024, 2048];
    const clay = printed('pitch', [pw, ph], (c) => paintPitch(c, pw, ph));
    mesh('pitch', strip, clay.material).setVerticesData('uv', uvs);
  }
  const edge = new Sculpt();
  {
    const line = (x: number, z: number, lx: number, lz: number) =>
      edge.quad(
        [
          [x - lx / 2, 0.012, z - lz / 2],
          [x + lx / 2, 0.012, z - lz / 2],
          [x + lx / 2, 0.012, z + lz / 2],
          [x - lx / 2, 0.012, z + lz / 2],
        ],
        up,
        [0.97, 0.97, 0.95],
      );
    for (const [z, k] of [
      [0.62, -1],
      [11.7, 1],
    ] as const) {
      line(0, z, 3.7, 0.09);
      line(0, z + k * 1.5, 2.7, 0.07);
      for (const x of [-1.35, 1.35]) line(x, z + k * 1.35, 0.075, 2.7);
    }
    // The inner ring: white dots on the grass.
    for (let i = 0; i < 44; i++) {
      const a = -0.35 + (i / 43) * (Math.PI + 0.7);
      const [x, z] = [Math.cos(a) * 21, 7 + Math.sin(a) * 21];
      line(x, z, 0.5, 0.5);
    }
  }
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
  /** A soft shadow at the foot of the boards, so they stand on the grass. */
  ring(edge, 72, [1.2, 0.02], [3, 0.02], () => rgb('#17662a'));
  ring(edge, 72, [-0.25, 0.02], [0.35, 0.42], (i) => (i % 2 ? rgb('#ffffff') : rgb('#ffd84a')));
  const navy = rgb('#0d2a52');
  const boardColours = [navy, rgb('#00b863'), navy, rgb('#e8b400')];
  const boards = 28;
  ring(edge, boards, [3, 0.1], [3, 1.75], (i) => boardColours[i % 4]!);

  // ---- The stands: two decks, the band of light between them, the roof's edge.
  const deck = { lower: [4.6, 1.5, 9.5, 8.6], upper: [9.6, 10.3, 13.2, 14.6] } as const;
  {
    const [, , lowerBack, lowerTop] = deck.lower;
    const [upperFront, upperFoot, upperBack, upperTop] = deck.upper;
    ring(edge, 40, [lowerBack, lowerTop - 0.4], [lowerBack, upperFoot], () => rgb('#0a1631'));
    ring(edge, 40, [upperFront - 0.3, upperFoot - 1.0], [upperFront - 0.3, upperFoot], () =>
      rgb('#122a5a'),
    );
    ring(edge, 40, [upperFront - 0.35, upperFoot], [upperFront - 0.35, upperFoot + 0.16], () =>
      rgb('#23f0ae'),
    );
    ring(edge, 40, [upperBack, upperTop - 0.3], [upperBack, upperTop + 1.0], () => rgb('#0e2148'));
    ring(edge, 40, [upperBack - 0.05, upperTop + 1.0], [upperBack - 0.05, upperTop + 1.16], () =>
      rgb('#ffd23c'),
    );
  }
  mesh('edge', edge);

  const names = printed('board', [512, 96], (c) => {
    c.fillStyle = '#0d2a52';
    c.fillRect(0, 0, 512, 96);
    c.fillStyle = '#ffffff';
    c.font = `62px ${boardFont}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('MOTIONPLAY', 256, 52, 480);
  });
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
    mesh('names', s, names.material).setVerticesData('uv', uvs);
  }

  // ---- The crowd: one long picture of people laid round both decks, and the same people with
  // their arms up, which shows for a four or a six.
  const crowdMesh = (name: string, cheering: boolean) => {
    const [w, h] = low ? [1536, 512] : [2048, 768];
    const { material } = printed(name, [w, h], (c) => paintCrowd(c, w, h, cheering), true);
    const s = new Sculpt();
    const uvs: number[] = [];
    const steps = 48;
    for (const [[off0, y0, off1, y1], shift, bright] of [
      [deck.lower, 0, 1.06],
      [deck.upper, 0.37, 0.8],
    ] as const) {
      // Seats about 0.42 apart, whole pictures only, so that no seam shows.
      const length = 150;
      const times = Math.max(1, Math.round(length / 0.42 / crowdSeats));
      for (let i = 0; i < steps; i++) {
        const [a, b] = [i, i + 1].map((k) => from + ((to - from) * k) / steps) as [number, number];
        // Brighter straight ahead, where everybody looks.
        const glow = (t: number) =>
          bright * (0.72 + 0.32 * Math.sin(Math.min(Math.PI, Math.max(0, t))));
        const [ga, gb] = [glow(a), glow(b)].map((g): P3 => [g, g, g * 1.04]) as [P3, P3];
        s.quad(
          [round(b, off0, y0), round(a, off0, y0), round(a, off1, y1), round(b, off1, y1)],
          up,
          [gb, ga, ga, gb],
        );
        const [ub, ua] = [((i + 1) / steps) * -times + shift, (i / steps) * -times + shift];
        uvs.push(ub, 0.004, ua, 0.004, ua, 0.996, ub, 0.996);
      }
    }
    const m = mesh(name, s, material);
    m.setVerticesData('uv', uvs);
    return m;
  };
  const seated = crowdMesh('crowd', false);
  const cheering = crowdMesh('cheer', true);
  cheering.isVisible = false;

  // ---- Little lights in the crowd (phones), in three groups that breathe slowly.
  const glitter = Array.from({ length: low ? 2 : 3 }, (_, g) => {
    const s = new Sculpt();
    for (let i = 0; i < 46; i++) {
      const upper = random() < 0.45;
      const [off0, y0, off1, y1] = upper ? deck.upper : deck.lower;
      const k = 0.12 + 0.8 * random();
      const a = 0.3 + random() * (Math.PI - 0.6);
      const [x, y, z] = round(a, off0 + (off1 - off0) * k - 0.3, y0 + (y1 - y0) * k);
      const r = 0.16 + 0.12 * random();
      const mid = s.point([x, y, z], up, [1, 0.98, 0.9], 0.95);
      for (let q = 0; q < 6; q++) {
        const t = (q / 6) * Math.PI * 2;
        s.point([x + Math.cos(t) * r, y + Math.sin(t) * r, z], up, [0.8, 0.9, 1], 0);
      }
      for (let q = 0; q < 6; q++) s.indices.push(mid, mid + 1 + q, mid + 1 + ((q + 1) % 6));
    }
    const m = painted.clone('cr glitter ' + g);
    m.disableDepthWrite = true;
    m.alphaMode = Constants.ALPHA_ADD;
    made.push(m);
    mesh('glitter ' + g, s, m).hasVertexAlpha = true;
    return m;
  });

  // ---- The big screen in front of the upper deck, straight behind the bowler.
  const screenParts: Mesh[] = [];
  let onScreen: BigScreen = { small: 'SIX BALL CHALLENGE', large: 'MOTIONPLAY', colour: '#ffffff' };
  const screen = printed('screen', [768, 256], (c) => {
    const back = c.createLinearGradient(0, 0, 0, 256);
    back.addColorStop(0, '#0b2f6b');
    back.addColorStop(1, '#061633');
    c.fillStyle = back;
    c.fillRect(0, 0, 768, 256);
    c.fillStyle = '#23f0ae';
    c.fillRect(0, 246, 768, 10);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#bcd0f5';
    c.font = `42px ${boardFont}`;
    c.fillText(onScreen.small, 384, 48, 720);
    c.fillStyle = onScreen.colour;
    c.font = `140px ${boardFont}`;
    c.fillText(onScreen.large, 384, 156, 720);
  });
  whenBoardFontReady(() => {
    names.repaint();
    screen.repaint();
  });
  {
    const [x, y, z, w, h] = [-3.9, 15.4, 60, 9.6, 3.5];
    const frame = new Sculpt();
    for (const [grow, dz, colour] of [
      [0.75, 0.2, '#0a1833'],
      [0.35, 0.1, '#2a4a86'],
    ] as const)
      frame.quad(
        [
          [x - w - grow, y - h - grow, z + dz],
          [x + w + grow, y - h - grow, z + dz],
          [x + w + grow, y + h + grow, z + dz],
          [x - w - grow, y + h + grow, z + dz],
        ],
        up,
        rgb(colour),
      );
    screenParts.push(mesh('screen frame', frame));
    const s = new Sculpt();
    s.quad(
      [
        [x - w, y - h, z],
        [x + w, y - h, z],
        [x + w, y + h, z],
        [x - w, y + h, z],
      ],
      up,
      [1.05, 1.05, 1.05],
    );
    const face = mesh('screen', s, screen.material);
    face.setVerticesData('uv', [0, 0, 1, 0, 1, 1, 0, 1]);
    screenParts.push(face);
  }

  // ---- Floodlights: masts, lamps, and a soft shine that does not change.
  const masts = new Sculpt(),
    shine = new Sculpt();
  const lamp = (s: Sculpt, at: (h: number, v: number, f?: number) => P3, h: number, v: number) => {
    const c: P3 = [1.25, 1.25, 1.15];
    const mid = s.point(at(h, v, 0.35), up, c);
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * Math.PI * 2;
      s.point(at(h + Math.cos(t) * 0.46, v + Math.sin(t) * 0.46, 0.35), up, shade(c, 0.9));
    }
    for (let i = 0; i < 8; i++) s.indices.push(mid, mid + 1 + i, mid + 1 + ((i + 1) % 8));
  };
  for (const [x, z] of [
    [-27, 76],
    [23.5, 76],
    [-60, 58],
    [58, 58],
  ] as const) {
    const d = Math.hypot(x, z);
    const [rx, rz] = [z / d, -x / d];
    const at = (h: number, v: number, f = 0): P3 => [
      x + rx * h - (x / d) * f,
      22.5 + v,
      z + rz * h - (z / d) * f,
    ];
    const box = (h: number, v: number, f: number, c: P3) =>
      masts.quad([at(-h, -v, f), at(h, -v, f), at(h, v, f), at(-h, v, f)], up, c);
    masts.quad([at(-0.42, -21), at(0.42, -21), at(0.3, -2), at(-0.3, -2)], up, [
      rgb('#3d5580'),
      rgb('#5c739a'),
      rgb('#7286aa'),
      rgb('#4d6288'),
    ]);
    box(3.6, 2.3, 0.1, rgb('#8fa4c4'));
    box(3.4, 2.1, 0.2, rgb('#cfdcf5'));
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 4; j++) lamp(masts, at, (i - 2.5) * 1.1, (j - 1.5) * 1.02);
    for (const [size, strength] of [
      [6.5, 0.62],
      [16, 0.3],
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

  // ---- Fielders and the umpire, in the field's light like the two players.
  const lit = new StandardMaterial('cr fielders', scene);
  lit.diffuseColor = Color3.White();
  lit.emissiveColor.setAll(0.16);
  lit.specularColor.setAll(0.05);
  made.push(lit);
  const team = new Sculpt();
  for (const [x, z] of [
    [-17, 27],
    [15, 31],
    [28, 17],
    [-29, 13],
    [-9.5, 21],
  ] as const)
    fielder(team, x, z);
  const fielders = mesh('fielders', team, lit);
  const judge = (['still', 'four', 'six'] as const).map((sign) => {
    const s = new Sculpt();
    umpire(s, sign);
    const m = mesh('umpire ' + sign, s, lit, false);
    m.isVisible = sign === 'still';
    return { sign, m };
  });
  const shadows = groundShadows(stage, light);
  made.push(shadows);
  shadows.cast(fielders, ...judge.map((j) => j.m));

  const sparks = fireworks(stage, mesh, random);
  made.push(sparks);
  let clock = 0;
  /** What he says is said with the arms for this long, in seconds. */
  const signFor = 2.6;

  return {
    painted,
    /** Real shadows on the ground: the game's own figures cast theirs here too. */
    shadows,
    /**
     * `age`: seconds since a hit for `runs`; the crowd and the umpire answer a four or a six.
     * `side` is 1 for a right-handed batter and -1 for a left-handed one.
     */
    draw(ms: number, age: number, runs: number, side: number) {
      clock += ms / 1000;
      const big = runs >= 4;
      cheering.isVisible = big && age >= 0 && age < 3;
      seated.isVisible = !cheering.isVisible;
      const sign: Signal =
        big && age > 0.7 && age < 0.7 + signFor ? (runs === 6 ? 'six' : 'four') : 'still';
      for (const j of judge) {
        j.m.isVisible = j.sign === sign;
        j.m.position.set(umpireAt.x * side, 0, umpireAt.z);
      }
      sparks.draw(runs === 6 ? age : 99);
      glitter.forEach((m, i) => (m.alpha = 0.45 + 0.4 * Math.sin(clock * 1.3 + i * 2.1)));
      shadows.draw();
    },
    /** Behind the start screen's own words the big screen would only be in the way. */
    showScreen(on: boolean) {
      for (const m of screenParts) m.isVisible = on;
    },
    /** Changes the words on the big screen; the same words cost nothing. */
    say(now: BigScreen) {
      if (now.small === onScreen.small && now.large === onScreen.large) return;
      onScreen = now;
      screen.repaint();
    },
    mesh,
    dispose() {
      for (const m of made) m.dispose();
    },
  };
}
