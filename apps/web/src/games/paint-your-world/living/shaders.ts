/** The programs of Living Art: one for everything that grows or moves, and those of the air. */
import type { Layout, ProgramText } from '../render/press';
import { CORNER } from './quads';

export const LAMPS = 6;
export const GUSTS = 4;

export const quadLayout: Layout = [
  ['aAt', 4], // x, y, flex, birth
  ['aOff', 4], // the corner from there, and its place in the picture (-1..1)
  ['aForm', 4], // cell, seconds to grow, sway, light
  ['aMore', 4], // gain, warp, phase, alpha
  ['aA', 3],
  ['aB', 3],
  ['aC', 3],
];
export const quadFloats = quadLayout.reduce((n, [, f]) => n + f, 0);
if (quadFloats !== CORNER) throw new Error('quads.ts and shaders.ts differ');

/** What lights up its surroundings: hands and fireflies. */
const lampsGlsl = `uniform vec4 lamps[${LAMPS}]; uniform vec3 lampCols[${LAMPS}];
vec3 lampAt(vec2 p) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < ${LAMPS}; i++) {
    if (lamps[i].z < .002) continue;
    vec2 d = p - lamps[i].xy; float k = 1. / (1. + dot(d, d) * lamps[i].w);
    sum += lampCols[i] * lamps[i].z * k * k;
  }
  return sum;
}`;
/** Wind: each gust pushes what is near it, and lets go like a spring. */
const windGlsl = `uniform vec4 gusts[${GUSTS}]; uniform float lively;
float windAt(vec2 p) {
  float push = 0.;
  for (int i = 0; i < ${GUSTS}; i++) { if (gusts[i].z == 0.) continue; vec2 d = p - gusts[i].xy; push += gusts[i].z * exp(-dot(d, d) * gusts[i].w); }
  return push;
}`;

export const quadProgram: ProgramText = {
  vertex: `precision highp float;
attribute vec4 aAt; attribute vec4 aOff; attribute vec4 aForm; attribute vec4 aMore;
attribute vec3 aA; attribute vec3 aB; attribute vec3 aC;
uniform mat4 view; uniform float now; uniform vec4 mirror; uniform float rest;
${lampsGlsl}
${windGlsl}
varying vec4 vAt; varying vec4 vForm; varying vec4 vMore; varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec3 vLamp;
void main() {
  float age = now - aAt.w;
  float k = clamp(age / max(aForm.y, .01), 0., 1.);
  vec2 q = aOff.xy;
  float turn = 0.;
  if (aForm.x < -.5) q *= .22 + .78 * smoothstep(0., 1., k);
  else {
    // Unfolds with a little life in it, and stays.
    q *= 1. - pow(1. - k, 3.) * cos(k * 5.);
    turn = aForm.z * lively * .10 * sin(now * .9 + aAt.x * 2.3 + aAt.y * 1.7) + (1. - k) * .8 * aForm.z;
  }
  float wind = windAt(aAt.xy);
  float breeze = lively * .16 * (sin(now * .55 + aAt.x * .42) + .5 * sin(now * .93 + aAt.x * .9 + aAt.y * .5));
  float push = rest * aAt.z * (breeze + wind);
  turn = rest * (turn - aForm.z * wind * .5);
  q = vec2(cos(turn) * q.x - sin(turn) * q.y, sin(turn) * q.x + cos(turn) * q.y);
  vec2 p = aAt.xy + q + vec2(push, -abs(push) * .22);
  vLamp = lampAt(p);
  // Its picture on the water.
  if (mirror.x > .5) p = vec2(p.x + .05 * sin(p.y * 5. + now * 1.1) * min(1., abs(p.y - mirror.y)), mirror.y - (p.y - mirror.y) * mirror.z);
  gl_Position = view * vec4(p, 0., 1.);
  vAt = vec4(aOff.zw, age, k);
  vForm = aForm; vForm.z = aAt.z; vMore = aMore;
  if (aForm.x > -.5) vMore.w *= smoothstep(0., .22, k);
  if (mirror.x > .5) vMore.w *= mirror.w;
  vA = aA; vB = aB; vC = aC;
}`,
  fragment: `precision highp float;
varying vec4 vAt; varying vec4 vForm; varying vec4 vMore; varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec3 vLamp;
uniform sampler2D atlas; uniform sampler2D noiseMap; uniform float now; uniform vec3 sun; uniform vec4 fog; uniform float dim; uniform float foot;
vec2 cellAt(float cell, vec2 at) {
  float col = mod(cell, 8.); float row = floor(cell / 8. + .001);
  return (vec2(col, row) + .5 + vec2(at.x, -at.y) * .49) / 8.;
}
void main() {
  vec2 at = vAt.xy;
  vec3 c; float a;
  if (vForm.x > -.5) {
    vec2 q = at;
    if (vMore.y > 0.) q.x += vMore.y * sin(q.y * 2.3 + vMore.z) * (1. - q.y) * .5;
    if (vMore.y < 0.) q.y -= vMore.y * sin(q.x * 2.6 + vMore.z) * (1. - q.x) * .5;
    // A body that bends never shows its neighbour in the atlas.
    float inside = vMore.y == 0. ? 1. : step(max(abs(q.x), abs(q.y)), .985);
    q = clamp(q, -1., 1.);
    vec3 t = texture2D(atlas, cellAt(vForm.x, q), -.6).rgb;
    float g = t.g * 2.;
    vec3 base = g < 1. ? mix(vA, vB, g) : mix(vB, vC, g - 1.);
    float s = t.r * 2.;
    c = s < 1. ? base * s : mix(base, vec3(max(1., max(base.r, max(base.g, base.b)))), s - 1.);
    a = t.b * inside;
    if (vForm.x < .5 && vForm.w < .01) c = base; // a soft shadow has no shine
  } else {
    // A round limb, lit from the side the light is on. What has not grown yet is not there.
    float side = at.x; float edge = fwidth(side) * 1.2;
    a = (1. - smoothstep(1. - edge, 1., abs(side))) * smoothstep(0., .06, vAt.z);
    float up = sqrt(max(0., 1. - side * side));
    float lit = clamp(.30 + .55 * up + side * sun.x * .55, 0., 1.);
    if (vForm.x > -1.5) {
      vec4 n = texture2D(noiseMap, vec2(side * .10 + at.y * .02, at.y * .16));
      float ridge = texture2D(noiseMap, vec2(side * .34, at.y * .05 + .3)).b;
      c = mix(vB, vA, lit * (.55 + .6 * n.r)) * (.72 + .5 * n.g);
      c *= 1. - .45 * ridge * up;
      c += vC * pow(max(0., side * sign(sun.x) + .12), 3.) * abs(sun.x) * sun.z;
    } else if (vForm.x > -2.5) {
      c = mix(vB, vA, lit);
      c += vC * pow(max(0., up - .25), 6.) * .35;
    } else if (vForm.x > -3.5) {
      // Water that runs along its way: clear in the middle, threads of light, foam at the edges.
      float s = at.y;
      float n = texture2D(noiseMap, vec2(side * .13 + s * .015, s * .055 - now * .060)).r;
      float m = texture2D(noiseMap, vec2(side * .42 - s * .02 + n * .10, s * .070 - now * .105)).b;
      float t = texture2D(noiseMap, vec2(side * .90 + n * .22, s * .045 - now * .085)).g;
      float thread = smoothstep(.56, .80, t) * up; float foam = smoothstep(.62, 1., abs(side) + (m - .5) * .7);
      c = mix(vB, vA, .28 + .80 * n * up);
      c += vC * (thread * .55 + foam * .30 + smoothstep(.62, .9, m) * .35 * up);
      a *= (1. - smoothstep(.55 + .35 * n, 1., abs(side))) * (.50 + .30 * up + .30 * max(thread, foam));
    } else {
      float dots = texture2D(noiseMap, vec2(side * .22, at.y * .30)).g;
      float vein = texture2D(noiseMap, vec2(side * .06 + .4, at.y * .09)).r;
      c = mix(vB, vA, lit * lit * (.45 + .75 * vein)) * (.50 + .75 * dots);
      c += vC * smoothstep(.62, .85, dots) * .45 * up;
      c += vC * pow(max(0., side * sign(sun.x) + .1), 3.) * .4;
    }
  }
  a *= vMore.w;
  c *= 1. + vLamp * 1.5;
  c += vLamp * .10;
  // Down between the stems it is darker, and takes the colour of the air.
  float low = foot * (1. - smoothstep(0., .22, vForm.z)) * (1. - vForm.w);
  c = mix(c * (1. - .55 * low), fog.rgb, fog.a + .16 * low);
  gl_FragColor = vec4(c * a * vMore.x, a * (1. - vForm.w)) * dim;
}`,
  attributes: quadLayout.map(([name]) => name),
  uniforms: [
    'view',
    'now',
    'mirror',
    'rest',
    'lamps',
    'lampCols',
    'gusts',
    'lively',
    'sun',
    'fog',
    'dim',
    'foot',
  ],
  samplers: ['atlas', 'noiseMap'],
};

/** Helpers every place may use. p is in the stage's units, `size` half of what is seen. */
const common = `precision highp float; varying vec2 vUV;
uniform sampler2D noiseMap; uniform vec2 size; uniform vec2 land; uniform float now;
vec4 noise(vec2 p) { return texture2D(noiseMap, p); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float cloud(vec2 p) { return noise(p).r * .56 + noise(p * 2.3 + .31).g * .28 + noise(p * 5.1 + .7).r * .16; }
float grain(vec2 at) { return (hash(at) - .5) / 120.; }
float glow(vec2 p, vec2 at, float r) { vec2 d = (p - at) / r; return exp(-dot(d, d)); }
float ridge(float x, float seed, float rough) {
  return (noise(vec2(x * .021 + seed, seed * 3.1)).r - .5) * 2. + (noise(vec2(x * .083 + seed * 2., .37)).g - .5) * rough + (noise(vec2(x * .33, seed)).r - .5) * rough * .35;
}`;

/** The sky, the light and whatever is far away: painted once. */
export const skyProgram = (glsl: string): ProgramText => ({
  fragment: `${common}
vec3 sky(vec2 p) { ${glsl} }
void main() {
  vec3 c = sky((vUV * 2. - 1.) * size);
  gl_FragColor = vec4(max(c + grain(gl_FragCoord.xy), 0.), 1.);
}`,
  uniforms: ['size', 'land', 'now'],
  samplers: ['noiseMap'],
});
/** The ground, with nothing where the far picture shows through: painted once. */
export const landProgram = (glsl: string): ProgramText => ({
  fragment: `${common}
vec4 ground(vec2 p) { ${glsl} }
void main() {
  vec4 c = ground((vUV * 2. - 1.) * size);
  gl_FragColor = clamp(vec4(c.rgb + grain(gl_FragCoord.xy) * c.a, c.a), 0., 1.);
}`,
  uniforms: ['size', 'land', 'now'],
  samplers: ['noiseMap'],
});
/** A veil of mist over what is painted so far. `band`: middle, height, strength, seed. */
export const hazeProgram: ProgramText = {
  fragment: `${common}
uniform vec3 tone; uniform vec4 band;
void main() {
  vec2 p = (vUV * 2. - 1.) * size;
  float d = (p.y - band.x) / band.y;
  float a = exp(-d * d) * band.z * (.45 + 1.1 * cloud(p * vec2(.05, .09) + band.w));
  a = clamp(a, 0., 1.);
  gl_FragColor = vec4(tone * a, a);
}`,
  uniforms: ['size', 'land', 'now', 'tone', 'band'],
  samplers: ['noiseMap'],
};

/** Every frame: far and near, and between them the air that moves. */
export const airProgram = (glsl: string): ProgramText => ({
  fragment: `${common}
uniform sampler2D farMap; uniform sampler2D nearMap; uniform vec2 lean; uniform float calm; uniform float fine;
${lampsGlsl}
vec3 farAt(vec2 uv) { return texture2D(farMap, (uv - .5) * .965 + .5 + lean * .012).rgb; }
vec4 nearAt(vec2 uv) { return texture2D(nearMap, (uv - .5) * .985 + .5 + lean * .0045); }
/* Light falling from a place outside the picture. */
float shafts(vec2 p, vec2 from, float turn, float wide) {
  vec2 d = p - from; float at = atan(d.x, -d.y) + turn;
  float a = noise(vec2(at * wide + now * .0035, .13)).r; float b = noise(vec2(at * wide * 2.3 - now * .005, .61)).g;
  return smoothstep(.50, .98, a * .62 + b * .5);
}
/* A band of mist that drifts. */
float mist(vec2 p, float y, float tall, float drift, float seed) {
  float d = (p.y - y) / tall; if (abs(d) > 2.4) return 0.;
  float n = noise(p * vec2(.045, .075) + vec2(now * drift + seed, seed)).r * .65 + noise(p * vec2(.10, .16) + vec2(-now * drift * .6, seed + now * .001)).g * .45;
  return exp(-d * d) * smoothstep(.22, .95, n);
}
vec3 air(vec2 uv, vec2 p) { ${glsl} }
void main() {
  vec2 p = (vUV * 2. - 1.) * size;
  vec3 c = air(vUV, p);
  vec3 lamp = lampAt(p);
  c *= 1. + lamp * 1.3; c += lamp * .035;
  gl_FragColor = vec4(max(c + grain(gl_FragCoord.xy), 0.), 1.);
}`,
  uniforms: ['size', 'land', 'now', 'lean', 'calm', 'fine', 'lamps', 'lampCols'],
  samplers: ['noiseMap', 'farMap', 'nearMap'],
});

/** Everything that has finished growing: one picture that still breathes and bends. */
export const stillProgram: ProgramText = {
  fragment: `precision highp float; varying vec2 vUV;
uniform sampler2D from; uniform sampler2D noiseMap; uniform vec2 size; uniform vec2 land; uniform float now; uniform float dim;
${lampsGlsl}
${windGlsl}
void main() {
  vec2 p = (vUV * 2. - 1.) * size;
  float high = clamp((p.y - land.y) / size.y, 0., 1.2);
  float n = texture2D(noiseMap, p * .05 + vec2(now * .012, -now * .007)).r - .5;
  float push = high * (n * .11 * lively + windAt(p) * .55);
  vec4 c = texture2D(from, vUV - vec2(push, -abs(push) * .15) / size * .5);
  vec3 lamp = lampAt(p);
  gl_FragColor = vec4(c.rgb * (1. + lamp * 1.5) + lamp * .10 * c.a, c.a) * dim;
}`,
  uniforms: ['size', 'land', 'now', 'lamps', 'lampCols', 'gusts', 'lively', 'dim'],
  samplers: ['from', 'noiseMap'],
};
/** Leaves very close to the viewer: soft, dark, and moving against the rest. */
export const frameProgram: ProgramText = {
  fragment: `precision highp float; varying vec2 vUV; uniform sampler2D from; uniform vec2 lean; uniform float dim;
void main() { gl_FragColor = texture2D(from, (vUV - .5) * .95 + .5 - lean * .012) * dim; }`,
  uniforms: ['lean', 'dim'],
  samplers: ['from'],
};
