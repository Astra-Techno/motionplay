/**
 * Puts recordings of Moti's lines into the games: one phone recording per set of lines (see
 * `docs/moti-voice-sets.md`) becomes one clean, equally loud MP3 per line, with the name the game looks for.
 *
 *   npm run voice:import -- 1=memo.m4a 2=other.ogg
 *   npm run voice:import -- 1=memo.m4a --skip 1:3        the third piece of set 1 is a cough or a slip
 *   npm run voice:import -- --say "4=என்ன நண்பா, கொசு அடிக்கிறியா?"   line 4 was said in other words
 *   ... --hear folder     also one MP3 per set, to listen to it as the games will play it
 *   ... --sure          the recording is of the set I named, though another one fits better
 *   ... --check           only look, write nothing
 *
 * All or nothing for a set: if the pauses don't show clearly which words are which, nothing of it is written.
 * Needs ffmpeg. Plain Node; no packages.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { reword } from './reword.ts';
import { readList, setsOf, type SetLine } from './sets.ts';
import { cutInto, gainFor, misfit, oddOnes, speechIn, type Piece } from './split.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const LISTENING = 16_000;
const RATE = 44_100;
/** Room left around a line, so that no first or last sound is cut off. */
const BEFORE_S = 0.06;
const AFTER_S = 0.14;
/**
 * A build puts files under 4 KB into the code instead of beside it, and the hosted games may not
 * play sound from there. At this quality 0.4 s is already 6 KB.
 */
const QUALITY = '128k';
const SHORTEST_FILE_S = 0.4;
/** Where the words of each game stand. */
const wordsOf: Readonly<Record<string, string>> = {
  cricket: 'moti.ts',
  'dance-twin': 'lines.ts',
  skybound: 'lines.ts',
  'wall-volley': 'lines.ts',
};

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

function ffmpeg(args: readonly string[], input?: Buffer): Buffer {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', ...args], {
    input,
    maxBuffer: 1 << 30,
  });
  if (r.error) stop('ffmpeg is needed and was not found.');
  if (r.status !== 0) stop(`ffmpeg could not read or write this:\n${r.stderr.toString().trim()}`);
  return r.stdout;
}
const floats = (b: Buffer): Float32Array =>
  new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3)));
const bytes = (f: Float32Array): Buffer => Buffer.from(f.buffer, f.byteOffset, f.byteLength);
const decode = (file: string, rate: number, filter: string): Float32Array =>
  floats(
    ffmpeg(['-i', file, '-vn', '-af', filter, '-ac', '1', '-ar', `${rate}`, '-f', 'f32le', '-']),
  );

/** One line out of the whole recording: a little room, soft edges, one loudness for all. */
function lineFrom(sound: Float32Array, piece: Piece, before: number, after: number): Float32Array {
  const from = Math.max(0, Math.round(Math.max(before, piece.from - BEFORE_S) * RATE));
  const to = Math.min(sound.length, Math.round(Math.min(after, piece.to + AFTER_S) * RATE));
  const line = new Float32Array(Math.max(to - from, Math.round(SHORTEST_FILE_S * RATE)));
  line.set(sound.subarray(from, to));
  const gain = gainFor(line, RATE);
  const long = to - from;
  const [soft, softEnd] = [Math.round(0.008 * RATE), Math.round(0.06 * RATE)];
  for (let i = 0; i < long; i++)
    line[i] = line[i]! * gain * Math.min(1, i / soft, (long - 1 - i) / softEnd);
  return line;
}
/** The limiter only holds back the loudest peaks. No title, place or phone name goes along. */
const mp3 = (sound: Float32Array, file: string): void => {
  mkdirSync(path.dirname(file), { recursive: true });
  ffmpeg(
    [
      ...['-f', 'f32le', '-ar', `${RATE}`, '-ac', '1', '-i', '-'],
      ...['-af', 'alimiter=limit=0.84:level=disabled:attack=2:release=60'],
      ...['-map_metadata', '-1', '-b:a', QUALITY, '-y', file],
    ],
    bytes(sound),
  );
};

const args = process.argv.slice(2);
const recordings = new Map<number, string>();
const skips = new Map<number, Set<number>>();
const said: [number, string][] = [];
let hear = '';
let onlyLook = false;
let sure = false;
for (let i = 0; i < args.length; i++) {
  const arg = args[i]!;
  const numbered = /^(\d+)=(.+)$/s;
  if (arg === '--check') onlyLook = true;
  else if (arg === '--sure') sure = true;
  else if (arg === '--hear') hear = args[++i] ?? stop('--hear needs a folder.');
  else if (arg === '--skip') {
    const m = /^(\d+):([\d,]+)$/.exec(args[++i] ?? '') ?? stop('--skip needs set:piece, like 1:3.');
    skips.set(Number(m[1]), new Set(m[2]!.split(',').map(Number)));
  } else if (arg === '--say') {
    const m = numbered.exec(args[++i] ?? '') ?? stop('--say needs line=words.');
    said.push([Number(m[1]), m[2]!]);
  } else {
    const m =
      numbered.exec(arg) ?? stop(`I don't know "${arg}". Use set=recording, like 1=memo.m4a.`);
    recordings.set(Number(m[1]), m[2]!);
  }
}
if (!recordings.size && !said.length) stop('Give a recording for a set, like 1=memo.m4a.');

const csv = path.join(ROOT, 'docs/moti-voice-manifest.csv');
const sets = setsOf(readList(readFileSync(csv, 'utf8')));
const lines = new Map<number, SetLine>(sets.flatMap((s) => s.lines).map((l) => [l.number, l]));

// The words first: the length of a piece is compared with what was really said.
let reworded = false;
for (const [number, words] of said) {
  const line = lines.get(number) ?? stop(`There is no line ${number}.`);
  const game = /games\/([\w-]+)\//.exec(line.file)![1]!;
  const name = wordsOf[game] ?? stop(`Change the words of line ${number} in ${game}/ by hand.`);
  const file = path.join(ROOT, 'apps/web/src/games', game, name);
  let next = '';
  try {
    next = reword(readFileSync(file, 'utf8'), line.key, line.text, words);
  } catch (e) {
    stop(`Line ${number}: ${(e as Error).message}`);
  }
  console.log(`Line ${number}: "${line.text}" becomes "${words.trim()}".`);
  lines.set(number, { ...line, text: words.trim() });
  if (onlyLook) continue;
  writeFileSync(file, next);
  execFileSync('npx', ['prettier', '--write', '--log-level', 'warn', file], { cwd: ROOT });
  reworded = true;
}

let missed = false;
for (const [number, file] of recordings) {
  const set = sets.find((s) => s.number === number) ?? stop(`There is no set ${number}.`);
  console.log(`\nSet ${number}: ${set.game}, ${set.language}, ${set.lines.length} lines`);
  const skip = skips.get(number);
  let speech = speechIn(decode(file, LISTENING, 'highpass=f=100'), LISTENING);
  if (skip) {
    const all = cutInto(set.lines.length + skip.size, speech).pieces;
    const out = all.filter((_, i) => skip.has(i + 1));
    speech = speech.filter((p) => !out.some((o) => p.from >= o.from && p.to <= o.to));
  }
  const cut = cutInto(set.lines.length, speech);
  if (!cut.ok) {
    missed = true;
    console.log(`  Not used. ${cut.why} Heard:`);
    cut.pieces.forEach((p, i) =>
      console.log(`  ${i + 1}. ${p.from.toFixed(1)} to ${p.to.toFixed(1)} s`),
    );
    continue;
  }
  const texts = set.lines.map((l) => lines.get(l.number)!.text);
  const odd = oddOnes(texts, cut.pieces);
  const own = misfit(texts, cut.pieces);
  // Recordings are easily sent in the wrong order: do the words of another set fit much better?
  const other = sets
    .filter((s) => s !== set && s.lines.length === texts.length && s.language === set.language)
    .slice(0, 3)
    .find(
      (s) =>
        misfit(
          s.lines.map((l) => lines.get(l.number)!.text),
          cut.pieces,
        ) <
        own * 0.6,
    );
  if (other && own > 0.2 && !sure) {
    missed = true;
    console.log(
      `  Not used. This sounds like set ${other.number} (${other.game}). If not, add --sure.`,
    );
    continue;
  }
  const sound = decode(file, RATE, 'highpass=f=80,afftdn=nr=8:nf=-45:tn=1');
  const together: Float32Array[] = [];
  cut.pieces.forEach((p, i) => {
    const line = set.lines[i]!;
    const mid = (a?: Piece, b?: Piece) => (a && b ? (a.to + b.from) / 2 : undefined);
    const before = mid(cut.pieces[i - 1], p) ?? 0;
    const after = mid(p, cut.pieces[i + 1]) ?? Infinity;
    const one = lineFrom(sound, p, before, after);
    console.log(
      `  ${line.number}. ${(p.to - p.from).toFixed(1)} s  ${texts[i]}${odd.includes(i) ? '   <- listen: unusual length for these words' : ''}`,
    );
    together.push(one, new Float32Array(RATE * 0.8));
    if (!onlyLook) mp3(one, path.join(ROOT, line.file));
  });
  if (hear) {
    const all = new Float32Array(together.reduce((n, t) => n + t.length, 0));
    let at = 0;
    for (const t of together) {
      all.set(t, at);
      at += t.length;
    }
    mp3(all, path.join(hear, `set-${number}.mp3`));
  }
}
if (!onlyLook && (reworded || recordings.size))
  console.log('\nNow run `npm run voice:manifest`, then the tests and the build.');
if (missed) process.exitCode = 1;
