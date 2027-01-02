<script setup lang="ts">
/** How the studio runs: play, games, trouble, and when people come. */
import { computed, ref } from 'vue';
import { useAppInfo } from '../game/registry';
import { numbers, takings } from '../venue/numbers';
import { stationName } from '../venue/settings';
import type { EndReason } from '../venue/types';
import { spanOf, type Period } from './period';
import PeriodPick from './PeriodPick.vue';
import { useDays, useDesk } from './useDesk';
import { ENDS, rupees, w } from './words';

const tools = useDesk();
const { state, settings, now } = tools;
const games = useAppInfo().games;
const nameOf = (id: string): string => games.find((g) => g.id === id)?.title ?? id;
const period = ref<Period>({ kind: 'day', at: now.value });
const span = computed(() => spanOf(period.value));
const reading = useDays(tools, () => span.value);
const n = computed(() => numbers(state.value, span.value));
const sum = computed(() => takings(state.value, span.value));
const percent = (v: number | null): string => (v === null ? '–' : `${Math.round(100 * v)} %`);
const most = (values: readonly number[]): number => Math.max(1, ...values);
const hours = computed(() => {
  const all = n.value.hours.map((count, hour) => ({ hour, count }));
  const used = all.filter((h) => h.count);
  if (!used.length) return [];
  return all.slice(used[0]!.hour, used.at(-1)!.hour + 1);
});
const ends = computed(() => Object.entries(n.value.ends) as [EndReason, number][]);
</script>

<template>
  <PeriodPick v-model="period" />
  <p v-if="reading" role="status">{{ w('Reading…') }}</p>
  <section class="tiles" data-testid="numbers-tiles">
    <div class="tile">
      <span>{{ w('Paid sessions') }}</span><b data-testid="numbers-sessions">{{ n.sessions }}</b>
      <small v-if="n.demos">{{ w('and {n} demonstrations', { n: n.demos }) }}</small>
    </div>
    <div class="tile">
      <span>{{ w('Play time') }}</span><b>{{ w('{n} min', { n: n.playMinutes }) }}</b>
    </div>
    <div class="tile">
      <span>{{ w('Average session') }}</span>
      <b>{{ n.averageMinutes === null ? '–' : w('{n} min', { n: n.averageMinutes }) }}</b>
    </div>
    <div class="tile">
      <span>{{ w('Used their whole time') }}</span><b>{{ percent(n.completion) }}</b>
    </div>
    <div class="tile">
      <span>{{ w('Rounds played to the end') }}</span><b>{{ percent(n.roundsDone) }}</b>
    </div>
    <div class="tile">
      <span>{{ w('Came again') }}</span><b>{{ n.visits.withCode ? n.visits.again : '–' }}</b>
      <small>{{
        n.visits.withCode
          ? w('of {n} visits with a code', { n: n.visits.withCode })
          : w('only known with visit codes')
      }}</small>
    </div>
  </section>

  <section class="panel">
    <h2>{{ w('Games') }}</h2>
    <p v-if="!n.games.length">{{ w('Nothing was played in this time.') }}</p>
    <div v-else class="scroll-x">
      <table>
        <thead>
          <tr>
            <th scope="col">{{ w('Game') }}</th>
            <th scope="col">{{ w('Rounds') }}</th>
            <th scope="col">{{ w('Minutes') }}</th>
            <th scope="col">{{ w('Failed') }}</th>
            <th scope="col">{{ w('Pictures / s') }}</th>
            <th scope="col">{{ w('Readings / s') }}</th>
            <th scope="col">{{ w('Delay (estimate)') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="g in n.games" :key="g.game">
            <th scope="row">{{ nameOf(g.game) }}</th>
            <td>{{ g.rounds }}</td>
            <td>{{ g.minutes }}</td>
            <td>{{ g.failures }}</td>
            <td>{{ g.fps ?? '–' }}</td>
            <td>{{ g.readings ?? '–' }}</td>
            <td>{{ g.latencyMs === null ? '–' : `${g.latencyMs} ms` }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>

  <div class="two">
    <section class="panel">
      <h2>{{ w('When sessions begin') }}</h2>
      <p v-if="!hours.length">{{ w('No sessions in this time.') }}</p>
      <ul v-else class="bars">
        <li v-for="h in hours" :key="h.hour">
          <span>{{ `${h.hour % 12 || 12} ${h.hour < 12 ? 'am' : 'pm'}` }}</span>
          <i :style="{ width: `${(70 * h.count) / most(n.hours)}%` }"></i><b>{{ h.count }}</b>
        </li>
      </ul>
    </section>
    <section class="panel">
      <h2>{{ w('Takings by package') }}</h2>
      <p v-if="!sum.byPackage.length">{{ w('No money in this time.') }}</p>
      <ul v-else class="bars">
        <li v-for="p in sum.byPackage" :key="p.name">
          <span>{{ p.name }} × {{ p.sold }}</span>
          <i
            :style="{
              width: `${(Math.max(0, p.paise) * 55) / most(sum.byPackage.map((x) => x.paise))}%`,
            }"
          ></i>
          <b>{{ rupees(p.paise) }}</b>
        </li>
      </ul>
      <template v-if="sum.byStation.length > 1">
        <h2>{{ w('Takings by station') }}</h2>
        <ul class="bars">
          <li v-for="p in sum.byStation" :key="p.station">
            <span>{{ stationName(settings, p.station) }}</span>
            <i
              :style="{
                width: `${(Math.max(0, p.paise) * 55) / most(sum.byStation.map((x) => x.paise))}%`,
              }"
            ></i>
            <b>{{ rupees(p.paise) }}</b>
          </li>
        </ul>
      </template>
    </section>
    <section class="panel">
      <h2>{{ w('Trouble') }}</h2>
      <dl class="pairs">
        <div>
          <dt>{{ w('Player not seen') }}</dt>
          <dd>{{ n.interruptions.player_lost }}</dd>
        </div>
        <div>
          <dt>{{ w('Camera trouble') }}</dt>
          <dd>{{ n.interruptions.camera }}</dd>
        </div>
        <div>
          <dt>{{ w('A game failed') }}</dt>
          <dd>{{ n.interruptions.game_failed }}</dd>
        </div>
        <div>
          <dt>{{ w('The app started again') }}</dt>
          <dd>{{ n.interruptions.app_restarted }}</dd>
        </div>
      </dl>
    </section>
    <section class="panel">
      <h2>{{ w('How sessions ended') }}</h2>
      <p v-if="!ends.length">{{ w('No sessions in this time.') }}</p>
      <dl class="pairs">
        <div v-for="[why, count] in ends" :key="why">
          <dt>{{ w(ENDS[why]) }}</dt>
          <dd>{{ count }}</dd>
        </div>
      </dl>
    </section>
  </div>
</template>
