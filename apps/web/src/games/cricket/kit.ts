/**
 * Dresses Wall Volley's sculpted player for cricket: long trousers, and a helmet, pads and gloves
 * or a cap. Pure. What is added becomes part of the player's own pieces, so a dressed player costs
 * the TV no more drawing calls than a plain one.
 */
import type { ModelPiece, PlayerModel } from '../wall-volley/model';
import { rgb, Sculpt, type P3 } from './sculpt';

export interface Kit {
  readonly shirt: string;
  /** Collar and cuffs. */
  readonly trim: string;
  readonly trousers: string;
  readonly skin: string;
  readonly soles: string;
  /** Helmet or cap. */
  readonly head: string;
  /** Batting gear: helmet, pads and gloves. */
  readonly batting: boolean;
  readonly number: number;
}

/**
 * The batter's own colours. A yellow shirt with a 7, as on the first drawing, looks like a real
 * league's kit; to have it anyway: shirt '#ffd600', trim '#0d2550', number 7.
 */
export const batterKit: Kit = {
  shirt: '#8b4dff',
  trim: '#00e676',
  trousers: '#173566',
  skin: '#b8734a',
  soles: '#0d2550',
  head: '#17396e',
  batting: true,
  number: 21,
};
export const bowlerKit: Kit = {
  shirt: '#f2363a',
  trim: '#ffffff',
  trousers: '#f1f4fb',
  skin: '#8d5a30',
  soles: '#d5dbe8',
  head: '#c8262b',
  batting: false,
  number: 11,
};

/** The sculpted player's own colours (scripts/wall_volley_player.mjs). */
const skinAsMade = '#b8734a';
const hair = ['#23160f', '#4a2d1c'];
const headband = ['#2ec4ff', '#1e8bff'];

const key = (c: ArrayLike<number>, i: number) =>
  [0, 1, 2]
    .map((k) =>
      Math.round(c[i * 4 + k]! * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

/** Paints every point by the colour it was made in and by where it is. */
function paint(
  piece: ModelPiece,
  colour: (made: string, y: number) => string | null,
  shape: (x: number, y: number, z: number) => P3 = (x, y, z) => [x, y, z],
): ModelPiece {
  const colors = piece.colors.slice(),
    positions = piece.positions.slice();
  for (let i = 0; i < colors.length / 4; i++) {
    const [x, y, z] = [0, 1, 2].map((k) => piece.positions[i * 3 + k]!) as [number, number, number];
    const to = colour('#' + key(piece.colors, i), y);
    if (to) colors.set(rgb(to), i * 4);
    positions.set(shape(x, y, z), i * 3);
  }
  return { ...piece, colors, positions };
}
/** Leaves out the triangles whose three points all answer `gone`. */
function without(piece: ModelPiece, gone: (made: string, y: number) => boolean): ModelPiece {
  const out = Array.from({ length: piece.colors.length / 4 }, (_, i) =>
    gone('#' + key(piece.colors, i), piece.positions[i * 3 + 1]!),
  );
  const indices: number[] = [];
  for (let i = 0; i < piece.indices.length; i += 3) {
    const t = [piece.indices[i]!, piece.indices[i + 1]!, piece.indices[i + 2]!];
    if (!t.every((p) => out[p])) indices.push(...t);
  }
  return { ...piece, indices: Uint16Array.from(indices) };
}
function join(piece: ModelPiece, more: Sculpt): ModelPiece {
  const first = piece.positions.length / 3;
  return {
    ...piece,
    positions: Float32Array.from([...piece.positions, ...more.positions]),
    normals: Float32Array.from([...piece.normals, ...more.normals]),
    colors: Float32Array.from([...piece.colors, ...more.colors]),
    indices: Uint16Array.from([...piece.indices, ...more.indices.map((i) => i + first)]),
  };
}

function helmet(kit: Kit): Sculpt {
  const s = new Sculpt();
  // The shell is open in front of the face.
  const shell = (_: number, y: number, z: number) => !(z > 0.06 && y < 0.05);
  s.egg([0, 0.232, -0.012], [0.206, 0.198, 0.222], kit.head, { around: 26, keep: shell });
  s.egg([0, 0.125, -0.07], [0.186, 0.125, 0.15], kit.head, {
    around: 20,
    keep: (_, __, z) => z < 0.05,
  });
  for (const x of [-0.182, 0.182]) s.egg([x, 0.14, 0.02], [0.03, 0.09, 0.075], kit.head);
  s.egg([0, 0.262, 0.2], [0.165, 0.018, 0.1], kit.head);
  // A ridge from the peak to the neck.
  for (let i = 0; i < 9; i++) {
    const at = (k: number): P3 => {
      const a = 0.35 + (k / 9) * 2.5;
      return [0, 0.232 + Math.sin(a) * 0.202, -0.012 + Math.cos(a) * 0.226];
    };
    s.stick(at(i), at(i + 1), 0.012, 0.012, '#0d2550', 6);
  }
  for (const y of [0.17, 0.125, 0.08])
    for (let i = 0; i < 8; i++) {
      const at = (k: number): P3 => {
        const a = -1.15 + (k / 8) * 2.3;
        return [Math.sin(a) * 0.2, y, -0.01 + Math.cos(a) * 0.235];
      };
      s.stick(at(i), at(i + 1), 0.007, 0.007, '#dfe7f5', 4);
    }
  return s;
}
function cap(kit: Kit): Sculpt {
  return new Sculpt()
    .egg([0, 0.24, -0.012], [0.19, 0.165, 0.2], kit.head, {
      around: 22,
      keep: (_, y) => y > -0.02,
    })
    .egg([0, 0.262, 0.215], [0.12, 0.014, 0.115], kit.head);
}
function legPad(): Sculpt {
  const s = new Sculpt();
  const white = '#fbfcff';
  s.egg([0, -0.17, 0.05], [0.098, 0.235, 0.052], white, { square: 0.55, around: 18 });
  s.egg([0, 0.02, 0.062], [0.102, 0.062, 0.05], white);
  s.egg([0, 0.105, 0.05], [0.082, 0.1, 0.036], white, { square: 0.6 });
  for (const y of [-0.06, -0.19, -0.32]) s.band([0, y, 0.008], 0.083, 0.083, 0.012, '#0d2550', 14);
  return s;
}
const glove = () =>
  new Sculpt()
    .egg([0, -0.305, 0.008], [0.072, 0.088, 0.068], '#fbfcff', { square: 0.75, around: 14 })
    .stick([0, -0.24, 0], [0, -0.17, 0], 0.06, 0.066, '#fbfcff', 12, true);

export function dress(model: PlayerModel, kit: Kit): PlayerModel {
  const pieces = model.pieces.map((piece): ModelPiece => {
    const { part } = piece;
    if (piece.mat !== 'body') return piece;
    const skin = (made: string) => (made === skinAsMade ? kit.skin : null);
    if (part === 'torso')
      return paint(piece, (made, y) => skin(made) ?? (y > 0.39 ? kit.trim : kit.shirt));
    if (part.startsWith('upper'))
      return paint(piece, (made, y) => skin(made) ?? (y < -0.1 ? kit.trim : kit.shirt));
    if (part === 'pelvis') return paint(piece, () => kit.trousers);
    if (part.startsWith('thigh'))
      return paint(
        piece,
        () => kit.trousers,
        (x, y, z) => [x * 1.24, y, z * 1.24],
      );
    if (part.startsWith('shin')) {
      const leg = paint(
        piece,
        () => kit.trousers,
        (x, y, z) => {
          // Straight trouser legs, over the socks.
          const wide = 1 + 0.35 * Math.min(1, Math.max(0, (-y - 0.04) / 0.1));
          return [x * wide, y, z * wide];
        },
      );
      return kit.batting ? join(leg, legPad()) : leg;
    }
    if (part.startsWith('foot'))
      return paint(piece, (_, y) => (y < -0.056 ? kit.soles : '#fbfcff'));
    if (part.startsWith('fore')) {
      const arm = paint(piece, () => kit.skin);
      return kit.batting ? join(arm, glove()) : arm;
    }
    // The head: the hair goes under a helmet; under a cap only its top and the headband do.
    const face = without(
      piece,
      (made, y) => headband.includes(made) || (hair.includes(made) && (kit.batting || y > 0.27)),
    );
    return join(
      paint(face, (made) => skin(made)),
      kit.batting ? helmet(kit) : cap(kit),
    );
  });
  return {
    ...model,
    pieces,
    triangles: pieces.reduce((n, p) => n + p.indices.length / 3, 0),
  };
}
