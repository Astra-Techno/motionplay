/** Two programs: things of the atlas that move by themselves, and words that write themselves. */
import type { Layout, ProgramText } from '../render/press';

export const decorLayout: Layout = [
  ['aPos', 2],
  ['aCorner', 2],
  ['aForm', 4], // size, turn, cell, birth
  ['aMove', 4], // which, how much, light, gain
  ['aA', 3],
  ['aB', 3],
  ['aC', 3],
];
/** Seconds a balloon or a lantern flies. */
export const FLIGHT = 11;

/** Everything follows from the clock: nothing is sent to the chip while it moves. */
export const decorProgram: ProgramText = {
  attributes: decorLayout.map(([name]) => name),
  uniforms: ['view', 'room', 'now', 'flow', 'strength'],
  samplers: ['atlas'],
  vertex: `precision highp float;
attribute vec2 aPos; attribute vec2 aCorner; attribute vec4 aForm; attribute vec4 aMove;
attribute vec3 aA; attribute vec3 aB; attribute vec3 aC;
uniform mat4 view; uniform vec2 room; uniform float now; uniform float flow;
varying vec2 vAt; varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec3 vMix;
void main() {
  float age = now - aForm.w;
  float k = clamp(age / 1.5, 0., 1.);
  if (age <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float grown = 1. - pow(1. - k, 3.) * cos(k * 5.);
  float own = aPos.x * 3.7 + aPos.y * 2.3 + aForm.y;
  float kind = aMove.x; float much = aMove.y;
  vec2 p = aPos; vec2 q = aCorner * aForm.x * grown; float turn = aForm.y; float seen = smoothstep(0., .3, k); float shade = 1.;
  if (kind < .5) turn += .06 * much * sin(flow * .9 + own) + (1. - k) * .7;
  else if (kind < 1.5) {
    // Hangs from its upper edge; a breath of air goes along the whole line.
    turn += .11 * much * sin(flow * .8 + p.x * .55 + p.y * .35);
    p.x += .07 * much * (room.y - p.y) * .16 * sin(flow * .8 + p.x * .55 + p.y * .35);
  } else if (kind < 2.5) {
    p += much * vec2(.07 * sin(flow * .47 + own), .12 * sin(flow * .62 + own * 1.7));
    turn += .07 * much * sin(flow * .55 + own);
  } else if (kind < 3.5) {
    // Lamps and glints: slow, soft, each in its own time.
    shade = 1. + .26 * much * sin(flow * 1.15 + own * 3.1) * cos(flow * .43 + own);
  } else if (kind < 4.5) {
    float high = room.y * 1.15;
    p.y = high - mod(high - aPos.y + flow * (.26 + .20 * much), high * 2.);
    p.x += .34 * sin(flow * .5 * much + own);
    float over = cos(flow * 1.25 * much + own * 5.);
    q.x *= mix(.25, 1., abs(over)); shade = .74 + .34 * abs(over); turn += flow * .24 * (much - .9);
    seen *= smoothstep(high, high * .86, abs(p.y));
  } else if (kind < 5.5) {
    float high = room.y * 1.12;
    p.y = mod(aPos.y + high + flow * (.20 + .20 * much), high * 2.) - high;
    p.x += .22 * sin(flow * .7 + own);
    seen *= smoothstep(high, high * .7, abs(p.y));
  } else {
    // Set free: takes its time to leave the hand, then goes up and away.
    float u = age / ${FLIGHT.toFixed(1)};
    p.y += (age + 1.4 * (exp(-age * .7) - 1.)) * (.62 + .34 * much);
    p.x += .30 * sin(age * .7 + own) * min(1., age * .4) + (much - .8) * age * .16;
    turn += .10 * sin(age * .9 + own);
    q *= mix(1., .72, u);
    seen *= 1. - smoothstep(.72, 1., u);
  }
  q = vec2(cos(turn) * q.x - sin(turn) * q.y, sin(turn) * q.x + cos(turn) * q.y);
  gl_Position = view * vec4(p + q, 0., 1.);
  float cell = aForm.z; float col = mod(cell, 8.); float row = floor(cell / 8. + .001);
  vAt = (vec2(col, row) + .5 + vec2(aCorner.x, -aCorner.y) * .49) / 8.;
  vA = aA; vB = aB; vC = aC;
  vMix = vec3(aMove.z, aMove.w * shade, seen);
}`,
  fragment: `precision highp float;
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
  float held = .5 * vMix.x * (1. - exp(-max(lit.r, max(lit.g, lit.b))));
  gl_FragColor = vec4(lit, a * (1. - vMix.x) + held) * strength;
}`,
};

export const titleLayout: Layout = [
  ['aPos', 2],
  ['aUv', 2],
];
export const titleProgram: ProgramText = {
  attributes: ['aPos', 'aUv'],
  uniforms: ['view', 'box', 'written', 'gone', 'gain', 'flow'],
  samplers: ['words', 'noiseMap'],
  vertex: `precision highp float; attribute vec2 aPos; attribute vec2 aUv;
uniform mat4 view; uniform vec4 box; varying vec2 vUV;
void main() { vUV = aUv; gl_Position = view * vec4(box.xy + aPos * box.zw, 0., 1.); }`,
  fragment: `precision highp float; varying vec2 vUV;
uniform sampler2D words; uniform sampler2D noiseMap;
uniform float written; uniform float gone; uniform float gain; uniform float flow;
void main() {
  vec4 c = texture2D(words, vUV);
  // The light goes along the line like a pen, a little ahead in the upper rows.
  float way = vUV.x * .82 + (1. - vUV.y) * .18 + (texture2D(noiseMap, vUV * vec2(1.3, .5)).r - .5) * .05;
  float pen = written * 1.16 - way;
  float there = smoothstep(0., .10, pen);
  float ink = max(c.r, max(c.g, c.b));
  vec3 lit = c.rgb * gain * there;
  lit += (c.rgb + vec3(1., .8, .5) * ink) * exp(-pen * pen * 420.) * 1.3 * step(written, .999);
  // Now and then a glance of light goes over the finished letters.
  float glance = fract(flow / 11.) * 2.6 - .8;
  lit += c.rgb * .42 * exp(-pow((vUV.x + vUV.y * .22 - glance) * 9., 2.));
  gl_FragColor = vec4(lit, c.a * there) * (1. - gone);
}`,
};
