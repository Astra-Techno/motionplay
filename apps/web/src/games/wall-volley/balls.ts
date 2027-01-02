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
  /** Fetches the party pictures, so that none is missing when its ball is thrown. */
  warm(): void;
} {
  const load = (url: string) => {
    const map = new Texture(url, stage.scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
    map.anisotropicFilteringLevel = stage.isLowDetail() ? 1 : 4;
    return map;
  };
  // Party balls are rare and never the first balls, so their pictures wait
  // until the game is on the screen (`warm`). They stay separate
  // pictures rather than one atlas: the volleyball is twice their size, and
  // an atlas holding all four at full size would download more, not less.
  const urls: Record<PartyBall, string> = {
    coconut: coconutUrl,
    balloon: balloonUrl,
    firework: fireworkUrl,
  };
  const made = new Map<PartyBall, Texture>();
  const party = {} as Record<PartyBall, Texture>;
  for (const kind of Object.keys(urls) as PartyBall[])
    Object.defineProperty(party, kind, {
      enumerable: true,
      get() {
        let map = made.get(kind);
        if (!map) made.set(kind, (map = load(urls[kind])));
        return map;
      },
    });
  return {
    ball: load(ballUrl),
    party,
    warm: () => void Object.values(party).map((map) => map.isReady()),
  };
}
