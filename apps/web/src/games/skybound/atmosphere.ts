/**
 * Two effects that need the finished picture's depth, for fast devices only: corner shading (ground
 * truth ambient occlusion, GTAO) and beams of light round whatever stands before the sky. Both are
 * worked out at half size in one pass, smoothed, and laid over the picture.
 * Written for WebGL (GLSL) and WebGPU (WGSL), like the surfaces.
 */
import '@babylonjs/core/Rendering/depthRendererSceneComponent';
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import { PassPostProcess } from '@babylonjs/core/PostProcesses/passPostProcess';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { DepthRenderer } from '@babylonjs/core/Rendering/depthRenderer';
import type { Stage } from '@mp/game-kit';
import { toSun } from './boardwalk';

const airGLSL = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform sampler2D depthSampler;
uniform vec4 lens; // 1 / projection x and y, far plane, projection y in pixels
uniform vec4 sun; // place on the screen, strength, aspect ratio
uniform vec2 texel;
float far(vec2 uv) { return texture2D(depthSampler, uv).r * lens.z; }
vec3 place(vec2 uv) { float z = far(uv); return vec3((uv * 2.0 - 1.0) * lens.xy * z, z); }
float arc(float h, float n) { return 0.25 * (-cos(2.0 * h - n) + cos(n) + 2.0 * h * sin(n)); }
void main(void) {
  vec3 p = place(vUV);
  float light = 1.0;
  if (p.z < 48.0) {
    vec3 r = place(vUV + vec2(texel.x, 0.0)), l = place(vUV - vec2(texel.x, 0.0));
    vec3 u = place(vUV + vec2(0.0, texel.y)), d = place(vUV - vec2(0.0, texel.y));
    vec3 dx = abs(r.z - p.z) < abs(p.z - l.z) ? r - p : p - l;
    vec3 dy = abs(u.z - p.z) < abs(p.z - d.z) ? u - p : p - d;
    vec3 n = normalize(cross(dy, dx) + vec3(0.0, 0.0, 1e-7));
    vec3 v = -normalize(p);
    if (dot(n, v) < 0.0) n = -n;
    vec2 cell = mod(floor(gl_FragCoord.xy), 4.0);
    float turn = (cell.x + cell.y * 4.0) / 16.0;
    float shift = fract((cell.x * 3.0 + cell.y * 7.0) / 5.0);
    float reach = clamp(0.95 * lens.w / p.z, 6.0, 110.0);
    float sum = 0.0;
    for (int s = 0; s < 2; s++) {
      float phi = (float(s) + turn) * 1.5707963;
      vec2 way = vec2(cos(phi), sin(phi));
      vec3 dir = vec3(way, 0.0);
      vec3 ortho = dir - dot(dir, v) * v;
      vec3 axis = normalize(cross(dir, v));
      vec3 flat_ = n - axis * dot(n, axis);
      float size = length(flat_) + 1e-5;
      float bend = sign(dot(ortho, flat_)) * acos(clamp(dot(flat_, v) / size, -1.0, 1.0));
      vec2 rise = vec2(-1.0);
      for (int i = 0; i < 4; i++) {
        float t = (float(i) + 0.35 + 0.6 * shift) / 4.0;
        vec2 o = way * t * t * reach * texel;
        vec3 a = place(vUV + o) - p, b = place(vUV - o) - p;
        float la = length(a) + 1e-5, lb = length(b) + 1e-5;
        rise.x = max(rise.x, mix(-1.0, dot(a / la, v), clamp(1.6 - la / 1.1, 0.0, 1.0)));
        rise.y = max(rise.y, mix(-1.0, dot(b / lb, v), clamp(1.6 - lb / 1.1, 0.0, 1.0)));
      }
      float h1 = bend + clamp(acos(clamp(rise.x, -1.0, 1.0)) - bend, -1.5707963, 1.5707963);
      float h2 = bend + clamp(-acos(clamp(rise.y, -1.0, 1.0)) - bend, -1.5707963, 1.5707963);
      sum += size * (arc(h1, bend) + arc(h2, bend));
    }
    light = mix(clamp(sum / 2.0, 0.0, 1.0), 1.0, smoothstep(26.0, 48.0, p.z));
  }
  vec2 hop = (sun.xy - vUV) * 0.62 / 18.0;
  float beam = 0.0, fade = 1.0;
  vec2 cell2 = mod(floor(gl_FragCoord.xy), 4.0);
  vec2 at = vUV + hop * (cell2.x + cell2.y * 4.0) / 16.0;
  for (int i = 0; i < 18; i++) {
    at += hop;
    beam += step(0.54, texture2D(depthSampler, clamp(at, vec2(0.004), vec2(0.996))).r) * fade;
    fade *= 0.945;
  }
  float near = 1.0 - smoothstep(0.1, 1.25, length((sun.xy - vUV) * vec2(sun.w, 1.0)));
  gl_FragColor = vec4(light, beam / 11.6 * near * sun.z, 0.0, 1.0);
}`;

const airWGSL = `
varying vUV: vec2f;
var textureSamplerSampler: sampler; var textureSampler: texture_2d<f32>;
var depthSamplerSampler: sampler; var depthSampler: texture_2d<f32>;
uniform lens: vec4f;
uniform sun: vec4f;
uniform texel: vec2f;
fn metric(uv: vec2f) -> f32 { return textureSampleLevel(depthSampler, depthSamplerSampler, uv, 0.0).r; }
fn place(uv: vec2f) -> vec3f { let z: f32 = metric(uv) * uniforms.lens.z; return vec3f((uv * 2.0 - 1.0) * uniforms.lens.xy * z, z); }
fn arc(h: f32, n: f32) -> f32 { return 0.25 * (-cos(2.0 * h - n) + cos(n) + 2.0 * h * sin(n)); }
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let uv: vec2f = input.vUV;
  let texel: vec2f = uniforms.texel;
  let p: vec3f = place(uv);
  let cell: vec2f = floor(input.position.xy) % vec2f(4.0);
  var light: f32 = 1.0;
  if (p.z < 48.0) {
    let r: vec3f = place(uv + vec2f(texel.x, 0.0)); let l: vec3f = place(uv - vec2f(texel.x, 0.0));
    let u: vec3f = place(uv + vec2f(0.0, texel.y)); let d: vec3f = place(uv - vec2f(0.0, texel.y));
    let dx: vec3f = select(p - l, r - p, abs(r.z - p.z) < abs(p.z - l.z));
    let dy: vec3f = select(p - d, u - p, abs(u.z - p.z) < abs(p.z - d.z));
    var n: vec3f = normalize(cross(dy, dx) + vec3f(0.0, 0.0, 1e-7));
    let v: vec3f = -normalize(p);
    if (dot(n, v) < 0.0) { n = -n; }
    let turn: f32 = (cell.x + cell.y * 4.0) / 16.0;
    let shift: f32 = fract((cell.x * 3.0 + cell.y * 7.0) / 5.0);
    let reach: f32 = clamp(0.95 * uniforms.lens.w / p.z, 6.0, 110.0);
    var sum: f32 = 0.0;
    for (var s: i32 = 0; s < 2; s++) {
      let phi: f32 = (f32(s) + turn) * 1.5707963;
      let way: vec2f = vec2f(cos(phi), sin(phi));
      let dir: vec3f = vec3f(way, 0.0);
      let ortho: vec3f = dir - dot(dir, v) * v;
      let axis: vec3f = normalize(cross(dir, v));
      let flat_: vec3f = n - axis * dot(n, axis);
      let size: f32 = length(flat_) + 1e-5;
      let bend: f32 = sign(dot(ortho, flat_)) * acos(clamp(dot(flat_, v) / size, -1.0, 1.0));
      var rise: vec2f = vec2f(-1.0);
      for (var i: i32 = 0; i < 4; i++) {
        let t: f32 = (f32(i) + 0.35 + 0.6 * shift) / 4.0;
        let o: vec2f = way * t * t * reach * texel;
        let a: vec3f = place(uv + o) - p; let b: vec3f = place(uv - o) - p;
        let la: f32 = length(a) + 1e-5; let lb: f32 = length(b) + 1e-5;
        rise.x = max(rise.x, mix(-1.0, dot(a / la, v), clamp(1.6 - la / 1.1, 0.0, 1.0)));
        rise.y = max(rise.y, mix(-1.0, dot(b / lb, v), clamp(1.6 - lb / 1.1, 0.0, 1.0)));
      }
      let h1: f32 = bend + clamp(acos(clamp(rise.x, -1.0, 1.0)) - bend, -1.5707963, 1.5707963);
      let h2: f32 = bend + clamp(-acos(clamp(rise.y, -1.0, 1.0)) - bend, -1.5707963, 1.5707963);
      sum += size * (arc(h1, bend) + arc(h2, bend));
    }
    light = mix(clamp(sum / 2.0, 0.0, 1.0), 1.0, smoothstep(26.0, 48.0, p.z));
  }
  let hop: vec2f = (uniforms.sun.xy - uv) * 0.62 / 18.0;
  var beam: f32 = 0.0;
  var fade: f32 = 1.0;
  var at: vec2f = uv + hop * (cell.x + cell.y * 4.0) / 16.0;
  for (var i: i32 = 0; i < 18; i++) {
    at += hop;
    beam += step(0.54, metric(clamp(at, vec2f(0.004), vec2f(0.996)))) * fade;
    fade *= 0.945;
  }
  let near: f32 = 1.0 - smoothstep(0.1, 1.25, length((uniforms.sun.xy - uv) * vec2f(uniforms.sun.w, 1.0)));
  fragmentOutputs.color = vec4f(light, beam / 11.6 * near * uniforms.sun.z, 0.0, 1.0);
}`;

// The noise repeats every 4 x 4 points: the mean of 16 takes it out again.
const smoothGLSL = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec2 texel;
void main(void) {
  vec2 sum = vec2(0.0);
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++)
    sum += texture2D(textureSampler, vUV + (vec2(float(i), float(j)) - 1.5) * texel).rg;
  gl_FragColor = vec4(sum / 16.0, 0.0, 1.0);
}`;
const smoothWGSL = `
varying vUV: vec2f;
var textureSamplerSampler: sampler; var textureSampler: texture_2d<f32>;
uniform texel: vec2f;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  var sum: vec2f = vec2f(0.0);
  for (var j: i32 = 0; j < 4; j++) { for (var i: i32 = 0; i < 4; i++) {
    sum += textureSampleLevel(textureSampler, textureSamplerSampler, input.vUV + (vec2f(f32(i), f32(j)) - 1.5) * uniforms.texel, 0.0).rg;
  } }
  fragmentOutputs.color = vec4f(sum / 16.0, 0.0, 1.0);
}`;

const layGLSL = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform sampler2D picture;
uniform vec3 tint;
void main(void) {
  vec4 c = texture2D(picture, vUV);
  vec2 a = texture2D(textureSampler, vUV).rg;
  c.rgb *= mix(vec3(0.10, 0.12, 0.16), vec3(1.0), pow(a.r, 1.35));
  c.rgb += tint * a.g * (1.0 - 0.6 * min(c.rgb, vec3(1.0)));
  gl_FragColor = c;
}`;
const layWGSL = `
varying vUV: vec2f;
var textureSamplerSampler: sampler; var textureSampler: texture_2d<f32>;
var pictureSampler: sampler; var picture: texture_2d<f32>;
uniform tint: vec3f;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let c: vec4f = textureSample(picture, pictureSampler, input.vUV);
  let a: vec2f = textureSample(textureSampler, textureSamplerSampler, input.vUV).rg;
  var rgb: vec3f = c.rgb * mix(vec3f(0.10, 0.12, 0.16), vec3f(1.0), pow(a.r, 1.35));
  rgb += uniforms.tint * a.g * (1.0 - 0.6 * min(rgb, vec3f(1.0)));
  fragmentOutputs.color = vec4f(rgb, c.a);
}`;

const shaders = {
  skyboundAir: [airGLSL, airWGSL],
  skyboundSmooth: [smoothGLSL, smoothWGSL],
  skyboundLay: [layGLSL, layWGSL],
} as const;

export interface Atmosphere {
  /** Strength of the beams, 0 to 1: they go with the sun. */
  sunlight(strength: number, r: number, g: number, b: number): void;
  dispose(): void;
}

export function atmosphere(stage: Stage): Atmosphere {
  const { scene, camera, engine } = stage;
  for (const [name, [glsl, wgsl]] of Object.entries(shaders)) {
    ShaderStore.ShadersStore[name + 'FragmentShader'] = glsl;
    ShaderStore.ShadersStoreWGSL[name + 'FragmentShader'] = wgsl;
  }
  const language = stage.engineKind === 'webgpu' ? ShaderLanguage.WGSL : ShaderLanguage.GLSL;
  const depth: DepthRenderer = scene.enableDepthRenderer(camera, false, true);
  const half = 0.5;
  const float = Constants.TEXTURETYPE_HALF_FLOAT;
  const make = (name: keyof typeof shaders, size: number, uniforms: string[], samplers: string[]) =>
    new PostProcess(name, name, {
      uniforms,
      samplers,
      size,
      engine,
      samplingMode: Texture.BILINEAR_SAMPLINGMODE,
      textureType: float,
      shaderLanguage: language,
    });
  // The scene is drawn into the first pass's picture, which has to be full size.
  const picture = new PassPostProcess(
    'skybound picture',
    1,
    null,
    Texture.BILINEAR_SAMPLINGMODE,
    engine,
    false,
    float,
  );
  picture.samples = 4;
  const air = make('skyboundAir', half, ['lens', 'sun', 'texel'], ['depthSampler']);
  const soft = make('skyboundSmooth', half, ['texel'], []);
  const lay = make('skyboundLay', 1, ['tint'], ['picture']);
  const beams = { strength: 0, r: 1, g: 1, b: 1 };
  const way = new Vector3(toSun.x, toSun.y, toSun.z);
  const seen = new Vector3();
  air.onApply = (effect) => {
    const m = camera.getProjectionMatrix().m;
    const px = m[0]!,
      py = m[5]!;
    effect.setTexture('depthSampler', depth.getDepthMap());
    effect.setFloat4('lens', 1 / px, 1 / py, camera.maxZ, (py * air.height) / 2);
    effect.setFloat2('texel', 1 / air.width, 1 / air.height);
    Vector3.TransformNormalToRef(way, camera.getViewMatrix(), seen);
    const z = Math.max(0.08, seen.z);
    effect.setFloat4(
      'sun',
      0.5 + (0.5 * seen.x * px) / z,
      0.5 + (0.5 * seen.y * py) / z,
      beams.strength * Math.min(1, Math.max(0, seen.z * 5)),
      air.width / air.height,
    );
  };
  soft.onApply = (effect) => effect.setFloat2('texel', 1 / soft.width, 1 / soft.height);
  lay.onApply = (effect) => {
    effect.setTextureFromPostProcessOutput('picture', picture);
    effect.setFloat3('tint', beams.r, beams.g, beams.b);
  };
  const passes = [picture, air, soft, lay];
  // Before the kit's own passes (bloom, edges), so that beams glow like everything bright.
  passes.forEach((pass, i) => camera.attachPostProcess(pass, i));
  return {
    sunlight(strength, r, g, b) {
      beams.strength = strength;
      beams.r = r;
      beams.g = g;
      beams.b = b;
    },
    dispose() {
      for (const pass of passes) {
        camera.detachPostProcess(pass);
        pass.dispose(camera);
      }
      scene.disableDepthRenderer(camera);
    },
  };
}
