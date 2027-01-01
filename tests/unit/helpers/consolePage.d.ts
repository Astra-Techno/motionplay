/** Types for the console page's own files (android/app/src/console), which have no build. */
declare module '*/console/crypto.js' {
  export interface SealedMessage {
    s: string;
    c: number;
    t: number;
    n: string;
    b: string;
    m: string;
  }
  export function sha256(data: Uint8Array): Uint8Array;
  export function hmac(key: Uint8Array, data: Uint8Array): Uint8Array;
  export function toBytes(text: string): Uint8Array;
  export function pairRequest(
    secret: Uint8Array,
    id: string,
    nonce: string,
    name: string,
  ): Record<string, string>;
  export function pairAnswer(
    secret: Uint8Array,
    id: string,
    nonce: string,
    answer: object,
  ): { session: string; keys: string; until: number } | null;
  export function seal(
    keys: Uint8Array,
    way: string,
    session: string,
    counter: number,
    at: number,
    nonce: string,
    text: string,
  ): SealedMessage;
  export function open(
    keys: Uint8Array,
    way: string,
    session: string,
    counter: number,
    m: SealedMessage,
  ): string | null;
}
