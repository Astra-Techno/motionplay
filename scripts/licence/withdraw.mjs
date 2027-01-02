#!/usr/bin/env node
// Takes licences back: writes a signed list of every number taken back so far. A device learns of it
// when the list is pasted into its "Licence" page, or with the next app (licenceWithdrawn in the
// build). Explained in docs/commercial-edition/LICENSING_GUIDE.md.
//
//   node scripts/licence/withdraw.mjs --key KEY.pem --numbers MP-2027-0001[,MP-2027-0002]
import {
  WITHDRAWN_PREFIX,
  addToRegister,
  isMain,
  main,
  readArgs,
  readPrivateKey,
  readRegister,
  registerOf,
  seal,
} from './lib.mjs';

/** All of them, old and new: the newest list replaces the one before. */
export function makeList(numbers, entries, now) {
  const wanted = numbers
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean);
  const unknown = wanted.find((n) => !entries.some((e) => e.licence?.licence === n));
  if (!wanted.length || unknown)
    throw new Error(`There is no licence ${unknown ?? ''} in the register.`);
  const before = entries.flatMap((e) => e.withdrawn ?? []);
  return { v: 1, issuedAt: now, withdrawn: [...new Set([...before, ...wanted])] };
}

if (isMain(import.meta.url))
  main(() => {
    const args = readArgs(process.argv.slice(2), ['key', 'numbers', 'register']);
    if (!args.key || !args.numbers) throw new Error('It needs --key and --numbers.');
    const key = readPrivateKey(args.key);
    const register = registerOf(args);
    const now = Math.floor(Date.now() / 1000);
    const made = makeList(args.numbers, readRegister(register), now);
    const text = seal(WITHDRAWN_PREFIX, made, key);
    addToRegister(register, { at: now, withdrawn: made.withdrawn, text });
    console.error(`Taken back so far: ${made.withdrawn.join(', ')}\n`);
    console.log(text);
  });
