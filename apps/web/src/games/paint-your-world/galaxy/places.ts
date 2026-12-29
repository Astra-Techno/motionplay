/** Far skies: each is painted once, richly, and then only looked up. */
import type { PlaceDefinition } from '../modes';
import type { ProgramText } from '../render/press';

interface Place extends PlaceDefinition {
  /** Body of `vec3 sky(vec2 p, inout float stars)`: p is 1 at the top edge; more stars where wanted. */
  readonly glsl: string;
}

const shell = (glsl: string): string => `precision highp float; varying vec2 vUV;
uniform sampler2D noiseMap; uniform float aspect;
vec4 noise(vec2 p) { return texture2D(noiseMap, p); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/* Many faint stars, a few bright ones, in the colours of real suns. */
vec4 field(vec2 p, float k, float share, float size) {
  vec2 q = p * k; vec2 cell = floor(q); float is = step(1. - share, hash(cell + k));
  vec2 at = vec2(hash(cell + 3.1), hash(cell.yx + 7.7)) * .7 + .15; vec2 d = fract(q) - at; float r = length(d);
  float light = pow(hash(cell + 11.3), 3.5) * .95 + .05; float warm = hash(cell + 5.9);
  vec3 c = warm < .3 ? vec3(1., .72, .5) : warm < .6 ? vec3(1., .95, .88) : vec3(.68, .82, 1.);
  float s = is * light * (exp(-r * r / (size * size)) + .03 * light * size / (r + .02) * smoothstep(.45, .1, r));
  return vec4(c, 1.) * s;
}
vec3 sky(vec2 p, inout float more) { ${glsl} }
void main() {
  vec2 p = (vUV * 2. - 1.) * vec2(aspect, 1.) * 1.12;
  float more = 1.; vec3 c = max(sky(p, more), 0.);
  vec4 s = field(p, 46., .10 * more, .10) * 1.1 + field(p + 3.7, 88., .15 * more, .15) * .62 + field(p + 8.1, 150., .22 * more, .22) * .34 + field(p + 1.9, 11., .07 * min(more, 1.2), .034) * 1.9;
  c += s.rgb * min(1., more);
  gl_FragColor = vec4(c, clamp(s.a * 1.6, 0., 1.));
}`;

export const places: readonly Place[] = [
  {
    id: 'deep',
    name: { en: 'Deep space', ta: 'ஆழ்ந்த விண்வெளி' },
    glsl: `vec4 a = noise(p * .11 + .2); vec4 b = noise(p * .27 + a.rg * .26); vec4 f = noise(p * .8 + b.rg * .2);
      vec3 c = mix(vec3(.0035, .0045, .011), vec3(.007, .012, .030), a.g);
      // Great veils, faint and wide, with folds in them.
      float veil = smoothstep(.34, .78, a.b * .42 + b.r * .36 + f.r * .22); float fold = .30 + 1.1 * f.b * b.g + .5 * f.r;
      vec3 hue = mix(vec3(.056, .014, .090), vec3(.006, .046, .088), smoothstep(.34, .66, a.r * .7 + b.b * .3));
      hue = mix(hue, vec3(.090, .022, .040), smoothstep(.52, .80, a.g * .6 + b.g * .4) * .8);
      c += hue * veil * fold * 1.25;
      // A few galaxies, very far away.
      for (int i = 0; i < 7; i++) {
        vec2 at = (vec2(hash(vec2(float(i), 3.)), hash(vec2(float(i), 9.))) * 2. - 1.) * vec2(aspect, 1.);
        float t = hash(vec2(float(i), 5.)) * 3.14; vec2 q = p - at; q = vec2(cos(t) * q.x + sin(t) * q.y, (cos(t) * q.y - sin(t) * q.x) * (2. + 3. * hash(vec2(float(i), 1.))));
        float r = length(q) / (.012 + .022 * hash(vec2(float(i), 7.)));
        c += mix(vec3(.9, .7, .5), vec3(.5, .6, 1.), smoothstep(0., 2.5, r)) * exp(-r * 1.5) * .22;
      }
      more = .75 + .6 * smoothstep(.4, .8, a.b + b.g * .4); return c;`,
  },
  {
    id: 'arm',
    name: { en: 'Spiral arm', ta: 'விண்மீன் வீதி' },
    glsl: `vec4 a = noise(p * .13 + .6); vec4 b = noise(p * .33 + a.rg * .24); vec4 f = noise(p * .95 + b.rg * .2); vec4 g = noise(p * 2.7 + f.rg * .12);
      float along = p.x * .86 + p.y * .5; float d = p.y * .86 - p.x * .5 + (a.g - .5) * .55 + .08;
      float way = exp(-d * d * 3.2); float heart = exp(-dot(vec2(along - .55, d * 1.7), vec2(along - .55, d * 1.7)) * 1.6);
      float rift = smoothstep(.40, .66, b.g * .5 + f.r * .32 + g.g * .18) * exp(-pow((d + .03) * 3.4, 2.));
      vec3 c = vec3(.0035, .0042, .010);
      c += mix(vec3(.040, .050, .100), vec3(.150, .095, .075), heart) * way * (.35 + .8 * f.r) * .95;
      c += vec3(.30, .19, .115) * heart * (.4 + .6 * g.r) * .8;
      c += vec3(.20, .035, .075) * pow(f.b * g.b, 1.2) * way * .9;
      c *= 1.6 * (1. - .88 * rift);
      more = .7 + 2.6 * way * (1. - rift); return c;`,
  },
  {
    id: 'aurora',
    name: { en: 'Aurora nebula', ta: 'ஒளித் திரை' },
    glsl: `vec4 a = noise(p * .12 + .1); vec4 b = noise(p * .3 + a.rg * .3);
      vec3 c = mix(vec3(.003, .006, .012), vec3(.004, .016, .022), smoothstep(-1., 1., p.y));
      // Curtains: light that hangs from a folded edge.
      for (int i = 0; i < 4; i++) {
        float z = float(i); float x = p.x * (.55 + z * .11) + z * 1.7;
        float fold = noise(vec2(x * .16 + z * .23, z * .31)).r; float fold2 = noise(vec2(x * .55 + fold * .3, z * .17 + .4)).g;
        float edge = -.55 + z * .34 + (fold - .5) * 1.35 + (fold2 - .5) * .10; float h = p.y - edge;
        float threads = noise(vec2(x * .55 + fold2 * .3 + h * .06, z * .4 + h * .05)).r * .55 + noise(vec2(x * 1.7 + fold2 * .4 + h * .04, z * .7 + h * .02)).g * .45;
        float veil = smoothstep(-.10, .12, h) * exp(-max(h, 0.) * (2.1 - z * .22)) * (.25 + .95 * smoothstep(.25, .85, threads));
        vec3 hue = mix(vec3(.02, .30, .20), vec3(.14, .07, .34), smoothstep(.02, .85, h + (fold2 - .5) * .3));
        c += hue * veil * (.62 - z * .09) * (.4 + .9 * b.r);
        c += vec3(.30, .06, .16) * veil * exp(-pow((h - .55) * 3., 2.)) * .35;
      }
      more = .85; return c * 1.05;`,
  },
  {
    id: 'dawn',
    name: { en: 'Dawn of a star', ta: 'நட்சத்திர விடியல்' },
    glsl: `vec4 a = noise(p * .12 + .8); vec4 b = noise(p * .32 + a.rg * .2); vec4 f = noise(p * 1.1 + b.rg * .2);
      vec3 c = mix(vec3(.004, .005, .013), vec3(.010, .008, .024), a.r);
      c += mix(vec3(.050, .018, .050), vec3(.012, .030, .070), b.g) * smoothstep(.45, .95, b.r * .7 + f.r * .3) * .8;
      // The edge of a great dark world, with its sun about to rise.
      vec2 o = vec2(-.55, -4.58); float r = length(p - o) - 3.95; vec2 sun = o + normalize(vec2(.30, .98)) * 3.95;
      float ds = length(p - sun); vec2 q = p - sun;
      float side = exp(-ds * .85); float air = exp(-max(r, 0.) * 26.) + exp(-max(r, 0.) * 7.) * .30;
      vec3 rim = mix(vec3(.08, .22, .62), vec3(1., .55, .25), exp(-ds * 2.4));
      float out_ = smoothstep(-.004, .004, r);
      c *= out_; c += rim * air * (side * 1.5 + .05) * out_;
      c += vec3(1., .74, .46) * (.020 / (ds * ds + .012)) * out_ * .55 + vec3(1., .50, .26) * exp(-ds * 2.6) * .16 * out_;
      c += vec3(1., .72, .45) * exp(-abs(q.y - q.x * -.30) * 60.) * exp(-ds * 2.6) * .25 * out_;
      c += rim * exp(r * 30.) * (1. - out_) * side * .55;
      more = out_ * (.9 - .7 * exp(-ds * 1.4)); return c;`,
  },
];

export const placeProgram = (place: Place): ProgramText => ({
  fragment: shell(place.glsl),
  uniforms: ['aspect'],
  samplers: ['noiseMap'],
});
export const placeOf = (id: string | null): Place => places.find((p) => p.id === id) ?? places[0]!;
