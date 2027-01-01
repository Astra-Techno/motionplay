/**
 * Joins the licence and the operator's phone to the desk. Called once, where the desk is opened
 * first; without studio mode nothing here runs.
 */
import { watch } from 'vue';
import type { Store } from '../store/local';
import { getNativeLink, type NativeLink } from '../input/nativeApp';
import { createAccess } from './access';
import { createConsoleBridge, type ConsoleBridge, type PinAnswer } from './consoleBridge';
import { desk as theDesk, type DeskController } from './controller';
import { can, licence } from './licence';

export interface DeskLinksOptions {
  readonly desk: DeskController;
  /** Looks at a PIN without signing anybody in at the TV (default: `checkPinOf(desk)`). */
  readonly checkPin?: (pin: string) => Promise<PinAnswer>;
  readonly link?: NativeLink | null;
}
export interface DeskLinks {
  /** null where no app can let a phone in: a browser. */
  readonly console: ConsoleBridge | null;
  stop(): void;
}

/**
 * The desk's own PINs, with its waits after wrong ones and its notes in the trail. Each look is a
 * sign-in of its own (`createAccess` reads what is kept), so a PIN typed on a phone never opens the
 * desk on the TV to whoever stands there.
 */
export const checkPinOf =
  (desk: DeskController, store?: Store | null) =>
  (pin: string): Promise<PinAnswer> =>
    createAccess({
      note: (body, who) => desk.note(body, who),
      ...(store === undefined ? {} : { store }),
    }).signIn(pin);

export function startDeskLinks(options: DeskLinksOptions): DeskLinks {
  const { desk, checkPin = checkPinOf(desk), link = getNativeLink() } = options;
  const l = licence();
  const unwatch = watch(
    () => ({ state: l.state, until: l.until }),
    (now) => desk.setLicence(now),
    { immediate: true },
  );
  const bridge =
    link &&
    createConsoleBridge({
      link,
      view: () => desk.view(),
      run: (command, who, id) =>
        // The trail says that it came from a phone.
        desk.run(command, who && { ...who, name: `${who.name} (phone)` }, id),
      checkPin,
      allowed: () => can('operator_console'),
    });
  return {
    console: bridge,
    stop() {
      unwatch();
      bridge?.stop();
    },
  };
}

let shared: DeskLinks | null = null;
/** The links of this page's own desk. `app.ts` opens them when studio mode is on. */
export const deskLinks = (): DeskLinks => (shared ??= startDeskLinks({ desk: theDesk() }));
