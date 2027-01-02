/**
 * The app's remote settings. The shape and the built-in values are in
 * website/contracts/app-settings.json. Pure.
 */
import contract from '../../../../website/contracts/app-settings.json';
import { isFields } from './keys';
import { APP_VERSION } from './shapes';

export interface RemoteSettings {
  readonly registration_enabled: boolean;
  readonly login_required: boolean;
  readonly guest_play_enabled: boolean;
  readonly subscription_enabled: boolean;
  readonly payment_enabled: boolean;
  readonly all_games_free: boolean;
  readonly maintenance_mode: boolean;
  readonly commercial_license_required: boolean;
  readonly minimum_app_version: string | null;
  readonly analytics_enabled: boolean;
  readonly feedback_enabled: boolean;
  readonly feedback_prompt_days: number;
  readonly feedback_min_rounds: number;
  readonly voice_navigation_enabled: boolean;
  readonly gesture_navigation_enabled: boolean;
}

interface Rule {
  readonly type: string;
  readonly default: unknown;
  readonly locked?: boolean;
  readonly range?: readonly [number, number];
}
const rules = contract.settings as unknown as Readonly<Record<keyof RemoteSettings, Rule>>;
const names = Object.keys(rules) as (keyof RemoteSettings)[];

/** What counts until a server has said something: everything free, guests welcome. */
export const builtInSettings = Object.freeze(
  Object.fromEntries(names.map((n) => [n, rules[n].default])),
) as unknown as RemoteSettings;

function fits(rule: Rule, v: unknown): boolean {
  if (rule.type === 'version') return v === null || (typeof v === 'string' && APP_VERSION.test(v));
  if (rule.type === 'number')
    return (
      Number.isInteger(v) && (v as number) >= rule.range![0] && (v as number) <= rule.range![1]
    );
  return typeof v === 'boolean' && !(rule.locked && v !== rule.default);
}

/**
 * Settings from the server, or null when something in them is wrong or contradicts itself: then the
 * last good ones stay. Names that this version does not know are left out.
 */
export function checkSettings(raw: unknown): RemoteSettings | null {
  if (!isFields(raw)) return null;
  if (!names.some((n) => n in raw)) return null;
  const out: Record<string, unknown> = { ...builtInSettings };
  for (const n of names) {
    if (!(n in raw)) continue;
    if (!fits(rules[n], raw[n])) return null;
    out[n] = raw[n];
  }
  const s = out as unknown as RemoteSettings;
  // "Everybody has to sign in" and "guests may play" cannot both be on; no money without plans.
  if (s.login_required && s.guest_play_enabled) return null;
  if (s.payment_enabled && !s.subscription_enabled) return null;
  return s;
}

/**
 * Is this version older than that one? 1.10 is newer than 1.9, and 1.4 is the same as 1.4.0. A build
 * without a version (a test, a web page) is new enough for everything.
 */
export function older(version: string | null, least: string | null): boolean {
  if (!version || !least) return false;
  const a = version.split('.').map(Number);
  const b = least.split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d < 0;
  }
  return false;
}
