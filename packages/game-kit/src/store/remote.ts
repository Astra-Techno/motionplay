/**
 * What the owner's settings switch for everybody, for the parts of the app that know nothing of
 * accounts. Until a server has said something, and where there is none, these values hold.
 */
import { reactive } from 'vue';
import type { RemoteSettings } from '../account/settings';

export const remote = reactive({
  voice: true,
  gestures: true,
  /** Only where there is a server to send it to. */
  feedback: false,
  feedbackDays: 7,
  feedbackRounds: 3,
});

export function takeRemote(s: RemoteSettings, there: boolean): void {
  remote.voice = s.voice_navigation_enabled;
  remote.gestures = s.gesture_navigation_enabled;
  remote.feedback = there && s.feedback_enabled;
  remote.feedbackDays = s.feedback_prompt_days;
  remote.feedbackRounds = s.feedback_min_rounds;
}
