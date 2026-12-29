/** Galaxy Creator: a universe made by hand. */
import type { ModeDefinition } from '../modes';
import { places } from './places';
import { startGalaxy } from './run';

export const galaxyCreator: ModeDefinition = {
  id: 'galaxy',
  name: { en: 'Galaxy Creator', ta: 'பிரபஞ்சப் படைப்பாளி' },
  line: { en: 'Create your own universe', ta: 'உங்கள் சொந்தப் பிரபஞ்சத்தை உருவாக்குங்கள்' },
  start: { brush: 'galaxy', palette: 'galaxy', background: 'space', symmetry: 'none' },
  elements: [
    { id: 'universe', name: { en: 'Universe', ta: 'பிரபஞ்சம்' }, cell: 45 },
    { id: 'nebula', name: { en: 'Nebula', ta: 'விண்முகில்' }, cell: 43 },
    { id: 'stars', name: { en: 'Stars', ta: 'நட்சத்திரம்' }, cell: 1 },
    { id: 'planets', name: { en: 'Planets', ta: 'கோள்கள்' }, cell: 4 },
    { id: 'comets', name: { en: 'Comets', ta: 'வால்மீன்' }, cell: 41 },
    { id: 'asteroids', name: { en: 'Asteroids', ta: 'விண்கற்கள்' }, cell: 42 },
    { id: 'constellation', name: { en: 'Constellation', ta: 'விண்மீன் கூட்டம்' }, cell: 2 },
    { id: 'hole', name: { en: 'Black hole', ta: 'கருந்துளை' }, cell: 3 },
  ],
  places: places.map(({ id, name }) => ({ id, name })),
  setup: startGalaxy,
};
