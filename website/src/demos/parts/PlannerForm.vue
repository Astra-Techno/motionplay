<script setup lang="ts">
/** Kind of event, ages, players and hours in; a schedule out, ready to go with an enquiry. */
import { computed, reactive } from 'vue';
import { track } from '../../analytics/base';
import { posterOf } from '../../experiences';
import { placeIds, solutionOf, type PlaceId } from '../../games';
import { limits, planEvent } from '../../lib/planner';
import { useBook, useSite } from '../site';

const { t, ui } = useSite();
const book = useBook();
const wish = reactive({
  place: 'corporate' as PlaceId,
  youngest: 22,
  oldest: 50,
  guests: 40,
  hours: 3,
  start: '16:00',
});
const within = (v: unknown, [least, most]: readonly [number, number]) =>
  Math.round(Math.min(most, Math.max(least, Number(v) || least)));
/** What is counted with, also while a field is half typed. */
const said = computed(() => ({
  place: wish.place,
  youngest: within(wish.youngest, limits.age),
  oldest: within(wish.oldest, limits.age),
  guests: within(wish.guests, limits.guests),
  hours: wish.hours,
}));
const plan = computed(() => planEvent(said.value));
const clock = (minutes: number) => {
  const [h, m] = wish.start.split(':').map(Number);
  const at = ((h || 0) * 60 + (m || 0) + minutes) % 1440;
  return `${((Math.floor(at / 60) + 11) % 12) + 1}:${String(at % 60).padStart(2, '0')} ${at < 720 ? 'AM' : 'PM'}`;
};
const why = (i: number) =>
  t.value.plan.why[i === 0 ? 'open' : i === plan.value.parts.length - 1 ? 'close' : 'mid'];
const enough = computed(() => {
  const { each, needHours } = plan.value;
  if (needHours === null) return t.value.plan.each(Math.max(1, Math.floor(each)));
  return needHours <= 8 ? t.value.plan.short(needHours) : t.value.plan.crowd;
});
function send() {
  track('demo_complete', { demo: 'planner' });
  const { plan: p } = t.value;
  const s = said.value;
  book({
    solution: solutionOf[s.place],
    message: [
      p.message(p.place[s.place]),
      `${p.guests}: ${s.guests}. ${p.youngest}: ${s.youngest}. ${p.oldest}: ${s.oldest}.`,
      `${p.from}: ${clock(0)}. ${p.hours}: ${s.hours}.`,
      ...plan.value.parts.map(
        (x) => `${clock(x.from)} ${ui.value.experience[x.game].name}, ${p.minutes(x.minutes)}`,
      ),
    ].join('\n'),
  });
}
</script>

<template>
  <div class="cols">
    <form
      class="c4 ask"
      @submit.prevent="send"
      @input.once="track('demo_start', { demo: 'planner' })"
    >
      <label class="all">
        {{ t.plan.what }}
        <select v-model="wish.place" data-testid="place">
          <option v-for="p in placeIds" :key="p" :value="p">{{ t.plan.place[p] }}</option>
        </select>
      </label>
      <label
        >{{ t.plan.youngest
        }}<input
          v-model.number="wish.youngest"
          type="number"
          inputmode="numeric"
          :min="limits.age[0]"
          :max="limits.age[1]"
          data-testid="youngest"
          @change="wish.youngest = said.youngest"
      /></label>
      <label
        >{{ t.plan.oldest
        }}<input
          v-model.number="wish.oldest"
          type="number"
          inputmode="numeric"
          :min="limits.age[0]"
          :max="limits.age[1]"
          data-testid="oldest"
          @change="wish.oldest = said.oldest"
      /></label>
      <label
        >{{ t.plan.guests
        }}<input
          v-model.number="wish.guests"
          type="number"
          inputmode="numeric"
          :min="limits.guests[0]"
          :max="limits.guests[1]"
          data-testid="guests"
          @change="wish.guests = said.guests"
      /></label>
      <label
        >{{ t.plan.hours
        }}<select v-model.number="wish.hours" data-testid="hours">
          <option v-for="h in [1, 1.5, 2, 2.5, 3, 4, 5, 6]" :key="h" :value="h">{{ h }}</option>
        </select></label
      >
      <label class="all">{{ t.plan.from }}<input v-model="wish.start" type="time" /></label>
      <p class="all enough" aria-live="polite" data-testid="enough">{{ enough }}</p>
      <p class="all small">{{ t.plan.estimate }}</p>
    </form>
    <div class="end7 plan" data-testid="plan">
      <h2>{{ t.plan.list }}</h2>
      <ol>
        <li v-for="(p, i) in plan.parts" :key="p.game">
          <time
            >{{ clock(p.from) }}<small>{{ t.plan.minutes(p.minutes) }}</small></time
          >
          <img
            :src="posterOf(p.game).src"
            :srcset="posterOf(p.game).set"
            sizes="190px"
            alt=""
            width="640"
            height="360"
            loading="lazy"
          />
          <div>
            <h3>{{ ui.experience[p.game].name }}</h3>
            <p class="quiet">{{ t.plan.turns(p.turns) }}. {{ why(i) }}.</p>
          </div>
        </li>
      </ol>
      <button class="btn" type="button" data-testid="send-plan" @click="send">
        {{ t.plan.send }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.ask {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
  align-content: start;
}
.all {
  grid-column: 1 / -1;
}
.plan {
  display: grid;
  gap: 20px;
  justify-items: start;
  align-content: start;
}
.plan h2 {
  margin-bottom: 8px;
  font-size: clamp(27px, 2.7vw, 44px);
}
ol {
  width: 100%;
}
li {
  display: grid;
  grid-template-columns: 116px clamp(110px, 13vw, 190px) minmax(0, 1fr);
  gap: 12px clamp(14px, 2vw, 32px);
  align-items: center;
  padding-block: 18px;
  border-top: 1px solid var(--line);
}
li:last-child {
  border-bottom: 1px solid var(--line);
}
img {
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}
li p {
  margin-top: 4px;
  font-size: 16px;
}
time {
  font: 600 20px/1.2 var(--head);
  white-space: nowrap;
}
small {
  display: block;
  margin-top: 5px;
  color: var(--mute);
  font: 400 15px/1.2 var(--body);
}
.enough {
  margin-top: 14px;
  font: 600 clamp(20px, 1.6vw, 25px) / 1.35 var(--head);
}
@media (max-width: 620px) {
  li {
    grid-template-columns: 104px minmax(0, 1fr);
    align-items: start;
  }
  li div {
    grid-row: 1 / span 2;
    grid-column: 2;
  }
}
</style>
