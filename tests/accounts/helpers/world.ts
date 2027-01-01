import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OUT } from '../addresses';
import { codeIn } from './codes';

/** What the tests know besides the browser: the mails on the disk, and tool.php. */
const folder = fileURLToPath(new URL('server/', OUT));
const mails = path.join(folder, 'mails');

/** An address that nobody else in this run has. */
export const newAddress = (name: string, domain = 'example.test'): string =>
  `${name}-${randomBytes(4).toString('hex')}@${domain}`;

const wait = (ms: number): Promise<void> => new Promise((go) => setTimeout(go, ms));

export interface Mail {
  readonly subject: string;
  readonly words: string;
  readonly at: number;
}
/** What came to this address, the newest first. */
export function mailsTo(address: string): Mail[] {
  if (!existsSync(mails)) return [];
  return readdirSync(mails)
    .filter((f) => f.endsWith('.txt'))
    .map((f) => path.join(mails, f))
    .map((f) => ({ text: readFileSync(f, 'utf8'), at: statSync(f).mtimeMs }))
    .filter(({ text }) => text.startsWith(`To: ${address}\n`))
    .map(({ text, at }) => ({
      subject: /^Subject: (.*)$/m.exec(text)?.[1] ?? '',
      words: text.slice(text.indexOf('\n\n') + 2),
      at,
    }))
    .sort((a, b) => b.at - a.at);
}

/** The newest code for this address. Each one is given out once, so the next call waits for the next. */
const given = new Set<string>();
export async function codeFor(address: string): Promise<string> {
  for (let i = 0; i < 50; i++) {
    for (const m of mailsTo(address)) {
      const code = codeIn(m.words);
      const key = `${address} ${m.at}`;
      if (code === null || given.has(key)) continue;
      // Older ones are worth nothing any more.
      for (const old of mailsTo(address)) if (old.at <= m.at) given.add(`${address} ${old.at}`);
      return code;
    }
    await wait(100);
  }
  throw new Error(`No new code came to ${address}`);
}
/** Six digits that are not these; another `nth`, other digits. */
export const anotherCode = (code: string, nth = 0): string =>
  Array.from({ length: 10 }, (_, d) => String(d).repeat(6)).filter((c) => c !== code)[nth]!;

type Command = 'expire' | 'suspend' | 'restore' | 'left' | 'owner' | 'show' | 'unlimit';
export function tool<T = unknown>(command: Command, address = ''): T {
  const file = fileURLToPath(new URL('../server/tool.php', import.meta.url));
  const out = execFileSync('php', [file, command, address], {
    env: { ...process.env, SITE_CONFIG: path.join(folder, 'config.php') },
    encoding: 'utf8',
  });
  return JSON.parse(out) as T;
}
/** Fills the figures of the dashboard with INVENTED ones; every page then says so. */
export const inventFigures = (): string =>
  execFileSync(
    'php',
    [fileURLToPath(new URL('../../../website/server/bin/dev-figures.php', import.meta.url))],
    { env: { ...process.env, SITE_CONFIG: path.join(folder, 'config.php') }, encoding: 'utf8' },
  );
