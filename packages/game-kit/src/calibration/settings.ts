/** How the camera follows players on this device: Settings, "Camera tracking" and "Playing". */
import '../zodConfig';
import { z } from 'zod';
import {
  ProfilePicker,
  TRACKING_PROFILES,
  type PostureChoice,
  type TrackingProfile,
} from '@mp/motion-core';
import { createStore } from '../store/local';

export const TRACKING_KEY = 'motionplay.tracking.v1';
export type ProfileChoice = 'auto' | TrackingProfile;
const schema = z.object({
  profile: z.enum(['auto', ...TRACKING_PROFILES]).catch('auto'),
  posture: z.enum(['auto', 'standing', 'seated']).catch('auto'),
});
export interface TrackingSettings {
  profile: ProfileChoice;
  posture: PostureChoice;
}

const store = createStore<TrackingSettings>(TRACKING_KEY, schema, {
  profile: 'auto',
  posture: 'auto',
});
export const trackingSettings = store.state;
export const setTracking = (change: Partial<TrackingSettings>): boolean => store.set(change);

/**
 * "Automatic" for as long as the page is open: what one game found out about this device's speed,
 * the next one starts with.
 */
let picker = new ProfilePicker();
export const profileNow = (): TrackingProfile =>
  trackingSettings.profile === 'auto' ? picker.profile : trackingSettings.profile;

/** A few times a second while the camera runs here; returns the profile from now on. */
export function noteSpeed(
  speed: { readonly readingsPerSecond: number; readonly modelMs: number },
  nowMs: number,
): TrackingProfile {
  const picked = picker.update(speed, nowMs);
  return trackingSettings.profile === 'auto' ? picked : trackingSettings.profile;
}
/** For tests. */
export const forgetSpeed = (): void => void (picker = new ProfilePicker());
