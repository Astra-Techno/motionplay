<script setup lang="ts">
/** Half a minute of catching stars, with the visitor's hands or with taps. */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { actAt, drawing, type ActNow } from '../../body/acts';
import { liveAct } from '../../body/live';
import type { useCamera } from '../../body/useCamera';
import { roundMs, twistOf, WeekRound, type Star, type Touch } from '../../lib/week';
import { useSite } from '../site';

const props = defineProps<{ week: number; moves: boolean; camera: ReturnType<typeof useCamera> }>();
/** `moves` false: played by tapping, also when the camera did not start. */
const emit = defineEmits<{ leave: []; done: [points: number, moves: boolean] }>();
const { t } = useSite();
const canvas = ref<HTMLCanvasElement | null>(null);
const box = ref<HTMLElement | null>(null);
const step = ref<'wait' | 'count' | 'play'>('wait');
const count = ref(3);
const points = ref(0);
const left = ref(roundMs / 1000);
const hint = ref<'no_body' | 'stand_still' | 'step_back' | 'come_closer' | 'ok'>('no_body');
const watch = computed(() => props.camera.watch.value);
const twist = twistOf(props.week);
/** One unit of the game is how far an arm reaches: in metres of the drawn player. */
const arm = 0.6;
let round = new WeekRound(props.week);
let frame = 0;
let last = 0;
let since = 0;
let taps: Touch[] = [];
let pops: { star: Star; points: number; age: number }[] = [];
let sound: AudioContext | null = null;
let me: ActNow = actAt('stand', 0);

function blip(high: number, long = 0.12) {
  if (!sound) return;
  const [o, g] = [sound.createOscillator(), sound.createGain()];
  o.type = 'triangle';
  o.frequency.value = 440 * 2 ** (high / 12);
  g.gain.setValueAtTime(0.16, sound.currentTime);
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
  Object.assign(view, { w, h, x: w / 2, unit: Math.min(w * 0.42, h * 0.42) });
  view.y = h * 0.5 + view.unit * 0.2;
  return k;
}
/** Hands as the stars are measured: from the middle of the shoulders, in arm lengths. */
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

const star = new Path2D('M0-10 2.9-3.6 9.5-3.1 4.6 1.6 6 8.1 0 4.7-6 8.1-4.6 1.6-9.5-3.1-2.9-3.6Z');
const chilli = new Path2D('M-7-5C-2-9 3-6 4 0 5 5 8 8 11 9 4 12-3 9-6 3-8 0-9-3-7-5Z');
const stem = new Path2D('M-7-5Q-9-9-6-12');
const colours = {
  left: '#22d3ee',
  right: '#a3e635',
  star: '#fde047',
  gold: '#ffb020',
  chilli: '#ff3b3b',
};

function draw(k: number) {
  const g = canvas.value!.getContext('2d')!;
  g.setTransform(k, 0, 0, k, 0, 0);
  const { w, h, unit } = view;
  const sky = g.createRadialGradient(
    view.x,
    view.y,
    unit * 0.2,
    view.x,
    view.y,
    Math.max(w, h) * 0.8,
  );
  sky.addColorStop(0, '#2b2f7d');
  sky.addColorStop(1, '#0b0f26');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);

  // The player, as large as their arms reach the stars.
  const metre = unit / arm;
  const d = drawing({ ...me, x: 0, lift: 0 });
  const j = me.pose.joints;
  const low = Math.min(j.leftAnkle.y, j.rightAnkle.y);
  const shoulder = (j.leftShoulder.y + j.rightShoulder.y) / 2 - low;
  const off = (j.leftShoulder.x + j.rightShoulder.x) / 2;
  const at = (p: readonly [number, number]) =>
    [view.x + (p[0] - off) * metre, view.y + (p[1] + shoulder) * metre] as const;
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = metre * 0.085;
  for (const l of d.limbs) {
    g.strokeStyle = l.side === 'middle' ? '#f8fafc' : colours[l.side];
    g.beginPath();
    for (const p of l.points) g.lineTo(...at(p));
    g.stroke();
  }
  g.fillStyle = '#f8fafc';
  g.beginPath();
  g.arc(...at(d.head), metre * 0.125, 0, Math.PI * 2);
  g.fill();
  if (props.moves && watch.value)
    for (const touch of handsOf(me)) {
      g.fillStyle = colours[touch.hand!];
      g.beginPath();
      g.arc(...px(touch), unit * 0.1, 0, Math.PI * 2);
      g.fill();
    }

  if (step.value === 'play')
    for (const s of round.live) {
      const age = round.time - s.from;
      const rest = s.until - round.time;
      const grow = Math.min(1, age / 160) * Math.min(1, rest / 260);
      g.save();
      g.translate(...px(s));
      const size = (unit * (s.kind === 'gold' ? 0.2 : 0.165) * grow) / 10;
      g.scale(size, size);
      g.fillStyle = s.hand ? colours[s.hand] : colours[s.kind];
      if (s.kind === 'chilli') {
        g.fill(chilli);
        g.strokeStyle = '#55b33b';
        g.lineWidth = 2.6;
        g.stroke(stem);
      } else {
        g.rotate(Math.sin(round.time / 260 + s.id) * 0.16);
        g.fill(star);
        g.fillStyle = '#1c1400';
        if (s.kind === 'gold') {
          g.font = `700 8px 'Space Grotesk', sans-serif`;
          g.textAlign = 'center';
          g.fillText('3', 0, 3.4);
        } else if (s.hand) {
          // Also without telling the colours apart: an arrow to the side of the hand.
          const side = s.hand === 'left' ? -1 : 1;
          g.beginPath();
          g.moveTo(3.4 * side, 0.6);
          g.lineTo(-1.8 * side, -2.6);
          g.lineTo(-1.8 * side, 3.8);
          g.fill();
        }
      }
      g.restore();
    }
  g.textAlign = 'center';
  for (const p of pops) {
    const [x, y] = px(p.star);
    g.globalAlpha = 1 - p.age / 0.7;
    g.fillStyle = p.points < 0 ? colours.chilli : colours.star;
    g.font = `700 ${unit * 0.2}px 'Space Grotesk', sans-serif`;
    g.fillText((p.points > 0 ? '+' : '−') + Math.abs(p.points), x, y - p.age * unit * 0.35);
    g.globalAlpha = 1;
  }
}

let up = 0;
function run(now: number) {
  frame = requestAnimationFrame(run);
  const ms = last ? Math.min(200, now - last) : 0;
  last = now;
  const k = measure();
  const w = watch.value;
  const waiting = props.moves && props.camera.state.value === 'starting';
  if (w) {
    hint.value = w.state.hint;
    me = liveAct(w.state) ?? me;
  } else me = actAt(step.value === 'play' ? 'dance' : 'stand', now / 1000);

  if (step.value === 'wait') {
    if (w) up = w.state.hint === 'ok' && w.state.raised ? up + ms : 0;
    if ((w && up > 350) || (!w && !waiting)) {
      step.value = 'count';
      since = 0;
      blip(0);
    }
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
    const byBody = w ? handsOf(me) : [];
    // Nobody in the picture: the clock waits.
    const time = w && w.state.hint !== 'ok' ? 0 : ms;
    const got = [
      ...round.advance(time, byBody, 0.27),
      ...(taps.length ? round.advance(0, taps, 0.34) : []),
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
      emit('done', round.points, w !== null);
      return;
    }
  }
  pops = pops.filter((p) => (p.age += ms / 1000) < 0.7);
  draw(k);
}
function tap(e: PointerEvent) {
  if (watch.value || step.value !== 'play') return;
  const b = canvas.value!.getBoundingClientRect();
  taps.push({
    x: (e.clientX - b.left - view.x) / view.unit,
    y: (view.y - (e.clientY - b.top)) / view.unit,
    hand: null,
  });
}
const key = (e: KeyboardEvent) => e.key === 'Escape' && emit('leave');
onMounted(() => {
  document.documentElement.style.overflow = 'hidden';
  document.addEventListener('keydown', key);
  box.value?.focus();
  try {
    sound = new AudioContext();
    void sound.resume();
  } catch {
    /* Silent then. */
  }
  round = new WeekRound(props.week);
  frame = requestAnimationFrame(run);
});
onBeforeUnmount(() => {
  document.documentElement.style.overflow = '';
  document.removeEventListener('keydown', key);
  cancelAnimationFrame(frame);
  void sound?.close();
});
</script>

<template>
  <div
    ref="box"
    class="over game"
    role="dialog"
    aria-modal="true"
    :aria-label="t.week.title"
    tabindex="-1"
    data-testid="week-game"
    :data-step="step"
  >
    <canvas ref="canvas" @pointerdown="tap"></canvas>
    <div class="top" aria-hidden="true">
      <b>{{ points }}</b><span v-if="step === 'play'">{{ left }} s</span>
    </div>
    <p v-if="watch && hint !== 'ok'" class="say" role="status">{{ t.camera[hint] }}</p>
    <p v-else-if="step === 'wait'" class="say" role="status">
      {{ watch ? t.week.hold : t.week.ready }}
    </p>
    <p v-else-if="step === 'count' && count > 0" class="say big" role="status">{{ count }}</p>
    <p v-if="step !== 'play'" class="rule">{{ t.week.twist[twist].rule }}</p>
    <button class="leave button quiet" type="button" @click="emit('leave')">
      {{ t.moves.leave }}
    </button>
  </div>
</template>

<style scoped>
.game {
  outline: 0;
  user-select: none;
  touch-action: none;
}
canvas {
  width: 100%;
  height: 100%;
}
.top {
  position: absolute;
  top: 14px;
  left: 20px;
  display: grid;
  font: 700 24px/1 var(--head);
  pointer-events: none;
}
.top b {
  font-size: 68px;
  color: var(--yellow);
}
.say {
  position: absolute;
  inset: 24% 16px auto;
  max-width: none;
  font: 700 clamp(30px, 6vw, 64px) / 1.1 var(--head);
  text-align: center;
  text-shadow: 0 2px 16px #0b0f26;
  pointer-events: none;
}
.big {
  font-size: 130px;
}
.rule {
  position: absolute;
  inset: auto 16px 26px;
  max-width: none;
  font-weight: 600;
  text-align: center;
  text-shadow: 0 1px 10px #0b0f26;
  pointer-events: none;
}
.leave {
  position: absolute;
  top: 14px;
  right: 14px;
  min-height: 44px;
  padding: 8px 18px;
  background: rgb(8 11 22 / 60%);
}
</style>
