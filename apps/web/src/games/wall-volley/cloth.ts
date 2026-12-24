/**
 * Clothes that bend over a joint. Every other part of the player is stiff and turns with its joint;
 * the shorts and the shirt go over the hips and the waist, so there each point turns only part of
 * the way: not at all far above the joint, all the way far below it. Nothing opens or sticks out.
 * Pure: no Babylon.
 */
export interface Turn {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
}
type P3 = readonly [x: number, y: number, z: number];

/** One joint that moves the cloth. */
export interface ClothJoint {
  /** Where it turns, in the cloth's own space. */
  readonly pivot: P3;
  /** How much of the joint's turn a point follows (0 to 1). */
  follow(x: number, y: number, z: number): number;
  /** The joint's say at this point; the shares of all joints add up to 1. */
  share(x: number, y: number, z: number): number;
}

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

/** Partial turns are worked out in this many steps (a step is under 3 mm at the hem). */
const steps = 64;

export class Cloth {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** Per joint: the points it moves, how far they follow (0 to `steps`) and its share there. */
  private readonly moved: {
    readonly pivot: P3;
    readonly points: Uint16Array;
    readonly follow: Uint8Array;
    readonly share: Float32Array;
  }[];
  private readonly turnsBySteps = new Float32Array((steps + 1) * 9);

  constructor(
    private readonly rest: Float32Array,
    private readonly restNormals: Float32Array,
    joints: readonly ClothJoint[],
  ) {
    this.positions = rest.slice();
    this.normals = restNormals.slice();
    this.moved = joints.map((j) => {
      const points: number[] = [],
        follow: number[] = [],
        share: number[] = [];
      for (let i = 0; i < rest.length; i += 3) {
        const [x, y, z] = [rest[i]!, rest[i + 1]!, rest[i + 2]!];
        const f = Math.round(j.follow(x, y, z) * steps),
          s = j.share(x, y, z);
        if (f === 0 || s === 0) continue;
        points.push(i);
        follow.push(f);
        share.push(s);
      }
      return {
        pivot: j.pivot,
        points: Uint16Array.from(points),
        follow: Uint8Array.from(follow),
        share: Float32Array.from(share),
      };
    });
  }

  /** Puts the cloth where the joints' turns take it: `positions` and `normals` are the result. */
  bend(turns: readonly Turn[]): void {
    const { rest, restNormals, positions, normals, turnsBySteps: m } = this;
    positions.set(rest);
    normals.set(restNormals);
    for (let j = 0; j < this.moved.length; j++) {
      const { pivot, points, follow, share } = this.moved[j]!;
      partialTurns(turns[j]!, m);
      const [px, py, pz] = pivot;
      for (let k = 0; k < points.length; k++) {
        const i = points[k]!,
          o = follow[k]! * 9,
          s = share[k]!;
        const x = rest[i]! - px,
          y = rest[i + 1]! - py,
          z = rest[i + 2]! - pz;
        // What the turn adds to the place at rest; several joints' additions sum up.
        positions[i]! += s * (m[o]! * x + m[o + 1]! * y + m[o + 2]! * z);
        positions[i + 1]! += s * (m[o + 3]! * x + m[o + 4]! * y + m[o + 5]! * z);
        positions[i + 2]! += s * (m[o + 6]! * x + m[o + 7]! * y + m[o + 8]! * z);
        const nx = restNormals[i]!,
          ny = restNormals[i + 1]!,
          nz = restNormals[i + 2]!;
        normals[i]! += s * (m[o]! * nx + m[o + 1]! * ny + m[o + 2]! * nz);
        normals[i + 1]! += s * (m[o + 3]! * nx + m[o + 4]! * ny + m[o + 5]! * nz);
        normals[i + 2]! += s * (m[o + 6]! * nx + m[o + 7]! * ny + m[o + 8]! * nz);
      }
    }
  }
}

/** For every step from no turn to the whole turn: its matrix less the identity. */
function partialTurns(q: Turn, out: Float32Array): void {
  const sign = q.w < 0 ? -1 : 1; // the short way round
  for (let k = 0; k <= steps; k++) {
    const a = k / steps;
    let x = a * sign * q.x,
      y = a * sign * q.y,
      z = a * sign * q.z,
      w = 1 - a + a * sign * q.w;
    const l = Math.sqrt(x * x + y * y + z * z + w * w) || 1;
    x /= l;
    y /= l;
    z /= l;
    w /= l;
    const o = k * 9;
    out[o] = -2 * (y * y + z * z);
    out[o + 1] = 2 * (x * y - w * z);
    out[o + 2] = 2 * (x * z + w * y);
    out[o + 3] = 2 * (x * y + w * z);
    out[o + 4] = -2 * (x * x + z * z);
    out[o + 5] = 2 * (y * z - w * x);
    out[o + 6] = 2 * (x * z - w * y);
    out[o + 7] = 2 * (y * z + w * x);
    out[o + 8] = -2 * (x * x + y * y);
  }
}

/** The shorts, in the hips' space: each leg follows its thigh, the waist stays with the hips. */
export function shortsJoints(right: P3, left: P3): readonly [ClothJoint, ClothJoint] {
  const follow = (_x: number, y: number) => 1 - smooth((y - right[1] + 0.11) / 0.2);
  // Below the crotch the two legs part; above it they share the cloth between them.
  const rightShare = (x: number, y: number) =>
    smooth(0.5 + x / (0.034 + 0.12 * smooth((y - right[1] + 0.13) / 0.12)));
  return [
    { pivot: right, follow, share: rightShare },
    { pivot: left, follow, share: (x, y) => 1 - rightShare(x, y) },
  ];
}

/** The shirt, in the trunk's space: its hem stays with the hips when the trunk leans or turns. */
export function shirtJoint(): readonly [ClothJoint] {
  return [
    {
      pivot: [0, 0, 0],
      follow: (_x, y) => 1 - smooth((y + 0.09) / 0.22),
      share: () => 1,
    },
  ];
}
