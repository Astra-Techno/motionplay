/** Pictures of what each brush draws, made by the brush itself, one after the other. */
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { BrushDefinition } from '../brushes';
import type { BrushId } from '../core/types';
import { Painting } from './painting';
import type { Press } from './press';
import { bytesToCanvas } from '../export/canvas';

const W = 384;
const H = 192;
const compose = `precision highp float; varying vec2 vUV; uniform sampler2D from;
void main() { vec4 c = texture2D(from, vUV); float top = max(c.r, max(c.g, c.b));
  vec3 s = mix(c.rgb / max(1., top), vec3(1.), 1. - exp(-max(0., top - 1.) * .55));
  vec3 ground = mix(vec3(.030, .036, .070), vec3(.012, .014, .030), length(vUV - .5) * 1.4);
  gl_FragColor = vec4(ground * (1. - clamp(c.a, 0., 1.)) + s, 1.); }`;
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export async function makePreviews(
  press: Press,
  atlas: BaseTexture,
  noise: BaseTexture,
  brushes: readonly BrushDefinition[],
  done: (id: BrushId, url: string) => void,
): Promise<void> {
  const size = { width: W, height: H, x: 3.2, y: 1.6 };
  const painting = new Painting(press, {
    size,
    atlas,
    noise,
    sparks: null,
    limits: () => ({ undo: 2, alive: 1e6, points: 1e5 }),
  });
  const out = press.picture('pw preview', W, H, true);
  const program = press.program('pw preview', { fragment: compose, samplers: ['from'] });
  try {
    for (const brush of brushes) {
      // Its program may still be on its way.
      for (let tries = 0; tries < 60; tries++) {
        painting.reset();
        const line = painting.begin({
          brush: brush.id,
          palette: brush.palette,
          width: Math.min(1.5, 0.42 / brush.width),
          symmetry: 'none',
          hand: 'pointer',
          effects: true,
          erase: false,
          seed: 4,
        });
        for (let i = 0; i <= 60; i++) {
          const u = i / 60;
          painting.move(line, -2.45 + 4.9 * u, 0.62 * Math.sin(u * 6.6 + 0.4), 0, i * 0.02);
        }
        painting.endAll(1.2);
        painting.frame(9, 'none');
        if (press.ready && program.wrapper.effect.isReady()) break;
        await wait(80);
      }
      painting.frame(9, 'none');
      press.into(out, () =>
        press.fill(program, 'copy', (e) => e.setTexture('from', painting.shown.texture)),
      );
      const picture = bytesToCanvas(await press.read(out), W, H);
      done(brush.id, picture.toDataURL('image/jpeg', 0.86));
      await wait(40); // the game goes first
    }
  } catch {
    /* The game was left meanwhile. */
  } finally {
    out.dispose();
    painting.dispose();
  }
}
