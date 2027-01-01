<script setup lang="ts">
/**
 * One cursor for the whole app, over every page: a hand in front of the player moves it, a ring fills
 * while it rests on a button, and then that button is pressed as if by a remote. Pages need to know
 * nothing of it; `data-hands="off"` leaves something out and `data-hands="confirm"` asks twice.
 * Moved by hand every frame, not by Vue.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { BodyState } from '@mp/motion-core';
import { exhibition } from '../exhibition/store';
import { inWords, language } from '../i18n';
import { playStyle } from '../player/style';
import { studio } from '../venue/store';
import { handSound } from './chime';
import { Chooser, TIMES } from './chooser';
import { EdgeScroll, type Edge } from './edgeScroll';
import { handsGame, pressByHand } from './live';
import { menuCamera } from './menuCamera';
import { listAt, mayPress, nameOf, openQuestion, pageTargets, scrollList } from './pageTargets';
import { PauseSign } from './pauseSign';
import { HAND_PAGES, placeFor } from './place';
import { HandPointer } from './pointer';
import { handsSettings } from './settings';
import { handsWords } from './words';

/** After a key, a tap or the mouse the cursor stays away for so long. */
const YIELD_MS = 4000;
/** The places of the buttons are read a few times a second, not with every picture. */
const LOOK_MS = 140;

const route = useRoute();
const router = useRouter();
const show = computed(() => exhibition.on || studio.on);
const place = computed(() => {
  const g = handsGame.value;
  return placeFor({
    on: handsSettings.on,
    page: String(route.name ?? ''),
    show: show.value,
    game: g && {
      phase: g.phase(),
      stopped: g.stopped(),
      ownHands: g.ownHands,
      pauseSign: g.pauseSign,
    },
  });
});

/** An open camera is always told: on the menu by its switch, on the pages behind it here. */
const told = computed(() =>
  menuCamera.state.value === 'on' && route.name !== 'home'
    ? inWords(menuCamera.nobody.value ? handsWords.nobody : handsWords.point)
    : '',
);

const hidden = ref(document.hidden);
watch(
  () => place.value.menu && !hidden.value,
  (on) => menuCamera.allow(on),
  { immediate: true },
);
/** The frames run only where a body can be seen. */
const busy = computed(
  () =>
    !hidden.value &&
    (place.value.press || place.value.pause) &&
    (handsGame.value !== null || menuCamera.state.value === 'on'),
);

const pointer = new HandPointer();
const chooser = new Chooser<HTMLElement>();
const sign = new PauseSign();
const scroll = new EdgeScroll();

const cursor = ref<HTMLElement | null>(null);
const frameBox = ref<HTMLElement | null>(null);
const sink = ref<HTMLElement | null>(null);
const arrow = ref<Edge | null>(null);
/** "Hold again: Home" */
const ask = ref<{ name: string; leave: boolean } | null>(null);
const pausing = ref(0);
const calm = (): boolean =>
  playStyle.calmEffects || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/** Where a link leads must be a place for hands too: nobody is left there without a cursor. */
const mayOpen = (path: string): boolean => {
  const to = String(router.resolve(path).name ?? '');
  return HAND_PAGES.includes(to) && !(show.value && to !== 'game');
};

let targets: ReturnType<typeof pageTargets> = [];
let lookIn = 0;
let awayFor = 0;
let screen: unknown[] = [];
let opacity = -1;
/** What the button under the hand is; one that turns into another begins anew. */
let sense = '';
const senseOf = (el: HTMLElement): string =>
  `${el.dataset['testid'] ?? ''}|${el.getAttribute('href') ?? ''}`;

function away(ms = YIELD_MS): void {
  awayFor = ms;
  chooser.cancel();
  ask.value = null;
}
function touched(e: Event): void {
  if (e.type === 'pointermove') {
    const { movementX, movementY } = e as PointerEvent;
    if (!movementX && !movementY) return;
  }
  away();
}

function seenIn(body: BodyState | undefined): boolean {
  return body !== undefined && body.hint !== undefined && body.hint !== 'no_body';
}

/** Another page, another moment of the round, another question: nothing of before goes on. */
function newScreen(): boolean {
  const now = [route.path, handsGame.value?.phase() ?? null, openQuestion()];
  const same = now.every((v, i) => v === screen[i]);
  if (!same) screen = now;
  return !same;
}

function step(dt: number, now: number): void {
  const game = handsGame.value;
  const feed = game ?? menuCamera.feed();
  const body = feed?.body();
  if (!feed || !body || !seenIn(body)) {
    if (!game && feed) menuCamera.note(false, false, dt);
    pointer.update({
      body: body?.hint ? body : NOBODY,
      sure: false,
      playerId: feed?.playerId() ?? null,
      hand: playStyle.hand,
      nowMs: now,
    });
    if (!pointer.now.active) chooser.cancel();
    pausing.value = 0;
    return draw();
  }
  if (place.value.pause) {
    if (sign.update(body, dt) && feed.sure()) {
      sign.reset();
      handSound('chime');
      game!.pause();
    }
    pausing.value = sign.progress > 0.12 ? sign.progress : 0;
    return draw();
  }
  if (pausing.value) pausing.value = 0;
  const p = pointer.update({
    body,
    sure: feed.sure(),
    playerId: feed.playerId(),
    arm: feed.arm(),
    hand: playStyle.hand,
    nowMs: now,
  });
  if (!game) menuCamera.note(true, p.active, dt);
  if (newScreen()) {
    chooser.arm(game?.phase() === 'finished' ? TIMES.arm * 1.7 : TIMES.arm);
    lookIn = 0;
  }
  awayFor = Math.max(0, awayFor - dt);
  if (awayFor > 0) return draw();

  lookIn -= dt;
  if (lookIn <= 0) {
    lookIn = LOOK_MS;
    targets = p.active ? pageTargets(mayOpen) : [];
  }
  // The edge of a list first moves the list; once it ends there, its buttons can be pressed.
  const list = p.active && !p.idle ? listAt(p.x, p.y) : null;
  const go = scroll.update(list?.edge ?? null, dt);
  arrow.value = list?.edge ?? null;
  if (list && go) {
    scrollList(list.el, go, calm());
    lookIn = Math.min(lookIn, LOOK_MS);
  }
  const before = chooser.target;
  const c = chooser.update(p, list ? [] : targets, dt, playStyle.longerWindows || playStyle.slower);
  const at = chooser.target;
  if (at && at === before && senseOf(at) !== sense) {
    chooser.arm(TIMES.rest);
    return draw();
  }
  if (at && at !== before) sense = senseOf(at);
  if (c.began) {
    handSound('tick');
    // As the mouse would: a menu shows the game that is pointed at.
    c.began.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
  }
  if (c.asks) handSound('ask');
  const waiting = chooser.waiting;
  if (!waiting) ask.value = null;
  else if (!ask.value || ask.value.leave !== chooser.mustLeave)
    ask.value = { name: nameOf(waiting), leave: chooser.mustLeave };
  if (c.chosen) press(c.chosen);
  draw();
}

/** The last look before it counts: the round may have begun in this very moment. */
function press(el: HTMLElement): void {
  ask.value = null;
  lookIn = 0;
  if (!place.value.press || !el.isConnected || !mayPress(el, mayOpen)) return;
  handSound('chime');
  flash();
  pressByHand(el);
}
function flash(): void {
  const el = cursor.value;
  if (!el || calm()) return;
  el.classList.remove('pressed');
  void el.offsetWidth;
  el.classList.add('pressed');
}

const TURN = 2 * Math.PI * 40;
function draw(): void {
  const el = cursor.value;
  const box = frameBox.value;
  if (!el || !box) return;
  const p = pointer.now;
  const on = p.active && awayFor === 0 && place.value.press;
  const seen = on ? (p.idle ? 0.45 : 1) : 0;
  if (seen !== opacity) el.style.opacity = String((opacity = seen));
  if (on) {
    const x = (p.x / 1280) * window.innerWidth;
    const y = (p.y / 720) * window.innerHeight;
    el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    el.style.setProperty('--turn', (TURN * (1 - chooser.progress)).toFixed(1));
    el.dataset['hand'] = p.hand ?? 'right';
  }
  const target = on ? chooser.target : null;
  el.classList.toggle('over', target !== null);
  box.style.opacity = target ? '1' : '0';
  if (!target) return;
  const r = target.getBoundingClientRect();
  box.style.transform = `translate3d(${r.left.toFixed(1)}px,${r.top.toFixed(1)}px,0)`;
  box.style.width = `${r.width.toFixed(1)}px`;
  box.style.height = `${r.height.toFixed(1)}px`;
  box.style.setProperty('--done', chooser.progress.toFixed(3));
  box.style.borderRadius = getComputedStyle(target).borderRadius;
}

const NOBODY = { hint: 'no_body', joints: null, timestampMs: 0 } as BodyState;
let id = 0;
let last = 0;
function frame(now: number): void {
  id = requestAnimationFrame(frame);
  const dt = Math.min(200, now - last); // a slow picture, not a frozen page
  last = now;
  if (dt > 0) step(dt, now);
}
watch(
  busy,
  (on) => {
    cancelAnimationFrame(id);
    sign.reset();
    if (on) {
      pointer.reset();
      chooser.arm();
      last = performance.now();
      id = requestAnimationFrame(frame);
      return;
    }
    pointer.reset();
    chooser.cancel();
    ask.value = arrow.value = null;
    pausing.value = 0;
    draw();
  },
  { immediate: true, flush: 'post' },
);
/** A round has just begun: the arms come down from the start, or from the pause before. */
watch(
  () => place.value.pause,
  () => {
    sign.reset();
    ask.value = arrow.value = null;
  },
);
/** The browser gives pictures only for a video that is on the page. */
watch(
  () => menuCamera.state.value,
  (now) => {
    const video = now === 'on' ? menuCamera.video() : null;
    sink.value?.replaceChildren(...(video ? [video] : []));
    if (video?.paused) void video.play().catch(() => undefined);
  },
  { flush: 'post' },
);

const onHidden = (): void => void (hidden.value = document.hidden);
const EVENTS = ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart'] as const;
onMounted(() => {
  for (const e of EVENTS) window.addEventListener(e, touched, { capture: true, passive: true });
  document.addEventListener('visibilitychange', onHidden);
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('e2e') === '1')
    void import('../dev/handsHook').then((m) => m.installHandsHook());
});
onBeforeUnmount(() => {
  cancelAnimationFrame(id);
  for (const e of EVENTS) window.removeEventListener(e, touched, { capture: true });
  document.removeEventListener('visibilitychange', onHidden);
  menuCamera.allow(false);
});
</script>

<template>
  <div class="hands-layer" :lang="language" data-testid="hands-layer">
    <div ref="sink" class="sink" aria-hidden="true"></div>
    <p v-if="told" class="told" data-testid="hands-camera"><i aria-hidden="true"></i>{{ told }}</p>
    <div ref="frameBox" class="frame" aria-hidden="true"></div>
    <div ref="cursor" class="cursor" data-testid="hands-cursor" aria-hidden="true">
      <svg viewBox="-50 -50 100 100">
        <circle class="disc" r="33" />
        <circle class="track" r="40" />
        <circle class="time" r="40" :stroke-dasharray="TURN" />
        <circle class="dot" r="7" />
        <!-- An open hand; the left one is its mirror picture. -->
        <path
          class="palm"
          d="M-9 20c-6-5-11-12-13-18-1-4 4-6 7-3l5 6V-15c0-5 7-5 7 0V0h1v-20c0-5 7-5 7 0V0h1v-17c0-5 7-5 7 0V2h1v-12c0-5 6-5 6 0V8c0 7-3 11-6 14z"
        />
      </svg>
      <span v-if="arrow" class="arrow" :data-edge="arrow">
        <svg viewBox="0 0 24 24"><path d="M8 4l8 8-8 8" /></svg>
      </span>
    </div>
    <p v-if="ask" class="ask" role="status" data-testid="hands-ask" :data-leave="ask.leave">
      {{ inWords(ask.leave ? handsWords.again : handsWords.holdAgain) }} <b>{{ ask.name }}</b>
    </p>
    <div v-if="pausing" class="pausing" data-testid="hands-pausing" aria-hidden="true">
      <svg viewBox="-50 -50 100 100">
        <circle class="disc" r="46" />
        <circle class="track" r="40" />
        <circle
          class="time"
          r="40"
          :stroke-dasharray="TURN"
          :style="{ strokeDashoffset: TURN * (1 - pausing) }"
        />
        <path class="bars" d="M-9-15v30M9-15v30" />
      </svg>
      <p>{{ inWords(handsWords.pausing) }}</p>
    </div>
  </div>
</template>

<style scoped src="./hands.css"></style>
