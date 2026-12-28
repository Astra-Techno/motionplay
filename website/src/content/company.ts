import type { Lang } from '../i18n';
import { inWords, named, settings } from '../settings';

/** As `named()`, and also `{founder}` and `{place}` from the settings. */
export const told = (text: string, lang: Lang): string =>
  named(text)
    .replaceAll('{founder}', settings.company.founder)
    .replaceAll('{place}', inWords(settings.company.place, lang));
