/**
 * The one assistant of this page. It is made the first time that voice control is on, and its words
 * are loaded with it: whoever never uses it never loads it.
 */
import { shallowRef, watch } from 'vue';
import { voiceOn } from './settings';
import type { Assistant } from './assistant';

/** Set by `MotiLayer.vue` while it is on the page. */
export const assistant = shallowRef<Assistant | null>(null);

/** Does nothing where voice control is off. */
export function talkToMoti(): void {
  if (voiceOn.value) void assistant.value?.talk();
}
watch(voiceOn, (on) => void (on || assistant.value?.stop()), { flush: 'sync' });
