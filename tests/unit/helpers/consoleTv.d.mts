/** Types for consoleTv.mjs. */
export const POLICY: string;
export function vectors(): Record<string, string | number>[];
export interface StandInTv {
  url: string;
  codeUrl(): string;
  phones: Map<string, { name: string; ended: boolean }>;
  log: Record<string, unknown>[];
  trouble: '' | 'offline';
  /** How far its clock is off, ms. */
  clock: number;
  close(): Promise<void>;
}
export function startTv(options: {
  desk: (ask: never, phone: never) => unknown;
  name?: string;
  port?: number;
  host?: string;
}): Promise<StandInTv>;
export interface PlayDesk {
  session: Record<string, unknown> | null;
  queue: { id: string; alias: string }[];
  emergency: boolean;
  who: object | null;
  mayStart: boolean;
  done: Record<string, unknown>[];
  answer(ask: never): unknown;
}
export function playDesk(options?: { pin?: string; name?: string; now?: () => number }): PlayDesk;
