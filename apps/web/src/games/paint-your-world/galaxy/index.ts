/** Galaxy Creator: a universe made by hand. */
import type { ModeDefinition } from '../modes';
import { places } from './places';
import { startGalaxy } from './run';
import universe from './pictures/universe.webp';
import nebula from './pictures/nebula.webp';
import stars from './pictures/stars.webp';
import planets from './pictures/planets.webp';
import comets from './pictures/comets.webp';
import asteroids from './pictures/asteroids.webp';
import constellation from './pictures/constellation.webp';
import hole from './pictures/hole.webp';
import deep from './pictures/deep.webp';
import arm from './pictures/arm.webp';
import aurora from './pictures/aurora.webp';
import dawn from './pictures/dawn.webp';

/** Taken in the mode itself. */
const pictures: Readonly<Record<string, string>> = { deep, arm, aurora, dawn };

export const galaxyCreator: ModeDefinition = {
  id: 'galaxy',
  name: { en: 'Galaxy Creator', ta: 'பிரபஞ்சப் படைப்பாளி' },
  line: { en: 'Create your own universe', ta: 'உங்கள் சொந்தப் பிரபஞ்சத்தை உருவாக்குங்கள்' },
  start: { brush: 'galaxy', palette: 'galaxy', background: 'space', symmetry: 'none' },
  elements: [
    { id: 'universe', name: { en: 'Universe', ta: 'பிரபஞ்சம்' }, cell: 45, picture: universe },
    { id: 'nebula', name: { en: 'Nebula', ta: 'விண்முகில்' }, cell: 43, picture: nebula },
    { id: 'stars', name: { en: 'Stars', ta: 'நட்சத்திரம்' }, cell: 1, picture: stars },
    { id: 'planets', name: { en: 'Planets', ta: 'கோள்கள்' }, cell: 4, picture: planets },
    { id: 'comets', name: { en: 'Comets', ta: 'வால்மீன்' }, cell: 41, picture: comets },
    { id: 'asteroids', name: { en: 'Asteroids', ta: 'விண்கற்கள்' }, cell: 42, picture: asteroids },
    {
      id: 'constellation',
      name: { en: 'Constellation', ta: 'விண்மீன் கூட்டம்' },
      cell: 2,
      picture: constellation,
    },
    { id: 'hole', name: { en: 'Black hole', ta: 'கருந்துளை' }, cell: 3, picture: hole },
  ],
  places: places.map(({ id, name }) => ({ id, name, picture: pictures[id]! })),
  setup: startGalaxy,
};
