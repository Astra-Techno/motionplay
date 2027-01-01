/**
 * The backgrounds, each a small program: `ground(p, uv)` gives the colour, and in `a` how much of
 * the movement shows there. Each has something far, something near and light between them, and stays
 * quiet in the middle, where the art is. `fbm` is soft cloud, `aspect` the width by the height.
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
    glsl: `// Polished obsidian: a breath of light from above, and its echo in the floor.
      float line = -.56; float down = line - p.y;
      vec3 c = vec3(.0035, .0037, .0065);
      vec2 q = (p - vec2(0., .62)) * vec2(.62, .85);
      c += vec3(.019, .021, .034) * exp(-dot(q, q) * 1.5);
      float wall = smoothstep(-.02, .10, -down);
      vec2 f = vec2(p.x * .55, down * 2.1);
      vec3 floor_ = vec3(.0022, .0024, .0045) + vec3(.017, .019, .031) * exp(-f.x * f.x * 1.6 - f.y * 1.5) * (.75 + .5 * fbm(vec2(p.x * .5, down * 3.)));
      c = mix(floor_, c * (1. - .35 * exp(-abs(down) * 9.)), wall);
      c += vec3(.010, .009, .018) * exp(-pow(down * 16., 2.)) * exp(-p.x * p.x * .7);
      return vec4(c, 0.);`,
  },
  blue: {
    name: { en: 'Midnight blue', ta: 'நள்ளிரவு நீலம்' },
    kind: 3,
    glsl: `// Blue hour over far hills: a bright haze low down, night above, one soft beam of moonlight.
      float n = fbm(p * vec2(.16, .3) + .1); float m = fbm(p * vec2(.35, .7) + n * .3);
      float high = p.y * .5 + .5;
      vec3 c = mix(vec3(.030, .105, .205), vec3(.010, .034, .105), smoothstep(.05, .62, high));
      c = mix(c, vec3(.007, .012, .046), smoothstep(.45, 1.1, high));
      c += vec3(.050, .026, .090) * smoothstep(.45, .85, n) * smoothstep(.1, .7, high) * .9;
      c += vec3(.020, .070, .110) * smoothstep(.42, .8, m) * (1. - high) * .7;
      vec2 moon = p - vec2(-aspect * .55, .78);
      c += vec3(.060, .085, .150) * exp(-dot(moon, moon) * 1.9) + vec3(.045, .070, .125) * exp(-length(moon) * 1.1) * .5;
      float ray = atan(moon.x, -moon.y);
      c += vec3(.030, .055, .095) * exp(-pow((ray - .62) * 2.6, 2.)) * exp(-length(moon) * .75) * (.6 + .8 * noise(vec2(ray * .5, .3)).r);
      for (int i = 0; i < 5; i++) {
        float z = float(i) / 4.;
        float top = -.50 - z * .33 + (fbm(vec2(p.x * (.10 + z * .10) + z * 1.7, z * .37)) - .5) * (.62 - z * .16);
        float hill = smoothstep(.006 + .012 * (1. - z), -.004, p.y - top);
        vec3 far = mix(vec3(.030, .098, .180), vec3(.004, .010, .030), pow(z, .7));
        far = mix(far, vec3(.036, .110, .195), .50 * smoothstep(.0, .42, top - p.y) * (1. - z));
        c = mix(c, far, hill);
      }
      vec2 cell = floor(p * 46.); vec2 at = vec2(hash(cell), hash(cell.yx + 3.));
      float star = step(.955, hash(cell + 11.)) * smoothstep(.16, .0, length(fract(p * 46.) - .2 - at * .6));
      c += vec3(.5, .62, .85) * star * smoothstep(.35, .95, high) * (.2 + .6 * at.x);
      return vec4(c, .55);`,
  },
  studio: {
    name: { en: 'White studio', ta: 'வெள்ளை' },
    kind: 3,
    light: true,
    glsl: `// A gallery cyclorama: the wall rolls into the floor without an edge, lit softly from above.
      float bend = smoothstep(-.18, -.62, p.y);
      vec2 q = (p - vec2(-.18, .30)) * vec2(.50 / max(.7, aspect * .6), .62);
      float pool = exp(-dot(q, q) * 1.15);
      vec3 wall = mix(vec3(.735, .755, .800), vec3(.985, .982, .974), pool);
      vec3 floor_ = mix(vec3(.790, .800, .825), vec3(.972, .968, .960), exp(-pow(p.x / (aspect * .82), 2.) - pow((p.y + 1.02) * .95, 2.)));
      vec3 c = mix(wall, floor_, bend);
      c -= vec3(.060, .052, .040) * exp(-pow((p.y + .47) * 4.2, 2.)) * (.55 + .45 * exp(-p.x * p.x * .4));
      // Two tall windows of light on the wall, hardly there.
      float slant = p.x - p.y * .22;
      float win = smoothstep(.0, .22, slant + aspect * .74) * smoothstep(.0, .22, -slant - aspect * .22) * (1. - .75 * exp(-pow((slant + aspect * .48) * 16., 2.)));
      c += vec3(.030, .027, .018) * win * smoothstep(-.35, .5, p.y);
      c += vec3(.012, .010, .006) * (fbm(p * .5) - .5);
      c *= 1. - .05 * smoothstep(.6, 1.35, length(p / vec2(aspect, 1.)));
      return vec4(min(c, vec3(.985)), .02);`,
  },
  space: {
    name: { en: 'Space', ta: 'விண்வெளி' },
    kind: 1,
    glsl: `// Gas folded into gas, dark dust before it, and stars that gather where the gas is.
      vec2 q = p * .30 + vec2(.17, .43);
      vec2 w = vec2(fbm(q * .55), fbm(q * .55 + 4.7)) - .5;
      vec2 v = vec2(fbm(q * .8 + w * .35 + 1.3), fbm(q * .8 + w * .35 + 7.1)) - .5;
      float gas = fbm(q * .75 + v * .30);
      float fine = fbm(q * 1.9 + v * .45 + w * .3);
      float along = dot(p, normalize(vec2(-.42, .9))) + w.x * 1.1;
      float way = exp(-along * along * 1.7);
      float body = smoothstep(.36, .78, gas * .74 + fine * .30) * (.20 + .95 * way);
      vec3 c = mix(vec3(.004, .005, .014), vec3(.010, .012, .034), way);
      vec3 hue = mix(vec3(.16, .05, .30), vec3(.03, .17, .36), smoothstep(-.16, .18, v.x));
      hue = mix(hue, vec3(.42, .11, .22), smoothstep(.02, .28, v.y) * .85);
      c += hue * body * (.55 + .9 * fine);
      c += vec3(.46, .27, .20) * pow(max(0., body - .45), 1.6) * way * .95;
      float dust = smoothstep(.50, .74, fbm(q * 1.35 + w * .7 + 2.9));
      c *= 1. - .80 * dust * smoothstep(.0, .8, way + .15);
      float crowd = clamp(way * (1. - dust * .8) * smoothstep(.3, .7, gas) * 1.5, 0., 1.);
      float stars = 0.; vec3 seen = vec3(0.);
      for (int i = 0; i < 4; i++) {
        float f = float(i); float k = 13. * pow(1.95, f); vec2 g = p * k + f * 3.1; vec2 cell = floor(g);
        vec2 at = vec2(hash(cell + f * 7.), hash(cell.yx + 3. + f));
        float is = step(1. - mix(.022, i == 0 ? .05 : .30, crowd), hash(cell + 11. + f));
        float r = length(fract(g) - .28 - at * .44); float big = hash(cell + 5.);
        float s = is * (exp(-r * r * (i == 0 ? 620. : 130.)) * (.35 + .9 * big * big) + (i == 0 ? exp(-r * 15.) * .16 : 0.));
        stars += s; seen += s * mix(vec3(.62, .78, 1.), vec3(1., .80, .60), step(.62, hash(cell + 19.)) * hash(cell + 23.));
      }
      c += seen; c += vec3(.9, .8, .95) * pow(noise(p * 3.1).a, 40.) * crowd * .25;
      return vec4(c, clamp(stars * 1.6, .10 * body, 1.));`,
  },
  nature: {
    name: { en: 'Forest dawn', ta: 'காட்டு விடியல்' },
    kind: 3,
    glsl: `// Morning mist between old trees, row behind row, the sun low on the right.
      vec2 sun = p - vec2(aspect * .46, .52); float near = length(sun);
      float n = fbm(p * vec2(.22, .4));
      vec3 mist = mix(vec3(.060, .150, .130), vec3(.150, .230, .150), exp(-near * .9));
      vec3 c = mist * (.50 + .55 * smoothstep(-1., .6, p.y)) * (.75 + .5 * n);
      c += vec3(.50, .40, .16) * exp(-near * near * 2.6) * .8 + vec3(.24, .22, .09) * exp(-near * 1.5) * .7;
      for (int i = 0; i < 6; i++) {
        float z = float(i) / 5.;
        float s = mix(4.6, 1.05, pow(z, .8)); vec2 q = vec2(p.x * s + z * 23.7, p.y);
        float id = floor(q.x); float blur_ = mix(.10, .018, z);
        vec3 ink = mix(mist * .62, vec3(.004, .015, .013), pow(z, .62));
        ink += vec3(.30, .24, .08) * exp(-near * 1.9) * (1. - z) * .45;
        float solid = 0.;
        for (int j = -1; j < 2; j++) {
          float k = id + float(j); float h = hash(vec2(k, 3. + float(i)));
          float at = k + .5 + (hash(vec2(k, 9. + float(i))) - .5) * .7 + (noise(vec2(p.y * .07 + h, h)).r - .5) * .34;
          // Trunks widen at the foot; some places stay open, most of all in the middle.
          float open = i == 5 ? step(.62, abs(at - z * 23.7) / s / aspect) : step(.30, h);
          float w = (.052 + .075 * h) * (1. + .9 * exp(-(p.y + 1.) * 3.2)) * (i == 5 ? 1.5 : 1.);
          solid = max(solid, open * (1. - smoothstep(w, w + blur_, abs(q.x - at))));
        }
        float leafy = fbm(vec2(p.x * (.9 - z * .35) + z * 3.1, p.y * (1.1 - z * .4)));
        float roof = smoothstep(.0, .08 + .16 * (1. - z), p.y - (1.02 - .52 * z * abs(p.x) / aspect) + (leafy - .42) * (.55 + .75 * z));
        float ground_ = smoothstep(.02 + .06 * (1. - z), -.01, p.y + .58 + z * .40 - (fbm(vec2(p.x * (.5 + z * .5) + z * 5., .3 + z)) - .5) * .34);
        solid = max(solid, max(roof * (.35 + .65 * z), ground_));
        c = mix(c, ink, solid * (.55 + .45 * z));
        // Mist settles before every row but the last.
        c = mix(c, mist * 1.05, (1. - z) * .22 * smoothstep(.1, -.8, p.y + (n - .5) * .8));
      }
      float ray = atan(sun.y, sun.x);
      float shafts = pow(noise(vec2(ray * .62, .37)).r, 2.2) * .8 + pow(noise(vec2(ray * 1.7, .81)).g, 2.6) * .5;
      c += vec3(.24, .21, .09) * shafts * exp(-near * .62) * smoothstep(.05, .5, near) * .62;
      return vec4(c, .5);`,
  },
  water: {
    name: { en: 'Still water', ta: 'நீர்' },
    kind: 2,
    glsl: `// Under a calm surface: light falls in shafts, nets of light swim in the blue.
      float high = p.y * .5 + .5; vec4 a = noise(p * .3); vec4 b = noise(p * .7 + a.rg * .3);
      vec3 c = mix(vec3(.003, .018, .044), vec3(.012, .115, .165), smoothstep(-.1, 1.15, high + (fbm(p * .35) - .5) * .5));
      vec2 q = vec2(p.x / (1. + .35 * (1. - high)), p.y * 1.5 + .35 * high);
      vec2 bent = (vec2(fbm(q * .8), fbm(q * .8 + 3.7)) - .5) * .5;
      float net = noise(q * .72 + bent).b * .75 + noise(q * 1.25 - bent * 1.2 + .3).b * .55;
      net = pow(net, 1.7) * smoothstep(.12, 1.05, high);
      c += vec3(.12, .42, .46) * net * .62;
      vec2 sun = p - vec2(-aspect * .30, 1.45);
      float ray = atan(sun.x, -sun.y);
      float shafts = pow(noise(vec2(ray * .75, .23)).r, 2.) + pow(noise(vec2(ray * 1.9, .67)).g, 3.) * .7;
      c += vec3(.050, .190, .220) * shafts * exp(-length(sun) * .62) * 1.15;
      c += vec3(.10, .22, .22) * exp(-length(sun) * 1.35);
      for (int i = 0; i < 26; i++) {
        float f = float(i); vec2 at = vec2((hash(vec2(f, 1.)) * 2. - 1.) * aspect, hash(vec2(f, 2.)) * 2. - 1.);
        float size = .006 + .022 * pow(hash(vec2(f, 3.)), 3.); float d = length(p - at) / size;
        c += vec3(.10, .28, .32) * ((smoothstep(.55, .92, d) * (1. - smoothstep(.92, 1.06, d))) * .5 + exp(-d * 1.8) * .22);
      }
      c *= 1. - .35 * smoothstep(.7, 1.5, length(p / vec2(aspect, 1.)));
      return vec4(c, .85);`,
  },
  festival: {
    name: { en: 'Festival night', ta: 'திருவிழா இரவு' },
    kind: 3,
    glsl: `// A temple street at night, out of focus: strings of lamps near and far, and their glow.
      float n = fbm(p * vec2(.2, .35));
      vec3 c = mix(vec3(.060, .012, .034), vec3(.026, .010, .048), smoothstep(-1., .9, p.y + (n - .5)));
      c += vec3(.160, .048, .020) * exp(-pow((p.y + .92) * 1.7, 2.)) * (.5 + n) * .75;
      c += vec3(.095, .022, .050) * exp(-pow((p.y - .86) * 1.5, 2.)) * (.4 + n) * .7;
      for (int i = 0; i < 5; i++) {
        // Far strings first: small and pale; the near ones large and soft.
        float z = float(i) / 4.; float gap = mix(.105, .34, z); float x = p.x + z * .37 + .05;
        for (int j = -1; j < 2; j++) {
          float id = floor(x / gap) + float(j); float h = hash(vec2(id, 5. + float(i)));
          float at = (id + .5 + (h - .5) * .34) * gap;
          float span = mix(.95, 1.9, hash(vec2(float(i), 3.)));
          float sag = abs(fract(at / span + z * .4) - .5) * 2.; sag = 1. - sag * sag;
          float y = mix(.54, .99, z) - sag * mix(.12, .30, z) + (h - .5) * .02;
          if (i == 1 || i == 3) y = -y + mix(-.02, .10, z);
          float size = mix(.020, .125, z * z) * (.75 + .5 * hash(vec2(id, 8.)));
          float d = length(vec2(x - at, p.y - y)) / size;
          vec3 hue = h < .56 ? vec3(1., .60, .20) : h < .74 ? vec3(1., .28, .30) : h < .88 ? vec3(1., .82, .45) : vec3(.35, .75, .70);
          float disc = 1. - smoothstep(mix(.55, .88, z), 1.04, d);
          float lip = smoothstep(.62, .92, d) * (1. - smoothstep(.92, 1.03, d));
          c += hue * (disc * mix(.42, .055, sqrt(z)) + lip * .045 * z + exp(-d * mix(.55, 1.3, z)) * mix(.070, .034, z));
        }
      }
      c *= 1. - .25 * smoothstep(.8, 1.4, length(p / vec2(aspect, 1.)));
      return vec4(c, .6);`,
  },
  event: {
    name: { en: 'Event picture', ta: 'விழா படம்' },
    kind: 3,
    glsl: `// A stage before the guests come: long folds of cloth, warm light from above, gold in the air.
      float n = fbm(p * vec2(.25, .2));
      float x = p.x + (n - .5) * .16 + p.y * .02 * sin(p.x * 3.);
      float fold = sin(x * 13. + sin(x * 4.1) * 1.8) * .5 + .5; fold = mix(fold, pow(fold, 2.4), .6);
      fold = mix(.42, fold, smoothstep(.10, .75, abs(p.x) / aspect) * .75 + .16);
      vec3 cloth = mix(vec3(.020, .012, .034), vec3(.110, .058, .098), fold);
      vec2 q = (p - vec2(0., .95)) * vec2(.72, .62);
      float lamp = exp(-dot(q, q) * 1.25);
      vec3 c = cloth * (.42 + 1.15 * lamp) + vec3(.150, .090, .046) * lamp * lamp * .62;
      for (int i = 0; i < 2; i++) {
        vec2 s = p - vec2((float(i) * 2. - 1.) * aspect * .80, 1.25);
        float ray = atan(s.x, -s.y) + (float(i) * 2. - 1.) * .50;
        c += vec3(.150, .100, .062) * exp(-ray * ray * 26.) * exp(-length(s) * .72) * .85;
      }
      float down = -.70 - p.y;
      vec3 floor_ = vec3(.016, .010, .022) + vec3(.150, .088, .050) * exp(-p.x * p.x * .9) * exp(-max(0., down) * 2.6) * .55;
      c = mix(c * (1. - .4 * exp(-abs(down) * 8.)), floor_, smoothstep(-.03, .05, down));
      for (int i = 0; i < 34; i++) {
        float f = float(i); vec2 at = vec2((hash(vec2(f, 1.)) * 2. - 1.) * aspect, hash(vec2(f, 2.)) * 2. - 1.);
        float size = .007 + .030 * pow(hash(vec2(f, 3.)), 4.); float d = length(p - at) / size;
        c += vec3(1., .74, .38) * ((1. - smoothstep(.5, 1., d)) * .050 + exp(-d * 1.2) * .035) * (.3 + .7 * abs(at.x) / aspect);
      }
      return vec4(c, .5);`,
  },
};
export const backgroundIds = Object.keys(backgroundLooks) as readonly BackgroundId[];
