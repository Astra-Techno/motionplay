/**
 * The stage of each celebration, as small programs like render/backgrounds.ts: `one` and `two` are
 * the colours of the event. The upper middle carries the title and the rest the painting, so what
 * shines stands at the edges.
 */
import type { Stage } from '../render/background';

const beam = `
float beam(vec2 at, float lean, float narrow, vec2 p) { vec2 s = p - at; float ray = atan(s.x, -s.y) - lean; return exp(-ray * ray * narrow) * exp(-length(s) * .55); }
float disc(vec2 p, vec2 at, float r, float soft) { return 1. - smoothstep(r - soft, r + soft, length(p - at)); }
vec3 bokeh(vec2 p, float n, float lo, float hi, float seed, vec3 a, vec3 b) {
  vec3 c = vec3(0.);
  for (int i = 0; i < 40; i++) {
    float f = float(i); if (f >= n) break;
    vec2 at = vec2((hash(vec2(f, seed)) * 2. - 1.) * aspect, mix(lo, hi, hash(vec2(f, seed + 1.))));
    float side = smoothstep(.15, .85, abs(at.x) / aspect);
    float r = .018 + .090 * pow(hash(vec2(f, seed + 2.)), 2.2);
    float d = length(p - at) / r;
    float edge = smoothstep(.55, .92, d) * (1. - smoothstep(.92, 1.06, d));
    c += mix(a, b, hash(vec2(f, seed + 3.))) * ((1. - smoothstep(.70, 1.04, d)) * .050 + edge * .045 + exp(-d * 1.0) * .050) * (.25 + .75 * side);
  }
  return c;
}`;

export const stages = {
  birthday: {
    kind: 3,
    more: beam,
    glsl: `// An evening party on a terrace: violet dusk, strings of paper pennants, lights far away.
      float n = fbm(p * vec2(.22, .34));
      vec3 c = mix(vec3(.105, .028, .085), vec3(.018, .016, .062), smoothstep(-.95, .75, p.y + (n - .5) * .7));
      c += vec3(.120, .035, .070) * exp(-pow((p.y + .85) * 1.25, 2.)) * (.45 + n);
      c += two * .055 * exp(-dot(p - vec2(-aspect * .8, .2), p - vec2(-aspect * .8, .2)) * .9);
      c += one * .060 * exp(-dot(p - vec2(aspect * .85, .1), p - vec2(aspect * .85, .1)) * .9);
      c += bokeh(p, 34., -.95, .75, 4., vec3(1., .62, .30), mix(one, two, .5));
      for (int i = 0; i < 2; i++) {
        // Two lines of pennants; the far one is out of focus.
        float z = float(i); float span = mix(.95, 1.22, z) * aspect; float x = p.x + mix(.35, 0., z) * aspect;
        float u = fract(x / span + .5) - .5; float sag = mix(.10, .17, z) * (1. - 4. * u * u);
        float line = mix(.965, 1.05, z) - sag * .8; float gap = mix(.105, .165, z); float id = floor(x / gap);
        float top = line - p.y; float wide = gap * .40 * (1. - top / (gap * 1.25)); float off = abs(fract(x / gap) - .5) * gap;
        float soft = mix(.012, .005, z);
        float flag = smoothstep(soft, -soft, off - wide) * smoothstep(-soft, soft, top) * step(top, gap * 1.3);
        float pick = mod(id, 4.); vec3 cloth = pick < 1. ? one : pick < 2. ? vec3(1., .78, .36) : pick < 3. ? two : vec3(1., .93, .86);
        cloth *= (.17 + .17 * z) * (.75 + .5 * noise(vec2(p.x * .9, p.y * .4)).r) * (1. - .25 * top / gap);
        c = mix(c, cloth, flag * .94);
        c = mix(c, vec3(.35, .26, .22) * .5, smoothstep(.0045, .001, abs(top)) * .8);
      }
      return vec4(c, .55);`,
  },
  wedding: {
    kind: 3,
    more: beam,
    glsl: `// A hall of soft cloth in candlelight: drapes open to both sides, tiny lights hang between.
      float n = fbm(p * vec2(.25, .22)); float side = abs(p.x) / aspect;
      float open = .56 + .30 * pow(clamp(.5 - p.y * .5, 0., 1.), 1.5);
      vec3 c = mix(vec3(.150, .062, .066), vec3(.090, .036, .062), smoothstep(-.9, .9, p.y + (n - .5) * .6));
      vec2 q = p - vec2(0., .15);
      c += vec3(.420, .215, .150) * exp(-dot(q * vec2(.75, .95), q * vec2(.75, .95)) * 1.3) * (.55 + .5 * n);
      for (int i = 0; i < 26; i++) {
        float f = float(i); float x = (f / 25. * 2. - 1.) * aspect * .72 + (hash(vec2(f, 2.)) - .5) * .06; float low = mix(-.1, .55, hash(vec2(f, 7.)));
        float bead = fract(p.y * 7.5 + hash(vec2(f, 3.))) - .5; float d = length(vec2(p.x - x, bead / 7.5));
        float on = step(low, p.y) * smoothstep(.12, .6, abs(x) / aspect);
        c += vec3(1., .74, .42) * (exp(-d * d * 21000.) * .85 + exp(-d * 60.) * .13) * on;
      }
      float x = side - open - .035 * sin(p.y * 2.6 + 1.);
      float fold = sin(x * 44. + sin(p.y * 1.3 + x * 5.) * 1.1 + n * 1.2) * .5 + .5;
      fold = fold * .72 + .28 * (sin(x * 101. + p.y * .8) * .5 + .5);
      vec3 cloth = mix(vec3(.170, .084, .078), vec3(.560, .390, .320), smoothstep(.05, 1., fold));
      cloth *= .40 + .42 * smoothstep(-1.1, .9, p.y) + .34 * exp(-x * 8.);
      c = mix(c, cloth, smoothstep(-.004, .012, x));
      c += vec3(1., .70, .38) * .12 * exp(-abs(x) * 26.);
      c *= 1. - .30 * smoothstep(.75, 1.05, side);
      c += bokeh(p, 16., -1., -.45, 9., vec3(1., .72, .42), vec3(1., .60, .55)) * .8;
      return vec4(c, .45);`,
  },
  anniversary: {
    kind: 3,
    more: beam,
    glsl: `// Deep red velvet with a ring of gold light behind the names.
      float n = fbm(p * vec2(.3, .24));
      float fold = sin(p.x * 12.5 + sin(p.x * 3.7 + n * 2.) * 1.7) * .5 + .5;
      vec3 c = mix(vec3(.040, .004, .014), vec3(.300, .026, .066), pow(fold, 1.6) * (.42 + .65 * smoothstep(.1, 1., abs(p.x) / aspect)));
      vec2 q = p - vec2(0., .42); float far = length(q * vec2(.72, 1.));
      c *= .45 + .95 * exp(-far * far * .9);
      c += vec3(.230, .060, .050) * exp(-far * far * 2.2) * .55;
      float r = length(q * vec2(.80, 1.)); float ring = abs(r - .98);
      c += vec3(1., .72, .34) * (exp(-ring * ring * 9000.) * .62 + exp(-ring * 13.) * .12) * (.45 + .75 * noise(vec2(atan(q.y, q.x) * .5, .2)).r);
      c += bokeh(p, 26., -1., .9, 14., vec3(1., .66, .30), vec3(1., .34, .34)) * .85;
      float down = -.78 - p.y; c = mix(c, vec3(.034, .004, .012) + vec3(.340, .070, .060) * exp(-p.x * p.x * .8) * exp(-max(0., down) * 6.), smoothstep(-.02, .06, down) * .8);
      return vec4(c, .5);`,
  },
  corporate: {
    kind: 3,
    more: beam,
    glsl: `// Calm glass architecture at night: tall planes, each with one edge of light.
      vec3 c = mix(vec3(.014, .020, .042), vec3(.004, .007, .018), smoothstep(-1., 1., p.y));
      float n = fbm(p * .2 + .3);
      c += mix(one, two, .5 + .5 * p.x / aspect) * .105 * exp(-dot((p + vec2(0., .55)) * vec2(.55, 1.15), (p + vec2(0., .55)) * vec2(.55, 1.15)));
      for (int i = 0; i < 7; i++) {
        float f = float(i); float s = f - 3.; float at = sign(s + .01) * (.46 + .20 * abs(s)) * aspect * .92 + (s == 0. ? .0 : p.y * .16 * sign(s));
        if (i == 3) continue;
        float d = (p.x - at) * sign(s);
        vec3 hue = mix(one, two, clamp(.5 + s * .17, 0., 1.));
        float up = smoothstep(-1.1, .5, p.y + (hash(vec2(f, 5.)) - .5) * .8);
        float plane = smoothstep(0., .004, d);
        c = mix(c, c * .72 + hue * .030 * exp(-d * 3.2) + vec3(.004, .006, .012), plane);
        c += hue * (exp(-abs(d) * 420.) * .85 + exp(-abs(d) * 22.) * .12) * (.25 + .85 * up);
      }
      float down = -.74 - p.y; vec2 f2 = vec2(p.x, down);
      vec3 floor_ = vec3(.004, .006, .014) + mix(one, two, .5 + .5 * p.x / aspect) * (.115 * exp(-down * 5.) * (.55 + .7 * noise(vec2(p.x * .6, down * .5)).r));
      c = mix(c, floor_, smoothstep(-.004, .004, down));
      c += mix(vec3(1.), mix(one, two, .5 + .5 * p.x / aspect), .5) * (.34 * exp(-abs(down) * 150.) + .07 * exp(-abs(down) * 12.)) * exp(-p.x * p.x * .7);
      c += vec3(.5, .65, .95) * smoothstep(.55, .85, n) * .012;
      return vec4(c, .35);`,
  },
  school: {
    kind: 3,
    more: beam,
    glsl: `// The first light of a big day: soft rays over hills, stars that have not gone to bed yet.
      float n = fbm(p * vec2(.24, .42) + .2); float high = p.y * .5 + .5;
      vec3 c = mix(vec3(.330, .145, .110), vec3(.060, .062, .170), smoothstep(.10, .62, high + (n - .5) * .16));
      c = mix(c, vec3(.012, .026, .092), smoothstep(.50, 1.05, high));
      vec2 sun = p - vec2(0., -.60); float ray = atan(sun.x, sun.y); float far = length(sun);
      c += vec3(.620, .300, .120) * exp(-far * far * 2.6) * .55;
      float rays = smoothstep(.32, .72, noise(vec2(ray * .42 + .3, .11)).r) * .8 + .25 * smoothstep(.4, .7, noise(vec2(ray * 1.3, .61)).g);
      c += vec3(.300, .170, .110) * rays * exp(-far * 1.05) * .85 * smoothstep(.12, .55, far);
      c += vec3(.170, .080, .110) * smoothstep(.45, .85, n) * smoothstep(.9, .3, high);
      vec2 cell = floor(p * 26.); vec2 at = vec2(hash(cell), hash(cell.yx + 3.));
      c += vec3(.75, .82, 1.) * step(.93, hash(cell + 11.)) * smoothstep(.13, .0, length(fract(p * 26.) - .2 - at * .6)) * smoothstep(.55, .95, high) * .6;
      for (int i = 0; i < 4; i++) {
        float z = float(i) / 3.; float top = -.50 - z * .30 + (fbm(vec2(p.x * (.13 + z * .08) + z * 2.3, z * .41 + .1)) - .5) * (.55 - z * .18);
        vec3 land = mix(vec3(.200, .085, .115), vec3(.012, .030, .042), pow(z, .55));
        land += vec3(.320, .160, .070) * exp(-abs(p.y - top) * 34.) * (1. - z) * exp(-p.x * p.x * .8);
        c = mix(c, land, smoothstep(.006, -.004, p.y - top));
      }
      return vec4(c, .45);`,
  },
  festival: {
    kind: 3,
    more: beam,
    glsl: `// A courtyard on the night of lamps: carved arches, a great kolam of light on the floor.
      float n = fbm(p * vec2(.22, .32));
      vec3 c = mix(vec3(.175, .046, .020), vec3(.050, .010, .058), smoothstep(-.8, .55, p.y + (n - .5) * .4));
      c = mix(c, vec3(.022, .008, .050), smoothstep(.35, 1.05, p.y));
      for (int i = 0; i < 2; i++) {
        float z = float(i); float gap = mix(.62, .98, z) * aspect * .62; float x = p.x + (z < .5 ? gap * .5 : 0.);
        float u = abs(fract(x / gap + .5) - .5) * gap; float half_ = gap * .37;
        // Five small bows make one arch.
        float s = u / half_; float bow = sqrt(max(0., 1. - s * s)) * .34 + .030 * abs(sin(s * 7.85));
        float roof = mix(.10, .30, z) + bow; float hole = step(u, half_) * step(p.y, roof);
        float near = min(abs(u - half_) + step(roof - .30, p.y) * 9., abs(p.y - roof) + step(half_, u) * 9.);
        vec3 wall = mix(vec3(.120, .030, .046), vec3(.030, .008, .030), z) * (.8 + .5 * noise(p * 1.3).a * .4);
        wall += vec3(.320, .115, .030) * exp(-pow((p.y + .66) * 2.2, 2.)) * (1. - z * .55);
        float show = z > .5 ? smoothstep(.34, .52, abs(p.x) / aspect) : 1.;
        c = mix(c, wall, (1. - hole) * show * smoothstep(1.02, .72, p.y));
        c += vec3(1., .60, .22) * exp(-near * 60.) * mix(.10, .20, z) * show * smoothstep(.95, .6, p.y);
      }
      float down = -.52 - p.y;
      vec2 f2 = vec2(p.x * .52 / (.36 + down), .30 / (.36 + down));
      float a = atan(f2.x, f2.y - .47); float r = length(f2 - vec2(0., .47)) * 2.1;
      float petal = .62 + .20 * abs(sin(a * 6.)); float line = exp(-pow((r - petal) * 30., 2.)) + exp(-pow((r - .42 - .10 * abs(cos(a * 6.))) * 34., 2.)) + exp(-pow((r - .95) * 40., 2.)) * .8 + exp(-pow((r - .22 - .06 * sin(a * 8.)) * 40., 2.)) * .7;
      vec3 ground_ = vec3(.052, .016, .030) + vec3(.330, .120, .034) * exp(-p.x * p.x * .9) * exp(-down * 2.2) * .8;
      ground_ += vec3(1., .66, .30) * line * .24;
      c = mix(c, ground_, smoothstep(-.004, .006, down));
      c += bokeh(p, 22., .35, 1., 21., vec3(1., .60, .22), vec3(1., .36, .30)) * .8;
      return vec4(c, .55);`,
  },
  launch: {
    kind: 3,
    more: beam,
    glsl: `// The moment before the curtain: beams through haze, and one arc of light on the horizon.
      float n = fbm(p * vec2(.4, .55)); float m = fbm(p * 1.1 + 4.);
      vec3 c = vec3(.0045, .0055, .013);
      float haze = .55 + .75 * n;
      for (int i = 0; i < 8; i++) {
        float f = float(i); float s = f - 3.5; vec2 at = vec2(s * .30 * aspect, 1.28);
        float lean = -s * .125 + (hash(vec2(f, 2.)) - .5) * .10;
        c += mix(one, two, hash(vec2(f, 6.))) * beam(at, lean, 260., p) * haze * .30;
        c += vec3(.8, .9, 1.) * beam(at, lean, 1500., p) * haze * .13;
      }
      vec2 q = p - vec2(0., -3.05); float r = length(q) - 2.42;
      float mid = exp(-p.x * p.x * .85);
      c += mix(mix(one, two, .5 + .5 * p.x / aspect), vec3(1.), .25) * (exp(-max(r, 0.) * 7.) * .30 + exp(-max(r, 0.) * 42.) * .42) * mid * step(0., r);
      vec3 under = vec3(.0030, .0036, .0085) + mix(one, two, .5 + .5 * p.x / aspect) * .10 * exp(r * 9.) * mid;
      c = mix(under, c, smoothstep(-.004, .003, r));
      c += vec3(1.) * exp(-r * r * 26000.) * mid * .85;
      c += mix(one, two, m) * .020 * smoothstep(.45, .85, n) * smoothstep(-.6, .4, p.y);
      return vec4(c, .6);`,
  },
} as const satisfies Record<string, Omit<Stage, 'id' | 'colours'>>;
export type ThemeId = keyof typeof stages;
