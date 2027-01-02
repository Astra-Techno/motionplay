export const trainers: string[];
export function robots(is: {
  site: string;
  closed: readonly string[];
  training: 'allow' | 'block';
}): string;
export function siteMap(is: {
  site: string;
  pages: string[];
  langs: readonly string[];
  inLang(path: string, lang: string): string;
  dates: Record<string, { modified?: string } | undefined>;
}): string;
export function textOf(page: string): string;
export function dateOf(
  row: { words: string; published: string; modified: string } | undefined,
  mark: string,
): { published: string; modified: string } | undefined;
