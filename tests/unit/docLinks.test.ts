/** The documents name each other and the code. A link that leads nowhere is worse than none. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DOCS = path.join(ROOT, 'docs');
const COMMERCIAL = path.join(DOCS, 'commercial-edition');

const pages = [
  path.join(ROOT, 'README.md'),
  ...readdirSync(DOCS, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.md'))
    .map((f) => path.join(DOCS, f)),
];
/** Without blocks of code: what stands there is no link. */
const textOf = (page: string): string =>
  readFileSync(page, 'utf8').replace(/^```[\s\S]*?^```/gm, '');

/** The name that GitHub gives a heading. */
const anchor = (heading: string): string =>
  heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
const anchorsOf = (page: string): Set<string> => {
  const seen = new Map<string, number>();
  const out = new Set<string>();
  for (const [, heading] of textOf(page).matchAll(/^#{1,6}\s+(.+)$/gm)) {
    const name = anchor(heading!);
    const n = seen.get(name) ?? 0;
    seen.set(name, n + 1);
    out.add(n ? `${name}-${n}` : name);
  }
  return out;
};

function broken(page: string): string[] {
  const out: string[] = [];
  const text = textOf(page).replace(/`[^`\n]*`/g, '');
  for (const [, link] of text.matchAll(/\]\(<?([^)\s>]+)>?[^)]*\)/g)) {
    if (/^(https?|mailto|tel):/.test(link!)) continue;
    const [file = '', part] = link!.split('#');
    const target = file ? path.resolve(path.dirname(page), decodeURI(file)) : page;
    if (!existsSync(target)) out.push(link!);
    else if (part && statSync(target).isFile() && !anchorsOf(target).has(decodeURI(part)))
      out.push(link!);
  }
  return out;
}

/** Made by the owner on their own computer, never in the repository. */
const OWNERS = new Set(['android/release-signing.properties']);

describe('the documents', () => {
  it.each(pages.map((p) => path.relative(ROOT, p)))('%s: every link leads somewhere', (page) => {
    expect(broken(path.join(ROOT, page))).toEqual([]);
  });

  it('of the Commercial Edition all stand in its index', () => {
    const index = readFileSync(path.join(COMMERCIAL, 'README.md'), 'utf8');
    const missing = readdirSync(COMMERCIAL).filter(
      (f) => f.endsWith('.md') && f !== 'README.md' && !index.includes(`](${f})`),
    );
    expect(missing).toEqual([]);
  });

  it('of the Commercial Edition name only files that exist', () => {
    const wrong: string[] = [];
    for (const f of readdirSync(COMMERCIAL).filter((name) => name.endsWith('.md'))) {
      if (f === 'AUDIT_REPORT.md') continue; // tells how things were
      for (const [, name] of textOf(path.join(COMMERCIAL, f)).matchAll(
        /`((?:packages|apps|android|scripts|tests|docs|website|\.github)\/[\w./-]+\.\w+)`/g,
      ))
        if (!OWNERS.has(name!) && !existsSync(path.join(ROOT, name!))) wrong.push(`${f}: ${name}`);
    }
    expect(wrong).toEqual([]);
  });
});
