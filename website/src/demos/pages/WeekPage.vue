<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { actAt } from '../../body/acts';
import { useCamera } from '../../body/useCamera';
import { enter, loadTop, nickname, shared, type Entry, type How } from '../../lib/top10';
import { twistOf, weekEnds, weekOf } from '../../lib/week';
import BookCall from '../parts/BookCall.vue';
import DrawnPlayer from '../parts/DrawnPlayer.vue';
import ShareSheet from '../parts/ShareSheet.vue';
import WeekGame from '../parts/WeekGame.vue';
import { useSite } from '../site';

const { t } = useSite();
const camera = useCamera();
// The page is built on another day than it is read: the week is known only in the browser.
const now = ref(0);
const week = computed(() => weekOf(now.value));
const twist = computed(() => t.value.week.twist[twistOf(week.value)]);
const days = computed(() => Math.ceil((weekEnds(week.value) - now.value) / 86_400_000));

const playing = ref<{ moves: boolean } | null>(null);
const result = ref<{ points: number; how: How } | null>(null);
const how = ref<How>('moves');
const list = ref<Entry[]>([]);
const failed = ref(false);
const name = ref('');
const entered = ref(false);
const share = ref<InstanceType<typeof ShareSheet> | null>(null);
const after = ref<HTMLElement | null>(null);

async function load(which: How) {
  how.value = which;
  failed.value = false;
  try {
    const got = await loadTop(week.value, which);
    if (how.value === which) list.value = got;
  } catch {
    failed.value = true;
    list.value = [];
  }
}
function play(moves: boolean) {
  if (moves) void camera.start();
  result.value = null;
  entered.value = false;
  playing.value = { moves };
}
function leave() {
  playing.value = null;
  camera.stop();
}
function done(points: number, moves: boolean) {
  leave();
  result.value = { points, how: moves ? 'moves' : 'taps' };
  void load(result.value.how);
  requestAnimationFrame(() => after.value?.scrollIntoView({ block: 'center' }));
}
async function join() {
  if (!result.value || !nickname(name.value)) return;
  try {
    list.value = await enter(week.value, result.value.how, {
      name: name.value,
      points: result.value.points,
    });
    entered.value = true;
  } catch {
    failed.value = true;
  }
}
const send = () =>
  result.value &&
  share.value?.open({
    game: 'dance-twin',
    title: t.value.week.title,
    points: String(result.value.points),
    line: t.value.week.line(result.value.points),
    name: nickname(name.value),
    act: actAt('jump', 0.7),
  });
onMounted(() => {
  now.value = Date.now();
  void load('moves');
});
</script>

<template>
  <div>
    <section class="sky">
      <div class="wrap page-top head">
        <div class="stack">
          <h1>{{ t.week.title }}</h1>
          <p class="lead">{{ t.week.lead }}</p>
          <div v-if="now" class="twist">
            <h3>{{ twist.name }}</h3>
            <p>{{ twist.rule }}</p>
            <p class="small">{{ t.week.ends(days) }}</p>
          </div>
          <div class="row">
            <button class="button" type="button" data-testid="week-moves" @click="play(true)">
              {{ t.week.moves }}
            </button>
            <button class="button quiet" type="button" data-testid="week-taps" @click="play(false)">
              {{ t.week.taps }}
            </button>
          </div>
          <p class="small">{{ t.try.private }}</p>
        </div>
        <div class="catch" aria-hidden="true">
          <svg v-for="n in 5" :key="n" viewBox="-10 -10 20 20" :class="'s' + n">
            <path d="M0-10 2.9-3.6 9.5-3.1 4.6 1.6 6 8.1 0 4.7-6 8.1-4.6 1.6-9.5-3.1-2.9-3.6Z" />
          </svg>
          <DrawnPlayer act="dance" />
        </div>
      </div>
    </section>
    <section class="on-light band">
      <div class="wrap two">
        <div v-if="result" ref="after" class="stack" data-testid="week-result">
          <h2>{{ t.week.result(result.points) }}</h2>
          <p v-if="camera.trouble.value" class="note">{{ t.camera[camera.trouble.value] }}</p>
          <form v-if="result.points > 0 && !entered" class="join" @submit.prevent="join">
            <label
              >{{ t.week.name
              }}<input v-model="name" maxlength="12" autocomplete="off" data-testid="nickname"
            /></label>
            <p class="small">{{ t.week.nameHint }}</p>
            <button class="button quiet" type="submit" :disabled="!nickname(name)">
              {{ t.week.enter }}
            </button>
          </form>
          <div class="row">
            <button v-if="result.points > 0" class="button" type="button" @click="send">
              {{ t.week.share }}
            </button>
            <button class="button quiet" type="button" @click="play(result.how === 'moves')">
              {{ t.week.again }}
            </button>
          </div>
        </div>
        <div class="table">
          <h2>{{ t.week.top }}</h2>
          <div class="which" role="group">
            <button
              v-for="h in ['moves', 'taps'] as const"
              :key="h"
              type="button"
              :aria-pressed="how === h"
              @click="load(h)"
            >
              {{ h === 'moves' ? t.week.byMoves : t.week.byTaps }}
            </button>
          </div>
          <p v-if="failed" class="note">{{ t.week.failed }}</p>
          <ol v-else-if="list.length" data-testid="top">
            <li v-for="(e, i) in list" :key="i">
              <span>{{ i + 1 }}</span><b>{{ e.name }}</b
              ><em>{{ e.points }}</em>
            </li>
          </ol>
          <p v-else class="none">{{ t.week.empty }}</p>
          <p v-if="!shared" class="small">{{ t.week.own }}</p>
        </div>
      </div>
    </section>
    <BookCall />
    <ShareSheet ref="share" />
    <Teleport v-if="playing" to="body">
      <WeekGame :week="week" :moves="playing.moves" :camera="camera" @leave="leave" @done="done" />
    </Teleport>
  </div>
</template>

<style scoped>
.sky {
  background: linear-gradient(160deg, #2b2f7d, #0b0f26 75%);
}
.head {
  display: grid;
  grid-template-columns: minmax(0, 6fr) minmax(0, 5fr);
  gap: 32px;
  align-items: center;
}
.twist {
  padding-left: 18px;
  border-left: 6px solid var(--yellow);
}
.catch {
  position: relative;
  max-width: 440px;
  aspect-ratio: 1;
  justify-self: center;
  width: 100%;
}
.catch > svg:not(.player) {
  position: absolute;
  width: 13%;
  fill: var(--yellow);
  animation: float 3s ease-in-out infinite alternate;
}
.s1 {
  top: 6%;
  left: 6%;
}
.s2 {
  top: 0;
  left: 62%;
  animation-delay: -1s !important;
}
.catch .s3 {
  top: 24%;
  left: 86%;
  width: 18%;
  fill: #ffb020;
  animation-delay: -2s;
}
.s4 {
  top: 44%;
  left: 0;
  animation-delay: -0.6s !important;
}
.s5 {
  top: 58%;
  left: 90%;
  animation-delay: -1.7s !important;
}
@keyframes float {
  from {
    transform: translateY(8%) rotate(-10deg);
  }
  to {
    transform: translateY(-14%) rotate(12deg);
  }
}
.two {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: clamp(36px, 6vw, 96px);
}
.join {
  display: grid;
  gap: 10px;
  width: min(100%, 360px);
}
.table {
  display: grid;
  gap: 18px;
  align-content: start;
  max-width: 620px;
}
.which {
  display: flex;
  gap: 20px;
}
.which button {
  padding: 8px 0;
  border: 0;
  border-bottom: 4px solid transparent;
  background: none;
  color: #5d6880;
  font: 600 17px var(--body);
  cursor: pointer;
}
.which [aria-pressed='true'] {
  border-color: var(--violet);
  color: var(--midnight);
}
ol {
  display: grid;
}
li {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  gap: 10px;
  padding-block: 9px;
  border-bottom: 2px solid #dde3ee;
  font: 700 21px/1.3 var(--head);
}
li span {
  color: #5d6880;
}
em {
  font-style: normal;
}
@media (max-width: 760px) {
  .head {
    grid-template-columns: minmax(0, 1fr);
  }
  .catch {
    order: -1;
    max-width: 230px;
  }
}
</style>
