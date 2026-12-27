import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';

/**
 * Small additions to Babylon's standard material: moss on rock, leaves in the wind, running water.
 * Each is written twice, for WebGL (GLSL) and WebGPU (WGSL). Without the second version Babylon
 * would fetch a translator from the internet, and the app has to work without it.
 */
type Code = Record<string, string>;
/** Babylon drops the fourth number of the corner colours on solid meshes, so it travels by itself. */
const carry = {
  glsl: {
    CUSTOM_VERTEX_DEFINITIONS: 'varying float vWeight;',
    CUSTOM_VERTEX_MAIN_END: 'vWeight = color.a;',
  },
  wgsl: {
    CUSTOM_VERTEX_DEFINITIONS: 'varying vWeight: f32;',
    CUSTOM_VERTEX_MAIN_END: 'vertexOutputs.vWeight = vertexInputs.color.a;',
  },
};
/** Smoothed edges read the corner colours a little outside a face, where they can run away: one such
 * point would shine through the picture as a dot. No surface here is brighter than this. */
const limit = {
  glsl: {
    CUSTOM_FRAGMENT_BEFORE_FOG: 'color = clamp(color, vec4(0.0), vec4(1.6, 1.6, 1.6, 1.0));',
  },
  wgsl: {
    CUSTOM_FRAGMENT_BEFORE_FOG: 'color = clamp(color, vec4f(0.0), vec4f(1.6, 1.6, 1.6, 1.0));',
  },
};
abstract class Surface extends MaterialPluginBase {
  override isCompatible(): boolean {
    return true;
  }
  // Getters: the base class asks for the code before the fields of a subclass exist.
  protected abstract get glsl(): Record<string, Code>;
  protected abstract get wgsl(): Record<string, Code>;
  override getCustomCode(type: string, language: ShaderLanguage = ShaderLanguage.GLSL) {
    const wgsl = language === ShaderLanguage.WGSL;
    const code = (wgsl ? this.wgsl : this.glsl)[type];
    return type === 'fragment' ? { ...(wgsl ? limit.wgsl : limit.glsl), ...code } : (code ?? null);
  }
}

/** Falling water: nothing but the limit above. */
export class Threads extends Surface {
  constructor(material: StandardMaterial) {
    super(material, 'SkyboundThreads', 209, { SKYBOUND_THREADS: true });
    this._enable(true);
  }
  override getClassName() {
    return 'SkyboundThreads';
  }
  protected get glsl() {
    return {};
  }
  protected get wgsl() {
    return {};
  }
}

/** Two textures in one pass. The corner colour's fourth number says how much moss lies on the rock;
 * it settles in cracks first and leaves the high edges bare. */
export class MossyRock extends Surface {
  constructor(
    material: StandardMaterial,
    private readonly moss: BaseTexture,
  ) {
    super(material, 'SkyboundMoss', 210, { SKYBOUND_MOSS: true });
    this._enable(true);
  }
  override getClassName() {
    return 'SkyboundMoss';
  }
  override isReadyForSubMesh() {
    return this.moss.isReadyOrNotBlocking();
  }
  override getSamplers(samplers: string[]) {
    samplers.push('mossSampler');
  }
  override getActiveTextures(textures: BaseTexture[]) {
    textures.push(this.moss);
  }
  override bindForSubMesh(buffer: UniformBuffer) {
    buffer.setTexture('mossSampler', this.moss);
  }
  protected get glsl() {
    return {
      vertex: carry.glsl,
      fragment: {
        CUSTOM_FRAGMENT_DEFINITIONS: 'uniform sampler2D mossSampler; varying float vWeight;',
        CUSTOM_FRAGMENT_UPDATE_ALPHA: `
        float mossCover = vWeight + (0.5 - dot(baseColor.rgb, vec3(0.34))) * 3.4 * vWeight * (1.0 - vWeight);
        baseColor.rgb = mix(baseColor.rgb, texture2D(mossSampler, vDiffuseUV * 1.31).rgb, smoothstep(0.34, 0.62, mossCover));`,
      },
    };
  }
  protected get wgsl() {
    return {
      vertex: carry.wgsl,
      fragment: {
        CUSTOM_FRAGMENT_DEFINITIONS:
          'var mossSamplerSampler: sampler; var mossSampler: texture_2d<f32>; varying vWeight: f32;',
        CUSTOM_FRAGMENT_UPDATE_ALPHA: `
        var mossCover: f32 = fragmentInputs.vWeight + (0.5 - dot(baseColor.rgb, vec3f(0.34))) * 3.4 * fragmentInputs.vWeight * (1.0 - fragmentInputs.vWeight);
        baseColor = vec4f(mix(baseColor.rgb, textureSample(mossSampler, mossSamplerSampler, fragmentInputs.vDiffuseUV * 1.31).rgb, smoothstep(0.34, 0.62, mossCover)), baseColor.a);`,
      },
    };
  }
}

/** Leaves and thin branches move by their own weight (the corner colour's fourth number). */
export class Breeze extends Surface {
  /** Seconds; how far a leaf of weight 1 moves, in metres. */
  time = 0;
  strength = 0.5;
  constructor(material: StandardMaterial) {
    super(material, 'SkyboundBreeze', 211, { SKYBOUND_BREEZE: true });
    this._enable(true);
  }
  override getClassName() {
    return 'SkyboundBreeze';
  }
  override getUniforms() {
    return {
      ubo: [{ name: 'breeze', size: 2, type: 'vec2' }],
      vertex: 'uniform vec2 breeze;',
    };
  }
  override bindForSubMesh(buffer: UniformBuffer) {
    buffer.updateFloat2('breeze', this.time, this.strength);
  }
  protected get glsl() {
    return {
      vertex: {
        CUSTOM_VERTEX_UPDATE_POSITION: `
        float gust = breeze.x * 1.7 + positionUpdated.x * 0.35 + positionUpdated.z * 0.42 + positionUpdated.y * 0.23;
        float push = color.a * breeze.y;
        positionUpdated += push * vec3(sin(gust) + 0.4 * sin(gust * 2.3 + 1.0), 0.35 * sin(gust * 1.7), 0.6 * cos(gust * 1.2));`,
      },
    };
  }
  protected get wgsl() {
    return {
      vertex: {
        CUSTOM_VERTEX_UPDATE_POSITION: `
        var gust: f32 = uniforms.breeze.x * 1.7 + positionUpdated.x * 0.35 + positionUpdated.z * 0.42 + positionUpdated.y * 0.23;
        var push: f32 = vertexInputs.color.a * uniforms.breeze.y;
        positionUpdated += push * vec3f(sin(gust) + 0.4 * sin(gust * 2.3 + 1.0), 0.35 * sin(gust * 1.7), 0.6 * cos(gust * 1.2));`,
      },
    };
  }
}

/**
 * Pools and the river. The corner colour is a flow map: which way the water runs there (red across,
 * green ahead) and where it foams (blue). Two copies of the ripples take turns, so the picture never
 * stretches. The far view is mirrored from the backdrop, or from a live mirror on fast devices.
 */
export class RunningWater extends Surface {
  time = 0;
  /** Colour of the light: day, sunset or moon. */
  readonly light: [number, number, number] = [1, 1, 1];
  private mirror: MirrorTexture | null = null;
  constructor(
    material: StandardMaterial,
    private readonly sky: BaseTexture,
  ) {
    super(material, 'SkyboundWater', 212, { SKYBOUND_WATER: true, SKYBOUND_MIRROR: false });
    this._enable(true);
  }
  override getClassName() {
    return 'SkyboundWater';
  }
  /** Which live mirror to show, or none. */
  reflect(mirror: MirrorTexture | null) {
    if (this.mirror === mirror) return;
    this.mirror = mirror;
    this.markAllDefinesAsDirty();
  }
  override prepareDefines(defines: MaterialDefines) {
    (defines as unknown as Record<string, boolean>)['SKYBOUND_MIRROR'] = !!this.mirror;
  }
  override isReadyForSubMesh() {
    return this.sky.isReadyOrNotBlocking();
  }
  override getSamplers(samplers: string[]) {
    samplers.push('skySampler', 'mirrorSampler');
  }
  override getActiveTextures(textures: BaseTexture[]) {
    textures.push(this.sky);
    if (this.mirror) textures.push(this.mirror);
  }
  override getUniforms() {
    return {
      ubo: [
        { name: 'waterLight', size: 4, type: 'vec4' },
        { name: 'waterScreen', size: 2, type: 'vec2' },
      ],
      fragment: 'uniform vec4 waterLight; uniform vec2 waterScreen;',
    };
  }
  override bindForSubMesh(buffer: UniformBuffer) {
    const [r, g, b] = this.light;
    const engine = this._material.getScene().getEngine();
    buffer.updateFloat4('waterLight', r, g, b, this.time);
    buffer.updateFloat2('waterScreen', 1 / engine.getRenderWidth(), 1 / engine.getRenderHeight());
    buffer.setTexture('skySampler', this.sky);
    if (this.mirror) buffer.setTexture('mirrorSampler', this.mirror);
  }
  protected get glsl() {
    return {
      vertex: carry.glsl,
      fragment: {
        CUSTOM_FRAGMENT_DEFINITIONS: `
        uniform sampler2D skySampler;
        varying float vWeight;
        #ifdef SKYBOUND_MIRROR
        uniform sampler2D mirrorSampler;
        #endif`,
        CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
        vec2 flow = (vColor.rg * 2.0 - 1.0) * 0.55;
        float turn = waterLight.a * 0.45;
        float t0 = fract(turn), t1 = fract(turn + 0.5);
        vec3 w0 = texture2D(diffuseSampler, vDiffuseUV - flow * t0).rgb;
        vec3 w1 = texture2D(diffuseSampler, vDiffuseUV + vec2(0.37, 0.71) - flow * t1).rgb;
        vec3 ripple = mix(w0, w1, abs(1.0 - 2.0 * t0));
        float away = length(vEyePosition.xyz - vPositionW);
        vec2 slope = (ripple.rg * 2.0 - 1.0) * (0.10 + 0.5 * length(flow)) / (1.0 + away * 0.03);
        normalW = normalize(vec3(-slope.x, 1.0, -slope.y));
        float facing = clamp(dot(normalW, viewDirectionW), 0.0, 1.0);
        float shine = 0.10 + 0.90 * pow(1.0 - facing, 2.6);
        float foam = smoothstep(0.18, 0.75, ripple.b * (0.35 + vColor.b) * 1.1 + vColor.b * vColor.b * 0.75 - 0.12);
        vec3 deep = mix(vec3(0.30, 0.36, 0.26), vec3(0.045, 0.190, 0.180), vWeight);
        vec3 bounce = reflect(-viewDirectionW, normalW);
        float ahead = max(bounce.z, 0.05);
        vec3 seen = texture2D(skySampler, vec2(0.5 + bounce.x / ahead * 0.336, clamp(0.589 + bounce.y / ahead * 0.65, 0.0, 0.98))).rgb;
        seen = mix(vec3(0.10, 0.15, 0.07), seen, smoothstep(0.10, 0.62, bounce.y / (abs(bounce.x) * 0.9 + 0.12)));
        #ifdef SKYBOUND_MIRROR
        seen = texture2D(mirrorSampler, gl_FragCoord.xy * waterScreen + slope * vec2(0.22, 0.45)).rgb / max(waterLight.rgb, 0.05);
        shine = 0.30 + 0.70 * shine;
        #endif
        vec3 wet = mix(deep, seen, shine);
        float spark = pow(clamp(dot(bounce, normalize(vec3(0.587, 0.643, 0.492))), 0.0, 1.0), 180.0);
        baseColor.rgb = mix(wet, vec3(0.90, 0.95, 0.95), foam) * waterLight.rgb + spark * waterLight.rgb;`,
      },
    };
  }
  protected get wgsl() {
    return {
      vertex: carry.wgsl,
      fragment: {
        CUSTOM_FRAGMENT_DEFINITIONS: `
        var skySamplerSampler: sampler; var skySampler: texture_2d<f32>;
        varying vWeight: f32;
        #ifdef SKYBOUND_MIRROR
        var mirrorSamplerSampler: sampler; var mirrorSampler: texture_2d<f32>;
        #endif`,
        CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
        var flow: vec2f = (fragmentInputs.vColor.rg * 2.0 - 1.0) * 0.55;
        var turn: f32 = uniforms.waterLight.a * 0.45;
        var t0: f32 = fract(turn);
        var t1: f32 = fract(turn + 0.5);
        var w0: vec3f = textureSample(diffuseSampler, diffuseSamplerSampler, fragmentInputs.vDiffuseUV - flow * t0).rgb;
        var w1: vec3f = textureSample(diffuseSampler, diffuseSamplerSampler, fragmentInputs.vDiffuseUV + vec2f(0.37, 0.71) - flow * t1).rgb;
        var ripple: vec3f = mix(w0, w1, abs(1.0 - 2.0 * t0));
        var away: f32 = length(scene.vEyePosition.xyz - fragmentInputs.vPositionW);
        var slope: vec2f = (ripple.rg * 2.0 - 1.0) * (0.10 + 0.5 * length(flow)) / (1.0 + away * 0.03);
        normalW = normalize(vec3f(-slope.x, 1.0, -slope.y));
        var facing: f32 = clamp(dot(normalW, viewDirectionW), 0.0, 1.0);
        var shine: f32 = 0.10 + 0.90 * pow(1.0 - facing, 2.6);
        var foamAt: f32 = fragmentInputs.vColor.b;
        var foam: f32 = smoothstep(0.18, 0.75, ripple.b * (0.35 + foamAt) * 1.1 + foamAt * foamAt * 0.75 - 0.12);
        var deep: vec3f = mix(vec3f(0.30, 0.36, 0.26), vec3f(0.045, 0.190, 0.180), fragmentInputs.vWeight);
        var bounce: vec3f = reflect(-viewDirectionW, normalW);
        var ahead: f32 = max(bounce.z, 0.05);
        var seen: vec3f = textureSample(skySampler, skySamplerSampler, vec2f(0.5 + bounce.x / ahead * 0.336, clamp(0.589 + bounce.y / ahead * 0.65, 0.0, 0.98))).rgb;
        seen = mix(vec3f(0.10, 0.15, 0.07), seen, smoothstep(0.10, 0.62, bounce.y / (abs(bounce.x) * 0.9 + 0.12)));
        #ifdef SKYBOUND_MIRROR
        var glass: vec2f = fragmentInputs.position.xy * uniforms.waterScreen;
        seen = textureSample(mirrorSampler, mirrorSamplerSampler, glass + slope * vec2f(0.22, 0.45)).rgb / max(uniforms.waterLight.rgb, vec3f(0.05));
        shine = 0.30 + 0.70 * shine;
        #endif
        var wet: vec3f = mix(deep, seen, shine);
        var spark: f32 = pow(clamp(dot(bounce, normalize(vec3f(0.587, 0.643, 0.492))), 0.0, 1.0), 180.0);
        baseColor = vec4f(mix(wet, vec3f(0.90, 0.95, 0.95), foam) * uniforms.waterLight.rgb + spark * uniforms.waterLight.rgb, baseColor.a);`,
      },
    };
  }
}
