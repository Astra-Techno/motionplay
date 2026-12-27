/** The cricketers' real files, read from the disk: a test has no server to fetch them from. */
import { readFileSync } from 'node:fs';
import '@babylonjs/loaders/glTF/2.0';

export const fromDisk = (url: string): Uint8Array =>
  Uint8Array.from(readFileSync('apps/web/src/games/cricket/art/' + /[^/]+\.glb/.exec(url)![0]));
