#!/usr/bin/env node
// Shows what a licence text says, and whether it was signed with our key.
//
//   node scripts/licence/read.mjs --text MPLIC1....   or   --file licence.txt
//     --public PUBLICKEY[,PUBLICKEY]   or   --key KEY.pem
//   node scripts/licence/read.mjs --device "k7qm 2xrp 9fht w3lc"   checks a code somebody read out
import { readFileSync } from 'node:fs';
import { describe } from './issue.mjs';
import {
  WITHDRAWN_PREFIX,
  isMain,
  main,
  open,
  publicText,
  readArgs,
  readDeviceCode,
  readPrivateKey,
  showDay,
} from './lib.mjs';

if (isMain(import.meta.url))
  main(() => {
    const args = readArgs(process.argv.slice(2), ['text', 'file', 'public', 'key', 'device']);
    if (args.device) {
      console.log(`${readDeviceCode(args.device)} is a right device code.`);
      if (!args.text && !args.file) return;
    }
    if (!args.text && !args.file) throw new Error('It needs --text or --file.');
    const keys = args.public
      ? args.public.split(',')
      : args.key
        ? [publicText(readPrivateKey(args.key))]
        : [];
    const { prefix, id, payload, signed } = open(
      args.text ?? readFileSync(args.file, 'utf8'),
      keys,
    );
    console.log(
      prefix === WITHDRAWN_PREFIX
        ? `Taken back: ${payload.withdrawn.join(', ')}`
        : describe(payload),
    );
    console.log(`Made     ${showDay(payload.issuedAt)}, with key ${id}`);
    const words = {
      true: 'Signed   yes, with this key',
      false: 'Signed   NO: the text was changed',
      null: 'Signed   not checked: no --public or --key with this id',
    };
    console.log(words[String(signed)]);
    if (signed === false) process.exitCode = 1;
  });
