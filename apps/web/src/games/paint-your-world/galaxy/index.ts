/** Galaxy Creator: a universe made by hand. */
import type { ModeDefinition } from '../modes';

export const galaxyCreator: ModeDefinition = {
  id: 'galaxy',
  name: { en: 'Galaxy Creator', ta: 'பிரபஞ்சப் படைப்பாளி' },
  line: { en: 'Create your own universe', ta: 'உங்கள் சொந்தப் பிரபஞ்சத்தை உருவாக்குங்கள்' },
  start: { brush: 'galaxy', palette: 'galaxy', background: 'space', symmetry: 'none' },
};
