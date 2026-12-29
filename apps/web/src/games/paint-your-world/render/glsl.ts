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
varying vec4 vInfo; varying vec4 vMore; varying vec3 vCol; varying vec2 vAcross;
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
}`;
const ribbonFragment = (glsl: string): string => `precision highp float;
varying vec4 vInfo; varying vec4 vMore; varying vec3 vCol; varying vec2 vAcross;
uniform sampler2D noiseMap; uniform float now; uniform float seed; uniform float strength; uniform float beauty;
struct Ribbon { float side; float s; float w; float age; vec3 col; float len; float pace; float cap; };
vec4 noise(vec2 p) { return texture2D(noiseMap, p); }
float luma(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
vec4 brush(Ribbon r) { ${glsl} }
void main() {
  vec4 c = brush(Ribbon(clamp(vAcross.x / vAcross.y, -1., 1.), vInfo.y, vInfo.z, vInfo.w, vCol, vMore.y, vMore.x, vMore.z));
  gl_FragColor = max(c, vec4(0.)) * strength;
}`;
export const ribbonProgram = (glsl: string): ProgramText => ({
  vertex: ribbonVertex,
  fragment: ribbonFragment(glsl),
  attributes: ribbonLayout.map(([name]) => name),
  uniforms: ['view', 'turns', 'now', 'ends', 'seed', 'strength', 'beauty'],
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
  gl_FragColor = vec4(c * a * vMix.y, a * (1. - vMix.x)) * strength;
}`;
const cellUv = `vec2 cellAt(float cell, vec2 corner) {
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
  float age = max(0., now - aForm.w);
  float k = clamp(age / max(aMove.x, .01), 0., 1.);
  // Opens with a little life in it, and stays.
  float grown = 1. - pow(1. - k, 3.) * cos(k * 5.) ;
  float turn = aForm.y + aMove.y * .16 * sin(age * 1.3 + aForm.w * 7. + aPos.x) + (1. - k) * .9 * sign(aForm.y + .01);
  vec2 q = aCorner * aForm.x * grown;
  q = vec2(cos(turn)*q.x - sin(turn)*q.y, sin(turn)*q.x + cos(turn)*q.y);
  gl_Position = view * vec4(turned(aPos.xy + q), aPos.z, 1.);
  vAt = cellAt(aForm.z, aCorner);
  vA = aA; vB = aB; vC = aC;
  vMix = vec3(aMove.z, aMove.w, smoothstep(0., .25, k));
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
  float turn = aForm.y + aLife.w * age;
  float size = aForm.x * smoothstep(0., .12, k) * (1. - .5 * k);
  vec2 q = aCorner * size;
  q = vec2(cos(turn)*q.x - sin(turn)*q.y, sin(turn)*q.x + cos(turn)*q.y);
  gl_Position = view * vec4(turned(p + q), aPos.z, 1.);
  vAt = cellAt(aForm.z, aCorner);
  vA = aA; vB = aB; vC = aC;
  vMix = vec3(aLife.y, aLife.z, smoothstep(0., .1, k) * (1. - smoothstep(.55, 1., k)));
}`,
  fragment: stampFragment,
  attributes: sparkLayout.map(([name]) => name),
  uniforms: ['view', 'turns', 'now', 'strength'],
  samplers: ['atlas'],
};

export const programName = (brush: Pick<BrushDefinition, 'id'>): string => `pw ${brush.id}`;
