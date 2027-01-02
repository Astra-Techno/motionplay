/**
 * The guides under /guides/: which there are, in the order of the overview, and when each was last read through.
 * A new guide needs a line here, a file of its own in content/guides/ and its name in content/guides/list.ts; the
 * address, the site map, the menus, the crumbs and the structured data follow from that.
 */
import { guidesPath } from './nav';

export const guideTopics = ['begin', 'play', 'families', 'venues', 'choose'] as const;
export type GuideTopic = (typeof guideTopics)[number];

interface Entry {
  readonly topic: GuideTopic;
  /** The day it was first on the website, and the day somebody last compared it with the app and its sources. */
  readonly published: string;
  readonly reviewed: string;
  /** A picture from media/, shown at its head and on the overview. */
  readonly image: string;
}
const day = '2027-01-02';
const entry = (topic: GuideTopic, image: string): Entry => ({
  topic,
  image,
  published: day,
  reviewed: day,
});
const list = {
  'what-is-motion-gaming': entry('begin', 'step-points'),
  'how-to-play-motion-games-on-tv': entry('begin', 'scene-home'),
  'motion-gaming-hardware-requirements': entry('begin', 'config-station'),
  'android-tv-motion-gaming-setup': entry('play', 'skybound'),
  'use-your-phone-as-a-gaming-camera': entry('play', 'step-camera'),
  'camera-tracking-troubleshooting': entry('play', 'tracking'),
  'active-indoor-games-for-kids': entry('families', 'play-skybound'),
  'movement-based-learning': entry('families', 'scene-schools'),
  'motion-gaming-privacy-and-safety': entry('families', 'step-gesture'),
  'motion-gaming-for-events': entry('venues', 'scene-events'),
  'start-a-motion-gaming-business': entry('venues', 'scene-play-areas'),
  'kinect-and-nex-playground-alternatives': entry('choose', 'motion-warriors'),
} as const satisfies Record<string, Entry>;

export type GuideId = keyof typeof list;
export const guideIds = Object.keys(list) as GuideId[];
export const guide = (id: GuideId): Entry => list[id];
export const guidePath = (id: GuideId): string => `${guidesPath}${id}/`;
