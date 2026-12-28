<script setup lang="ts">
/** With a party in the link: the guests' page. Without: where the host makes one. */
import { computed, reactive, ref } from 'vue';
import { gameIds, type GameId } from '../../games';
import { checkParty, mostScores, packParty, sampleParty, unpackParty } from '../../lib/party';
import BookCall from '../parts/BookCall.vue';
import LinkBox from '../parts/LinkBox.vue';
import PartyView from '../parts/PartyView.vue';
import { secret, useSite } from '../site';

const { t } = useSite();
const given = computed(() => (secret.value ? unpackParty(secret.value) : null));
const broken = computed(() => secret.value.length > 20 && !given.value);

const form = reactive({
  child: '',
  age: '' as number | '',
  date: '',
  game: 'cricket' as GameId,
  scores: [
    { name: '', points: '' as number | '' },
    { name: '', points: '' as number | '' },
    { name: '', points: '' as number | '' },
  ],
  thanks: '',
});
const mine = computed(() => checkParty(form));
const look = ref<HTMLElement | null>(null);
</script>

<template>
  <div>
    <template v-if="given">
      <div class="given"><PartyView :party="given" level="h1" /></div>
      <BookCall :known="{ solution: 'events' }" />
    </template>
    <template v-else>
      <div class="wrap page-top stack">
        <h1>{{ t.party.title }}</h1>
        <p class="lead">{{ t.party.lead }}</p>
        <p v-if="broken" class="note">{{ t.party.broken }}</p>
      </div>
      <div class="wrap work">
        <form class="make" @submit.prevent="look?.scrollIntoView()">
          <label class="wide"
            >{{ t.party.child
            }}<input v-model="form.child" maxlength="20" autocomplete="off" data-testid="child"
          /></label>
          <label
            >{{ t.party.age
            }}<input v-model="form.age" type="number" inputmode="numeric" min="1" max="119"
          /></label>
          <label>{{ t.party.date }}<input v-model="form.date" type="date" /></label>
          <label class="wide">
            {{ t.party.game }}
            <select v-model="form.game">
              <option v-for="g in gameIds" :key="g" :value="g">{{ t.game[g].name }}</option>
            </select>
          </label>
          <fieldset class="wide">
            <legend>{{ t.party.scores }}</legend>
            <div v-for="(s, i) in form.scores" :key="i" class="one">
              <input
                v-model="s.name"
                maxlength="16"
                :placeholder="t.party.player"
                :aria-label="`${t.party.player} ${i + 1}`"
                autocomplete="off"
              />
              <input
                v-model="s.points"
                type="number"
                inputmode="numeric"
                min="0"
                :placeholder="t.party.points"
                :aria-label="`${t.party.points} ${i + 1}`"
              />
              <button
                type="button"
                :aria-label="`${t.party.remove} ${i + 1}`"
                @click="form.scores.splice(i, 1)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
            <button
              v-if="form.scores.length < mostScores"
              class="link"
              type="button"
              @click="form.scores.push({ name: '', points: '' })"
            >
              {{ t.party.add }}
            </button>
          </fieldset>
          <label class="wide"
            >{{ t.party.thanks
            }}<textarea v-model="form.thanks" rows="3" maxlength="160"></textarea>
          </label>
          <LinkBox
            v-if="mine"
            class="wide"
            path="/party"
            :packed="packParty(mine)"
            :label="t.party.copy"
          />
          <p class="small wide">{{ t.party.private }} {{ t.party.parent }}</p>
        </form>
        <div ref="look" class="look">
          <p v-if="!mine" class="small">{{ t.party.sample }}</p>
          <div class="frame"><PartyView :party="mine ?? sampleParty" /></div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.given {
  padding-top: 64px;
}
.work {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: clamp(28px, 4vw, 64px);
  align-items: start;
  padding-bottom: clamp(56px, 8vw, 110px);
}
.make {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.wide {
  grid-column: 1 / -1;
}
fieldset {
  display: grid;
  gap: 10px;
  justify-items: start;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  margin-bottom: 6px;
  padding: 0;
  font-weight: 600;
  font-size: 16px;
}
.one {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 100px 44px;
  gap: 8px;
  width: 100%;
}
.one button {
  padding: 11px;
  border: 0;
  background: none;
  color: var(--soft);
  cursor: pointer;
}
.one svg {
  fill: none;
  stroke: currentcolor;
  stroke-width: 2.4;
  stroke-linecap: round;
}
.look {
  display: grid;
  gap: 10px;
  position: sticky;
  top: 84px;
}
.frame {
  overflow: hidden;
  border-radius: 20px;
}
@media (max-width: 860px) {
  .work {
    grid-template-columns: minmax(0, 1fr);
  }
  .look {
    position: static;
  }
}
</style>
