/** What the visitor typed into a calculator, kept for this visit: the short one on the home page and
 * the full one share it, so the figures come along from one to the other. */
import { currencies, type Currency } from '../settings';
import { levels, models, type InputKey, type Level, type Model } from './calculator';

export type Typed = Record<string, Partial<Record<InputKey, string>>>;
export interface Draft {
  readonly model: Model;
  /** null: the currency of the settings. */
  readonly currency: Currency | null;
  readonly level: Level;
  /** By currency and model (`INR/event-rental`), only what differs from the example. */
  readonly typed: Typed;
}
const place = 'site.calculator';

export function keptDraft(): Draft | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(place) ?? 'null') as Draft | null;
    if (!kept || !models.includes(kept.model)) return null;
    return {
      model: kept.model,
      currency: currencies.find((c) => c === kept.currency) ?? null,
      level: levels.find((l) => l === kept.level) ?? 'expected',
      typed: kept.typed ?? {},
    };
  } catch {
    // No storage: the figures live on this page only.
    return null;
  }
}
export function keepDraft(draft: Draft): void {
  try {
    sessionStorage.setItem(place, JSON.stringify(draft));
  } catch {
    /* As above. */
  }
}
