/** The programs every brush shares. */
import type { BrushDefinition } from '../brushes/types';
import type { Layout, ProgramText } from './press';

/** Copies of a stroke that one draw can make. */
export const MOST_COPIES = 24;

const place = `uniform mat4 view; uniform vec4 turns[${MOST_COPIES}];
vec2 turned(vec2 p) { vec4 t = turns[gl_InstanceID]; return vec2(t.x*p.x + t.z*p.y, t.y*p.x + t.w*p.y); }`;

export const ribbonLayout: Layout = [
  ['aPos', 3],
  ['aDir', 4], // across x, y, which side, half width
  ['aInfo', 4], // length along, width factor, birth, pace
  ['aCol', 3],
];
const ribbonVertex = `precision highp float;
attribute vec3 aPos; attribute vec4 aDir; attribute vec4 aInfo; attribute vec3 aCol;
${place}
uniform float now; uniform vec4 ends; // from, to, taper, which ends are open (1 start, 2 end, 3 both)
varying vec4 vInfo; varying vec4 vMore; varying vec3 vCol; varying vec2 vAcross; varying vec4 vPlace;
float cap(float d) { float x = clamp(d / max(ends.z, .001), 0., 1.); return sqrt(1. - (1.-x)*(1.-x)); }
void main() {
  float w = 1.;
  if (mod(ends.w, 2.) > .5) w *= cap(aInfo.x - ends.x);
  if (ends.w > 1.5) w *= cap(ends.y - aInfo.x);
  float age = now - aInfo.z;
  w *= .35 + .65 * smoothstep(0., .1, age);
  vec2 p = turned(aPos.xy + aDir.xy * aDir.z * aDir.w * w);
  gl_Position = view * vec4(p, aPos.z, 1.);
  // Divided again for every dot: across a ribbon that gets thinner nothing bends.
  float wide = max(w * aDir.w, .0005);
  vAcross = vec2(aDir.z * wide, wide);
  vInfo = vec4(0., aInfo.x, aInfo.y, age);
  vMore = vec4(aInfo.w, ends.y - ends.x, w, 0.);
  vCol = aCol;
  vPlace = vec4(aPos.xy + aDir.xy * aDir.z * aDir.w * w, aDir.xy);
}`;
const ribbonFragment = (glsl: string): string => `precision highp float;
varying vec4 vInfo; varying vec4 vMore; varying vec3 vCol; varying vec2 vAcross; varying vec4 vPlace;
uniform sampler2D noiseMap; uniform float now; uniform float seed; uniform float strength; uniform float beauty;
uniform float unit; uniform float rich; uniform float onLight;
struct Ribbon { float side; float s; float w; float age; vec3 col; float len; float pace; float cap; float run; vec2 at; vec2 across; float up; };
vec4 noise(vec2 p) { return texture2D(noiseMap, p); }
float luma(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
float rnd(float n) { return fract(sin(mod(n, 997.) * 12.9898) * 43758.5453); }
// Light that lies on light takes some of it away: however often a hand goes over a place, the
// colour stays and never burns out to white.
vec4 glow(vec3 c) { return vec4(c, 1. - exp(-max(c.r, max(c.g, c.b)) * .75)); }
vec4 brush(Ribbon r) { ${glsl} }
void main() {
  vec4 c = brush(Ribbon(clamp(vAcross.x / vAcross.y, -1., 1.), vInfo.y, vInfo.z, vInfo.w, vCol, vMore.y, vMore.x, vMore.z, vInfo.y / unit, vPlace.xy, vPlace.zw, vPlace.w));
  gl_FragColor = max(c, vec4(0.)) * strength;
}`;
export const ribbonProgram = (glsl: string): ProgramText => ({
  vertex: ribbonVertex,
  fragment: ribbonFragment(glsl),
  attributes: ribbonLayout.map(([name]) => name),
  uniforms: [
    'view',
    'turns',
    'now',
    'ends',
    'seed',
    'strength',
    'beauty',
    'unit',
    'rich',
    'onLight',
  ],
  samplers: ['noiseMap'],
});
/** The eraser: a soft-edged band that takes everything away. */
export const eraserGlsl = `float m = 1. - smoothstep(.8, 1., abs(r.side)); return vec4(0., 0., 0., m);`;

export const stampLayout: Layout = [
  ['aPos', 3],
  ['aCorner', 2],
  ['aForm', 4], // size, turn, cell, birth
  ['aMove', 4], // grow, sway, light, gain
  ['aA', 3],
  ['aB', 3],
  ['aC', 3],
];
/** A cell of the atlas, tinted: r shade, g which colour, b cover. */
const stampFragment = `precision highp float;
varying vec2 vAt; varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec3 vMix;
uniform sampler2D atlas; uniform float strength;
void main() {
  vec3 t = texture2D(atlas, vAt, -.6).rgb;
  float g = t.g * 2.;
  vec3 base = g < 1. ? mix(vA, vB, g) : mix(vB, vC, g - 1.);
  float s = t.r * 2.;
  vec3 c = s < 1. ? base * s : mix(base, vec3(max(1., max(base.r, max(base.g, base.b)))), s - 1.);
  float a = t.b * vMix.z;
  vec3 lit = c * a * vMix.y;
  // Even pure light covers a little, or a heap of it would only be white.
  float held = .5 * vMix.x * (1. - exp(-max(lit.r, max(lit.g, lit.b))));
  gl_FragColor = vec4(lit, a * (1. - vMix.x) + held) * strength;
}`;
/** What a stamp does by itself: kept in one number with its cell. */
export const moveCodes = { sway: 0, wings: 1, paper: 2, flame: 3 } as const;
export const cellCode = (cell: number, moves: keyof typeof moveCodes = 'sway'): number =>
  cell + 64 * moveCodes[moves];
const cellUv = `// Wings turn about the body in the middle, the one further away a little darker.
void wings(inout vec2 q, inout float shade, vec2 corner, float angle) {
  float away = angle + .22 * sign(corner.x);
  q.x *= cos(away);
  q.y += abs(corner.x) * length(q) * .16 * sin(away);
  shade *= corner.x == 0. ? .95 : 1.12 - .42 * abs(sin(away));
}
vec2 cellAt(float cell, vec2 corner) {
  float col = mod(cell, 8.); float row = floor(cell / 8. + .001);
  return (vec2(col, row) + .5 + vec2(corner.x, -corner.y) * .49) / 8.;
}`;
export const stampProgram: ProgramText = {
  vertex: `precision highp float;
attribute vec3 aPos; attribute vec2 aCorner; attribute vec4 aForm; attribute vec4 aMove;
attribute vec3 aA; attribute vec3 aB; attribute vec3 aC;
${place}
uniform float now;
varying vec2 vAt; varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec3 vMix;
${cellUv}
void main() {
  float moves = floor(aForm.z / 64. + .001);
  float age = max(0., now - aForm.w);
  float k = clamp(age / max(aMove.x, .01), 0., 1.);
  // Opens with a little life in it, and stays.
  float grown = 1. - pow(1. - k, 3.) * cos(k * 5.) ;
  float own = aForm.w * 7. + aPos.x * 3. + aPos.y;
  float turn = aForm.y + (moves == 0. || moves == 1. ? aMove.y * .16 * sin(age * 1.3 + aForm.w * 7. + aPos.x) + (1. - k) * .9 * sign(aForm.y + .01) : 0.);
  vec2 q = aCorner * aForm.x * grown;
  vec2 to = vec2(0.);
  float shade = 1.;
  if (moves == 1.) {
    float open = .5 + .5 * sin(age * aMove.y * 1.9 + own);
    wings(q, shade, aCorner, .12 + 1.05 * open * open * open + (1. - k) * .6);
  } else if (moves == 2.) {
    // Paper: sinks, turning over, and comes to rest a little tilted.
    float left = (1. - k) * (1. - k);
    float over = own * 5. + left * 9.;
    float flat_ = mix(cos(over), .72 + .28 * cos(own * 5.), k);
    q.x *= flat_;
    turn += left * 2.5 * sin(own);
    to = vec2(sin(age * 3. + own) * .35 * left, left * .9);
    shade = .8 + .3 * abs(flat_);
  } else if (moves == 3.) {
    // A flame stands on its foot and licks upwards.
    float high = aCorner.y * .5 + .5;
    q.y += aForm.x * (high - .5) * .35 * sin(now * 3.1 + own);
    q.x += aForm.x * high * high * .34 * sin(now * 2.3 + own * 2.);
  }
  q = vec2(cos(turn)*q.x - sin(turn)*q.y, sin(turn)*q.x + cos(turn)*q.y);
  gl_Position = view * vec4(turned(aPos.xy + to + q), aPos.z, 1.);
  vAt = cellAt(mod(aForm.z, 64.), aCorner);
  vA = aA; vB = aB; vC = aC;
  vMix = vec3(aMove.z, aMove.w * shade, smoothstep(0., .25, k));
}`,
  fragment: stampFragment,
  attributes: stampLayout.map(([name]) => name),
  uniforms: ['view', 'turns', 'now', 'strength'],
  samplers: ['atlas'],
};

export const sparkLayout: Layout = [
  ['aPos', 3],
  ['aCorner', 2],
  ['aVel', 4], // x, y, falls, swirl
  ['aForm', 4], // size, turn, cell, birth
  ['aLife', 4], // life, light, gain, spin
  ['aA', 3],
  ['aB', 3],
  ['aC', 3],
];
/** Where a spark is follows from when it was born: nothing has to be moved by hand. */
export const sparkProgram: ProgramText = {
  vertex: `precision highp float;
attribute vec3 aPos; attribute vec2 aCorner; attribute vec4 aVel; attribute vec4 aForm; attribute vec4 aLife;
attribute vec3 aA; attribute vec3 aB; attribute vec3 aC;
${place}
uniform float now;
varying vec2 vAt; varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec3 vMix;
${cellUv}
void main() {
  float age = now - aForm.w;
  float k = age / max(aLife.x, .01);
  if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float drag = (1. - exp(-1.8 * age)) / 1.8;
  vec2 p = aPos.xy + aVel.xy * drag;
  p.y -= .5 * aVel.z * age * age;
  p += aVel.w * age * .5 * vec2(sin(age * 2.1 + aForm.y * 5.), cos(age * 1.7 + aForm.y * 3.));
  float moves = floor(aForm.z / 64. + .001);
  float turn = aForm.y + aLife.w * age;
  float size = aForm.x * smoothstep(0., .12, k) * (1. - (moves > 0. ? .15 : .5) * k);
  vec2 q = aCorner * size;
  float shade = 1.;
  if (moves == 1.) {
    turn = aForm.y + .35 * sin(age * 1.7 + aForm.y * 5.);
    wings(q, shade, aCorner, .62 + .55 * sin(age * 9. + aForm.w * 7.));
  } else if (moves == 2.) {
    float over = cos(age * 4.3 + aForm.y * 9.);
    q.x *= over;
    shade = .75 + .4 * abs(over);
  }
  q = vec2(cos(turn)*q.x - sin(turn)*q.y, sin(turn)*q.x + cos(turn)*q.y);
  gl_Position = view * vec4(turned(p + q), aPos.z, 1.);
  vAt = cellAt(mod(aForm.z, 64.), aCorner);
  vA = aA; vB = aB; vC = aC;
  vMix = vec3(aLife.y, aLife.z * shade, smoothstep(0., .1, k) * (1. - smoothstep(.55, 1., k)));
}`,
  fragment: stampFragment,
  attributes: sparkLayout.map(([name]) => name),
  uniforms: ['view', 'turns', 'now', 'strength'],
  samplers: ['atlas'],
};

export const programName = (brush: Pick<BrushDefinition, 'id'>): string => `pw ${brush.id}`;
