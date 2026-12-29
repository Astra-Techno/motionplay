/**
 * The player as a soft figure of light behind the strokes: only a few lines from the joints, never
 * the camera's picture, and never part of anything that is saved. It is so soft that a small
 * picture is enough.
 */
import { Constants } from '@babylonjs/core/Engines/constants';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { PARTS, thickness } from '../core/figure';
import { quad, quadVertex } from './display';
import type { Picture, Press, Program } from './press';

const ROWS = 270;
const text = `precision highp float; varying vec2 vUV;
uniform vec4 parts[${PARTS}]; uniform vec4 thick[${PARTS}]; uniform vec4 room; uniform sampler2D noiseMap;
float line(vec2 p, vec4 l, float r) {
  vec2 d = l.zw - l.xy; vec2 a = p - l.xy;
  return length(a - d * clamp(dot(a, d) / max(dot(d, d), .0001), 0., 1.)) - r;
}
// Two shapes that melt into each other.
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
void main() {
  vec2 p = (vUV * 2. - 1.) * room.xy;
  float d = 1e3;
  for (int i = 0; i < ${PARTS}; i++) d = melt(d, line(p, parts[i], thick[i].x), room.w * .16);
  float u = d / room.w;
  float mist = texture2D(noiseMap, p * .045 + vec2(room.z * .006, -room.z * .018)).r;
  float inside = 1. - smoothstep(-.12, .02, u);
  float edge = exp(-u * u * 2400.) * .4 + exp(-abs(u) * 20.) * .15;
  float air = exp(-max(u, 0.) * 5.5) * .12 * (1. - inside);
  float light = edge * (.55 + .7 * mist) + inside * (.035 + .12 * mist * mist) + air;
  // The hands carry the light; below it goes out.
  float hands = exp(-min(dot(p - parts[6].zw, p - parts[6].zw), dot(p - parts[7].zw, p - parts[7].zw)) / (room.w * room.w * .06));
  light *= .62 + .5 * hands;
  light *= smoothstep(-1.02, -.35, p.y / room.y);
  vec3 tint = mix(vec3(.42, .62, 1.), vec3(1., .8, .52), clamp(hands * .8 + (p.y / room.y) * .12, 0., 1.));
  gl_FragColor = vec4(tint * light, light);
}`;
const show = `precision highp float; varying vec2 vUV; uniform sampler2D art; uniform float share; uniform float onLight;
void main() {
  vec4 c = texture2D(art, vUV);
  // On white paper a pale shadow, else light that adds up.
  vec3 ink = vec3(.42, .52, .78) * c.a * .55;
  gl_FragColor = mix(vec4(c.rgb, 0.), vec4(ink, c.a * .55), onLight) * share;
}`;

export class Figure {
  private readonly program: Program;
  private readonly picture: Picture;
  private readonly mesh: Mesh;
  private readonly material: ShaderMaterial;
  private readonly goal = new Float32Array(PARTS * 4);
  private readonly now = new Float32Array(PARTS * 4);
  private readonly thick = new Float32Array(PARTS * 4);
  private share = 0;

  constructor(
    private readonly press: Press,
    scene: Scene,
    private readonly noise: BaseTexture,
  ) {
    this.program = press.program('pw figure', {
      fragment: text,
      uniforms: ['parts', 'thick', 'room'],
      samplers: ['noiseMap'],
    });
    this.picture = press.picture('pw figure', ROWS, ROWS);
    this.mesh = quad('pw figure', scene);
    this.mesh.alphaIndex = 9;
    this.material = new ShaderMaterial(
      'pw figure',
      scene,
      { vertexSource: quadVertex, fragmentSource: show },
      {
        attributes: ['position', 'uv'],
        uniforms: ['worldViewProjection', 'share', 'onLight'],
        samplers: ['art'],
        needAlphaBlending: true,
      },
    );
    this.material.alphaMode = Constants.ALPHA_PREMULTIPLIED_PORTERDUFF;
    this.material.backFaceCulling = false;
    this.material.disableDepthWrite = true;
    this.material.depthFunction = Constants.ALWAYS;
    this.material.setTexture('art', this.picture.texture);
    this.mesh.material = this.material;
    this.mesh.isVisible = false;
  }

  /** `find` writes the lines of the figure (core/figure.ts), or says that nobody is there. */
  frame(
    now: number,
    dt: number,
    wanted: boolean,
    room: { readonly x: number; readonly y: number; readonly onLight: boolean },
    unit: number,
    find: (out: Float32Array) => boolean,
  ): void {
    const there = wanted && find(this.goal);
    const fresh = this.share < 0.01;
    this.share += ((there ? 1 : 0) - this.share) * (1 - Math.exp(-dt * (there ? 2 : 5)));
    this.mesh.isVisible = this.share > 0.01;
    if (!this.mesh.isVisible) return;
    // It follows calmly: a trembling joint is not seen.
    const k = fresh ? 1 : 1 - Math.exp(-dt * 13);
    for (let i = 0; i < this.now.length; i++) this.now[i]! += (this.goal[i]! - this.now[i]!) * k;
    for (let i = 0; i < PARTS; i++) this.thick[i * 4] = thickness[i]! * unit;
    this.press.into(this.picture, () =>
      this.press.fill(this.program, 'copy', (e) => {
        e.setFloatArray4('parts', this.now);
        e.setFloatArray4('thick', this.thick);
        e.setFloat4('room', room.x, room.y, now % 3600, unit);
        e.setTexture('noiseMap', this.noise);
      }),
    );
    this.mesh.scaling.set(room.x * 2, room.y * 2, 1);
    this.material.setFloat('share', this.share);
    this.material.setFloat('onLight', room.onLight ? 1 : 0);
  }

  dispose(): void {
    this.mesh.dispose();
    this.material.dispose();
    this.picture.dispose();
  }
}
