/**
 * The night stadium round the pitch: grass, clay, two decks full of people, a roof, floodlights and a
 * big screen. All that stands still is a ray-traced picture laid on simple shapes (`backdrop.ts`), so
 * the whole place costs the TV six drawing calls. That picture is the light baking and the batching
 * in one: boards, floodlights, decks and roof are one mesh with one material per picture, lit by
 * nobody (the light is already in the picture), and the stands picture is a trim sheet holding the
 * crowd four times over for the shader in `backdrop.ts` to pick from. After a four or a six the crowd gets to its feet,
 * everybody at their own moment: a crowd that hops together looks like a shaking picture.
 */
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { BRAND, freezeStatic, type Stage } from '@mp/game-kit';
import fieldUrl from './art/field.webp';
import fieldSmall from './art/field-small.webp';
import standsUrl from './art/stands.webp';
import standsSmall from './art/stands-small.webp';
import { Crowd, field, stands, type Shape } from './backdrop';
import { boardFont, whenBoardFontReady } from './font';
import { fireworks } from './fireworks';
import { ledDots, type Pen } from './paint';
import { rgb, Sculpt, type P3 } from './sculpt';
import { groundShadows } from './shadows';

const up: P3 = [0, 1, 0];

/** What the big screen over the stand shows. */
export interface BigScreen {
  readonly small: string;
  readonly large: string;
  /** Colour of the large words. */
  readonly colour: string;
}

/**
 * The floodlights that throw the players' shadows: two ahead of the camera, two behind it. `share`
 * is how much of the light on the pitch comes from each; the rest comes from all round.
 */
export const lamps = [
  { x: -27, y: 22.5, z: 76, share: 0.17 },
  { x: 23.5, y: 22.5, z: 76, share: 0.17 },
  { x: -34, y: 22.5, z: -58, share: 0.23 },
  { x: 36, y: 22.5, z: -54, share: 0.23 },
] as const;

export function stadium(stage: Stage) {
  const { scene } = stage;
  const made: { dispose(): void }[] = [];
  const low = stage.isLowDetail();

  const painted = unlit('painted');
  function unlit(name: string) {
    const m = new StandardMaterial('cr ' + name, scene);
    m.disableLighting = true;
    m.backFaceCulling = false;
    m.emissiveColor.setAll(1);
    m.specularColor.setAll(0);
    made.push(m);
    return m;
  }
  function mesh(name: string, s: Sculpt, material: StandardMaterial = painted, still = true) {
    const m = new Mesh('cr ' + name, scene);
    const data = new VertexData();
    Object.assign(data, {
      positions: s.positions,
      normals: s.normals,
      colors: s.colors,
      indices: s.indices,
    });
    data.applyToMesh(m);
    m.material = material;
    m.isPickable = false;
    // Still set dressing never moves: freeze it so no matrix or bounding-info work repeats.
    if (still) freezeStatic([m]);
    return m;
  }

  // ---- The ray-traced pictures and what they lie on.
  function laid(name: string, url: string, shape: Shape) {
    const m = unlit(name);
    // The pictures fit the view nearly point for point, so a TV need not blend two sizes of them.
    const blend = low ? Texture.BILINEAR_SAMPLINGMODE : Texture.TRILINEAR_SAMPLINGMODE;
    const picture = new Texture(url, scene, false, true, blend);
    picture.wrapU = picture.wrapV = Texture.CLAMP_ADDRESSMODE;
    picture.anisotropicFilteringLevel = low ? 1 : 4;
    m.diffuseTexture = picture;
    made.push(picture);
    const part = new Mesh('cr ' + name, scene);
    const data = new VertexData();
    data.positions = shape.positions;
    data.uvs = shape.uvs;
    data.indices = shape.indices;
    if (shape.colors.length) data.colors = shape.colors;
    data.applyToMesh(part);
    part.material = m;
    part.isPickable = false;
    part.hasVertexAlpha = false;
    // Always active on purpose: the shape wraps the camera, so a frustum test can never cull
    // it and an occlusion query on it would only cost. Everything smaller is left to culling.
    part.alwaysSelectAsActiveMesh = true;
    freezeStatic([part]);
    return m;
  }
  laid('field', low ? fieldSmall : fieldUrl, field());
  const crowd = new Crowd(
    laid('crowd', low ? standsSmall : standsUrl, stands()),
    stage.reducedMotion,
  );

  // ---- The big screen, hung from the roof straight behind the bowler.
  const screenParts: Mesh[] = [];
  let onScreen: BigScreen = { small: 'SIX BALL CHALLENGE', large: BRAND.caps, colour: '#ffffff' };
  const [sw, sh] = [768, 280] as const;
  const picture = new DynamicTexture('cr screen', { width: sw, height: sh }, scene, true);
  picture.wrapU = picture.wrapV = Texture.CLAMP_ADDRESSMODE;
  picture.anisotropicFilteringLevel = low ? 1 : 4;
  const glass = unlit('screen');
  glass.diffuseTexture = picture;
  made.push(picture);
  const repaint = () => {
    const c = picture.getContext() as unknown as Pen | null;
    if (!c) return; // the font arrived after the game was left
    const back = c.createLinearGradient(0, 0, sw, sh);
    back.addColorStop(0, '#0a2452');
    back.addColorStop(0.55, '#0d3a7c');
    back.addColorStop(1, '#071a3d');
    c.fillStyle = back;
    c.fillRect(0, 0, sw, sh);
    c.fillStyle = '#12b886';
    c.fillRect(0, sh - 12, sw, 12);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#b9cdf2';
    c.font = `44px ${boardFont}`;
    c.fillText(onScreen.small, sw / 2, 54, sw - 48);
    c.fillStyle = onScreen.colour;
    c.font = `146px ${boardFont}`;
    c.fillText(onScreen.large, sw / 2, 168, sw - 48);
    ledDots(c, sw, sh);
    picture.update();
  };
  repaint();
  whenBoardFontReady(repaint);
  {
    const [x, y, z, w, h] = [-3.9, 15.4, 60, 9.6, 3.5];
    const frame = new Sculpt();
    const box = (x0: number, y0: number, x1: number, y1: number, dz: number, c: P3 | [P3, P3]) => {
      const [foot, head] = (Array.isArray(c[0]) ? c : [c, c]) as [P3, P3];
      frame.quad(
        [
          [x0, y0, z + dz],
          [x1, y0, z + dz],
          [x1, y1, z + dz],
          [x0, y1, z + dz],
        ],
        up,
        [foot, foot, head, head],
      );
    };
    // Hangers up to the roof, the housing with a lit upper edge, and a thin rim round the picture.
    for (const k of [-0.8, -0.27, 0.27, 0.8])
      box(x + k * w - 0.09, y + h, x + k * w + 0.09, y + h + 0.75, 0.6, rgb('#39424f'));
    const [g, r] = [0.42, 0.1];
    box(x - w - g, y - h - g, x + w + g, y + h + g, 0.2, [rgb('#0d1118'), rgb('#1c222c')]);
    box(x - w - g, y + h + g - 0.09, x + w + g, y + h + g, 0.17, rgb('#7b8798'));
    box(x - w - r, y - h - r, x + w + r, y + h + r, 0.1, rgb('#05070b'));
    screenParts.push(mesh('screen frame', frame));
    const s = new Sculpt();
    s.quad(
      [
        [x - w, y - h, z],
        [x + w, y - h, z],
        [x + w, y + h, z],
        [x - w, y + h, z],
      ],
      up,
      [1.12, 1.12, 1.12],
    );
    const face = mesh('screen', s, glass);
    face.setVerticesData('uv', [0, 0, 1, 0, 1, 1, 0, 1]);
    screenParts.push(face);
  }

  const shadows = groundShadows(stage, lamps);
  made.push(shadows);
  const sparks = fireworks(stage, mesh);
  made.push(sparks);

  return {
    painted,
    /** Real shadows on the ground: the game's own figures cast theirs here too. */
    shadows,
    /** How many of the crowd are on their feet, 0 to 1. */
    get cheering() {
      return crowd.up;
    },
    /** `age`: seconds since a hit for `runs`; the crowd answers a four or a six. */
    draw(...[ms, age, runs]: [ms: number, age: number, runs: number, side?: number]) {
      crowd.time += ms / 1000;
      const to = runs >= 4 && age > 0.12 && age < 3.2 ? 1 : 0;
      crowd.up = to
        ? Math.min(1, crowd.up + ms / (runs === 6 ? 550 : 800))
        : Math.max(0, crowd.up - ms / 1500);
      sparks.draw(runs === 6 ? age : 99);
      shadows.draw();
    },
    /** Behind the start screen's own words the big screen would only be in the way. */
    showScreen(on: boolean) {
      for (const m of screenParts) m.isVisible = on;
    },
    /** Changes the words on the big screen; the same words cost nothing. */
    say(now: BigScreen) {
      if (now.small === onScreen.small && now.large === onScreen.large) return;
      onScreen = now;
      repaint();
    },
    mesh,
    dispose() {
      for (const m of made) m.dispose();
    },
  };
}
