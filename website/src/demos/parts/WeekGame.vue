<script setup lang="ts">
/** Half a minute of reaching targets: with the hands, by tapping, or with a ring that keys steer. */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { drawing, type ActNow } from '../../body/acts';
import { liveAct } from '../../body/live';
import { useCamera } from '../../body/useCamera';
import { askRound, type Round } from '../../lib/top10';
import { roundMs, twistOf, WeekRound, type Star, type Touch } from '../../lib/week';
import { useSite } from '../site';
import CameraHelp from './CameraHelp.vue';
import WholeScreen from './WholeScreen.vue';

const props = defineProps<{ week: number; moves: boolean }>();
const emit = defineEmits<{ leave: []; done: [round: Promise<Round>] }>();
const { t } = useSite();
const camera = useCamera();
/** Played with the camera; false also after it did not start and the visitor chose to tap. */
const moves = ref(props.moves);
const canvas = ref<HTMLCanvasElement | null>(null);
const step = ref<'wait' | 'count' | 'play'>('wait');
const count = ref(3);
const points = ref(0);
const left = ref(roundMs / 1000);
const hint = ref<keyof typeof t.value.camera.hint>('no_body');
const watch = computed(() => camera.watch.value);
const twist = computed(() => t.value.week.twist[twistOf(props.week)]);
/** One unit of the game is how far an arm reaches: in metres of the drawn figure. */
const arm = 0.6;
let round = new WeekRound(props.week);
let token: Promise<string> = Promise.resolve('');
let frame = 0;
let last = 0;
let since = 0;
let up = 0;
let taps: Touch[] = [];
let pops: { star: Star; points: number; age: number }[] = [];
let sound: AudioContext | null = null;
let me: ActNow | null = null;
/** The ring that is steered with the arrow keys; there once one was pressed. */
let ring: { x: number; y: number } | null = null;
const held = new Set<string>();

function blip(high: number, long = 0.12) {
  if (sound?.state !== 'running') return;
  const [o, g] = [sound.createOscillator(), sound.createGain()];
  o.type = 'triangle';
  o.frequency.value = 440 * 2 ** (high / 12);
  g.gain.setValueAtTime(0.14, sound.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, sound.currentTime + long);
  o.connect(g).connect(sound.destination);
  o.start();
  o.stop(sound.currentTime + long);
}

const view = { w: 0, h: 0, x: 0, y: 0, unit: 1 };
function measure() {
  const c = canvas.value!;
  const k = Math.min(2, devicePixelRatio || 1);
  const [w, h] = [c.clientWidth, c.clientHeight];
  if (c.width !== Math.round(w * k)) c.width = Math.round(w * k);
  if (c.height !== Math.round(h * k)) c.height = Math.round(h * k);
  Object.assign(view, { w, h, x: w / 2, unit: Math.min(w * 0.42, h * 0.46) });
  view.y = h * 0.54 + view.unit * 0.16;
  return k;
}
/** Hands as the targets are measured: from the middle of the shoulders, in arm lengths. */
function handsOf(now: ActNow): Touch[] {
  const j = now.pose.joints;
  const x = (j.leftShoulder.x + j.rightShoulder.x) / 2;
  const y = (j.leftShoulder.y + j.rightShoulder.y) / 2;
  return (['left', 'right'] as const).map((hand) => {
    const [e, w] = hand === 'left' ? [j.leftElbow, j.leftWrist] : [j.rightElbow, j.rightWrist];
    // The palm is a little further out than the wrist.
    const at = (a: number, b: number) => b + (b - a) * 0.3;
    return { x: (at(e.x, w.x) - x) / arm, y: (at(e.y, w.y) - y) / arm, hand };
  });
}
const px = (p: { x: number; y: number }) =>
  [view.x + p.x * view.unit, view.y - p.y * view.unit] as const;

const ink = '#090d17';
const white = '#ffffff';
/** Blue and sky come from the settings (style.css). */
let [blue, sky] = ['#2563eb', '#38bdf8'];

function target(g: CanvasRenderingContext2D, s: Star) {
  const age = round.time - s.from;
  const rest = s.until - round.time;
  const r = view.unit * (s.kind === 'gold' ? 0.17 : 0.13) * Math.min(1, age / 140);
  const share = Math.max(0, rest / (s.until - s.from));
  g.save();
  g.translate(...px(s));
  if (s.kind === 'chilli') {
    g.strokeStyle = white;
    g.lineWidth = r * 0.42;
    g.beginPath();
    for (const side of [1, -1]) {
      g.moveTo(-r * 0.72 * side, -r * 0.72);
      g.lineTo(r * 0.72 * side, r * 0.72);
    }
    g.stroke();
  } else {
    g.fillStyle = s.hand === 'left' || s.kind === 'gold' ? sky : s.hand ? blue : white;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    // Never by colour alone: the letter says which hand, the number what it counts.
    const mark = s.kind === 'gold' ? '3' : '';
    const hand = s.hand ? t.value.week[s.hand] : '';
    g.fillStyle = s.hand === 'right' && s.kind !== 'gold' ? white : ink;
    g.font = `600 ${r * (mark && hand ? 0.9 : 1.15)}px 'Space Grotesk', sans-serif`;
    g.textBaseline = 'middle';
    g.fillText(hand + mark, 0, r * 0.06);
  }
  // How long it is still there.
  g.strokeStyle = white;
  g.lineWidth = Math.max(2, view.unit * 0.012);
  g.beginPath();
  g.arc(0, 0, r * 1.36, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share);
  g.stroke();
  g.restore();
}
function draw(k: number) {
  const g = canvas.value!.getContext('2d')!;
  g.setTransform(k, 0, 0, k, 0, 0);
  const { w, h, unit } = view;
  g.fillStyle = ink;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgb(148 163 184 / 20%)';
  g.lineWidth = 1;
  for (const r of [0.4, 0.7, 1]) {
    g.beginPath();
    g.arc(view.x, view.y, unit * r, Math.PI, 0);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(0, view.y);
  g.lineTo(w, view.y);
  g.stroke();

  if (me && watch.value) {
    // The player, as large as their arms reach the targets.
    const metre = unit / arm;
    const d = drawing({ ...me, x: 0, lift: 0 });
    const j = me.pose.joints;
    const low = Math.min(j.leftAnkle.y, j.rightAnkle.y);
    const shoulder = (j.leftShoulder.y + j.rightShoulder.y) / 2 - low;
    const off = (j.leftShoulder.x + j.rightShoulder.x) / 2;
    const at = (p: readonly [number, number]) =>
      [view.x + (p[0] - off) * metre, view.y + (p[1] + shoulder) * metre] as const;
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = metre * 0.06;
    g.strokeStyle = g.fillStyle = '#64748b';
    for (const l of d.limbs) {
      g.beginPath();
      for (const p of l.points) g.lineTo(...at(p));
      g.stroke();
    }
    g.beginPath();
    g.arc(...at(d.head), metre * 0.12, 0, Math.PI * 2);
    g.fill();
    for (const hand of handsOf(me)) {
      const r = unit * 0.075;
      g.fillStyle = hand.hand === 'left' ? sky : blue;
      g.strokeStyle = white;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(...px(hand), r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = hand.hand === 'left' ? ink : white;
      g.font = `600 ${r * 1.1}px 'Space Grotesk', sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const [x, y] = px(hand);
      g.fillText(t.value.week[hand.hand!], x, y + r * 0.06);
    }
  }
  g.textAlign = 'center';
  g.lineCap = 'butt';
  if (step.value === 'play') for (const s of round.live) target(g, s);
  if (ring && !watch.value) {
    g.strokeStyle = sky;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(...px(ring), unit * 0.2, 0, Math.PI * 2);
    g.stroke();
  }
  g.textBaseline = 'alphabetic';
  for (const p of pops) {
    const [x, y] = px(p.star);
    g.globalAlpha = 1 - p.age / 0.7;
    g.fillStyle = white;
    g.font = `600 ${unit * 0.16}px 'Space Grotesk', sans-serif`;
    g.fillText((p.points > 0 ? '+' : '\u2212') + Math.abs(p.points), x, y - p.age * unit * 0.3);
    g.globalAlpha = 1;
  }
}

function steer(ms: number): Touch[] {
  if (held.size) ring ??= { x: 0, y: 0.35 };
  if (!ring) return [];
  const by = (ms / 1000) * 2.3;
  const go = (more: string, less: string) => (held.has(more) ? by : 0) - (held.has(less) ? by : 0);
  ring.x = Math.max(-1.05, Math.min(1.05, ring.x + go('ArrowRight', 'ArrowLeft')));
  ring.y = Math.max(-0.2, Math.min(1.05, ring.y + go('ArrowUp', 'ArrowDown')));
  return [{ ...ring, hand: null }];
}
function run(now: number) {
  frame = requestAnimationFrame(run);
  const ms = last ? Math.min(200, now - last) : 0;
  last = now;
  const k = measure();
  const w = watch.value;
  if (w) {
    hint.value = w.state.hint;
    me = liveAct(w.state) ?? me;
  }
  if (step.value === 'wait') {
    if (w) up = w.state.hint === 'ok' && w.state.raised ? up + ms : 0;
    if (moves.value ? up > 350 : true) {
      step.value = 'count';
      since = 0;
      blip(0);
      token = askRound(props.week, moves.value ? 'moves' : 'taps');
    }
  } else if (moves.value && !w) {
    begin(true); // the camera went off in the middle; CameraHelp says why
  } else if (step.value === 'count') {
    since += ms;
    const n = 3 - Math.floor(since / 800);
    if (n !== count.value && n > 0) blip(0);
    count.value = n;
    if (n <= 0) {
      step.value = 'play';
      blip(12, 0.35);
    }
  } else {
    const byBody = w && me ? handsOf(me) : [];
    // Nobody in the picture: the clock waits.
    const time = w && w.state.hint !== 'ok' ? 0 : ms;
    const byKeys = w ? [] : steer(ms);
    const got = [
      ...round.advance(time, byBody, 0.27),
      ...(byKeys.length ? round.advance(0, byKeys, 0.24) : []),
      ...(taps.length ? round.advance(0, taps, 0.3) : []),
    ];
    taps = [];
    for (const c of got) {
      pops.push({ ...c, age: 0 });
      blip(c.points < 0 ? -10 : c.points > 1 ? 16 : 9 + (round.points % 5));
    }
    points.value = round.points;
    left.value = Math.ceil((roundMs - round.time) / 1000);
    if (round.over) {
      cancelAnimationFrame(frame);
      camera.stop();
      const { points, caught } = round;
      const how = moves.value ? 'moves' : 'taps';
      emit(
        'done',
        token.then((token) => ({ week: props.week, how, token, points, caught })),
      );
      return;
    }
  }
  pops = pops.filter((p) => (p.age += ms / 1000) < 0.7);
  draw(k);
}
/** From the beginning; `byBody` waits for a raised hand. */
function begin(byBody: boolean) {
  moves.value = byBody;
  round = new WeekRound(props.week);
  step.value = 'wait';
  count.value = 3;
  points.value = up = 0;
  left.value = roundMs / 1000;
  pops = [];
}
function retry() {
  begin(true);
  void camera.start();
}
function byHand() {
  camera.stop();
  camera.trouble.value = null;
  begin(false);
}
/** Safari lets sound begin only with a press. */
const wake = () => void sound?.resume().catch(() => undefined);
function tap(e: PointerEvent) {
  wake();
  if (moves.value || step.value !== 'play') return;
  const b = canvas.value!.getBoundingClientRect();
  taps.push({
    x: (e.clientX - b.left - view.x) / view.unit,
    y: (view.y - (e.clientY - b.top)) / view.unit,
    hand: null,
  });
}
function key(e: KeyboardEvent) {
  if (!e.key.startsWith('Arrow') || moves.value) return;
  e.preventDefault();
  if (e.type === 'keydown') held.add(e.key);
  else held.delete(e.key);
}
const release = () => held.clear();
onMounted(() => {
  const css = getComputedStyle(document.documentElement);
  blue = css.getPropertyValue('--blue').trim() || blue;
  sky = css.getPropertyValue('--sky').trim() || sky;
  document.addEventListener('keydown', key);
  document.addEventListener('keyup', key);
  addEventListener('blur', release);
  try {
    sound = new AudioContext();
    wake();
  } catch {
    /* Silent then. */
  }
  frame = requestAnimationFrame(run);
  if (props.moves) void camera.start();
});
onBeforeUnmount(() => {
  document.removeEventListener('keydown', key);
  document.removeEventListener('keyup', key);
  removeEventListener('blur', release);
  cancelAnimationFrame(frame);
  void sound?.close().catch(() => undefined);
});
</script>

<template>
  <WholeScreen
    :label="t.week.title"
    data-testid="week-game"
    :data-step="step"
    :data-points="points"
    @leave="emit('leave')"
  >
    <canvas ref="canvas" aria-hidden="true" @pointerdown="tap"></canvas>
    <p class="top" aria-hidden="true">
      <b>{{ points }}</b>
      <span>{{ t.dance.left(left) }}</span>
    </p>
    <p class="says" :class="{ big: step === 'count' }" role="status">
      <template v-if="watch && hint !== 'ok'">{{ t.camera.hint[hint] }}</template>
      <template v-else-if="step === 'wait' && moves">{{
        watch ? t.week.raise : t.camera.starting
      }}</template>
      <template v-else-if="step === 'count' && count > 0">{{ count }}</template>
    </p>
    <div v-if="step !== 'play'" class="rule">
      <h2>{{ twist.name }}</h2>
      <p>{{ twist.rule }}</p>
      <p v-if="!moves" class="quiet">{{ t.week.keys }}</p>
      <button v-else-if="!watch" class="btn line" type="button" @click="byHand">
        {{ t.week.without }}
      </button>
    </div>
    <CameraHelp
      v-if="camera.trouble.value"
      :trouble="camera.trouble.value"
      :without="t.week.without"
      @retry="retry"
      @without="byHand"
    />
  </WholeScreen>
</template>

<style scoped>
canvas {
  width: 100%;
  height: 100%;
  touch-action: none;
}
.top {
  position: absolute;
  top: 22px;
  left: var(--gap);
  display: grid;
  gap: 8px;
  font: 600 24px/1 var(--head);
  pointer-events: none;
}
.top b {
  font-size: clamp(56px, 7vw, 104px);
}
.top span {
  color: var(--mute);
}
.says {
  position: absolute;
  inset: 25% 16px auto;
  max-width: none;
  font: 600 clamp(26px, 4.4vw, 60px) / 1.15 var(--head);
  text-align: center;
  pointer-events: none;
}
.big {
  font-size: clamp(110px, 18vh, 220px);
}
.rule {
  position: absolute;
  inset: auto 0 0;
  display: grid;
  gap: 10px;
  justify-items: start;
  padding: 28px var(--gap) max(28px, env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
  background: var(--deep);
}
.rule h2 {
  font-size: clamp(26px, 2.6vw, 40px);
}
.rule .btn {
  margin-top: 8px;
}
</style>
