/** Which camera a game would use right now, in words for the menu. Pure. */
import type { CameraChoice } from './cameraSource';
import type { PhoneLinkMessage } from './nativeApp';

export interface CameraFacts {
  /** Inside the Android app. */
  readonly inApp: boolean;
  /** The app's word on a phone as the camera; only a device without its own camera has one. */
  readonly link: PhoneLinkMessage | null;
  /** A browser: this computer has a camera (null: not known yet). */
  readonly webcam: boolean | null;
  /** A browser: a phone is paired and sends. */
  readonly phoneLive: boolean;
  /** The camera chosen last time. */
  readonly last: CameraChoice | null;
}

export type CameraMark = 'ready' | 'needed' | 'unknown';
export interface CameraWords {
  readonly mark: CameraMark;
  readonly text: string;
}

export function describeCamera(f: CameraFacts): CameraWords {
  if (f.inApp) {
    if (!f.link) return { mark: 'ready', text: 'Camera ready' };
    switch (f.link.state) {
      case 'connected':
        return {
          mark: 'ready',
          text: f.link.phone ? `Phone camera: ${f.link.phone}` : 'Phone camera connected',
        };
      case 'lost':
        return { mark: 'needed', text: 'Phone camera lost' };
      case 'off':
        return { mark: 'needed', text: 'No home Wi-Fi' };
      default:
        return { mark: 'needed', text: 'Connect a phone camera' };
    }
  }
  if (f.phoneLive) return { mark: 'ready', text: 'Phone camera connected' };
  if (f.webcam === null) return { mark: 'unknown', text: 'Looking for a camera' };
  return f.webcam
    ? { mark: 'ready', text: 'Camera ready' }
    : { mark: 'needed', text: 'No camera found' };
}

/** The camera a game can start with at once, or null when it has to be chosen first. */
export function quickSource(f: CameraFacts): CameraChoice | null {
  if (f.inApp) return 'webcam'; // the app asks for the phone itself when there is no camera
  if (f.phoneLive) return 'phone';
  return f.last === 'webcam' && f.webcam === true ? 'webcam' : null;
}
