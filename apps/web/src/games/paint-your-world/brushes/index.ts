/** All brushes, in the order of the menu. Adding one here is all it takes. */
import type { BrushId } from '../core/types';
import type { BrushDefinition } from './types';
import { flower } from './flower';
import { galaxy } from './galaxy';
import { goldBrush } from './gold';
import { ink } from './ink';
import { neon } from './neon';
import { rainbow } from './rainbow';

export const brushes: readonly BrushDefinition[] = [neon, rainbow, goldBrush, flower, galaxy, ink];
const byId = new Map<BrushId, BrushDefinition>(brushes.map((b) => [b.id, b]));
export const brushOf = (id: BrushId): BrushDefinition => byId.get(id) ?? neon;
export type { BrushDefinition } from './types';
