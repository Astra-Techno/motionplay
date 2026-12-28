<script setup lang="ts">
/** Ages, players and hours in; an order of games out, ready to send. */
import { computed, reactive } from 'vue';
import { games, placeIds, type PlaceId } from '../../games';
import { limits, planParty } from '../../lib/planner';
import { useBook, useSite } from '../site';

const { t } = useSite();
const book = useBook();
const wish = reactive({
  place: 'party' as PlaceId,
  youngest: 6,
  oldest: 10,
  guests: 15,
  hours: 2,
  start: '16:00',
});
const within = (v: unknown, [least, most]: readonly [number, number]) =>
  Math.min(most, Math.max(least, Number(v) || least));
const plan = computed(() =>
  planParty({
    place: wish.place,
    youngest: within(wish.youngest, limits.age),
    oldest: within(wish.oldest, limits.age),
    guests: Math.round(within(wish.guests, limits.guests)),
    hours: within(wish.hours, limits.hours),
  }),
);
const clock = (minutes: number) => {
  const [h, m] = wish.start.split(':').map(Number);
  const at = ((h || 0) * 60 + (m || 0) + minutes) % 1440;
  return `${((Math.floor(at / 60) + 11) % 12) + 1}:${String(at % 60).padStart(2, '0')} ${at < 720 ? 'AM' : 'PM'}`;
};
const each = computed(() => Math.max(1, Math.floor(plan.value.each)));
const why = (i: number) =>
  i === 0
    ? t.value.plan.why.open
    : i === plan.value.parts.length - 1
      ? t.value.plan.why.close
      : t.value.plan.why.mid;
function send() {
  book({
    solution: { party: 'events', school: 'schools', 'play-zone': 'play-areas', mall: 'malls' }[
      wish.place
    ],
    message: [
      `${t.value.place[wish.place].book}, ${t.value.plan.guests}: ${Math.round(within(wish.guests, limits.guests))}`,
      `${t.value.plan.youngest}: ${wish.youngest}, ${t.value.plan.oldest}: ${wish.oldest}, ${t.value.plan.hours}: ${wish.hours}`,
      ...plan.value.parts.map((p) => `${clock(p.from)} ${t.value.game[p.game].name}`),
    ].join('\n'),
  });
}
</script>

<template>
  <div class="planner">
    <form class="ask" @submit.prevent="send">
      <label class="all">
        {{ t.book.what }}
        <select v-model="wish.place">
          <option v-for="p in placeIds" :key="p" :value="p">{{ t.place[p].name }}</option>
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
      /></label>
      <label
        >{{ t.plan.hours
        }}<select v-model.number="wish.hours" data-testid="hours">
          <option v-for="h in [1, 1.5, 2, 2.5, 3, 4, 5, 6]" :key="h" :value="h">{{ h }}</option>
        </select></label
      >
      <label class="all">{{ t.plan.start }}<input v-model="wish.start" type="time" /></label>
    </form>
    <div class="plan" data-testid="plan">
      <h3>{{ t.plan.list }}</h3>
      <ol>
        <li v-for="(p, i) in plan.parts" :key="p.game">
          <img :src="games[p.game].coverSmall" alt="" width="640" height="360" loading="lazy" />
          <div>
            <b>{{ t.game[p.game].name }}</b>
            <span>{{ why(i) }}</span>
          </div>
          <time
            >{{ clock(p.from) }}<small>{{ t.plan.minutes(p.minutes) }}</small></time
          >
        </li>
      </ol>
      <p aria-live="polite">
        <b v-if="plan.needHours === null">{{ t.plan.each(each) }}</b>
        <b v-else-if="plan.needHours <= 8">{{ t.plan.short(plan.needHours) }}</b>
        <b v-else>{{ t.plan.crowd }}</b>
        {{ t.places.one }}
      </p>
      <button class="button" type="button" data-testid="send-plan" @click="send">
        {{ t.plan.send }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.planner {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 7fr);
  gap: clamp(28px, 4vw, 72px);
}
.ask {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-content: start;
}
.all {
  grid-column: 1 / -1;
}
.plan {
  display: grid;
  gap: 18px;
  justify-items: start;
  align-content: start;
}
ol {
  display: grid;
  gap: 10px;
  width: 100%;
}
li {
  display: grid;
  grid-template-columns: clamp(88px, 16vw, 150px) minmax(0, 1fr) auto;
  gap: 12px 18px;
  align-items: center;
}
li img {
  width: 100%;
  height: auto;
  border-radius: 10px;
}
li b {
  display: block;
  font: 700 clamp(18px, 1.9vw, 23px) / 1.2 var(--head);
}
li span {
  font-size: 15px;
  line-height: 1.35;
}
time {
  font: 700 clamp(17px, 1.9vw, 22px) / 1.1 var(--head);
  text-align: right;
  white-space: nowrap;
}
small {
  display: block;
  margin-top: 4px;
  font: 500 15px/1.2 var(--body);
}
@media (max-width: 860px) {
  .planner {
    grid-template-columns: minmax(0, 1fr);
  }
  li {
    gap: 10px 12px;
  }
}
</style>
