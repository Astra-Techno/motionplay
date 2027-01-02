<script setup lang="ts">
/** The day's money: what came in and how, what still waits, and every payment to look up again. */
import { computed, ref } from 'vue';
import { METHODS, takings } from '../venue/numbers';
import { stationName } from '../venue/settings';
import type { Charge } from '../venue/types';
import DeskCharge from './DeskCharge.vue';
import { spanOf, type Period } from './period';
import PeriodPick from './PeriodPick.vue';
import { useDays, useDesk } from './useDesk';
import { dateOf, METHOD_NAMES, rupees, timeOf, w } from './words';

const tools = useDesk();
const { state, settings, now, seesMoney, access } = tools;
const period = ref<Period>({ kind: 'day', at: now.value });
const sum = computed(() => takings(state.value, spanOf(period.value)));
const waiting = computed(() =>
  [...state.value.charges.values()].filter((c) => c.state === 'waiting').reverse(),
);
const search = ref('');
const many = ref(30);
// A search looks everywhere, so it needs all there is.
const reading = useDays(tools, () =>
  search.value.trim() ? { from: 0, to: Date.now() + 86_400_000 } : spanOf(period.value),
);
const aliasOf = (c: Charge): string => state.value.sessions.get(c.sessionId)?.alias ?? '';
const found = computed(() => {
  const all = [...state.value.charges.values()].filter((c) => c.state !== 'waiting');
  const words = search.value.trim().toLowerCase();
  const span = spanOf(seesMoney.value ? period.value : { kind: 'day', at: now.value });
  // A search looks everywhere, not only in the days on the screen.
  const list = words
    ? all.filter((c) =>
        [c.receipt, c.packageName, c.reference, c.reason, aliasOf(c), dateOf(c.at)]
          .join(' ')
          .toLowerCase()
          .includes(words),
      )
    : all.filter((c) => c.at >= span.from && c.at < span.to);
  return list.sort((a, b) => b.at - a.at);
});
const open = ref<string | null>(null);
const stateOf = (c: Charge): string =>
  c.state === 'cancelled'
    ? w('not paid')
    : c.complimentary
      ? w('for nothing')
      : c.refundedPaise
        ? w('{amount} given back', { amount: rupees(c.refundedPaise) })
        : w(METHOD_NAMES[c.method ?? 'other']);
</script>

<template>
  <template v-if="seesMoney">
    <PeriodPick v-model="period" />
    <section class="tiles" data-testid="money-tiles">
      <div class="tile wide">
        <span>{{ w('Kept') }}</span>
        <b data-testid="money-net">{{ rupees(sum.netPaise) }}</b>
        <small v-if="sum.backPaise">{{
          w('{in} came in, {back} given back', {
            in: rupees(sum.inPaise),
            back: rupees(sum.backPaise),
          })
        }}</small>
      </div>
      <div v-for="m in METHODS" :key="m" class="tile">
        <span>{{ w(METHOD_NAMES[m]) }}</span>
        <b :data-testid="`money-${m}`">{{ rupees(sum.byMethod[m]) }}</b>
      </div>
      <div class="tile">
        <span>{{ w('Discounts') }}</span>
        <b>{{ rupees(sum.discountPaise) }}</b>
        <small v-if="sum.complimentary">{{ w('{n} for nothing', { n: sum.complimentary }) }}</small>
      </div>
    </section>
  </template>
  <p v-else class="panel" data-testid="money-operator">
    {{
      w(
        '{name}, here you confirm payments and find today’s receipts. The totals are for the owner.',
        { name: access.who.value?.name ?? '' },
      )
    }}
  </p>

  <section class="panel" data-testid="money-waiting">
    <h2>{{ w('Waiting for the money: {n}', { n: waiting.length }) }}</h2>
    <p v-if="!waiting.length">{{ w('Nothing is open.') }}</p>
    <ul class="rows">
      <li v-for="c in waiting" :key="c.id">
        <span class="grow">
          <b
            >{{ rupees(c.duePaise) }} ·
            {{ c.method ? w(METHOD_NAMES[c.method]) : w('not said how') }}</b
          >
          <small
            >{{ c.packageName }} · {{ dateOf(c.at) }}, {{ timeOf(c.at) }} {{ aliasOf(c) }}</small
          >
        </span>
        <span data-row>
          <button type="button" class="main" data-testid="waiting-open" @click="open = c.id">
            {{ w('Look') }}
          </button>
        </span>
      </li>
    </ul>
  </section>

  <section class="panel" data-testid="money-history">
    <h2>{{ w('Payments') }}</h2>
    <div data-row>
      <input
        v-model="search"
        type="search"
        autocomplete="off"
        :aria-label="w('Search')"
        :placeholder="w('Receipt number, name, package or reference')"
        data-testid="money-search"
      />
    </div>
    <p v-if="reading" role="status">{{ w('Reading…') }}</p>
    <p v-else-if="!found.length">
      {{ search ? w('Nothing found.') : w('No payments in this time.') }}
    </p>
    <ul class="rows">
      <li v-for="c in found.slice(0, many)" :key="c.id" data-testid="money-row">
        <span class="grow">
          <b>{{ rupees(c.duePaise) }} · {{ c.packageName }}</b>
          <small>
            {{ c.receipt ?? '' }} {{ dateOf(c.at) }}, {{ timeOf(c.at) }} {{ aliasOf(c) }} ·
            {{ stateOf(c) }}
            <template v-if="c.station !== settings.stationId"
              >· {{ stationName(settings, c.station) }}</template
            >
          </small>
        </span>
        <span data-row>
          <button type="button" data-testid="money-open" @click="open = c.id">
            {{ w('Open') }}
          </button>
        </span>
      </li>
    </ul>
    <div v-if="found.length > many" data-row>
      <button type="button" @click="many += 50">
        {{ w('Show more ({n})', { n: found.length - many }) }}
      </button>
    </div>
  </section>
  <DeskCharge v-if="open" :id="open" :key="open" @close="open = null" />
</template>
