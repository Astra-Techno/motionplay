// Types for scripts/licence/lib.mjs, for the tests.
import type { KeyObject } from 'node:crypto';

export const PREFIX: string;
export const WITHDRAWN_PREFIX: string;
export function publicText(key: KeyObject): string;
export function readPrivateKey(file: string): KeyObject;
export function seal(prefix: string, payload: object, key: KeyObject): string;
export function open(
  text: string,
  publicKeys?: readonly string[],
): { prefix: string; id: string; payload: Record<string, unknown>; signed: boolean | null };
export function readDeviceCode(typed: string): string;
