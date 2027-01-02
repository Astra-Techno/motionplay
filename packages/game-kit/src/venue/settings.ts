/**
 * What the owner sets for the studio, kept on this device. The logo is the exhibition's own. Prices
 * begin empty: until the owner has set one, a package can't be sold. Pure: the storage is passed in.
 */
import '../zodConfig';
import { z } from 'zod';
import type { SessionPackage } from './types';

export const STUDIO_KEY = 'motionplay.studio.v1';
export const MOST_PACKAGES = 24;

const packageSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().max(40),
  minutes: z.number().int().min(1).max(600).nullable(),
  pricePaise: z.number().int().min(0).max(10_000_000),
  demo: z.boolean(),
  active: z.boolean(),
});

export const studioSchema = z.object({
  /** Commercial Studio Mode: sessions, and a PIN in front of everything but the games. */
  on: z.boolean().catch(false),
  studioName: z.string().max(60).catch(''),
  /** Random, made once; never shown to a player. */
  stationId: z.string().max(40).catch(''),
  stationName: z.string().max(30).catch('Station 1'),
  /** Names of the other stations whose files were added here. */
  otherStations: z
    .array(z.object({ id: z.string().max(64), name: z.string().max(30) }))
    .max(50)
    .catch([]),
  /** In front of the receipt numbers, so that two stations never use the same one. */
  stationCode: z
    .string()
    .regex(/^[A-Z0-9]{1,6}$/)
    .catch('S1'),
  packages: z
    .array(packageSchema)
    .max(MOST_PACKAGES)
    .catch(() => [...defaultPackages]),
  /** Who may take something off the price, or give a session for nothing. */
  discounts: z.enum(['nobody', 'owner', 'everyone']).catch('owner'),
  /** An operator may give back this much of one payment; above it only the owner can. */
  refundLimitPaise: z.number().int().min(0).max(10_000_000).catch(0),
  operatorsSeeMoney: z.boolean().catch(false),
  /** The studio's own UPI id, for the code the player scans. */
  upiId: z.string().max(100).catch(''),
  receiptHeader: z.string().max(300).catch(''),
  gstNumber: z.string().max(20).catch(''),
  /** The games offered; empty: all of them. */
  games: z.array(z.string().max(40)).max(40).catch([]),
  /** How loud the games are, 0..1. */
  musicVolume: z.number().min(0).max(1).catch(1),
  queueOn: z.boolean().catch(true),
  leaderboardOn: z.boolean().catch(true),
  /** The day's challenge of the game on the big screen, for everybody; nothing is counted. */
  dayChallengeOn: z.boolean().catch(false),
  aliasesOn: z.boolean().catch(true),
  /** A code that finds a player's earlier visits, only after their own yes. */
  visitCodesOn: z.boolean().catch(false),
  /** Recording of children: off until the studio asks every parent. */
  childRecordings: z.boolean().catch(false),
  /** Nobody touched the desk for this long: signed out. */
  quietMinutes: z.number().min(1).max(60).catch(5),
  /** Aliases and greetings older than this are deleted; 0 keeps them until somebody deletes them. */
  forgetDays: z.number().int().min(0).max(365).catch(30),
});
export type StudioSettings = z.infer<typeof studioSchema>;

export const stationName = (
  settings: Pick<StudioSettings, 'stationId' | 'stationName' | 'otherStations'>,
  id: string,
): string =>
  id === settings.stationId
    ? settings.stationName
    : (settings.otherStations.find((s) => s.id === id)?.name ?? id.slice(0, 8));

const time = (minutes: number): SessionPackage => ({
  id: `m${minutes}`,
  name: `${minutes} minutes`,
  minutes,
  pricePaise: 0,
  demo: false,
  active: true,
});
export const defaultPackages: readonly SessionPackage[] = [
  time(10),
  time(20),
  time(30),
  time(60),
  { id: 'open', name: 'No time limit', minutes: null, pricePaise: 0, demo: false, active: false },
  { id: 'demo', name: 'Free demonstration', minutes: 3, pricePaise: 0, demo: true, active: true },
];

export const defaultStudio: StudioSettings = {
  ...studioSchema.parse({}),
  packages: defaultPackages.map((p) => ({ ...p })),
};

/** It can be given to a player now: switched on, and with a price unless it is a demonstration. */
export const sellable = (p: SessionPackage): boolean => p.active && (p.demo || p.pricePaise > 0);

export const upiIdOk = (id: string): boolean =>
  /^[a-z0-9._-]{2,256}@[a-z][a-z0-9]{1,63}$/i.test(id);

/** What the player's own UPI app opens. Nothing is sent: it is drawn as a code on this screen. */
export function upiLink(
  settings: Pick<StudioSettings, 'upiId' | 'studioName'>,
  paise: number,
  note: string,
): string | null {
  if (!upiIdOk(settings.upiId) || !(paise > 0)) return null;
  const q = Object.entries({
    pa: settings.upiId,
    pn: settings.studioName || 'Studio',
    am: (paise / 100).toFixed(2),
    cu: 'INR',
    tn: note.slice(0, 50),
  }).map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  // The @ of the id is left as it is: some apps read it only so.
  return `upi://pay?${q.join('&').replace('%40', '@')}`;
}
