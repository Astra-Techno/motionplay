/* global __PRIVATE__ */
/**
 * Visitor statistics: the small part that every page carries. Without an ID in the settings nothing
 * else is ever loaded, asked, kept or sent; with one, start.ts asks the visitor first.
 * (No file here is called "analytics": its script would carry that name, and blockers would stop it.)
 */
import { computed, ref, shallowRef } from 'vue';
import type { Router } from 'vue-router';
import { inLang } from '../i18n';
import { settings } from '../settings';
import type { EventName, Given } from './events';

/** Whether the owner has entered an ID. */
export const counting = computed(
  () => !__PRIVATE__ && Boolean(settings.analytics.ga4 || settings.analytics.gtm),
);
/** The account, what a teacher or a family may open with children, and what a TV opens. */
const apart = ['/account/', '/app/', '/demos/class/', '/demos/party-page/'];
/** Pages on which there is nothing of all this: no question, no script, no event. */
export const isApart = (path: string): boolean =>
  apart.some((start) => inLang(path, 'en').startsWith(start));

/** The question is on the screen; `opener`: what was pressed for it, if anything. */
export const asking = ref(false);
export const opener = shallowRef<HTMLElement | null>(null);
/** From the foot of the page: the same question again, at any time. */
export function askAgain(e: Event): void {
  opener.value = e.currentTarget as HTMLElement;
  asking.value = true;
}

type Send = (name: EventName, given: Readonly<Record<string, string>>) => void;
let send: Send | null = null;
/** start.ts, once the visitor has said yes. */
export const through = (way: Send | null): void => void (send = way);
/** Counts something, if the owner and the visitor want that; otherwise it does nothing. */
export function track<N extends EventName>(name: N, given: Given<N>): void {
  send?.(name, given);
}

/** Once the server's settings have come. A blocker may stop the rest: the website does not mind. */
export function begin(router: Router): void {
  if (counting.value)
    void import('./start').then(
      (m) => m.begin(router),
      () => undefined,
    );
}
