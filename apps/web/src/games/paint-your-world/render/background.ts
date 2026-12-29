/**
 * What the player paints on. Each background is drawn once, richly, into a picture of its own, and
 * then only looked up, with a little movement: beautiful on a computer and light on a TV.
 */
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { BackgroundId, RGB } from '../core/types';
import type { Picture, Press } from './press';
import { quad, quadVertex } from './display';
import { backgroundLooks } from './backgrounds';

/** A place of a mode's own, in place of the event look: the same kind of program, and two colours. */
export interface Stage {
  readonly id: string;
  readonly kind: 0 | 1 | 2 | 3;
  readonly glsl: string;
  /** Functions it needs. */
  readonly more?: string;
  /** `one` and `two` in its program. */
  readonly colours: readonly [RGB, RGB];
}

const shell = (glsl: string, more = ''): string => `precision highp float; varying vec2 vUV;
uniform sampler2D noiseMap; uniform float aspect; uniform vec3 one; uniform vec3 two;
vec4 noise(vec2 p) { return texture2D(noiseMap, p); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fbm(vec2 p) { return noise(p).r * .55 + noise(p * 2.13 + .37).g * .28 + noise(p * 4.37 + .71).r * .17; }
${more}
/* p: 0 in the middle, 1 at the top edge; a: how much of the movement reaches this place. */
vec4 ground(vec2 p, vec2 uv) { ${glsl} }
void main() {
  vec2 p = (vUV * 2. - 1.) * vec2(aspect, 1.);
  vec4 c = ground(p, vUV);
  if (max(c.r, max(c.g, c.b)) < .7) c.rgb = pow(max(c.rgb, 0.), vec3(.74));
  // Fine grain hides the steps between dark colours.
  c.rgb += (hash(gl_FragCoord.xy) - .5) / 160.;
  gl_FragColor = vec4(max(c.rgb, 0.), clamp(c.a, 0., 1.));
}`;

const shown = `precision highp float; varying vec2 vUV;
uniform sampler2D still; uniform sampler2D before; uniform sampler2D noiseMap;
uniform float now; uniform float turn; uniform float kind; uniform float beforeKind; uniform float aspect; uniform float calm; uniform float dim;
vec3 look(sampler2D map, float kind) {
  vec2 p = vec2(vUV.x * aspect, vUV.y);
  vec2 uv = vUV;
  vec4 n = texture2D(noiseMap, p * .35 + vec2(now * .008, now * .005));
  if (kind > 1.5 && kind < 2.5) uv += (n.rg - .5) * .012 * calm; // water
  vec4 c = texture2D(map, uv);
  float moving = 0.;
  if (kind > .5 && kind < 1.5) { // stars twinkle
    float tw = texture2D(noiseMap, p * 3.1 + vec2(now * .013, -now * .009)).g;
    moving = (tw - .5) * 1.3;
  } else if (kind > 1.5) {
    vec4 a = texture2D(noiseMap, p * .6 + vec2(now * .012, now * .007));
    vec4 b = texture2D(noiseMap, p * .53 - vec2(now * .009, now * .011));
    // Nets of light in water; everywhere else soft light that comes and goes.
    moving = kind < 2.5 ? a.b * b.b * 1.5 : (a.r * .6 + b.g * .6 - .6) * .8;
  }
  return c.rgb * (1. + moving * c.a * calm);
}
void main() {
  vec3 c = look(still, kind);
  if (turn < 1.) c = mix(look(before, beforeKind), c, smoothstep(0., 1., turn));
  // Less than one step of noise, so that dark gradients show no bands.
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  gl_FragColor = vec4(c * dim + (grain - .5) / 255., 1.);
}`;

export class Background {
  readonly mesh: Mesh;
  private readonly material: ShaderMaterial;
  private still: Picture;
  private before: Picture;
  private id: BackgroundId = 'black';
  private drawn = false;
  private turn = 1;
  private kinds: [now: number, before: number] = [0, 0];
  private eventPicture: Texture | null = null;
  private eventUrl: string | null = null;
  private stage: Stage | null = null;
  /** 0 stands still. */
  calm = 1;
  dim = 1;

  constructor(
    private readonly press: Press,
    private readonly scene: Scene,
    private readonly noise: BaseTexture,
    size: { width: number; height: number },
  ) {
    this.still = press.picture('pw ground', size.width, size.height);
    this.before = press.picture('pw ground before', size.width, size.height);
    this.mesh = quad('pw ground', scene);
    this.mesh.alphaIndex = 0;
    const material = new ShaderMaterial(
      'pw ground',
      scene,
      { vertexSource: quadVertex, fragmentSource: shown },
      {
        attributes: ['position', 'uv'],
        uniforms: [
          'worldViewProjection',
          'now',
          'turn',
          'kind',
          'beforeKind',
          'aspect',
          'calm',
          'dim',
        ],
        samplers: ['still', 'before', 'noiseMap'],
      },
    );
    material.backFaceCulling = false;
    material.disableDepthWrite = true;
    material.depthFunction = Constants.ALWAYS;
    material.setTexture('noiseMap', noise);
    material.setFloat('aspect', size.width / size.height);
    this.material = material;
    this.mesh.material = material;
    this.bindPictures();
  }

  get current(): BackgroundId {
    return this.id;
  }
  /** Light grounds turn light into ink. */
  get isLight(): boolean {
    return backgroundLooks[this.id].light === true;
  }

  /** The event's own picture; null for none. */
  setPicture(url: string | null): void {
    if (url === this.eventUrl) return;
    this.eventUrl = url;
    this.eventPicture?.dispose();
    this.eventPicture = url ? new Texture(url, this.scene, true, true) : null;
    if (this.id === 'event') this.drawn = false;
  }

  /** What the event look is, for a mode with places of its own; null for the plain one. */
  setStage(stage: Stage | null): void {
    const key = (s: Stage | null): string => (s ? `${s.id} ${s.colours.join(' ')}` : '');
    if (key(stage) === key(this.stage)) return;
    this.stage = stage;
    if (this.id === 'event') this.turnTo('event');
  }

  set(id: BackgroundId): void {
    if (id === this.id && this.drawn) return;
    this.turnTo(id);
  }
  private turnTo(id: BackgroundId): void {
    if (this.drawn) {
      [this.still, this.before] = [this.before, this.still];
      this.kinds = [0, this.kinds[0]];
      this.turn = 0;
      this.bindPictures();
    }
    this.id = id;
    this.drawn = false;
  }

  frame(now: number, dt: number): void {
    if (!this.drawn) this.paint();
    if (this.drawn) this.turn = Math.min(1, this.turn + dt / 0.9);
    const m = this.material;
    m.setFloat('now', now % 3600);
    m.setFloat('turn', this.turn);
    m.setFloat('kind', this.kinds[0]);
    m.setFloat('beforeKind', this.kinds[1]);
    m.setFloat('calm', this.calm);
    m.setFloat('dim', this.dim);
  }

  /** The same look into any picture, for saving. A larger one is painted again for it. */
  compose(to: Picture, now: number): void {
    const { width, height } = to;
    const sharp =
      width > this.still.width ? this.press.picture('pw ground large', width, height) : null;
    try {
      const still = sharp && this.draw(sharp) ? sharp : this.still;
      this.lay(still, to, now);
    } finally {
      sharp?.dispose();
    }
  }
  private lay(still: Picture, to: Picture, now: number): void {
    const names = ['now', 'turn', 'kind', 'beforeKind', 'aspect', 'calm', 'dim'];
    const program = this.press.program('pw compose ground', {
      fragment: shown,
      uniforms: names,
      samplers: ['still', 'before', 'noiseMap'],
    });
    this.press.into(to, () =>
      this.press.fill(program, 'copy', (e) => {
        e.setTexture('still', still.texture);
        e.setTexture('before', this.before.texture);
        e.setTexture('noiseMap', this.noise);
        const values = [now % 3600, 1, this.kinds[0], this.kinds[1], to.width / to.height];
        [...values, this.calm, 1].forEach((v, i) => e.setFloat(names[i]!, v));
      }),
    );
  }

  /** Another screen shape: painted again for it. */
  resize(width: number, height: number): void {
    if (width === this.still.width && height === this.still.height) return;
    this.still.dispose();
    this.before.dispose();
    this.still = this.press.picture('pw ground', width, height);
    this.before = this.press.picture('pw ground before', width, height);
    this.material.setFloat('aspect', width / height);
    this.bindPictures();
    this.turn = 1;
    this.drawn = false;
  }

  private paint(): void {
    if (!this.draw(this.still)) return;
    const own = this.id === 'event' && this.eventPicture;
    this.kinds[0] = own ? 0 : (this.place?.kind ?? backgroundLooks[this.id].kind);
    this.drawn = true;
  }
  private get place(): Stage | null {
    return this.id === 'event' ? this.stage : null;
  }
  /** False while its program or picture is still on the way. */
  private draw(to: Picture): boolean {
    const look = backgroundLooks[this.id];
    const stage = this.place;
    const own = this.id === 'event' && this.eventPicture;
    if (own && !own.isReady()) return false;
    const program = own
      ? this.press.program('pw ground picture', {
          fragment: `precision highp float; varying vec2 vUV; uniform sampler2D from; uniform vec2 cut;
void main() { vec3 c = texture2D(from, (vUV - .5) * cut + .5).rgb; gl_FragColor = vec4(c * .62, 0.); }`,
          uniforms: ['cut'],
          samplers: ['from'],
        })
      : this.press.program(`pw ground ${this.id} ${stage?.id ?? ''}`, {
          fragment: stage ? shell(stage.glsl, stage.more) : shell(look.glsl),
          uniforms: ['aspect', 'one', 'two'],
          samplers: ['noiseMap'],
        });
    if (!program.wrapper.effect.isReady()) return false;
    const { width, height } = to;
    this.press.into(to, () =>
      this.press.fill(program, 'copy', (e) => {
        if (own) {
          const size = own.getSize();
          const k = width / height / (size.width / size.height);
          e.setFloat2('cut', Math.min(1, k), Math.min(1, 1 / k));
          e.setTexture('from', own);
        } else {
          e.setFloat('aspect', width / height);
          e.setTexture('noiseMap', this.noise);
          if (stage) {
            e.setFloat3('one', ...stage.colours[0]);
            e.setFloat3('two', ...stage.colours[1]);
          }
        }
      }),
    );
    return true;
  }
  private bindPictures(): void {
    this.material.setTexture('still', this.still.texture);
    this.material.setTexture('before', this.before.texture);
  }

  dispose(): void {
    this.mesh.dispose();
    this.material.dispose();
    this.still.dispose();
    this.before.dispose();
    this.eventPicture?.dispose();
  }
}
