/**
 * The menu's own camera. It opens only after somebody switched it on: in a browser for this visit,
 * and only the camera they have played with in this visit; in the Android app the choice is kept. It
 * closes when a game or another page opens, when the page is hidden, and when nobody was there for
 * some minutes.
 */
import { computed, effectScope, ref, watch } from 'vue';
import type { BodyState } from '@mp/motion-core';
import { isNativeApp } from '../input/nativeApp';
import type { BodyCamera } from '../input/bodyCamera';
import { getActiveConnection } from '../transport/activeConnection';
import { handsSettings, setHands } from './settings';
import { usedCamera, type HandsFeed } from './live';

/** Nobody in front of it for so long. */
export const NOBODY_MS = 3 * 60_000;
/** Somebody is there, but no hand has pointed: they watch TV, or eat. */
export const NO_HAND_MS = 10 * 60_000;

export type MenuCameraState = 'off' | 'starting' | 'on' | 'asleep' | 'failed';

/** For a test: everything that reaches outside. */
export interface MenuCameraParts {
  readonly inApp: boolean;
  open(source: 'webcam' | 'phone'): Promise<BodyCamera>;
  phoneLive(): boolean;
}

async function openCamera(source: 'webcam' | 'phone'): Promise<BodyCamera> {
  const [{ createBodyCamera }, { newPlayerId, keptPlayer }, settings, store] = await Promise.all([
    import('../input/bodyCamera'),
    import('../player/store'),
    import('../calibration/settings'),
    import('../calibration/store'),
  ]);
  const camera = createBodyCamera(source, {
    newPlayerId,
    profile: settings.profileNow(),
    posture: settings.trackingSettings.posture,
  });
  const known = keptPlayer(source, performance.now());
  if (known) camera.restorePlayer(known);
  const measured = known && store.keptCalibration(source);
  if (measured) camera.restoreCalibration(measured);
  return camera;
}

export function createMenuCamera(parts: MenuCameraParts) {
  const { inApp } = parts;
  const wantedNow = ref(false);
  const wanted = computed(() => (inApp ? handsSettings.menu : wantedNow.value));
  /** A page where hands may work is open, and it is seen. */
  const allowed = ref(false);
  const state = ref<MenuCameraState>('off');
  const nobody = ref(true);
  /** Never a prompt out of nowhere: the app has its camera, a browser the one played with. */
  const offered = computed(() => inApp || usedCamera.value !== null);
  let camera: BodyCamera | null = null;
  let turn = 0;
  let playerId: string | null = null;
  let quiet = 0;
  let still = 0;
  let scripted: Partial<BodyState> | null = null;

  function close(next: MenuCameraState): void {
    turn++;
    camera?.stop();
    camera = null;
    playerId = null;
    nobody.value = true;
    state.value = next;
  }
  async function open(): Promise<void> {
    const mine = ++turn;
    state.value = 'starting';
    quiet = still = 0;
    const phone = !inApp && parts.phoneLive();
    let c: BodyCamera | null = null;
    try {
      // The phone that was the camera is gone: this computer's own one was perhaps never allowed.
      if (!inApp && !phone && usedCamera.value !== 'webcam') throw new Error('no camera');
      c = await parts.open(phone ? 'phone' : 'webcam');
      if (mine !== turn) return c.stop();
      camera = c;
      c.subscribe((f) => (playerId = f.playerId ?? playerId));
      await c.start();
      if (mine === turn) state.value = 'on';
    } catch {
      c?.stop();
      if (mine === turn) close('failed');
    }
  }

  const scope = effectScope(true);
  scope.run(() =>
    watch(
      [wanted, allowed, () => handsSettings.on],
      ([want, may, on]) => {
        const go = want && may && on && offered.value;
        if (go && state.value !== 'on' && state.value !== 'starting') {
          if (state.value !== 'asleep') void open();
        } else if (!go && state.value !== 'off') {
          // Away from the menu a rest goes on; only the switch ends it.
          close(state.value === 'asleep' && want && on ? 'asleep' : 'off');
        }
      },
      { immediate: true, flush: 'sync' },
    ),
  );

  const feed: HandsFeed = {
    body: () => {
      const b = camera?.getState();
      return (scripted ? { ...b, ...scripted } : b) as BodyState;
    },
    sure: () => scripted !== null || camera?.getPlayerLock().wait !== true,
    playerId: () => playerId,
    arm: () => camera?.getCalibration().items.arms.value ?? null,
  };

  return {
    state,
    offered,
    wanted,
    nobody,
    allow: (on: boolean): void => void (allowed.value = on),
    feed: (): HandsFeed | null => (camera && state.value === 'on' ? feed : null),
    video: (): HTMLVideoElement | null => camera?.getVideoElement() ?? null,
    /** The switch: on, off, or on again after a rest or a failure. */
    toggle(): void {
      if (!offered.value) return;
      const on = wanted.value && !['asleep', 'failed'].includes(state.value);
      if (wanted.value && !on) {
        state.value = 'off';
        if (allowed.value) void open();
        return;
      }
      if (inApp) setHands({ menu: !on });
      else wantedNow.value = !on;
    },
    /** Every frame while it is on. */
    note(seen: boolean, points: boolean, dtMs: number): void {
      nobody.value = !seen;
      quiet = seen ? 0 : quiet + dtMs;
      still = points ? 0 : still + dtMs;
      if (quiet > NOBODY_MS || still > NO_HAND_MS) close('asleep');
    },
    /** DEV tests: what the camera would see. */
    script(body: Partial<BodyState> | null): void {
      scripted = body;
    },
    dispose(): void {
      scope.stop();
      close('off');
    },
  };
}

export const menuCamera = createMenuCamera({
  inApp: isNativeApp(),
  open: openCamera,
  phoneLive: () => getActiveConnection()?.isLive() ?? false,
});
