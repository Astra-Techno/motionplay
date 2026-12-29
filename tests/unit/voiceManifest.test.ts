/** The recording list in `docs/` is what the games say. After changing lines: `npm run voice:manifest`. */
import { describe, expect, it } from 'vitest';
import {
  asCsv,
  asDocument,
  brainJumpMood,
  rowsOf,
  wallVolleyMood,
  type GameVoice,
} from '../../scripts/voice/manifest';
import { asSetsDocument, setsOf } from '../../scripts/voice/sets';
import { lines as brainJump } from '../../apps/web/src/games/brain-jump/words';
import { voiceClips as brainJumpClips } from '../../apps/web/src/games/brain-jump/voice';
import { motiLines as cricket } from '../../apps/web/src/games/cricket/moti';
import { voiceClips as cricketClips } from '../../apps/web/src/games/cricket/voice';
import { lines as danceTwin } from '../../apps/web/src/games/dance-twin/lines';
import { voiceClips as danceTwinClips } from '../../apps/web/src/games/dance-twin/voice';
import { lines as paintWorld } from '../../apps/web/src/games/paint-your-world/moti/lines';
import { voiceClips as paintWorldClips } from '../../apps/web/src/games/paint-your-world/moti/moti';
import { lines as skybound } from '../../apps/web/src/games/skybound/lines';
import { voiceClips as skyboundClips } from '../../apps/web/src/games/skybound/voice';
import { lines as wallVolley } from '../../apps/web/src/games/wall-volley/lines';
import { voiceClips as wallVolleyClips } from '../../apps/web/src/games/wall-volley/voiceClips';

const folder = (id: string) => `apps/web/src/games/${id}/art/voice`;
const warm = () => 'warm' as const;
const native = () => 'native speaker' as const;
const games: GameVoice[] = [
  {
    id: 'brain-jump',
    title: 'Brain Jump',
    lines: brainJump,
    clips: brainJumpClips,
    mood: brainJumpMood,
    check: (key: string) =>
      /^(ask_|yes_|tell_|hint_)/.test(key) ? 'native speaker and teacher' : 'native speaker',
  },
  {
    id: 'wall-volley',
    title: 'Wall Volley',
    lines: wallVolley,
    clips: wallVolleyClips,
    mood: wallVolleyMood,
    check: native,
  },
  {
    id: 'cricket',
    title: 'Six Ball Challenge',
    lines: cricket,
    clips: cricketClips,
    mood: warm,
    check: native,
  },
  {
    id: 'dance-twin',
    title: 'Dance Twin',
    lines: danceTwin,
    clips: danceTwinClips,
    mood: warm,
    check: native,
  },
  {
    id: 'skybound',
    title: 'Skybound',
    lines: skybound,
    clips: skyboundClips,
    mood: warm,
    check: native,
  },
  {
    id: 'paint-your-world',
    title: 'Paint Your World',
    lines: paintWorld,
    clips: paintWorldClips,
    mood: warm,
    check: native,
  },
].map((g) => ({ ...g, folder: folder(g.id) }));

describe('the recording list', () => {
  it('has every line once, with words and a file name that works everywhere', () => {
    for (const g of games) {
      const rows = rowsOf(g);
      expect(new Set(rows.map((r) => r.key)).size).toBe(Object.keys(g.lines).length);
      expect(new Set(rows.map((r) => r.file.toLowerCase())).size, g.id).toBe(rows.length);
      for (const r of rows) {
        expect(r.text, r.key).toMatch(/\p{L}|\d/u);
        expect(r.text, r.key).not.toMatch(/[{}]/);
        expect(r.file, r.key).toMatch(/\/art\/voice\/(en|ta)\/\w+\.mp3$/);
      }
    }
  });
  it('is up to date in docs/ (otherwise run `npm run voice:manifest`)', async () => {
    await expect(asDocument(games)).toMatchFileSnapshot('../../docs/MOTI_VOICE_ASSET_MANIFEST.md');
    await expect(asCsv(games.flatMap(rowsOf))).toMatchFileSnapshot(
      '../../docs/moti-voice-manifest.csv',
    );
    await expect(asSetsDocument(setsOf(games.flatMap(rowsOf)))).toMatchFileSnapshot(
      '../../docs/moti-voice-sets.md',
    );
  });
});
