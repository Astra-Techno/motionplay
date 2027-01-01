/** All brushes, in the order of the menu. Adding one here is all it takes. */
import type { BrushId } from '../core/types';
import type { BrushDefinition } from './types';
import { butterfly } from './butterfly';
import { confetti } from './confetti';
import { crystal } from './crystal';
import { electric } from './electric';
import { fire } from './fire';
import { flower } from './flower';
import { galaxy } from './galaxy';
import { goldBrush } from './gold';
import { ink } from './ink';
import { kolam } from './kolam';
import { liquid } from './liquid';
import { neon } from './neon';
import { rainbow } from './rainbow';
import { snow } from './snow';
import { water } from './water';

export const brushes: readonly BrushDefinition[] = [
  neon,
  liquid,
  galaxy,
  flower,
  butterfly,
  goldBrush,
  rainbow,
  kolam,
  water,
  fire,
  crystal,
  snow,
  electric,
  confetti,
  ink,
];
const byId = new Map<BrushId, BrushDefinition>(brushes.map((b) => [b.id, b]));
export const brushOf = (id: BrushId): BrushDefinition => byId.get(id) ?? neon;
export type { BrushDefinition } from './types';
