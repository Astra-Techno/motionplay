<script setup lang="ts">
/** With results in the link: the guests' page. Without: where the host makes one. */
import { computed, reactive } from 'vue';
import { gameIds, type GameId } from '../../games';
import {
  checkResults,
  longest,
  mostScores,
  packResults,
  sampleResults,
  unpackResults,
} from '../../lib/party';
import { demoPath } from '../../nav';
import EndCall from '../../parts/EndCall.vue';
import PageHero from '../../parts/PageHero.vue';
import DemoNotes from '../parts/DemoNotes.vue';
import LinkBox from '../parts/LinkBox.vue';
import PartyView from '../parts/PartyView.vue';
import { named, secret, useSite } from '../site';

const { t, ui, lang } = useSite();
const given = computed(() => (secret.value ? unpackResults(secret.value) : null));
const broken = computed(() => secret.value.length > 20 && !given.value);

const score = () => ({ name: '', points: '' as number | '' });
const form = reactive({
  title: '',
  host: '',
  date: '',
  game: 'cricket' as GameId,
  scores: [score(), score(), score()],
  thanks: '',
});
const mine = computed(() => checkResults(form));
</script>

<template>
  <div>
    <div v-if="given" class="given"><PartyView :results="given" level="h1" /></div>
    <template v-else>
      <PageHero :title="t.party.title" :lead="t.party.lead">
        <p v-if="broken" class="note" role="alert" data-testid="broken">{{ t.shared.broken }}</p>
        <a class="btn" href="#results">{{ t.party.start }}</a>
      </PageHero>
      <section id="results" class="sec on-light">
        <div class="wrap cols">
          <form class="c5 make" @submit.prevent>
            <h2 class="wide">{{ t.party.form }}</h2>
            <label class="wide"
              >{{ t.party.name
              }}<input
                v-model="form.title"
                :maxlength="longest.title"
                autocomplete="off"
                data-testid="event"
            /></label>
            <label>{{ t.party.date }}<input v-model="form.date" type="date" /></label>
            <label>
              {{ t.party.game }}
              <select v-model="form.game">
                <option v-for="g in gameIds" :key="g" :value="g">
                  {{ ui.experience[g].name }}
                </option>
              </select>
            </label>
            <fieldset class="wide">
              <legend>{{ t.party.scores }}</legend>
              <p class="note">{{ t.party.names }}</p>
              <div v-for="(s, i) in form.scores" :key="i" class="one">
                <label
                  ><span :class="{ hide: i }">{{ t.party.player }}</span
                  ><input v-model="s.name" :maxlength="longest.name" autocomplete="off"
                /></label>
                <label
                  ><span :class="{ hide: i }">{{ t.party.points }}</span
                  ><input v-model="s.points" type="number" inputmode="numeric" min="0"
                /></label>
                <button
                  type="button"
                  :aria-label="`${t.party.remove} ${i + 1}`"
                  @click="form.scores.splice(i, 1)"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
              <button
                v-if="form.scores.length < mostScores"
                class="link"
                type="button"
                @click="form.scores.push(score())"
              >
                {{ t.party.add }}
              </button>
            </fieldset>
            <label class="wide"
              >{{ t.party.thanks
              }}<textarea v-model="form.thanks" rows="3" :maxlength="longest.thanks"></textarea>
            </label>
            <label class="wide"
              >{{ t.party.host
              }}<input v-model="form.host" :maxlength="longest.host" autocomplete="off"
            /></label>
            <LinkBox
              v-if="mine"
              class="wide"
              :path="demoPath('party-page')"
              :packed="packResults(mine)"
              :label="t.shared.copy"
            />
            <p v-else class="wide">{{ t.party.need }}</p>
          </form>
          <div class="end6 look">
            <p class="small">{{ mine ? t.party.preview : t.party.sample }}</p>
            <PartyView :results="mine ?? sampleResults[lang]" />
          </div>
        </div>
      </section>
      <DemoNotes :around="t.party" />
    </template>
    <EndCall :title="named(t.party.end.title)" :lead="t.party.end.lead" solution="events" />
  </div>
</template>

<style scoped>
.given {
  padding-top: var(--bar);
  background: var(--white);
}
.make {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 22px 16px;
  align-content: start;
}
.wide {
  grid-column: 1 / -1;
}
.make h2 {
  margin-bottom: 8px;
}
fieldset {
  display: grid;
  gap: 12px;
  justify-items: start;
}
legend {
  margin-bottom: 14px;
  padding: 0;
  font: 600 21px/1.3 var(--head);
}
.one {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 112px 44px;
  gap: 10px;
  align-items: end;
  width: 100%;
}
.one button {
  height: 52px;
  padding: 11px;
  border: 0;
  background: none;
  color: var(--mute);
  cursor: pointer;
}
.one svg {
  width: 22px;
  fill: none;
  stroke: currentcolor;
  stroke-width: 2.2;
}
.look {
  display: grid;
  gap: 12px;
  align-content: start;
}
.look > :last-child {
  border: 1px solid var(--line);
}
@media (min-width: 900px) {
  .look {
    position: sticky;
    top: calc(var(--bar) + 20px);
    align-self: start;
  }
}
</style>
