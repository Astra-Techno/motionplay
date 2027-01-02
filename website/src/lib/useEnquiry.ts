/* global __PRIVATE__ */
/**
 * What both enquiry forms share: the answers, what is kept in the browser until it has been sent, and
 * the sending. Whoever begins in the short form goes on in the detailed one without typing anything
 * twice, before or after sending: the same key is the same enquiry.
 */
import { nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { track } from '../analytics/base';
import type { Lang } from '../i18n';
import {
  body,
  check,
  empty,
  handed,
  quickOf,
  send,
  sourceOf,
  type Answers,
  type Calculation,
  type Faults,
  type Form,
  type Kind,
} from './enquiry';

/** What the page says about itself, so that nobody has to choose it. */
export interface Context {
  kind?: Kind;
  category?: string;
  solution?: string;
  setup?: string;
  message?: string;
  calculator?: Calculation;
}

/**
 * How the last sending went, for the form of whichever page is open when the answer comes: whoever
 * goes on reading meanwhile still learns it.
 */
export const state = ref<'write' | 'sending' | 'limited' | 'failed' | 'unsure' | 'offline'>(
  'write',
);
export const reference = ref('');
/** Which form it was, and whether it added to an enquiry that was there. */
export const sentAs = ref<Form | 'added'>('full');
export const faults = ref<Faults>({});

interface Kept {
  form?: Form;
  a?: Partial<Answers>;
  key?: string;
  opened?: number;
  chosen?: string[];
  at?: string;
  /** The reference of the quick enquiry that these answers belong to. */
  sent?: string;
  calculator?: Calculation;
}
const place = 'site.enquiry';
/** For browsers without storage: as long as the visitor does not reload. */
let memory: string | null = null;
function store(all: Kept | null) {
  memory = all && JSON.stringify(all);
  try {
    if (memory === null) sessionStorage.removeItem(place);
    else sessionStorage.setItem(place, memory);
  } catch {
    /* No storage: `memory` has it. */
  }
}
function stored(): Kept | null {
  let text = memory;
  try {
    text = sessionStorage.getItem(place) ?? memory;
  } catch {
    /* As above. */
  }
  try {
    return JSON.parse(text ?? 'null') as Kept | null;
  } catch {
    return null;
  }
}

/** Did they last write in the detailed form, and has it not been sent yet? Only in the browser. */
export const wasDetailed = (): boolean => stored()?.form === 'full';

export function useEnquiry(form: Form, page: Readonly<Context>, lang: { readonly value: Lang }) {
  const route = useRoute();
  const a = reactive<Answers>(empty());
  /** Until the script runs nothing can be typed that it would not know of. */
  const ready = ref(false);
  /** The quick enquiry that was sent already: what is written now goes with it. */
  const sent = ref('');
  let key = '';
  let opened = 0;
  /** What the visitor chose here goes before what the page suggests. */
  let chosen = new Set<string>();
  let at = '';
  /** The figures that the quick enquiry went with: they stay with it on other pages. */
  let calculator: Calculation | undefined;

  function keep() {
    const rest: Partial<Answers> = { ...a };
    delete rest.website;
    delete rest.consent;
    store({ form, a: rest, key, opened, chosen: [...chosen], at, sent: sent.value, calculator });
  }
  function choose(field: string) {
    chosen.add(field);
    keep();
  }
  const isChosen = (field: string) => chosen.has(field);
  function unchoose(field: string) {
    chosen.delete(field);
  }

  function preset() {
    if (page.category) a.category ||= page.category;
    if (sent.value) {
      // It is about something already: a page only says what is still open.
      if (page.kind && a.kind === 'contact') a.kind = page.kind;
      a.solution ||= page.solution ?? '';
      a.setup ||= page.setup ?? '';
    } else {
      if (page.kind && !chosen.has('kind')) a.kind = page.kind;
      if (page.solution && !chosen.has('solution')) a.solution = page.solution;
      if (page.setup && !chosen.has('setup')) a.setup = page.setup;
    }
    // The short form shows it as it goes along; it is not the visitor's own text.
    if (page.message && form === 'full') a.message ||= page.message;
  }
  preset();
  /** Another address asks for something else: the earlier choice was not about it. */
  function arrive() {
    if (at !== route.fullPath) {
      if (!sent.value) for (const k of ['kind', 'solution', 'setup']) chosen.delete(k);
      at = route.fullPath;
    }
    preset();
  }
  watch(() => [page.kind, page.category, page.solution, page.setup, page.message], arrive);

  function renew() {
    key = crypto.randomUUID();
    sent.value = '';
    calculator = undefined;
  }
  onMounted(() => {
    opened = Date.now();
    renew();
    at = route.fullPath;
    try {
      if (sessionStorage.getItem('site.source') === null)
        sessionStorage.setItem(
          'site.source',
          sourceOf(location.search, document.referrer, location.host),
        );
    } catch {
      /* No storage. */
    }
    const kept = stored();
    if (kept?.a && kept.key) {
      for (const k of Object.keys(a) as (keyof Answers)[])
        if (typeof kept.a[k] === typeof a[k] && k !== 'website' && k !== 'consent')
          Object.assign(a, { [k]: kept.a[k] });
      key = kept.key;
      opened = Math.min(opened, kept.opened ?? opened);
      chosen = new Set(kept.chosen);
      at = kept.at ?? '';
      sent.value = kept.sent ?? '';
      calculator = kept.calculator;
      // They agreed to it when they sent it.
      if (sent.value) a.consent = true;
      arrive();
    }
    if (handed.message && form === 'full') {
      // Their own words stay; an earlier plan makes room for the new one.
      a.message = chosen.has('message') ? `${a.message}\n\n${handed.message}` : handed.message;
      handed.message = '';
    }
    watch(a, keep);
    ready.value = true;
  });
  onBeforeUnmount(() => {
    if (state.value === 'sending') return;
    state.value = 'write';
    reference.value = '';
    faults.value = {};
  });
  watch(reference, (r) => {
    if (!r) return;
    if (sentAs.value === 'quick') sent.value = r;
    // The next enquiry of this visit is another one.
    else renew();
  });

  /** Sends it, and says whether there is anything to look at in the form. */
  async function submit(): Promise<boolean> {
    if (state.value === 'sending') return true;
    // India stands in the detailed form from the start; here nobody has said it yet.
    const said = chosen.has('country') ? a : { ...a, country: '' };
    const out =
      form === 'quick'
        ? quickOf(said, {
            kind: page.kind ?? 'contact',
            solution: page.solution ?? '',
            setup: page.setup ?? '',
            message: page.message ?? '',
          })
        : a;
    const found = check(out, form);
    faults.value = found;
    if (Object.keys(found).length) return false;
    if (__PRIVATE__) {
      state.value = 'offline';
      return true;
    }
    state.value = 'sending';
    keep();
    let source = '';
    try {
      source = sessionStorage.getItem('site.source') ?? '';
    } catch {
      /* No storage. */
    }
    const figures = page.calculator ?? calculator;
    const answer = await send(
      body(out, {
        form,
        key,
        lang: lang.value,
        page: route.path,
        source,
        // Not only since a reload; and a clock that was set back does not make anybody a robot.
        seconds: Math.max(Date.now() - opened, performance.now()) / 1000,
        calculator: figures,
      }),
    );
    if (answer.kind === 'kept') {
      sentAs.value = form === 'quick' ? 'quick' : sent.value ? 'added' : 'full';
      // Details that follow are the same enquiry.
      if (sentAs.value !== 'added') {
        track('generate_lead', { kind: out.kind, solution: out.solution });
        if (out.kind === 'demo') track('demo_request', { solution: out.solution });
      }
      if (form === 'quick') {
        // It waits for the details, on whichever page they come to mind.
        if (!chosen.has('kind')) a.kind = out.kind;
        sent.value = answer.reference;
        calculator = figures;
        a.message ||= out.message;
        await nextTick();
        keep();
      } else store(null);
      state.value = 'write';
      reference.value = answer.reference;
    } else if (answer.kind === 'faults') {
      state.value = 'write';
      faults.value = answer.faults;
      return false;
    } else state.value = answer.kind;
    return true;
  }
  /** Another enquiry: name and address stay, what it was about does not. */
  function again() {
    renew();
    chosen = new Set();
    Object.assign(a, { message: '', consent: false });
    reference.value = '';
    store(null);
  }

  return { a, ready, sent, choose, isChosen, unchoose, submit, again };
}
