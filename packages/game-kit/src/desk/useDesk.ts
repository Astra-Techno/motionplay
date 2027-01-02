/** What every part of the desk needs: who is signed in, the time, and orders with their answer. */
import {
  computed,
  inject,
  onBeforeUnmount,
  provide,
  ref,
  watch,
  type InjectionKey,
  type Ref,
} from 'vue';
import { desk } from '../venue/controller';
import { access } from '../venue/lock';
import type { Span } from '../venue/numbers';
import type { DeskCommand } from '../venue/types';
import { PROBLEMS, w } from './words';

function make() {
  const d = desk();
  const a = access();
  const now = ref(Date.now());
  const timer = setInterval(() => (now.value = Date.now()), 500);
  onBeforeUnmount(() => clearInterval(timer));
  /** The last answer: shown until the next press. */
  const said = ref<{ readonly text: string; readonly bad: boolean } | null>(null);
  const busy = ref(false);
  const owner = computed(() => a.who.value?.role === 'owner');
  return {
    desk: d,
    access: a,
    settings: d.settings,
    state: d.state,
    now,
    said,
    busy,
    owner,
    seesMoney: computed(() => owner.value || d.settings.operatorsSeeMoney),
    mayGive: computed(
      () =>
        d.settings.discounts === 'everyone' || (d.settings.discounts === 'owner' && owner.value),
    ),
    view: computed(() => (void now.value, d.view())),
    say: (text: string, bad = false) => void (said.value = { text, bad }),
    /** One press, one command: a second press while it is being written does nothing. */
    async run(command: DeskCommand, done = ''): Promise<boolean> {
      if (busy.value) return false;
      busy.value = true;
      try {
        const answer = await d.run(command, a.who.value);
        said.value = answer.ok
          ? done
            ? { text: done, bad: false }
            : null
          : { text: w(PROBLEMS[answer.why]), bad: true };
        return answer.ok;
      } finally {
        busy.value = false;
      }
    },
    /** A setting, kept at once and written into the trail. */
    set(change: Parameters<typeof d.change>[0]): void {
      if (!d.change(change, a.who.value))
        said.value = {
          text: w('This works now, but the device could not remember it.'),
          bad: true,
        };
    },
  };
}
/** Old days stay on the disk until a page looks at them. True while they are being read. */
export function useDays({ desk, say }: DeskTools, span: () => Span): Readonly<Ref<boolean>> {
  const reading = ref(false);
  let turn = 0;
  watch(
    () => [span().from, span().to] as const,
    async ([from, to]) => {
      const mine = ++turn;
      reading.value = true;
      try {
        await desk.reach({ from, to });
      } catch (error) {
        console.error('[desk] old days', error);
        say(w('The record could not be read.'), true);
      } finally {
        if (mine === turn) reading.value = false;
      }
    },
    { immediate: true },
  );
  return reading;
}
export type DeskTools = ReturnType<typeof make>;
const KEY: InjectionKey<DeskTools> = Symbol('desk');

/** For the desk's page itself. */
export function provideDesk(): DeskTools {
  const tools = make();
  provide(KEY, tools);
  return tools;
}
export function useDesk(): DeskTools {
  const tools = inject(KEY);
  if (!tools) throw new Error('only inside the desk');
  return tools;
}
