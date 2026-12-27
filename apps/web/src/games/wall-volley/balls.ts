/**
 * What the balls look like: a volleyball of eighteen panels and the three party balls. The pictures
 * are computed by scripts/wall_volley/balls.py and fit Babylon's sphere.
 */
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Stage } from '@mp/game-kit';
import type { PartyBall } from './rally';
import ballUrl from './art/ball.webp';
import coconutUrl from './art/ball-coconut.webp';
import balloonUrl from './art/ball-balloon.webp';
import fireworkUrl from './art/ball-firework.webp';

export function ballLook(stage: Stage): {
  ball: Texture;
  party: Readonly<Record<PartyBall, Texture>>;
} {
  const load = (url: string) => {
    const map = new Texture(url, stage.scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
    map.anisotropicFilteringLevel = stage.isLowDetail() ? 1 : 4;
    return map;
  };
  return {
    ball: load(ballUrl),
    party: { coconut: load(coconutUrl), balloon: load(balloonUrl), firework: load(fireworkUrl) },
  };
}
