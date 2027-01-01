/** Which build of the Android app the download button gives, and how the page writes it. */
import { computed, onMounted, ref } from 'vue';
import app from '../../contracts/app.json';
import type { Lang } from '../i18n';
import { settings } from '../settings';

export interface AppBuild {
  /** When it was made, in seconds. */
  build: number;
  /** In bytes. */
  size: number;
  /** "1.4"; null for a build from before there were numbers. */
  version: string | null;
}
const zone = 'Asia/Kolkata';

/** "31 Dec 2026, 11:01 pm": two builds of one day differ in it. Pure. */
export const madeOn = (build: number, lang: Lang): string =>
  new Intl.DateTimeFormat(lang === 'ta' ? 'ta-IN' : 'en-IN', {
    timeZone: zone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(build * 1000));
export const megabytes = (size: number): number => Math.max(1, Math.round(size / 1024 / 1024));

/** An answer without a sensible time and size counts as none. Pure. */
export function readBuild(answer: unknown): AppBuild | null {
  const { build, size, version } = (answer ?? {}) as Record<string, unknown>;
  const whole = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) > 0;
  return whole(build) && whole(size) && build > 1.7e9 && build < 1e10
    ? {
        build,
        size,
        version: typeof version === 'string' && /^\d+\.\d+$/.test(version) ? version : null,
      }
    : null;
}

const newest = ref<AppBuild | null>(null);
let asked = false;

/** Null until the server has said it, and for an app whose address the owner has changed. */
export function useAppVersion() {
  onMounted(async () => {
    if (asked) return;
    asked = true;
    if (__PRIVATE__) return void (newest.value = __APP_BUILD__);
    try {
      const answer = await fetch('/api/app', { headers: { Accept: 'application/json' } });
      if (answer.ok && answer.headers.get('content-type')?.includes('json'))
        newest.value = readBuild(await answer.json());
    } catch {
      /* No server, or offline: the button works without it. */
    }
  });
  return computed(() => (settings.download.url === app.url ? newest.value : null));
}
