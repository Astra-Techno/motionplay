/**
 * Small facts for the usage figures, such as what came of a spoken command, from parts of the app
 * that know nothing of accounts. Nobody listens where there are none, and without a yes to figures
 * nothing is kept.
 */
import type { Fields } from '../account/keys';
import type { UsageType } from '../account/usage';

type UseNote = (type: UsageType, data: Fields) => void;
let counter: UseNote | null = null;
export const countUses = (by: UseNote | null): void => void (counter = by);
export const noteUse: UseNote = (type, data) => counter?.(type, data);
