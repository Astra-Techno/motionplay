/** Living Art: what the hands paint grows, swims and flies. */
import type { ModeDefinition } from '../modes';
import { places } from './places';
import { growLiving, type ElementId } from './run';

const element = (id: ElementId, en: string, ta: string, cell: number) => ({
  ...{ id, name: { en, ta }, cell },
});

export const living: ModeDefinition = {
  id: 'living',
  name: { en: 'Living Art', ta: 'உயிருள்ள ஓவியம்' },
  line: { en: 'Everything you paint comes alive', ta: 'நீங்கள் வரைவது எல்லாம் உயிர் பெறும்' },
  start: { brush: 'flower', palette: 'auto', background: 'nature', symmetry: 'none' },
  elements: [
    element('flowers', 'Flowers', 'பூக்கள்', 8),
    element('trees', 'Trees', 'மரங்கள்', 16),
    element('water', 'Water', 'தண்ணீர்', 29),
    element('butterflies', 'Butterflies', 'பட்டாம்பூச்சிகள்', 22),
    element('fireflies', 'Fireflies', 'மின்மினிகள்', 50),
  ],
  places: places.map(({ id, name }) => ({ id, name })),
  setup(context) {
    context.tools.element = 'flowers';
    context.tools.place = 'forest';
    return growLiving(context);
  },
};
