/**
 * Usage figures, only after a clear yes. What may be in them is in website/contracts/usage.json, and
 * nothing else gets through here. Pure.
 */
import contract from '../../../../website/contracts/usage.json';
import { isFields, type Fields } from './keys';
import type { Queued } from './queue';

export type UsageType = keyof typeof contract.types;
export const usageLimits = contract.limits;

type Rule = 'word' | readonly string[] | readonly [number, number];

function fits(rule: Rule, v: unknown): boolean {
  // A short name from our own code, never a sentence: it could hold something of a person.
  if (rule === 'word') return typeof v === 'string' && /^[A-Za-z][A-Za-z0-9_.-]{0,39}$/.test(v);
  if (typeof rule[0] === 'string') return (rule as readonly unknown[]).includes(v);
  const [lo, hi] = rule as readonly [number, number];
  return typeof v === 'number' && v >= lo && v <= hi;
}

/** Without what is not allowed; null when the event itself is not. */
export function usageEvent(
  e: {
    readonly id: string;
    readonly type: UsageType;
    readonly at: string;
    readonly game?: string;
    readonly data?: Fields;
  },
  child: boolean,
): Queued | null {
  const type = Object.hasOwn(contract.types, e.type) ? contract.types[e.type] : null;
  if (!type || type.game !== (e.game !== undefined)) return null;
  const rules = type.data as Readonly<Record<string, Rule>>;
  const data = Object.fromEntries(
    Object.entries(isFields(e.data) ? e.data : {}).filter(
      ([name, v]) => Object.hasOwn(rules, name) && fits(rules[name]!, v),
    ),
  );
  return {
    id: e.id,
    type: e.type,
    at: e.at,
    ...(e.game ? { game: e.game } : {}),
    data,
    ...(child ? { child: true } : {}),
  };
}
