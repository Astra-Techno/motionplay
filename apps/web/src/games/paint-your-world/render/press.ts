/**
 * Draws straight into pictures kept on the graphics chip. An artwork is a picture that strokes are
 * pressed into: a hundred strokes cost no more to show than one. Every program is GLSL for WebGL2
 * (`ownPicture` in info.ts).
 */
import { Buffer as GpuBuffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer';
import type { Engine } from '@babylonjs/core/Engines/engine';
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper';
import { Constants } from '@babylonjs/core/Engines/constants';
import { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer';
import type { Effect } from '@babylonjs/core/Materials/effect';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/core/Engines/Extensions/engine.alpha';
import '@babylonjs/core/Engines/Extensions/engine.renderTarget';
import '@babylonjs/core/Engines/Extensions/engine.dynamicBuffer';
import '@babylonjs/core/Engines/Extensions/engine.readTexture';
import '@babylonjs/core/Engines/thinEngine.scissor';
import '@babylonjs/core/Shaders/postprocess.vertex';
import '@babylonjs/core/Shaders/pass.fragment';

/** over: colours are multiplied by their cover already; light has none and adds up. */
export type Blend = 'over' | 'copy' | 'erase';

export interface Picture {
  readonly texture: BaseTexture;
  readonly width: number;
  readonly height: number;
  readonly target: RenderTargetWrapper;
  dispose(): void;
}
export interface Program {
  readonly wrapper: EffectWrapper;
  readonly attributes: readonly string[];
}
export interface ProgramText {
  readonly vertex?: string;
  readonly fragment: string;
  readonly attributes?: readonly string[];
  readonly uniforms?: readonly string[];
  readonly samplers?: readonly string[];
}
/** One interleaved buffer: name and floats of each part, in order. */
export type Layout = readonly (readonly [name: string, floats: number])[];
export const strideOf = (layout: Layout): number => layout.reduce((n, [, f]) => n + f, 0);

/** Corners as triangles for `count` quads. Shared: every stroke draws a part of the same list. */
const LONGEST = 65_536 / 4;

export class Shape {
  readonly buffers: Record<string, VertexBuffer> = {};
  private readonly gpu: GpuBuffer;
  /** Indices to draw. */
  count = 0;
  constructor(
    engine: Engine,
    layout: Layout,
    readonly data: Float32Array,
    readonly indices: DataBuffer,
  ) {
    const stride = strideOf(layout);
    this.gpu = new GpuBuffer(engine, data, true, stride);
    let at = 0;
    for (const [name, floats] of layout) {
      this.buffers[name] = this.gpu.createVertexBuffer(name, at, floats, stride);
      at += floats;
    }
  }
  /** Sends the changed part, from this float to that one. */
  send(from: number, to: number): void {
    if (to <= from) return;
    this.gpu.updateDirectly(this.data.subarray(from, to), from);
  }
  dispose(): void {
    for (const b of Object.values(this.buffers)) b.dispose();
    this.gpu.dispose();
  }
}

export class Press {
  readonly engine: Engine;
  private readonly full: EffectRenderer;
  private readonly programs = new Map<string, Program>();
  private readonly strip: DataBuffer;
  private readonly quads: DataBuffer;
  /** `from` as it is. */
  readonly copyProgram: Program;
  private readonly refitProgram: Program;
  /** Colours beyond white can be kept: glow adds up without steps. */
  readonly deep: boolean;
  /** Pictures on the graphics chip right now, and their bytes: for the tests. */
  readonly held = { pictures: 0, bytes: 0 };

  constructor(readonly scene: Scene) {
    this.engine = scene.getEngine() as Engine;
    this.full = new EffectRenderer(this.engine);
    this.deep = this.engine.getCaps().textureHalfFloatRender;
    // A ribbon is pairs of points; its triangles are the same for every ribbon.
    const strip = new Uint16Array(6 * 4096);
    for (let i = 0; i < 4096; i++)
      strip.set(
        [0, 1, 2, 2, 1, 3].map((k) => k + i * 2),
        i * 6,
      );
    this.strip = this.engine.createIndexBuffer(strip);
    const quads = new Uint16Array(6 * LONGEST);
    for (let i = 0; i < LONGEST; i++)
      quads.set(
        [0, 1, 2, 0, 2, 3].map((k) => k + i * 4),
        i * 6,
      );
    this.quads = this.engine.createIndexBuffer(quads);
    this.copyProgram = this.program('pw copy', {
      fragment: `precision highp float;
varying vec2 vUV; uniform sampler2D from;
void main(){ gl_FragColor = texture2D(from, vUV); }`,
      samplers: ['from'],
    });
    // Asked for early: a program that is still being made draws nothing, and turning the screen can't wait.
    this.refitProgram = this.program('pw refit', {
      fragment: `precision highp float; varying vec2 vUV; uniform sampler2D from; uniform vec2 cut;
void main(){ vec2 uv = (vUV - .5) * cut + .5; vec2 inside = step(vec2(0.), uv) * step(uv, vec2(1.));
  gl_FragColor = texture2D(from, uv) * inside.x * inside.y; }`,
      uniforms: ['cut'],
      samplers: ['from'],
    });
  }

  /** `bytes`: ordinary colours, to be read back; else as deep as the chip can. */
  picture(name: string, width: number, height: number, bytes = false): Picture {
    const target = this.engine.createRenderTargetTexture(
      { width, height },
      {
        generateDepthBuffer: false,
        generateStencilBuffer: false,
        generateMipMaps: false,
        type:
          this.deep && !bytes
            ? Constants.TEXTURETYPE_HALF_FLOAT
            : Constants.TEXTURETYPE_UNSIGNED_BYTE,
        format: Constants.TEXTUREFORMAT_RGBA,
        samplingMode: Constants.TEXTURE_BILINEAR_SAMPLINGMODE,
        label: name,
      },
    );
    const texture = new BaseTexture(this.scene, target.texture);
    texture.name = name;
    texture.wrapU = texture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
    const bytesHeld = width * height * (this.deep && !bytes ? 8 : 4);
    this.held.pictures++;
    this.held.bytes += bytesHeld;
    let gone = false;
    const picture: Picture = {
      texture,
      width,
      height,
      target,
      dispose: () => {
        if (gone) return;
        gone = true;
        this.held.pictures--;
        this.held.bytes -= bytesHeld;
        texture.dispose();
        target.dispose();
      },
    };
    this.clear(picture);
    return picture;
  }

  ribbon(layout: Layout, points: number): Shape {
    return new Shape(
      this.engine,
      layout,
      new Float32Array(points * 2 * strideOf(layout)),
      this.strip,
    );
  }
  stamps(layout: Layout, count: number): Shape {
    return new Shape(
      this.engine,
      layout,
      new Float32Array(count * 4 * strideOf(layout)),
      this.quads,
    );
  }

  /** A program that was asked for before: its text need not be put together again every frame. */
  known(name: string): Program | undefined {
    return this.programs.get(name);
  }
  /** The same name gives the same program. */
  program(name: string, text: ProgramText): Program {
    const known = this.programs.get(name);
    if (known) return known;
    const attributes = text.attributes ?? ['position'];
    const program: Program = {
      attributes,
      wrapper: new EffectWrapper({
        engine: this.engine,
        name,
        fragmentShader: text.fragment,
        ...(text.vertex ? { vertexShader: text.vertex } : {}),
        attributeNames: [...attributes],
        uniformNames: [...(text.uniforms ?? [])],
        samplerNames: [...(text.samplers ?? [])],
      }),
    };
    this.programs.set(name, program);
    return program;
  }
  /** All programs asked for so far can draw. */
  get ready(): boolean {
    for (const p of this.programs.values()) if (!p.wrapper.effect.isReady()) return false;
    return true;
  }

  clear(picture: Picture): void {
    this.engine.bindFramebuffer(picture.target);
    this.engine.clear(new Color4(0, 0, 0, 0), true, false, false);
    this.engine.unBindFramebuffer(picture.target);
  }

  copy(from: Picture, to: Picture): void {
    this.into(to, () =>
      this.fill(this.copyProgram, 'copy', (e) => e.setTexture('from', from.texture)),
    );
  }

  /** A picture of `was` units half-size, laid into one of `is` units: nothing is stretched. */
  refit(
    from: Picture,
    to: Picture,
    was: { x: number; y: number },
    is: { x: number; y: number },
  ): void {
    this.into(to, () =>
      this.fill(this.refitProgram, 'copy', (e) => {
        e.setTexture('from', from.texture);
        e.setFloat2('cut', is.x / was.x, is.y / was.y);
      }),
    );
  }

  /** The picture's bytes, top row first. Only for pictures made with `bytes`. */
  async read(picture: Picture): Promise<Uint8ClampedArray<ArrayBuffer>> {
    const { width, height } = picture;
    const raw = (await picture.texture.readPixels()) as Uint8Array | null;
    const out = new Uint8ClampedArray(width * height * 4);
    if (!raw) return out;
    const row = width * 4;
    for (let y = 0; y < height; y++)
      out.set(raw.subarray((height - 1 - y) * row, (height - y) * row), y * row);
    return out;
  }

  /** Everything drawn inside goes into this picture. */
  into(picture: Picture, draw: () => void): void {
    const { engine } = this;
    engine.bindFramebuffer(picture.target);
    engine.setState(false);
    engine.depthCullingState.depthTest = false;
    engine.depthCullingState.depthMask = false;
    engine.stencilState.stencilTest = false;
    draw();
    engine.setAlphaMode(Constants.ALPHA_DISABLE);
    engine.depthCullingState.depthMask = true;
    engine.unBindFramebuffer(picture.target);
  }

  /** The whole picture, with a program of its own. */
  fill(program: Program, blend: Blend, apply: (effect: Effect) => void): void {
    const { effect } = program.wrapper;
    if (!effect.isReady()) return;
    this.mix(blend);
    this.engine.enableEffect(program.wrapper.drawWrapper);
    this.full.bindBuffers(effect);
    effect.setFloat2('scale', 1, 1);
    apply(effect);
    this.full.draw();
  }

  shape(
    program: Program,
    shape: Shape,
    blend: Blend,
    copies: number,
    apply: (effect: Effect) => void,
  ): void {
    const { effect } = program.wrapper;
    if (!shape.count || !effect.isReady()) return;
    this.mix(blend);
    this.engine.enableEffect(program.wrapper.drawWrapper);
    this.engine.bindBuffers(shape.buffers, shape.indices, effect);
    apply(effect);
    this.engine.drawElementsType(Constants.MATERIAL_TriangleFillMode, 0, shape.count, copies);
  }

  private mix(blend: Blend): void {
    const { engine } = this;
    engine.setAlphaMode(Constants.ALPHA_DISABLE);
    if (blend === 'copy') return;
    engine.setAlphaMode(Constants.ALPHA_PREMULTIPLIED_PORTERDUFF);
    // Takes away light and cover alike.
    const rest = 0x0303; // ONE_MINUS_SRC_ALPHA
    if (blend === 'erase') engine.alphaState.setAlphaBlendFunctionParameters(0, rest, 0, rest);
  }

  dispose(): void {
    this.full.dispose();
    for (const p of this.programs.values()) p.wrapper.dispose();
    this.programs.clear();
    this.engine._releaseBuffer(this.strip);
    this.engine._releaseBuffer(this.quads);
  }
}
