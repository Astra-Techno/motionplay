/**
 * The stadium's shapes and what lies on them. Everything that stands still was ray traced once from
 * the place of the game's camera (`scripts/cricket/stadium/`); here those pictures are laid on plain
 * shapes at the right distance, so a TV draws the whole place with two materials and no lamp. Pure,
 * but for the crowd's shader at the end. The numbers of the place are the same as in `layout.py`.
 */
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { rope } from './flight';

/** Where the pictures were taken from. */
const eye = { x: 0, y: 3.05, z: -5.4 } as const;
/** Boards, first and last step of both decks, the roof's back and front: off the rope, and height. */
const boards = { off: 3, top: 1.75 } as const;
const lower = { off0: 4.8, y0: 1.75, off1: 13, y1: 7.7 } as const;
const upper = { off0: 10.6, y0: 10.1, off1: 17.8, y1: 15.9 } as const;
const roof = { back: [18.6, 17.3], front: [12.4, 17] } as const;
const step = 0.62;
const seat = 0.44;

const rad = Math.PI / 180;
/** The pictures reach so far to each side; beyond, their edge goes on. */
const halfAngle = 54;
/** Degrees above the horizon: the whole picture, and the strip that exists four times. */
const band = [-3.8, 24] as const;
const crowd = [-1.9, 11] as const;
const bandHigh = band[1] - band[0];
const crowdHigh = crowd[1] - crowd[0];
const sheetHigh = bandHigh + 3 * crowdHigh;
/** From the strip in the whole picture to the same place in its first copy, and from copy to copy. */
export const firstCopy = (bandHigh - (band[1] - crowd[1])) / sheetHigh;
export const nextCopy = crowdHigh / sheetHigh;

export interface Shape {
  positions: number[];
  uvs: number[];
  /** Where the crowd sits: seat along the row, row, seats gained a row, 1. Else brightness in blue. */
  colors: number[];
  indices: number[];
}

/** How far it is from the eye, looking `azimuth` to the right, to the ring `off` outside the rope. */
function reach(azimuth: number, off: number): number {
  const [a, b] = [rope.across + off, rope.along + off];
  const [dx, dz] = [Math.sin(azimuth) / a, Math.cos(azimuth) / b];
  const oz = (eye.z - rope.z) / b;
  const [p, q, r] = [dx * dx + dz * dz, 2 * oz * dz, oz * oz - 1];
  return (-q + Math.sqrt(q * q - 4 * p * r)) / (2 * p);
}
const across = (azimuth: number) => 0.5 + azimuth / rad / (2 * halfAngle);
/** Every column the same angle; ground and stands share them, so that no gap shows between the two. */
const cols = Array.from({ length: 65 }, (_, i) => (-68 + (136 * i) / 64) * rad);

/** Degrees below the horizon of the ground picture's rows, 0 far to 1 near. */
const below = (t: number) => 2.4 + 28 * t + 30 * t ** 3;
function rowBelow(angle: number): number {
  let [a, b] = [0, 1];
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2;
    if (below(m) < angle) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

/** Grass, pitch and rope: flat, from under the camera to the foot of the boards. */
export function field(): Shape {
  const s: Shape = { positions: [], uvs: [], colors: [], indices: [] };
  const rows = 40;
  for (const az of cols) {
    const far = reach(az, boards.off);
    const t0 = rowBelow(Math.atan2(eye.y, far) / rad);
    for (let r = 0; r <= rows; r++) {
      const t = t0 + (1 - t0) * (r / rows) ** 1.25;
      const d = r ? eye.y / Math.tan(below(t) * rad) : far;
      s.positions.push(eye.x + Math.sin(az) * d, 0, eye.z + Math.cos(az) * d);
      s.uvs.push(across(az), 1 - t);
    }
  }
  grid(s, 0, cols.length, rows + 1);
  return s;
}

function grid(s: Shape, first: number, cols: number, rows: number): void {
  for (let c = 0; c < cols - 1; c++)
    for (let r = 0; r < rows - 1; r++) {
      const k = first + c * rows + r;
      s.indices.push(k, k + rows, k + rows + 1, k, k + rows + 1, k + 1);
    }
}

/** Along each ring from its start, in seats: the same count as the people were set with. */
function seatsTo(off: number): (angle: number) => number {
  const [from, to, n] = [-0.36, Math.PI + 0.36, 600];
  const sum = [0];
  const at = (i: number) => {
    const a = from + ((to - from) * i) / n;
    return [Math.cos(a) * (rope.across + off), Math.sin(a) * (rope.along + off)] as const;
  };
  for (let i = 1; i <= n; i++) {
    const [p, q] = [at(i - 1), at(i)];
    sum.push(sum[i - 1]! + Math.hypot(q[0] - p[0], q[1] - p[1]) / seat);
  }
  return (angle) => {
    const u = Math.min(n - 1e-6, Math.max(0, ((angle - from) / (to - from)) * n));
    const i = Math.floor(u);
    return sum[i]! + (sum[i + 1]! - sum[i]!) * (u - i);
  };
}

type Ring = readonly [off: number, y: number, row?: number];
/** Boards, both decks, the rooms between them, the roof and the sky. */
export function stands(): Shape {
  const s: Shape = { positions: [], uvs: [], colors: [], indices: [] };
  const deck = (d: typeof lower | typeof upper, first: number, parts: number): Ring[] => {
    const rows = Math.floor((d.off1 - d.off0) / step);
    return Array.from({ length: parts + 1 }, (_, i): Ring => {
      const u = i / parts;
      return [d.off0 + (d.off1 - d.off0) * u, d.y0 + (d.y1 - d.y0) * u, first + rows * u];
    });
  };
  const behind = lower.off1 + step;
  const front = upper.off0 - 0.4;
  const top = Math.floor((upper.off1 - upper.off0) / step) + 40;
  const strips: Ring[][] = [
    [
      [boards.off, 0],
      [boards.off, boards.top],
      [lower.off0, lower.y0],
    ],
    deck(lower, 0, 4),
    [
      [lower.off1, lower.y1, 13],
      [behind, lower.y1 + 0.1, 14.2],
      [behind, upper.y0 - 0.95, 17.6],
    ],
    [
      [behind, upper.y0 - 0.95],
      [front, upper.y0 - 0.95],
      [front, upper.y0 + 0.1],
      [upper.off0, upper.y0],
    ],
    deck(upper, 40, 3),
    [
      [upper.off1, upper.y1, top],
      [roof.back[0], roof.back[1], top + 3.4],
    ],
    [roof.back, roof.front, [roof.front[0], roof.front[1] + 0.2]],
  ];
  for (const strip of strips) {
    const first = s.positions.length / 3;
    const along = strip.map(([off]) => [seatsTo(off), seatsTo(off + step)] as const);
    const angle = (x: number, z: number, off: number) =>
      Math.atan2((z - rope.z) / (rope.along + off), x / (rope.across + off));
    for (const az of cols)
      strip.forEach(([off, y, row], i) => {
        const d = reach(az, off);
        const [x, z] = [eye.x + Math.sin(az) * d, eye.z + Math.cos(az) * d];
        s.positions.push(x, y, z);
        s.uvs.push(across(az), upTo(Math.atan2(y - eye.y, d) / rad));
        if (row === undefined) {
          s.colors.push(0, 0, 1, 0);
          return;
        }
        const count = along[i]![0](angle(x, z, off));
        const e = reach(az, off + step);
        const [x1, z1] = [eye.x + Math.sin(az) * e, eye.z + Math.cos(az) * e];
        s.colors.push(count, row, along[i]![1](angle(x1, z1, off + step)) - count, 1);
      });
    grid(s, first, cols.length, strip.length);
  }
  // The sky: a dome behind all of it, darker above the picture's last row.
  const first = s.positions.length / 3;
  const rise = [11.2, 14, 17, 20, 23.8, 34, 50, 75];
  for (const az of cols)
    for (const e of rise) {
      const d = 118;
      const flat = d * Math.cos(Math.max(0, e - 24) * rad);
      const high =
        eye.y + (e <= 24 ? Math.tan(e * rad) * d : Math.tan(24 * rad) * d + (e - 24) * 1.9);
      s.positions.push(eye.x + Math.sin(az) * flat, high, eye.z + Math.cos(az) * flat);
      s.uvs.push(across(az), upTo(Math.min(e, 23.8)));
      s.colors.push(0, 0, e <= 24 ? 1 : Math.max(0.25, 1 - (e - 24) / 40), 0);
    }
  grid(s, first, cols.length, rise.length);
  return s;
}
/** The picture's row for an angle above the horizon (rows count upwards). */
const upTo = (angle: number) => 1 - (band[1] - angle) / sheetHigh;

/**
 * Thousands of people who are never quite still. The picture holds all of them four times: sitting,
 * sitting a moment later, cheering, and cheering a moment later. Every seat changes over by itself,
 * at its own time, so the crowd lives but the picture never moves as a whole.
 */
export class Crowd extends MaterialPluginBase {
  /** Seconds; how many are on their feet, 0 to 1. */
  time = 0;
  up = 0;
  constructor(
    material: StandardMaterial,
    private readonly calm: boolean,
  ) {
    super(material, 'CricketCrowd', 220, { CRICKET_CROWD: true });
    this._enable(true);
  }
  override getClassName() {
    return 'CricketCrowd';
  }
  override isCompatible() {
    return true;
  }
  override getUniforms() {
    return {
      ubo: [{ name: 'crowdNow', size: 4, type: 'vec4' }],
      fragment: 'uniform vec4 crowdNow;',
    };
  }
  override bindForSubMesh(buffer: UniformBuffer) {
    buffer.updateFloat4('crowdNow', this.time, this.up, this.calm ? 0 : 1, 0);
  }
  override getCustomCode(type: string, language: ShaderLanguage = ShaderLanguage.GLSL) {
    return language === ShaderLanguage.WGSL ? this.wgsl(type) : this.glsl(type);
  }

  private glsl(type: string): Record<string, string> | null {
    if (type === 'vertex')
      return {
        CUSTOM_VERTEX_DEFINITIONS: 'varying vec4 vSeat;',
        CUSTOM_VERTEX_MAIN_END:
          'vSeat = color; vColor = vec4(vec3(color.a > 0.5 ? 1.0 : color.b), 1.0);',
      };
    if (type !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `varying vec4 vSeat;
      vec4 crowdDice(vec2 p) {
        vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
        q += dot(q, q.wzxy + 33.33);
        return fract((q.xxyz + q.yzzw) * q.zywx);
      }`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
      vec2 across = dFdx(vDiffuseUV), along = dFdy(vDiffuseUV);
      if (vSeat.a > 0.5) {
        // A person is seen in front of the rows behind: whose seat is it, and how high up on them?
        vec2 place = vec2(0.0, vSeat.y - 1.6 - 1.1 * crowdNow.y);
        place.x = vSeat.x - (vSeat.y - floor(place.y)) * vSeat.z;
        vec4 own = crowdDice(floor(place));
        float turn = fract(crowdNow.x / (5.0 + 9.0 * own.x) + own.y);
        float later = crowdNow.z * (smoothstep(0.0, 0.04, turn) - smoothstep(0.24, 0.28, turn));
        float stands = smoothstep(0.7 * own.z, 0.7 * own.z + 0.3, crowdNow.y);
        float first = 0.0, second = ${firstCopy.toFixed(5)}, share = later;
        if (stands > 0.0) {
          float wave = smoothstep(0.3, 0.7, abs(2.0 * fract(crowdNow.x * crowdNow.z / (0.7 + 0.6 * own.x) + own.w) - 1.0));
          float raised = second + ${nextCopy.toFixed(5)};
          first = stands < 1.0 ? step(0.5, later) * second : raised;
          second = stands < 1.0 ? raised + step(0.5, wave) * ${nextCopy.toFixed(5)} : raised + ${nextCopy.toFixed(5)};
          share = stands < 1.0 ? stands : wave;
          baseColor.rgb = textureGrad(diffuseSampler, vDiffuseUV - vec2(0.0, first), across, along).rgb;
        }
        // Most of them sit still at any moment: no second look at the picture for those.
        if (share > 0.0) baseColor.rgb = mix(baseColor.rgb, textureGrad(diffuseSampler, vDiffuseUV - vec2(0.0, second), across, along).rgb, share);
        // Here and there the light of a phone comes and goes.
        if (own.w > 0.988) {
          vec2 spot = (fract(place) - vec2(0.5, 0.35)) * vec2(1.0, 1.3);
          float shine = pow(0.5 + 0.5 * sin(crowdNow.x * (0.5 + own.y) * crowdNow.z + own.z * 6.28), 6.0);
          baseColor.rgb += vec3(0.85, 0.92, 1.0) * shine * (1.0 - smoothstep(0.05, 0.34, length(spot)));
        }
      }`,
    };
  }

  private wgsl(type: string): Record<string, string> | null {
    if (type === 'vertex')
      return {
        CUSTOM_VERTEX_DEFINITIONS: 'varying vSeat: vec4f;',
        CUSTOM_VERTEX_MAIN_END:
          'vertexOutputs.vSeat = vertexInputs.color; vertexOutputs.vColor = vec4f(vec3f(select(vertexInputs.color.b, 1.0, vertexInputs.color.a > 0.5)), 1.0);',
      };
    if (type !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `varying vSeat: vec4f;
      fn crowdDice(p: vec2f) -> vec4f {
        var q: vec4f = fract(p.xyxy * vec4f(0.1031, 0.1030, 0.0973, 0.1099));
        q += dot(q, q.wzxy + 33.33);
        return fract((q.xxyz + q.yzzw) * q.zywx);
      }`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
      var across: vec2f = dpdx(fragmentInputs.vDiffuseUV);
      var along: vec2f = dpdy(fragmentInputs.vDiffuseUV);
      if (fragmentInputs.vSeat.a > 0.5) {
        var now: vec4f = uniforms.crowdNow;
        var at: vec2f = fragmentInputs.vDiffuseUV;
        var place: vec2f = vec2f(0.0, fragmentInputs.vSeat.y - 1.6 - 1.1 * now.y);
        place.x = fragmentInputs.vSeat.x - (fragmentInputs.vSeat.y - floor(place.y)) * fragmentInputs.vSeat.z;
        var own: vec4f = crowdDice(floor(place));
        var turn: f32 = fract(now.x / (5.0 + 9.0 * own.x) + own.y);
        var later: f32 = now.z * (smoothstep(0.0, 0.04, turn) - smoothstep(0.24, 0.28, turn));
        var stands: f32 = smoothstep(0.7 * own.z, 0.7 * own.z + 0.3, now.y);
        var first: f32 = 0.0;
        var second: f32 = ${firstCopy.toFixed(5)};
        var share: f32 = later;
        if (stands > 0.0) {
          var wave: f32 = smoothstep(0.3, 0.7, abs(2.0 * fract(now.x * now.z / (0.7 + 0.6 * own.x) + own.w) - 1.0));
          var raised: f32 = second + ${nextCopy.toFixed(5)};
          if (stands < 1.0) {
            first = step(0.5, later) * second;
            second = raised + step(0.5, wave) * ${nextCopy.toFixed(5)};
            share = stands;
          } else {
            first = raised;
            second = raised + ${nextCopy.toFixed(5)};
            share = wave;
          }
          baseColor = vec4f(textureSampleGrad(diffuseSampler, diffuseSamplerSampler, at - vec2f(0.0, first), across, along).rgb, baseColor.a);
        }
        if (share > 0.0) {
          var other: vec3f = textureSampleGrad(diffuseSampler, diffuseSamplerSampler, at - vec2f(0.0, second), across, along).rgb;
          baseColor = vec4f(mix(baseColor.rgb, other, share), baseColor.a);
        }
        if (own.w > 0.988) {
          var spot: vec2f = (fract(place) - vec2f(0.5, 0.35)) * vec2f(1.0, 1.3);
          var shine: f32 = pow(0.5 + 0.5 * sin(now.x * (0.5 + own.y) * now.z + own.z * 6.28), 6.0);
          baseColor = vec4f(baseColor.rgb + vec3f(0.85, 0.92, 1.0) * shine * (1.0 - smoothstep(0.05, 0.34, length(spot))), baseColor.a);
        }
      }`,
    };
  }
}
