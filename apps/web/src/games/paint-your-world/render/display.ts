/**
 * Shows the painting on the stage: soft light spills from bright strokes, very bright colours turn
 * white-hot, and on a white wall light becomes coloured ink, so every background suits every brush.
 */
import { Constants } from '@babylonjs/core/Engines/constants';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { Vector4 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { Picture, Press, Program } from './press';

export const quad = (name: string, scene: Scene): Mesh => {
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  data.positions = [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0];
  data.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
  data.indices = [0, 1, 2, 0, 2, 3];
  data.applyToMesh(mesh);
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  return mesh;
};
export const quadVertex = `precision highp float;
attribute vec3 position; attribute vec2 uv; uniform mat4 worldViewProjection; varying vec2 vUV;
void main() { vUV = uv; gl_Position = worldViewProjection * vec4(position, 1.); }`;

const fragment = `precision highp float;
varying vec2 vUV;
uniform sampler2D art; uniform sampler2D spill; uniform sampler2D noiseMap;
uniform float now; uniform float bloom; uniform float alive; uniform float bright; uniform float onLight; uniform float aspect; uniform float fade; uniform vec4 plane;
void main() {
  // A canvas that is larger than the picture shows its middle (only when it is saved).
  vec2 uv = (vUV - .5) * plane.x + .5;
  vec4 c = texture2D(art, uv);
  if (plane.z > 0.) {
    // Far away: a little out of focus.
    vec2 o = vec2(1., aspect) * .0011;
    c = c * .28 + (texture2D(art, uv + o) + texture2D(art, uv - o)
      + texture2D(art, uv + vec2(o.x, -o.y)) + texture2D(art, uv + vec2(-o.x, o.y))) * .18;
  }
  vec3 soft = texture2D(spill, uv).rgb * bloom;
  // Finished light still breathes a little, like embers.
  vec2 p = vec2(uv.x * aspect, uv.y);
  if (alive > 0.) {
    float n = texture2D(noiseMap, p * .9 + vec2(now * .006, -now * .004)).r;
    float m = texture2D(noiseMap, p * 2.3 - vec2(now * .011, now * .003)).g;
    float glowing = max(0., max(c.r, max(c.g, c.b)) - c.a * .75);
    c.rgb *= 1. + alive * .55 * (n * m * 2.6 - .5) * min(1., glowing * 2.);
  }
  vec3 light = (c.rgb + soft) * bright * plane.w;
  // The air between: far light is cooler and paler.
  light = mix(light, vec3(dot(light, vec3(.3, .55, .15))) * vec3(.62, .82, 1.3), plane.z);
  float top = max(light.r, max(light.g, light.b));
  // Above full brightness a colour turns towards white instead of being cut off.
  float over = max(0., top - 1.);
  vec3 seen = light / max(1., top);
  seen = mix(seen, vec3(1.), 1. - exp(-over * .55));
  float cover = clamp(c.a, 0., 1.);
  // What is near stands before what is far: a soft dark edge around it, and its shadow below.
  float near = max(soft.r, max(soft.g, soft.b)) + texture2D(spill, uv + vec2(-.0025, .009)).a * .6 * step(.001, plane.y);
  cover += (1. - cover) * plane.y * (1. - onLight) * (1. - exp(-near * 5. - glowing * 2.));
  if (onLight > 0.) {
    // Light on white paper: as much ink as there is light, in its pure colour.
    float ink = clamp(top * 1.15 - cover * .15, 0., 1.);
    float a = max(cover, ink * ink * (3. - 2. * ink));
    vec3 pure = light / max(top, .001);
    pure = mix(pure, pure * pure, .55) * mix(1., .82, over / (1. + over));
    vec3 paper = mix(pure * a, seen, cover);
    seen = mix(seen, paper, onLight);
    cover = mix(cover, a, onLight);
  }
  gl_FragColor = vec4(seen, cover) * fade;
}`;
const uniforms = ['now', 'bloom', 'alive', 'bright', 'onLight', 'aspect', 'fade', 'plane'];

const small = `precision highp float; varying vec2 vUV; uniform sampler2D from; uniform vec2 texel;
void main() {
  vec3 c = vec3(0.);
  float cover = 0.;
  for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) {
    vec4 s = texture2D(from, vUV + (vec2(float(x), float(y)) * 2. - 1.) * texel);
    float top = max(s.r, max(s.g, s.b));
    cover += clamp(s.a, 0., 1.);
    // Light spills; paint only where it is polished.
    c += min(s.rgb, vec3(3.)) * smoothstep(.45, 1.15, top) * (1. - .86 * clamp(s.a, 0., 1.) * (1. - smoothstep(1., 1.5, top)));
  }
  gl_FragColor = vec4(c, cover) * .25;
}`;
const blur = `precision highp float; varying vec2 vUV; uniform sampler2D from; uniform vec2 texel;
void main() {
  vec4 c = texture2D(from, vUV) * .1964;
  c += (texture2D(from, vUV + texel * 1.41) + texture2D(from, vUV - texel * 1.41)) * .2969;
  c += (texture2D(from, vUV + texel * 3.29) + texture2D(from, vUV - texel * 3.29)) * .0945;
  c += (texture2D(from, vUV + texel * 5.18) + texture2D(from, vUV - texel * 5.18)) * .0104;
  gl_FragColor = c;
}`;

/** One of several canvases that stand behind each other (see render/depth.ts). */
export interface PlaneLook {
  /** Share of this canvas that a saved picture shows: it may be larger than the screen. */
  readonly cut: number;
  /** Darkness around its light, over what is behind it. */
  readonly shade: number;
  /** Air in front of it. */
  readonly haze: number;
  readonly gain: number;
}
export const flatLook: PlaneLook = { cut: 1, shade: 0, haze: 0, gain: 1 };

/** Anything that can be shown: a painting, or a picture from a file. */
export type Shown = Pick<Picture, 'texture' | 'width' | 'height'>;

export class Display {
  readonly mesh: Mesh;
  private readonly material: ShaderMaterial;
  /** Made early: the first saved picture must not wait for it, or miss a layer. */
  private readonly composer: Program;
  private a: Picture;
  private b: Picture;
  private readonly look = new Vector4(1, 0, 0, 1);
  /** Share of light that spills over; 0 leaves the passes out. */
  bloom = 0.8;
  /** Movement of finished light. */
  alive = 1;
  /** 1 as painted; the reveal lets it rise from the dark. */
  bright = 1;
  /** 0 on dark grounds, 1 on white. */
  onLight = 0;
  /** 1 is there, 0 is not: one picture gives way to another. */
  fade = 1;
  /** How this canvas stands in the depth. */
  plane: PlaneLook = flatLook;
  /** The picture is empty: nothing to show. */
  blank = false;
  /** The light that spills is not that of the picture any more. */
  private stale = true;

  constructor(
    private readonly press: Press,
    scene: Scene,
    private art: Shown,
    private readonly noise: BaseTexture,
    order: number,
  ) {
    const [w, h] = [Math.round(art.width / 4), Math.round(art.height / 4)];
    this.composer = press.program('pw compose', {
      fragment,
      uniforms,
      samplers: ['art', 'spill', 'noiseMap'],
    });
    this.a = press.picture('pw spill a', w, h);
    this.b = press.picture('pw spill b', w, h);
    this.mesh = quad('pw art', scene);
    this.mesh.alphaIndex = order;
    const material = new ShaderMaterial(
      'pw art',
      scene,
      { vertexSource: quadVertex, fragmentSource: fragment },
      {
        attributes: ['position', 'uv'],
        uniforms: ['worldViewProjection', ...uniforms],
        samplers: ['art', 'spill', 'noiseMap'],
        needAlphaBlending: true,
      },
    );
    material.alphaMode = Constants.ALPHA_PREMULTIPLIED_PORTERDUFF;
    material.backFaceCulling = false;
    material.disableDepthWrite = true;
    material.depthFunction = Constants.ALWAYS;
    material.setTexture('art', art.texture);
    material.setTexture('spill', this.a.texture);
    material.setTexture('noiseMap', noise);
    material.setFloat('aspect', art.width / art.height);
    this.material = material;
    this.mesh.material = material;
  }

  /** The same look into any picture, for saving; `art`: the same strokes in another size. */
  compose(to: Picture, now: number, art: Shown = this.art): void {
    this.press.into(to, () =>
      this.press.fill(this.composer, 'over', (e) => {
        e.setTexture('art', art.texture);
        e.setTexture('spill', this.a.texture);
        e.setTexture('noiseMap', this.noise);
        e.setFloat('now', now % 3600);
        e.setFloat('bloom', this.bloom);
        e.setFloat('alive', this.alive);
        e.setFloat('bright', 1);
        e.setFloat('onLight', this.onLight);
        e.setFloat('aspect', art.width / art.height);
        e.setFloat('fade', 1);
        const { cut, shade, haze, gain } = this.plane;
        e.setFloat4('plane', cut, shade, haze, gain);
      }),
    );
  }

  show(art: Shown): void {
    if (art === this.art) return;
    this.art = art;
    this.stale = true;
    this.material.setTexture('art', art.texture);
    this.material.setFloat('aspect', art.width / art.height);
    const [w, h] = [Math.round(art.width / 4), Math.round(art.height / 4)];
    if (w === this.a.width && h === this.a.height) return;
    this.a.dispose();
    this.b.dispose();
    this.a = this.press.picture('pw spill a', w, h);
    this.b = this.press.picture('pw spill b', w, h);
    this.material.setTexture('spill', this.a.texture);
  }

  /** `moved`: the picture is another one than in the last frame. */
  frame(now: number, moved: boolean): void {
    this.stale ||= moved;
    this.mesh.isVisible = this.fade > 0.002 && !this.blank;
    if (!this.mesh.isVisible) return;
    if (this.bloom > 0 && this.stale) this.stale = !this.spill();
    this.material.setFloat('now', now % 3600);
    this.material.setFloat('bloom', this.bloom);
    this.material.setFloat('alive', this.alive);
    this.material.setFloat('bright', this.bright);
    this.material.setFloat('onLight', this.onLight);
    this.material.setFloat('fade', this.fade);
    this.look.set(1, this.plane.shade, this.plane.haze, this.plane.gain);
    this.material.setVector4('plane', this.look);
  }

  /** False while a program is still on the way. */
  private spill(): boolean {
    const { press, art, a, b } = this;
    let ready = true;
    const pass = (
      name: string,
      text: string,
      from: Shown,
      to: Picture,
      dx: number,
      dy: number,
    ): void => {
      const program = press.program(name, {
        fragment: text,
        uniforms: ['texel'],
        samplers: ['from'],
      });
      ready &&= program.wrapper.effect.isReady();
      press.into(to, () =>
        press.fill(program, 'copy', (e) => {
          e.setTexture('from', from.texture);
          e.setFloat2('texel', dx, dy);
        }),
      );
    };
    pass('pw small', small, art, a, 1 / art.width, 1 / art.height);
    for (const reach of [1, 2.4]) {
      pass('pw blur', blur, a, b, reach / a.width, 0);
      pass('pw blur', blur, b, a, 0, reach / a.height);
    }
    return ready;
  }

  dispose(): void {
    this.mesh.dispose();
    this.material.dispose();
    this.a.dispose();
    this.b.dispose();
  }
}
