/**
 * Joins the licence and the operator's phone to the desk. Called once, where the desk is opened
 * first; without studio mode nothing here runs.
 */
import { watch } from 'vue';
import { getNativeLink, type NativeLink } from '../input/nativeApp';
import { createConsoleBridge, type ConsoleBridge, type PinAnswer } from './consoleBridge';
import type { DeskController } from './controller';
import { can, licence } from './licence';

export interface DeskLinksOptions {
  readonly desk: DeskController;
  /** Looks at a PIN, with the desk's own waits after wrong ones, and signs nobody in at the TV. */
  readonly checkPin: (pin: string) => Promise<PinAnswer>;
  readonly link?: NativeLink | null;
}
export interface DeskLinks {
  /** null where no app can let a phone in: a browser. */
  readonly console: ConsoleBridge | null;
  stop(): void;
}

export function startDeskLinks(options: DeskLinksOptions): DeskLinks {
  const { desk, checkPin, link = getNativeLink() } = options;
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
