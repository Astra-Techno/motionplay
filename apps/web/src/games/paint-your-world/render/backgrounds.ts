/**
 * The backgrounds, each a small program: `ground(p, uv)` gives the colour, and in `a` how much of
 * the movement shows there. Dark in the middle, so that light painting stands out.
 */
import type { BackgroundId } from '../core/types';

export interface BackgroundLook {
  readonly name: { readonly en: string; readonly ta: string };
  /** 0 still, 1 twinkles, 2 water, 3 drifting light. */
  readonly kind: 0 | 1 | 2 | 3;
  readonly light?: boolean;
  readonly glsl: string;
}

export const backgroundLooks: Readonly<Record<BackgroundId, BackgroundLook>> = {
  black: {
    name: { en: 'Deep black', ta: 'கருப்பு' },
    kind: 0,
    glsl: `float d = length(p * vec2(.6, 1.));
      return vec4(mix(vec3(.020, .021, .030), vec3(.004, .004, .007), smoothstep(0., 1.3, d)), 0.);`,
  },
  blue: {
    name: { en: 'Midnight blue', ta: 'நள்ளிரவு நீலம்' },
    kind: 3,
    glsl: `float n = noise(p * .16).r; float m = noise(p * .31 + n * .12).g;
      vec3 c = mix(vec3(.010, .022, .060), vec3(.022, .060, .135), smoothstep(-1., 1.1, -p.y + n * .6));
      c += vec3(.02, .07, .13) * smoothstep(.45, .95, m) * .55;
      c += vec3(.10, .05, .16) * exp(-dot(p - vec2(-1.1, .7), p - vec2(-1.1, .7)) * 1.1) * .5;
      c *= 1. - .45 * smoothstep(.5, 1.9, length(p));
      return vec4(c, .5);`,
  },
  studio: {
    name: { en: 'White studio', ta: 'வெள்ளை' },
    kind: 0,
    light: true,
    glsl: `float d = length((p - vec2(-.35, .35)) * vec2(.62, .9));
      vec3 c = mix(vec3(.985, .982, .975), vec3(.80, .815, .845), smoothstep(.1, 1.75, d));
      c *= .985 + .015 * noise(p * 1.4).a;
      return vec4(c, 0.);`,
  },
  space: {
    name: { en: 'Space', ta: 'விண்வெளி' },
    kind: 1,
    glsl: `vec4 a = noise(p * .13 + .2); vec4 b = noise(p * .29 + a.rg * .22); vec4 f = noise(p * .83 + b.rg * .16);
      float way = exp(-pow((p.y * .86 - p.x * .42 + (a.g - .5) * .7) * 1.5, 2.));
      float cloud = smoothstep(.32, .95, b.r * .75 + f.r * .35) * way;
      vec3 c = vec3(.006, .007, .017);
      c += mix(vec3(.10, .045, .20), vec3(.03, .10, .22), a.r) * cloud * .95;
      c += vec3(.24, .09, .13) * pow(f.b * way, 1.6) * .5;
      c *= 1. - .62 * smoothstep(.45, .7, noise(p * .55 + .4).g) * way;
      float stars = 0.;
      for (int i = 0; i < 3; i++) {
        float k = 34. * pow(1.9, float(i)); vec2 q = p * k; vec2 cell = floor(q); vec2 at = vec2(hash(cell + float(i) * 7.), hash(cell.yx + 3.));
        float is = step(.93 - way * .10, hash(cell + 11.)); float r = length(fract(q) - .15 - at * .7);
        stars += is * smoothstep(.24, .0, r) * (.25 + hash(cell + 5.)) * (i == 0 ? 1. : .6);
      }
      c += stars * mix(vec3(.75, .85, 1.), vec3(1., .86, .72), hash(floor(p * 34.)));
      return vec4(c, clamp(stars * 1.5, 0., 1.));`,
  },
  nature: {
    name: { en: 'Forest dawn', ta: 'காட்டு விடியல்' },
    kind: 3,
    glsl: `float n = noise(p * .2).r;
      vec3 c = mix(vec3(.018, .055, .050), vec3(.055, .130, .105), smoothstep(-1., .9, p.y + n * .3));
      vec2 sun = p - vec2(.75, .85);
      c += vec3(.26, .22, .10) * exp(-dot(sun, sun) * .8) * .75;
      float ray = pow(max(0., noise(vec2(atan(sun.y, sun.x) * .55, .4)).r), 2.6);
      c += vec3(.13, .14, .07) * ray * exp(-length(sun) * .7);
      for (int i = 0; i < 4; i++) {
        float z = float(i); float s = 1.7 + z * .9;
        vec2 q = vec2(p.x * s + z * 3.7, p.y); float id = floor(q.x);
        float mid = .5 + (hash(vec2(id, z)) - .5) * .5; float w = .035 + .05 * hash(vec2(id, z + 9.));
        float bend = (noise(vec2(p.y * .22, hash(vec2(id, z + 2.)))).r - .5) * .22;
        float trunk = 1. - smoothstep(w, w + .012, abs(fract(q.x) - mid - bend));
        trunk *= step(.35, hash(vec2(id, z + 4.)));
        c = mix(c, mix(vec3(.045, .105, .085), vec3(.006, .018, .017), z / 3.), trunk * (.45 + z * .16));
      }
      float hill = p.y + .72 + (noise(vec2(p.x * .16, .7)).r - .5) * .35;
      float leaf = noise(vec2(p.x * 1.3, p.y * .9)).a * .02 + (noise(p * .9).b - .3) * .10;
      c = mix(vec3(.004, .015, .013), c, smoothstep(-.02, .05, hill + leaf));
      float roof = .80 - p.y + (noise(p * .55).r - .5) * .75 + (noise(p * 1.7).g - .5) * .3;
      c = mix(vec3(.006, .022, .018), c, smoothstep(-.03, .06, roof));
      return vec4(c, .55);`,
  },
  water: {
    name: { en: 'Still water', ta: 'நீர்' },
    kind: 2,
    glsl: `vec4 a = noise(p * .3); vec4 b = noise(p * .7 + a.rg * .3);
      vec3 c = mix(vec3(.005, .030, .055), vec3(.010, .095, .130), smoothstep(-1.1, 1., p.y * .7 + a.r));
      float net = pow(noise(p * .62 + b.rg * .15).b, 1.2) * noise(p * .5 - a.gr * .2).b;
      c += vec3(.10, .32, .36) * net * .8 * (.45 + .55 * smoothstep(-1., 1., p.y));
      vec2 m = p - vec2(-.5, .6); c += vec3(.09, .15, .17) * exp(-dot(m, m) * 1.6);
      c *= 1. - .5 * smoothstep(.6, 2., length(p));
      return vec4(c, .85);`,
  },
  festival: {
    name: { en: 'Festival night', ta: 'திருவிழா இரவு' },
    kind: 3,
    glsl: `float n = noise(p * .18).r;
      vec3 c = mix(vec3(.050, .012, .030), vec3(.085, .028, .070), smoothstep(-1., 1., p.y + n * .5));
      for (int i = 0; i < 46; i++) {
        float f = float(i); vec2 at = vec2((hash(vec2(f, 1.)) * 2. - 1.) * 1.9, hash(vec2(f, 2.)) * 2. - 1.);
        at.y = sign(at.y) * (.35 + .75 * abs(at.y));
        float size = .035 + .11 * pow(hash(vec2(f, 3.)), 2.); float d = length(p - at) / size;
        vec3 hue = mix(vec3(1., .55, .16), hash(vec2(f, 4.)) > .6 ? vec3(1., .22, .38) : vec3(1., .8, .4), hash(vec2(f, 5.)));
        c += hue * ((1. - smoothstep(.86, 1., d)) * .05 + smoothstep(.7, .94, d) * (1. - smoothstep(.94, 1.02, d)) * .07 + exp(-d * 1.5) * .02);
      }
      c *= 1. - .35 * smoothstep(.7, 2., length(p));
      return vec4(c, .5);`,
  },
  event: {
    name: { en: 'Event picture', ta: 'விழா படம்' },
    kind: 3,
    glsl: `float n = noise(p * .17).r;
      vec3 c = mix(vec3(.030, .022, .050), vec3(.075, .050, .085), smoothstep(-1., 1., p.y + n * .5));
      c += vec3(.14, .09, .05) * exp(-dot(p, p) * .9) * .5;
      return vec4(c, .5);`,
  },
};
export const backgroundIds = Object.keys(backgroundLooks) as readonly BackgroundId[];
