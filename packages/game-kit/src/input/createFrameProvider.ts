/**
 * The one frame-source factory feeding the motion-core tracking pipeline.
 * Callers ask for 'webcam', 'phone' or 'mock' and never branch on transport.
 */
import type { FrameProvider } from '@mp/motion-core';
import { getActiveConnection } from '../transport/activeConnection';
import { WebcamFrameProvider, type WebcamFrameProviderOptions } from './webcamFrameProvider';

/** Camera sources the player can pick. 'mock' is `?mock=1` (scripted hands, no video). */
export type FrameSourceChoice = 'webcam' | 'phone' | 'mock';

export class NoPhoneConnectionError extends Error {
  constructor() {
    super('No phone camera is connected.');
    this.name = 'NoPhoneConnectionError';
  }
}

/**
 * 'phone' returns the active pairing's provider (owned by the connection:
 * do not stop it directly; dispose the connection instead). 'webcam' returns
 * a new provider the caller owns and must stop(). 'mock' has no video, so it
 * has no provider (throws): mock mode feeds hands directly.
 */
export function createFrameProvider(
  source: FrameSourceChoice,
  options: WebcamFrameProviderOptions = {},
): FrameProvider {
  if (source === 'webcam') return new WebcamFrameProvider(options);
  if (source === 'mock') throw new Error('The mock source has no video frames.');
  const provider = getActiveConnection()?.getProvider();
  if (!provider) throw new NoPhoneConnectionError();
  return provider;
}

/** True for sources whose provider the caller must stop (phone providers belong to the connection). */
export function ownsProvider(source: FrameSourceChoice): boolean {
  return source === 'webcam';
}
