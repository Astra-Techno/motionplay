/** Living Art: what the hands paint grows, swims and flies. */
import type { ModeDefinition } from '../modes';

export const living: ModeDefinition = {
  id: 'living',
  name: { en: 'Living Art', ta: 'உயிருள்ள ஓவியம்' },
  line: { en: 'Everything you paint comes alive', ta: 'நீங்கள் வரைவது எல்லாம் உயிர் பெறும்' },
  start: { brush: 'flower', palette: 'auto', background: 'nature', symmetry: 'none' },
};
