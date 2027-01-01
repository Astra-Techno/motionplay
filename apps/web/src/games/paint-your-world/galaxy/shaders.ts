/** The programs of Galaxy Creator. Every place is seen through the same eye (see camera.ts). */
import type { Layout, ProgramText } from '../render/press';

export const corner: readonly [string, number] = ['aCorner', 2];
/** born, when it began to go, seconds it takes (below 0: taken away, above: into the far picture), movement. */
const life: readonly [string, number] = ['aLife', 4];

const eye = `precision highp float;
uniform mat4 cam; uniform vec4 lens; uniform float now;
vec3 toEye(vec3 p) { return (cam * vec4(p, 1.)).xyz; }
float nearer(vec3 c) { return lens.x / max(1., lens.x - c.z); }
vec4 onScreen(vec2 at) { return vec4(at * lens.yz, 0., 1.); }`;
/**
 * How much of a thing is drawn. pick.x 0: as it is seen; 1: the share that goes into the far
 * picture since pick.w; 2: what was there already at pick.w. Only movements from pick.y to pick.z.
 */
const seen = `attribute vec4 aLife; uniform vec4 pick;
float part(float grow) {
  float k = clamp((now - aLife.y) / abs(aLife.z), 0., 1.);
  if (pick.x < .5) return smoothstep(0., grow, now - aLife.x) * (1. - k);
  if (aLife.z < 0. || aLife.w < pick.y || aLife.w >= pick.z) return 0.;
  float before = clamp((pick.w - aLife.y) / aLife.z, 0., 1.);
  return pick.x < 1.5 ? k - before : before;
}
const vec4 NOWHERE = vec4(2., 2., 2., 1.);`;
const noise = `uniform sampler2D noiseMap;
vec4 noise(vec2 p) { return texture2D(noiseMap, p); }`;
const eyeUniforms = ['cam', 'lens', 'now'] as const;

const text = (
  layout: Layout,
  vertex: string,
  fragment: string,
  uniforms: readonly string[] = [],
  samplers: readonly string[] = ['noiseMap'],
): ProgramText => ({
  vertex,
  fragment,
  attributes: layout.map(([name]) => name),
  uniforms: [...eyeUniforms, ...uniforms],
  samplers,
});

// ---- Nebula: soft clouds that share one field of noise, so that neighbours grow together

export const puffLayout: Layout = [
  corner,
  ['aPos', 3],
  ['aForm', 4], // size, angle, stretch, seed
  life,
  ['aA', 4], // colour, light
  ['aB', 3],
  ['aC', 3],
];
export const puffProgram = text(
  puffLayout,
  `${eye}
attribute vec2 aCorner; attribute vec3 aPos; attribute vec4 aForm; attribute vec4 aA; attribute vec3 aB; attribute vec3 aC;
${seen}
varying vec2 vQ; varying vec2 vP; varying vec4 vA; varying vec3 vB; varying vec3 vC; varying float vK;
void main() {
  float k = part(1.8);
  if (k <= 0.) { gl_Position = NOWHERE; return; }
  float young = pick.x < .5 ? smoothstep(0., 2.2, now - aLife.x) : 1.;
  vec2 q = aCorner * vec2(aForm.z, 1. / sqrt(aForm.z)) * aForm.x * (.72 + .28 * young);
  float c = cos(aForm.y), s = sin(aForm.y);
  q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  vec3 e = toEye(aPos);
  gl_Position = onScreen((e.xy + q) * nearer(e));
  vQ = aCorner;
  // Depth moves the field a little: two sheets never show the same threads.
  vP = aPos.xy + q + aPos.z * vec2(1.7, 2.9);
  vA = aA; vB = aB; vC = aC; vK = k;
}`,
  `precision highp float;
varying vec2 vQ; varying vec2 vP; varying vec4 vA; varying vec3 vB; varying vec3 vC; varying float vK;
uniform float now; ${noise}
void main() {
  float r2 = dot(vQ, vQ);
  if (r2 >= 1.) discard;
  float fall = (1. - r2) * (1. - r2);
  vec2 p = vP * .061;
  vec4 a = noise(p + vec2(now * .0009, -now * .0006));
  vec4 b = noise(p * 2.3 + (a.rg - .5) * .42 + vec2(.3, .1));
  vec4 c = noise(p * 5.9 + (b.rg - .5) * .30 + a.g * .1);
  vec4 f = noise(p * 14. + (c.rg - .5) * .22);
  float body = a.r * .42 + b.g * .36 + c.r * .22;
  float cloud = smoothstep(.34, .86, body + fall * .34 - .12) * fall;
  // Threads of light where the gas is folded, and lanes of dust in front of it.
  float threads = b.b * .5 + c.b * .75 + f.b * .35;
  float lane = smoothstep(.50, .70, c.g * .55 + b.r * .45 + (f.r - .5) * .16);
  vec3 col = mix(vA.rgb, vB, smoothstep(.32, .74, a.g * .6 + b.r * .4));
  vec3 light = col * cloud * (.30 + .75 * threads);
  light += vC * pow(threads, 2.) * cloud * cloud * .85;
  light *= mix(1., .16, lane) * (.80 + .4 * f.g);
  float dark = lane * cloud * .34;
  gl_FragColor = vec4(light * vA.w, dark) * vK;
}`,
  ['pick'],
);

// ---- Stars: from grains of dust to suns with fine rays

export const starLayout: Layout = [
  corner,
  ['aPos', 3],
  ['aFrom', 3],
  ['aForm', 3], // size, seed, 1 for a sun
  life,
  ['aCol', 3],
];
export const starProgram = text(
  starLayout,
  `${eye}
attribute vec2 aCorner; attribute vec3 aPos; attribute vec3 aFrom; attribute vec3 aForm; attribute vec3 aCol;
${seen}
uniform vec2 slice;
varying vec2 vQ; varying vec4 vCol; varying vec4 vMore;
void main() {
  float k = part(aForm.z > .5 ? .5 : .9);
  if (k <= 0.) { gl_Position = NOWHERE; return; }
  float age = pick.x < .5 ? now - aLife.x : 99.;
  vec3 e = toEye(mix(aFrom, aPos, 1. - exp(-age * 1.9)));
  if (e.z < slice.x || e.z >= slice.y) { gl_Position = NOWHERE; return; }
  float wide = aForm.z > .5 ? 15. : 3.4;
  gl_Position = onScreen((e.xy + aCorner * aForm.x * wide) * nearer(e));
  vQ = aCorner * wide;
  float slow = sin(now * (.5 + aForm.y * .9) + aForm.y * 40.);
  vCol = vec4(aCol, k * (1. + (aForm.z > .5 ? .07 : .26) * slow));
  vMore = vec4(aForm.z, age, aForm.y, aForm.x);
}`,
  `precision highp float;
varying vec2 vQ; varying vec4 vCol; varying vec4 vMore; uniform float now; uniform float glint; ${noise}
float ray(vec2 q, float thin, float far) { return exp(-abs(q.y) * thin) * exp(-abs(q.x) * far) * (1. - exp(-abs(q.x) * 2.)); }
void main() {
  float r = length(vQ);
  if (vMore.x < .5) {
    float d = exp(-r * r * 1.15) * 1.5 + exp(-r * 1.6) * .22;
    gl_FragColor = vec4(mix(vCol.rgb, vec3(1.), exp(-r * r * 2.8) * .38) * d * smoothstep(3.4, 2.4, r) * vCol.a, 0.);
    return;
  }
  float age = vMore.y;
  // Dust gathers and turns, warms up, and then the star is lit.
  float lit = smoothstep(.55, 2.2, age);
  float gone = smoothstep(15., 8., r);
  vec2 q = vec2(cos(.13) * vQ.x - sin(.13) * vQ.y, sin(.13) * vQ.x + cos(.13) * vQ.y);
  vec2 d = vec2(q.x + q.y, q.y - q.x) * .7071;
  float core = exp(-r * r * 1.5) * 2.1 + exp(-r * r * .42) * .42;
  float halo = .30 / (1. + r * r * .75) + .050 * exp(-r * .22);
  float rays = (ray(q, 6.5, .30) + ray(q.yx, 6.5, .36)) * .95 + (ray(d, 9., .8) + ray(d.yx, 9., .8)) * .4;
  vec3 warm = mix(vec3(1., .28, .08), vCol.rgb, smoothstep(.8, 2.4, age));
  vec3 c = mix(warm, vec3(1.), exp(-r * r * 1.1) * .8 * lit) * core * (.12 + .88 * lit);
  c += warm * halo * (.35 + .65 * lit);
  // The rays split the colours a little towards their ends.
  c += mix(warm, vec3(.55, .72, 1.), smoothstep(1., 7., r) * .5) * rays * lit * glint * (1. + .4 * smoothstep(1.4, 2., age) * smoothstep(3.6, 2., age));
  float in1 = smoothstep(0., .4, age) * smoothstep(2.3, 1.1, age);
  if (in1 > 0.) {
    float turn = atan(vQ.y, vQ.x); float shrink = r / (1.2 + 7. * exp(-age * 1.35));
    float arm = noise(vec2(turn / 6.28318 * 2. + shrink * .35 + now * .06, shrink * .16 + vMore.z)).b;
    c += warm * arm * exp(-pow(shrink - 1., 2.) * 3.) * in1 * .75;
  }
  gl_FragColor = vec4(c * gone * vCol.a, 0.);
}`,
  ['pick', 'glint', 'slice'],
);

// ---- Constellations

export const linkLayout: Layout = [
  corner,
  ['aPos', 3],
  ['aEnd', 3],
  life,
  ['aCol', 4], // colour, seed; below 0 it is still in the hand
];
export const linkProgram = text(
  linkLayout,
  `${eye}
attribute vec2 aCorner; attribute vec3 aPos; attribute vec3 aEnd; attribute vec4 aCol;
${seen}
varying vec3 vAt; varying vec4 vCol; varying float vK;
void main() {
  float k = part(.35);
  if (k <= 0.) { gl_Position = NOWHERE; return; }
  vec3 a = toEye(aPos), b = toEye(aEnd);
  vec2 p = a.xy * nearer(a), q = b.xy * nearer(b);
  float far = max(length(q - p), .001); vec2 dir = (q - p) / far;
  float half_ = .16;
  float s = mix(-half_, far + half_, aCorner.x * .5 + .5);
  gl_Position = onScreen(p + dir * s + vec2(-dir.y, dir.x) * aCorner.y * half_);
  vAt = vec3(s, aCorner.y * half_, far);
  vCol = aCol;
  vK = k * (pick.x < .5 ? 1. : 1.);
}`,
  `precision highp float;
varying vec3 vAt; varying vec4 vCol; varying float vK; uniform float now; uniform float age;
void main() {
  float s = vAt.x, far = vAt.z, d = abs(vAt.y);
  float loose = step(vCol.w, -.5);
  // A gap at the stars, as on an old chart of the sky.
  float room = min(.26, far * .22);
  float in1 = smoothstep(room * .6, room * 1.3, s) * mix(smoothstep(room * .6, room * 1.3, far - s), 1., loose);
  float line = exp(-d * d * 5200.) * .62 + exp(-d * 30.) * .34;
  float way = fract(now * .11 + vCol.w) * 1.5 - .25;
  float pulse = exp(-pow((s / far - way) * 5., 2.));
  float breathe = .82 + .18 * sin(now * .9 + vCol.w * 20.);
  vec3 c = vCol.rgb * line * in1 * (breathe + pulse * .9);
  if (loose > .5) c *= .35 + .65 * smoothstep(0., 1., s / far);
  gl_FragColor = vec4(c * vK * smoothstep(.16, .1, d), 0.);
}`,
  ['pick'],
  [],
);

// ---- Asteroids

export const rockLayout: Layout = [
  corner,
  ['aPos', 3],
  ['aU', 3],
  ['aV', 3],
  ['aForm', 4], // size, seed, phase, speed
  life,
  ['aCol', 3],
];
export const rockProgram = text(
  rockLayout,
  `${eye}
attribute vec2 aCorner; attribute vec3 aPos; attribute vec3 aU; attribute vec3 aV; attribute vec4 aForm; attribute vec3 aCol;
uniform vec3 sun; uniform vec2 slice;
${seen}
varying vec2 vQ; varying vec3 vCol; varying vec3 vSun; varying vec2 vMore;
void main() {
  float k = part(1.2);
  if (k <= 0.) { gl_Position = NOWHERE; return; }
  // Stones cover what is behind them: the share grows over what the far picture has already.
  if (pick.x > .5 && pick.x < 1.5) k /= max(.001, 1. - clamp((pick.w - aLife.y) / aLife.z, 0., 1.));
  float a = aForm.z + aForm.w * ((pick.x < .5 ? now : aLife.y + aLife.z) - aLife.x);
  vec3 p = aPos + aU * cos(a) + aV * sin(a);
  float drift = step(dot(aU, aU), .0001);
  p += drift * vec3(sin(now * .11 + aForm.y * 30.), cos(now * .09 + aForm.y * 50.), 0.) * .06;
  vec3 e = toEye(p);
  if (e.z < slice.x || e.z >= slice.y) { gl_Position = NOWHERE; return; }
  gl_Position = onScreen((e.xy + aCorner * aForm.x * 1.25) * nearer(e));
  vQ = aCorner * 1.25;
  vec3 to = toEye(mix(aPos, sun, drift)) - e; to.z += length(to) * .35;
  vSun = normalize(to + vec3(0., 0., .0001));
  vCol = aCol; vMore = vec2(aForm.y, k);
}`,
  `precision highp float;
varying vec2 vQ; varying vec3 vCol; varying vec3 vSun; varying vec2 vMore; uniform float now; ${noise}
void main() {
  float turn = now * (.10 + .22 * vMore.x) + vMore.x * 40.;
  vec2 q = vec2(cos(turn) * vQ.x - sin(turn) * vQ.y, sin(turn) * vQ.x + cos(turn) * vQ.y);
  q *= vec2(1., 1.18 + .3 * vMore.x);
  float r = length(q); vec2 d = q / max(r, .001);
  float edge = .66 + .30 * noise(d * .11 + vMore.x * 7.).r + .10 * noise(d * .34 + vMore.x * 3.).g;
  float soft = fwidth(r) * 1.2;
  float cover = 1. - smoothstep(edge - soft, edge + soft, r);
  if (cover <= 0.) discard;
  float k = clamp(r / edge, 0., 1.);
  vec2 s = q * .16 + vMore.x * 9.;
  vec2 bump = vec2(noise(s + vec2(.012, 0.)).r - noise(s - vec2(.012, 0.)).r, noise(s + vec2(0., .012)).r - noise(s - vec2(0., .012)).r);
  vec3 n = normalize(vec3(d * k * 1.05 - bump * 3.2, sqrt(max(0., 1. - k * k)) + .18));
  n.xy = vec2(cos(turn) * n.x + sin(turn) * n.y, -sin(turn) * n.x + cos(turn) * n.y);
  float lit = max(0., dot(n, vSun));
  vec3 c = vCol * (.05 + 1.25 * lit) * (.6 + .7 * noise(s * 2.).g);
  c += vec3(1., .72, .45) * pow(1. - n.z, 3.) * lit * .35;
  gl_FragColor = vec4(c, 1.) * cover * vMore.y;
}`,
  ['pick', 'sun', 'slice'],
);

// ---- Ways around a star: a fine line that glows behind its world, or the dust of a belt

export const LOOP = 161;
export const loopLayout: Layout = [['aLoop', 2]];
export const loopProgram = text(
  loopLayout,
  `${eye}
attribute vec2 aLoop; uniform vec3 centre; uniform vec3 axisU; uniform vec3 axisV; uniform vec4 form; // half width, angle of the world, kind, strength
varying vec3 vAt;
vec2 at(float t) { vec3 e = toEye(centre + axisU * cos(t) + axisV * sin(t)); return e.xy * nearer(e); }
void main() {
  float t = aLoop.x * 6.2831853;
  vec2 p = at(t); vec2 d = at(t + .02) - at(t - .02);
  d /= max(length(d), .00001);
  gl_Position = onScreen(p + vec2(-d.y, d.x) * aLoop.y * form.x);
  vAt = vec3(aLoop.x, aLoop.y, fract((form.y - t) / 6.2831853));
}`,
  `precision highp float; varying vec3 vAt; uniform vec4 form; uniform vec3 colour; uniform float now; ${noise}
void main() {
  float d = abs(vAt.y); vec3 c;
  if (form.z < .5) {
    float tail = .10 + .95 * pow(1. - vAt.z, 5.) * smoothstep(0., .012, vAt.z);
    c = colour * (exp(-d * d * 42.) * .85 + exp(-d * 4.5) * .16) * tail;
  } else {
    vec4 n = noise(vec2(vAt.x * 3. - now * form.y, vAt.y * .11 + .3)); vec4 m = noise(vec2(vAt.x * 9. - now * form.y * 3., vAt.y * .4));
    c = colour * exp(-d * d * 4.) * (.08 + .62 * n.r * m.g);
  }
  gl_FragColor = vec4(c * smoothstep(1., .8, d) * form.w, 0.);
}`,
  ['centre', 'axisU', 'axisV', 'form', 'colour'],
);

// ---- One quad with everything in uniforms

export const quadLayout: Layout = [corner];
const quadVertex = `${eye}
attribute vec2 aCorner; uniform vec3 at; uniform vec4 box; // half width, half height, turn
varying vec2 vQ; varying vec2 vUV;
void main() {
  vec2 q = aCorner * box.xy;
  q = vec2(cos(box.z) * q.x - sin(box.z) * q.y, sin(box.z) * q.x + cos(box.z) * q.y);
  gl_Position = onScreen(at.xy + q);
  vQ = aCorner * box.xy; vUV = gl_Position.xy * .5 + .5;
}`;
const own = (
  fragment: string,
  uniforms: readonly string[],
  samplers: readonly string[] = ['noiseMap'],
): ProgramText => text(quadLayout, quadVertex, fragment, ['at', 'box', ...uniforms], samplers);

/** A world: `q` in its own radius. */
export const planetProgram = own(
  `precision highp float; varying vec2 vQ; varying vec2 vUV; uniform float now; ${noise}
uniform sampler2D mist;
uniform vec4 form;   // radius, look, seed, spin
uniform vec4 pose;   // tilt, lean, ring, strength
uniform vec4 sun;    // towards the light, haze
uniform vec3 sunCol; uniform vec3 cA; uniform vec3 cB; uniform vec3 cC;
vec4 field(vec3 p) {
  vec3 w = p * p; w *= w; w /= w.x + w.y + w.z;
  return noise(p.yz) * w.x + noise(p.zx + .37) * w.y + noise(p.xy + .71) * w.z;
}
vec4 around(vec3 o, float k) {
  vec3 w = o * o; w *= w; w /= w.x + w.y + w.z; vec3 p = o * k + form.z * 7.;
  return noise(p.yz) * w.x + noise(p.zx + .37) * w.y + noise(p.xy + .71) * w.z;
}
float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float craters(vec3 o, float k) {
  vec3 p = o * k + form.z * 11.; vec3 c = floor(p - .5); float h = 0.;
  for (int i = 0; i < 8; i++) {
    vec3 cell = c + vec3(mod(float(i), 2.), mod(floor(float(i) * .5), 2.), floor(float(i) * .25));
    vec3 at = cell + .5 + (vec3(hash(cell), hash(cell + 7.), hash(cell + 13.)) - .5) * .7;
    float size = .14 + .30 * hash(cell + 3.); float d = length(p - at) / size;
    h += (smoothstep(1.15, .95, d) * -.9 + exp(-pow((d - 1.) * 5., 2.)) * .8) * size;
  }
  return h;
}
vec3 skyOf() { return form.y < .5 ? mix(cC, vec3(1., .8, .6), .3) : form.y < 1.5 ? vec3(.28, .56, 1.) : form.y < 2.5 ? vec3(.5, .42, .36) * .25 : form.y < 3.5 ? vec3(1., .32, .08) : vec3(.5, .86, 1.); }
float ringAt(float r) {
  float in1 = smoothstep(1.32, 1.36, r) * (1. - smoothstep(2.22, 2.32, r));
  float bands = noise(vec2(r * .43 + form.z, .3)).r * .55 + noise(vec2(r * 1.9, form.z)).g * .45;
  float gap = 1. - .92 * smoothstep(.018, .008, abs(r - 1.93));
  return in1 * gap * smoothstep(.18, .72, bands) * mix(.55, 1., smoothstep(1.3, 1.6, r));
}
void main() {
  vec2 q = vQ / form.x; float r = length(q); float px = fwidth(r);
  float ct = cos(pose.x), st = sin(pose.x), cl = cos(pose.y), sl = sin(pose.y);
  vec3 axis = vec3(-st * cl, ct * cl, sl); // the world's own north, as the eye sees it
  vec3 light = sun.xyz; vec4 col = vec4(0.);
  vec3 sky = skyOf();
  if (r < 1. + px) {
    vec2 e = q * min(1., .9995 / max(r, .001));
    vec3 n = vec3(e, sqrt(max(0., 1. - dot(e, e))));
    // Into the world's own directions, then round with its day.
    vec3 u = vec3(ct * n.x + st * n.y, -st * n.x + ct * n.y, n.z);
    u = vec3(u.x, cl * u.y + sl * u.z, -sl * u.y + cl * u.z);
    float day = now * form.w + form.z * 9.; vec3 o = vec3(cos(day) * u.x + sin(day) * u.z, u.y, -sin(day) * u.x + cos(day) * u.z);
    vec3 base; vec3 glow = vec3(0.); vec3 nn = n; float shine = 0.;
    if (form.y < .5) {
      vec4 t = around(o * vec3(1., 2.2, 1.), .16); vec4 f = around(o * vec3(1., 3.6, 1.) + t.rgb * .22, .52);
      float lat = o.y + (t.r - .5) * .13 + (f.r - .5) * .055;
      float b = noise(vec2(form.z, lat * .42)).r * .62 + noise(vec2(form.z + .4, lat * 1.35)).g * .38;
      base = mix(cA, cB, smoothstep(.24, .50, b)); base = mix(base, cC, smoothstep(.52, .78, b));
      base *= .82 + .36 * f.g; base = mix(base, cC * 1.05, pow(f.b, 2.) * .10);
      vec3 spot = normalize(vec3(.55, -.36, .75)); vec2 s = vec2(dot(o - spot, vec3(.8, 0., -.6)), (o.y - spot.y) * 1.75); float ds = length(s) * step(0., dot(o, spot));
      if (dot(o, spot) > 0.) { float a = atan(s.y, s.x) + ds * 14.; float swirl = .5 + .5 * sin(a * 2. + ds * 40.); base = mix(base, mix(mix(cA, vec3(.8, .22, .1), .6), cC, swirl * .4), smoothstep(.27, .20, ds)); base = mix(base, cC, exp(-pow((ds - .27) * 22., 2.)) * .6); }
      base = mix(base, base * vec3(.55, .62, .82), smoothstep(.55, 1., abs(o.y)));
    } else if (form.y < 1.5) {
      vec4 a = around(o, .27); vec4 b = around(o + a.rgb * .12, .78); vec4 d = around(o, 2.1);
      float h = a.r * .55 + b.g * .33 + d.r * .12; float land = smoothstep(.505, .525, h);
      vec3 sea = mix(cA, cA * vec3(2., 2.8, 2.) + vec3(0., .07, .08), smoothstep(.38, .505, h));
      vec3 ground = mix(cB, cC, smoothstep(.54, .66, h + (d.g - .5) * .12)); ground = mix(ground, vec3(.86), smoothstep(.70, .78, h));
      base = mix(sea, ground, land); base = mix(base, vec3(.92, .96, 1.), smoothstep(.80, .88, abs(o.y) + (b.r - .5) * .16));
      shine = (1. - land) * .9;
      vec3 co = vec3(cos(now * .02) * o.x + sin(now * .02) * o.z, o.y, -sin(now * .02) * o.x + cos(now * .02) * o.z);
      vec4 w = around(co * vec3(1., 1.7, 1.), .34); vec4 v = around(co * vec3(1., 1.6, 1.) + w.rgb * .35, 1.05);
      float cloud = smoothstep(.50, .74, w.g * .5 + v.r * .38 + v.b * .3); base = mix(base, vec3(.95, .97, 1.), cloud * .88); shine *= 1. - cloud;
      glow += vec3(1., .62, .25) * land * (1. - cloud) * step(.80, d.a * .4 + b.b * .8) * .55;
    } else if (form.y < 2.5) {
      vec4 a = around(o, .3); vec4 b = around(o, 1.1);
      float h = craters(o, 2.1) + craters(o, 4.6) * .6; float s = .035;
      vec3 tx = normalize(cross(vec3(.01, 1., .02), o)); vec3 ty = cross(o, tx);
      float hx = craters(o + tx * s, 2.1) + craters(o + tx * s, 4.6) * .6 - h; float hy = craters(o + ty * s, 2.1) + craters(o + ty * s, 4.6) * .6 - h;
      vec3 nx = normalize(cross(axis, n) + .0001); vec3 ny = cross(n, nx); nn = normalize(n - (nx * hx + ny * hy) * 4.2);
      base = mix(cA, cB, smoothstep(.3, .65, a.r)); base = mix(base, cC, smoothstep(.45, .9, b.r) * .55 + max(0., h) * .9); base *= .75 + .5 * b.g;
    } else if (form.y < 3.5) {
      vec4 a = around(o, .28); vec4 b = around(o + a.rgb * .2, .85); vec4 d = around(o, 2.4);
      base = mix(cA, cB, smoothstep(.3, .8, b.r)) * (.7 + .6 * d.g);
      float crack = pow(b.b, 1.5) * smoothstep(.36, .62, a.g) + pow(a.b, 3.) * .5; float slow = .8 + .2 * sin(now * .7 + a.r * 14.);
      glow = mix(vec3(.9, .10, .01), vec3(1., .62, .16), smoothstep(.35, .9, crack)) * crack * 1.9 * slow;
    } else {
      vec4 a = around(o * vec3(1., 2.6, 1.), .16); vec4 b = around(o * vec3(1., 4., 1.) + a.rgb * .25, .5);
      float t = a.r * .7 + b.g * .3 + o.y * .16;
      base = mix(cA, cB, smoothstep(.25, .75, t)); base = mix(base, cC, pow(b.b, 2.) * .28 + smoothstep(.62, .9, a.g) * .25); base *= .8;
    }
    float raw = dot(nn, light); float lit = smoothstep(-.10, 1., raw); lit = lit * .85 + max(0., raw) * .4;
    // A ball of air is darker towards its edge.
    lit *= .58 + .42 * n.z;
    if (pose.z > .5) {
      // The rings throw their shadow on the world.
      float s = -dot(n, axis) / (dot(light, axis) + .0001);
      if (s > 0.) lit *= 1. - .72 * ringAt(length(n + light * s));
    }
    vec3 c = base * sunCol * lit * 1.22 + base * .018;
    c += glow * (form.y < 1.5 ? smoothstep(.12, -.12, raw) : 1.);
    vec3 half_ = normalize(light + vec3(0., 0., 1.)); c += sunCol * shine * pow(max(0., dot(n, half_)), 60.) * .9 * step(0., raw);
    // Air at the edge, only where the sun is.
    float edge = pow(1. - n.z, 2.6); c += sky * sunCol * edge * smoothstep(-.35, .7, dot(n, light)) * 1.05;
    // The edge turned away from the sun is not lost in the dark.
    c += sky * pow(1. - n.z, 5.) * .07;
    c = mix(c, texture2D(mist, vUV).rgb * .6, sun.w);
    float cover = 1. - smoothstep(1. - px, 1. + px, r);
    col = vec4(c, 1.) * cover;
  }
  if (r > 1. - px) {
    float air = exp(-(r - 1.) * (form.y > 1.5 && form.y < 2.5 ? 60. : 15.)) * .42 + exp(-(r - 1.) * 5.) * .05;
    float side = smoothstep(-.35, .85, dot(vec3(q / r, .15), light));
    col.rgb += sky * sunCol * air * side * smoothstep(1.62, 1.2, r) * smoothstep(1. - px, 1. + px, r);
  }
  if (pose.z > .5) {
    float z = -(axis.x * q.x + axis.y * q.y) / (abs(axis.z) < .02 ? .02 : axis.z);
    vec3 p = vec3(q, z); float rr = length(p); float ring = ringAt(rr);
    bool front = r >= 1. || z > sqrt(max(0., 1. - r * r));
    if (ring > 0. && front) {
      float t = dot(p, light); float shade = 1.;
      if (t < 0.) shade = smoothstep(.93, 1.06, length(p - light * t));
      vec3 dust = mix(cB, cC, noise(vec2(rr * .9, form.z + .2)).r) * 1.05 + .04;
      float a = ring * .86; float through = .55 + .45 * abs(dot(light, axis));
      vec3 c = dust * sunCol * (.05 + 1.05 * shade * through);
      col = vec4(c, 1.) * a + col * (1. - a);
    }
  }
  gl_FragColor = col * pose.w;
}`,
  ['form', 'pose', 'sun', 'sunCol', 'cA', 'cB', 'cC'],
  ['noiseMap', 'mist'],
);

/** A comet: `q` along its tail and across, in units. */
export const cometProgram = own(
  `precision highp float; varying vec2 vQ; varying vec2 vUV; uniform float now; ${noise}
uniform vec4 form; // length, bend, seed, strength
uniform vec3 colour; uniform float head; // where the head is in the box
void main() {
  vec2 q = vec2(vQ.x + head, vQ.y); float s = q.x / form.x; float r = length(q);
  vec3 c = vec3(0.);
  float k = clamp(s, 0., 1.); float out_ = smoothstep(-.02, .03, s) * pow(1. - k, 1.7);
  // Gas: straight away from the sun, in fine streaks.
  float w = .020 + .17 * k; float y = q.y / w;
  float streak = noise(vec2(s * .55 - now * .085, q.y / (.06 + .5 * k) * .10 + form.z)).b * .8 + noise(vec2(s * 1.6 - now * .20, y * .11 + form.z)).r * .5;
  c += colour * exp(-y * y * .9) * out_ * (.35 + 1.1 * streak) * .95;
  // Dust: wider, warmer, left behind on the way.
  float bend = form.y * k * k; float wd = .035 + .42 * k; float yd = (q.y - bend) / wd;
  float grain = noise(vec2(s * .7 - now * .03, yd * .17 + form.z * 3.)).g * .7 + noise(vec2(s * 2.3 - now * .06, yd * .6)).r * .4;
  c += vec3(1., .80, .56) * exp(-yd * yd * 1.3) * out_ * (.25 + .8 * grain) * .62;
  float coma = .013 / (r * r + .012) * smoothstep(.62, .1, r);
  c += mix(colour, vec3(.75, 1., .92), .5) * coma * .62;
  c += vec3(1.) * exp(-r * r * 900.) * 3.;
  gl_FragColor = vec4(c * form.w, 0.);
}`,
  ['form', 'colour', 'head'],
);

/** Hands that open: light that swells and thins out. Never a flash: it takes half a second to rise. */
export const burstProgram = own(
  `precision highp float; varying vec2 vQ; varying vec2 vUV; uniform float now; ${noise}
uniform vec4 form; // size, age, seed, strength
uniform vec3 colour;
void main() {
  float r = length(vQ) / form.x; if (r > 2.) discard;
  float t = form.y; float rise = smoothstep(0., .65, t); float go = 1. - smoothstep(1.1, 4.2, t);
  float a = atan(vQ.y, vQ.x) / 6.2831853;
  float open = 1. - exp(-t * 1.5);
  float rays = pow(noise(vec2(a * 2., form.z + r * .03 - t * .008)).b, 2.) * .55 + pow(noise(vec2(a * 5., form.z * 3. + .5)).r, 4.) * .55;
  float core = (.016 / (r * r + .016) + .30 * exp(-r * r * 9.)) * go;
  vec3 warm = mix(colour, vec3(1., .86, .68), .55);
  vec3 c = warm * core * .95;
  c += mix(warm, colour, smoothstep(0., .9, r)) * rays * exp(-r * (1.9 - open * .5)) * go * .9;
  float d = (r - open * 1.25) / (.05 + .16 * open);
  float skin = noise(vec2(a * 3. + .2, r * .3 + form.z)).r;
  c += colour * exp(-d * d) * go * (.25 + .7 * skin) * .42;
  gl_FragColor = vec4(c * rise * form.w * smoothstep(2., 1.4, r), 0.);
}`,
  ['form', 'colour'],
);

// ---- The black hole

/** Half the part of space the map covers, in the hole's own radius. */
export const HOLE = { x: 12.5, y: 9, inner: 2.35, outer: 9.4, lean: 0.17 } as const;
/**
 * The paths of light around the hole, followed once: where the first and the second time a ray
 * goes through the plane of the disk. Drawing the hole is then only looking up.
 */
export const pathProgram: ProgramText = {
  fragment: `precision highp float; varying vec2 vUV; uniform float deep;
void main() {
  vec2 p = (vUV * 2. - 1.) * vec2(${HOLE.x.toFixed(2)}, ${HOLE.y.toFixed(2)});
  vec3 n = vec3(0., cos(${HOLE.lean}), sin(${HOLE.lean})); vec3 back = vec3(0., n.z, -n.y);
  vec3 at = vec3(p, 36.); vec3 go = vec3(0., 0., -1.);
  vec3 turn = cross(at, go); float h2 = dot(turn, turn);
  vec4 hits = vec4(90.); float side = dot(at, n); int found = 0;
  for (int i = 0; i < 420; i++) {
    float r = length(at);
    if (r < 1. || (r > 38. && dot(at, go) > 0.)) break;
    float dt = clamp(r * .055, .02, 1.);
    float r2 = r * r;
    go += -1.5 * h2 * at / (r2 * r2 * r) * dt;
    vec3 next = at + go * dt; float other = dot(next, n);
    if (side * other < 0.) {
      vec3 cut = mix(at, next, side / (side - other)); vec2 hit = vec2(cut.x, dot(cut, back));
      if (found == 0) hits.xy = hit; else if (found == 1) hits.zw = hit;
      found++;
    }
    side = other; at = next;
  }
  hits = clamp(hits, -90., 90.);
  if (deep < .5) hits = clamp(hits / 24. + .5, 0., 1.);
  gl_FragColor = hits;
}`,
  uniforms: ['deep'],
};
export const holeProgram = own(
  `precision highp float; varying vec2 vQ; varying vec2 vUV; uniform float now; ${noise}
uniform sampler2D paths; uniform sampler2D behind;
uniform vec4 form;  // radius in units, deep picture, strength, seed
uniform vec4 where_; // middle on the screen, units to screen
uniform float turn; uniform float bend;
vec4 disk(vec2 h) {
  float r = length(h);
  if (r < ${HOLE.inner.toFixed(2)} || r > ${HOLE.outer.toFixed(2)}) return vec4(0.);
  float a = atan(h.y, h.x) / 6.2831853; float around = 1.9 * pow(r, -1.5);
  float gas = 0.;
  // The inside turns faster: two pictures of the gas take turns, so it never winds up.
  for (int i = 0; i < 2; i++) {
    float ph = fract(now / 11. + float(i) * .5); float w = 1. - abs(2. * ph - 1.);
    float at = a - around * (ph - .5) * 11. / 6.2831853;
    vec4 n = textureLod(noiseMap, vec2(at * 2. + float(i) * .3, r * .17 + form.w), 0.);
    vec4 m = textureLod(noiseMap, vec2(at * 5. + n.r * .10, r * .62 + float(i) * .4), 0.);
    vec4 f = textureLod(noiseMap, vec2(at * 9., r * 1.7), 0.);
    gas += w * (n.r * .55 + m.g * .55 + m.b * .55 + f.r * .30);
  }
  gas = smoothstep(.25, 1.45, gas);
  float body = smoothstep(${HOLE.inner.toFixed(2)}, 3.05, r) * (1. - smoothstep(4.6, ${HOLE.outer.toFixed(2)}, r));
  // One side comes towards us: it is brighter and whiter.
  float v = sqrt(.5 / (r - 1.)); float g = sqrt(max(.05, 1. - 1.5 / r)) / (1. + v * .92 * h.x / r);
  float beam = mix(1., g * g * g, .68);
  float heat = pow(2.9 / r, .82) * mix(1., g, .75) * 1.28 * (.82 + .3 * gas);
  vec3 c = mix(vec3(.30, .022, .012), vec3(.95, .20, .035), smoothstep(.18, .46, heat));
  c = mix(c, vec3(1., .54, .17), smoothstep(.42, .72, heat)); c = mix(c, vec3(1., .85, .62), smoothstep(.70, 1.05, heat));
  c = mix(c, vec3(.86, .93, 1.), smoothstep(1.05, 1.5, heat));
  float dens = body * (.10 + .95 * gas);
  return vec4(c * dens * beam * (.32 + 2.15 * pow(2.9 / r, 1.5)), clamp(dens * 1.05, 0., .94));
}
void main() {
  vec2 p = vQ / form.x; float b = length(p);
  vec4 hits = texture2D(paths, p / vec2(${(HOLE.x * 2).toFixed(2)}, ${(HOLE.y * 2).toFixed(2)}) + .5);
  if (form.y < .5) hits = (hits - .5) * 24.;
  // What lies behind is bent around it, once the right way and once mirrored.
  float win = 1. - smoothstep(4.5, 9., length(p / vec2(1.25, 1.)));
  vec2 from = p * (1. - bend * win * 11.6 / max(b * b, .5));
  vec2 s = vec2(cos(turn) * from.x - sin(turn) * from.y, sin(turn) * from.x + cos(turn) * from.y) * form.x;
  vec4 c = texture2D(behind, clamp((where_.xy + s * where_.zw) * .5 + .5, .001, .999));
  float ring = b - 3.4; c.rgb *= 1. + bend * win * .9 * exp(-ring * ring * 1.6);
  float k = form.z;
  float dark = (1. - smoothstep(2.50, 2.66, b)) * k;
  c = mix(c, vec4(0., 0., 0., 1.), dark);
  c.rgb *= 1. - .55 * k * exp(-pow(max(0., b - 2.6) * .55, 2.));
  c.rgb += vec3(1., .74, .42) * (exp(-pow((b - 2.68) / .042, 2.)) * 1.15 + exp(-abs(b - 2.70) * 7.) * .22) * mix(.38, 1.25, smoothstep(2.9, -2.9, p.x)) * k;
  vec4 far = disk(hits.zw) * k * smoothstep(2.52, 2.66, b); vec4 near = disk(hits.xy) * k;
  c = far + c * (1. - far.a); c = near + c * (1. - near.a);
  // Warm light around it.
  c.rgb += vec3(1., .42, .14) * .050 * k * win * exp(-abs(p.y) * .34) * exp(-abs(p.x) * .16);
  gl_FragColor = c;
}`,
  ['form', 'where_', 'turn', 'bend'],
  ['noiseMap', 'paths', 'behind'],
);

// ---- Together

/** The far picture as the plane it is, seen by the eye. */
export const planeProgram = text(
  quadLayout,
  `${eye}
attribute vec2 aCorner; uniform vec2 plane; varying vec2 vUV;
void main() { vec3 e = toEye(vec3(aCorner * plane, 0.)); float k = nearer(e);
  gl_Position = vec4(e.xy * lens.yz, 0., 1. / k); vUV = aCorner * .5 + .5; }`,
  `precision highp float; varying vec2 vUV; uniform sampler2D from; uniform float strength;
void main() { vec2 e = smoothstep(vec2(0.), vec2(.03), vUV) * smoothstep(vec2(0.), vec2(.03), 1. - vUV); gl_FragColor = texture2D(from, vUV) * strength * e.x * e.y; }`,
  ['plane', 'strength'],
  ['from'],
);
export const LAMPS = 6;
/** The sky, and the clouds in front of it, lit by the player's stars. */
export const skyProgram: ProgramText = {
  fragment: `precision highp float; varying vec2 vUV; ${noise}
uniform sampler2D sky; uniform sampler2D mist; uniform float now; uniform vec4 look; // moved, share of the sky, twinkle
uniform vec2 half_; uniform vec4 lamps[${LAMPS}]; uniform vec3 lampCol[${LAMPS}];
float grain(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 uv = (vUV - .5) / 1.12 + .5 + look.xy;
  vec4 s = texture2D(sky, uv);
  float tw = noise(vUV * vec2(half_.x / half_.y, 1.) * 2.7 + vec2(now * .011, -now * .008)).g;
  s.rgb *= (1. + (tw - .5) * 1.5 * s.a * look.w) * look.z;
  vec4 m = texture2D(mist, vUV);
  vec2 p = (vUV * 2. - 1.) * half_; vec3 near = vec3(0.);
  for (int i = 0; i < ${LAMPS}; i++) { if (lamps[i].z == 0.) continue; vec2 d = p - lamps[i].xy; near += lampCol[i] * lamps[i].z / (1. + dot(d, d) * 1.1); }
  vec3 c = m.rgb * (1. + near * 1.5);
  float top = max(c.r, max(c.g, c.b));
  // Bright clouds keep their colour: they come close to full light and never go beyond it.
  c *= .93 * (1. - exp(-top * 1.22)) / max(top, .0001);
  c += near * near * top * .05;
  c += s.rgb * (1. - clamp(m.a, 0., 1.)) * (1. - .55 * clamp(top, 0., 1.));
  c += (grain(gl_FragCoord.xy) - .5) / 190.;
  gl_FragColor = vec4(max(c, 0.), mix(clamp(m.a, 0., 1.), 1., look.z));
}`,
  uniforms: ['now', 'look', 'half_', 'lamps', 'lampCol'],
  samplers: ['noiseMap', 'sky', 'mist'],
};
/** The eraser on the far picture: a soft round place that takes everything away. */
export const rubProgram = own(
  `precision highp float; varying vec2 vQ; varying vec2 vUV; uniform vec4 box;
void main() { gl_FragColor = vec4(0., 0., 0., 1. - smoothstep(.55, 1., length(vQ) / box.x)); }`,
  [],
  [],
);
