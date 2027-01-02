<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import {
  CameraHelp,
  exhibition,
  inWords,
  useCameraHelp,
  useQrDataUrl,
  useRemoteRows,
  vFitScreen,
} from '@mp/game-kit';
/** In a full hall a real bat can hit somebody: empty hands, unless the organiser allows it. */
const batOk = !exhibition.on || exhibition.allowBat;
import { actions, hud, type BallRow } from './hud';
import { listOf, matches, play, rivals, ways } from './play';
import { fill, say, words } from './words';
import { bestOf, chase, ordinal, shownOnBoard } from './board';
import { settings, type HandChoice } from './settings';
import { onBar, viewFromMs, viewToMs } from './explain';
import { kmh } from './flight';
import { voiceSettings } from '@mp/game-kit';
import { motiSays, shouts } from './moti';
import { ballsInTest, contactMs, flightMs, perfectMs, type Pace } from './over';

const props = defineProps<{
  phase: string;
  source: string;
  hint?: string;
  progress?: number;
  /** How many people the camera sees. */
  people?: number;
}>();
const emit = defineEmits<{ start: [] }>();

const body = computed(() => props.source === 'webcam' || props.source === 'phone');
const between = computed(() => props.phase === 'ready' || props.phase === 'finished');
/** Nobody around: the batter shows the game by himself, under a line that calls people in. */
const show = computed(() => between.value && hud.show);
const over = computed(() => props.phase === 'finished' && hud.results && !hud.show);
const title = computed(() => between.value && !show.value && !over.value);
const playing = computed(() => props.phase === 'playing');
/** With the keyboard the kit shows its own pause card. */
const waiting = computed(() => body.value && props.phase === 'paused');

const verdicts = { perfect: 'PERFECT!', early: 'EARLY', late: 'LATE', missed: 'MISSED' } as const;
/** One circle a ball: the runs it made, the next ball in white. */
const circles = computed(() =>
  Array.from({ length: ballsInTest }, (_, i) => {
    const runs = hud.rows[i]?.result.runs;
    if (runs === undefined)
      return { text: '', look: i === hud.rows.length && !card.value ? 'next' : '' };
    const look = runs === 6 ? 'six' : runs === 4 ? 'four' : runs ? 'some' : 'none';
    return {
      text: String(runs),
      look: i === hud.rows.length - 1 && card.value ? look + ' just' : look,
    };
  }),
);
const left = computed(() => {
  if (hud.way === 'practice')
    return fill(inWords(words.balls), { n: hud.ball - (card.value ? 0 : 1) });
  const n = ballsInTest - hud.rows.length;
  return say(n === 0 ? 'Last ball done' : n === 1 ? '1 ball left' : '{n} balls left', { n });
});
/** The ball just decided, until the bowler runs in again. */
const card = computed<BallRow | null>(() =>
  playing.value && (hud.phase === 'shot' || hud.phase === 'past')
    ? (hud.rows.at(-1) ?? null)
    : null,
);
const moti = computed(() => {
  const key = card.value && motiSays(card.value.result.runs, card.value.said.why);
  return key ? shouts[key][voiceSettings.language] : null;
});
/** The camera's own sign: is the player being followed, hands and all? */
const sign = computed(() => {
  if (hud.hands === 'ok')
    return { ok: true, text: say(hud.bat === 'seen' ? 'Following your bat' : 'Motion locked') };
  return {
    ok: false,
    text: say(hud.hands === 'apart' ? 'Both hands together' : 'I cannot see your hands'),
  };
});
/** The speed of the hands, as a share of a full swing. */
const power = computed(() =>
  Math.round(100 * Math.min(1, Math.max(0, card.value?.result.power ?? 0))),
);
const coming = computed(() => playing.value && (hud.phase === 'runup' || hud.phase === 'flight'));
/** One huge word for a four or a six: it is read from the back of the hall. */
const moment = computed(() => {
  const runs = card.value?.result.runs ?? 0;
  return runs >= 4 ? { six: runs === 6, text: say(runs === 6 ? 'SIX!' : 'FOUR!') } : null;
});

// ---- Today's scores.
/** The list of the round that was just played, or of the ball that is chosen now. */
const list = computed(
  () => (over.value && hud.placed?.entry.list) || listOf(settings.pace, play.follows, play.assist),
);
const listed = computed(() => bestOf(hud.board, list.value));
const top = computed(() => listed.value[0]?.runs ?? null);
const best = computed(() => listed.value.slice(0, shownOnBoard));
const listName = computed(() => {
  const [ball, help] = list.value.split('+');
  const name = ball === 'follows' ? inWords(words.follows) : paceBall(ball as Pace);
  return help ? `${name}, ${inWords(words.help).toLowerCase()}` : name;
});
/** The match that is on, or comes next. */
const cupLine = computed(() => {
  const { cup } = play;
  if (!cup || cup.state !== 'on') return '';
  return fill(inWords(words.match), {
    n: cup.match + 1,
    all: matches,
    team: inWords(rivals[cup.match]!),
    runs: cup.totals[cup.match]!,
  });
});
/** How a chase or a match ended. */
const outcome = computed(() => {
  if (hud.target === null) return '';
  const short = hud.target - hud.runs + 1;
  if (hud.way === 'chase' || !play.cup)
    return hud.won ? inWords(words.won) : fill(inWords(words.lost), { n: short });
  const { state, match } = play.cup;
  if (state === 'won') return inWords(words.cupWon);
  return fill(inWords(state === 'out' ? words.cupOut : words.through), { n: match + 1 });
});
const nextWay = () => (play.way = ways[(ways.indexOf(play.way) + 1) % ways.length]!);
const goal = computed(() => {
  if (hud.way === 'practice') return inWords(words.noScore);
  if (hud.target === null) return chase(top.value, hud.runs, ballsInTest - hud.rows.length);
  const need = hud.target + 1 - hud.runs;
  return need > 0 ? fill(inWords(words.need), { n: need }) : inWords(words.won);
});
const placing = computed(() => {
  const p = hud.placed;
  if (outcome.value) return outcome.value;
  if (!p) return '';
  if (p.top) return say('New top score today!');
  return p.rank ? `${ordinal(p.rank)} today` : '';
});
/** What the six balls held, for the results. */
const sums = computed(() => {
  const count = (runs: number) => hud.rows.filter((b) => b.result.runs === runs).length;
  const best = Math.max(0, ...hud.rows.map((b) => (b.result.runs ? b.result.power : 0)));
  return [
    { n: count(6), what: say(count(6) === 1 ? 'six' : 'sixes') },
    { n: count(4), what: say(count(4) === 1 ? 'four' : 'fours') },
    { n: `${Math.round(100 * Math.min(1, best))}%`, what: say('best power') },
  ];
});
/** The details of every swing and the QR code: for tuning the game, not for visitors. */
const details = ref(false);
watch(over, () => (details.value = false));

const runsOf = (n: number) => say(n === 1 ? '1 run' : '{n} runs', { n });

/** The hint, but only once it has stayed: one lost reading must not change the words. */
const hint = ref(props.hint);
let changing: ReturnType<typeof setTimeout> | undefined;
watch(
  () => props.hint,
  (now) => {
    clearTimeout(changing);
    if (now !== hint.value) changing = setTimeout(() => (hint.value = now), 500);
  },
);
onBeforeUnmount(() => clearTimeout(changing));
const find = computed(() => {
  switch (hint.value) {
    case 'stand_still':
      return say('Hold still');
    case 'step_back':
      return say('Step back so I see your hips');
    case 'come_closer':
      return say('Come a little closer');
    case 'ok':
      return '';
    default:
      return say('Step into the picture');
  }
});
/** One line under the raised hand: what helps most right now. Nothing here has to be done. */
const help = useCameraHelp();
const tell = computed(() => {
  if (help.value.reason) return ''; // that first
  if ((props.people ?? 0) > 1)
    return say('Only the batter in the picture, please. Everybody else: one step back.');
  if (hud.bat === 'seen')
    return say(
      'I see your bat. Light bats only: hold on tight, and keep 2 metres clear around you.',
    );
  if (hud.bat === 'room')
    return say('Playing with a bat? Step out of the picture for 3 seconds, so that I can find it.');
  return say('Then stand sideways to the TV and swing as the white ring closes on the ball.');
});

/** A raised hand starts the test, and nothing has to come before it. */
const next = computed(() => find.value || say('Hold one hand up high to start'));
/** While the bowler gets ready for the first ball: how to stand, then what the camera made of it. */
const stance = computed(() => {
  const early =
    props.phase === 'countdown' || (playing.value && ['wait', 'runup'].includes(hud.phase));
  if (!body.value || !early || hud.ball > 1 || card.value) return null;
  if (hud.sideKnown && hud.hands === 'ok')
    return { ok: true, text: say(`Batting ${hud.side}-handed`) };
  return {
    ok: false,
    text: say(`Stand sideways, both hands ${hud.bat === 'seen' ? 'on the bat' : 'together'}`),
  };
});

const handNames: Readonly<Record<HandChoice, string>> = {
  auto: 'Auto',
  right: 'Right-handed',
  left: 'Left-handed',
};
const paceNames: Readonly<Record<Pace, string>> = { slow: 'Slow', medium: 'Medium', fast: 'Fast' };
const paceBall = (pace: Pace) => say('{pace} ball', { pace: say(paceNames[pace]) });
function step<T extends string>(names: Readonly<Record<T, string>>, now: T): T {
  const all = Object.keys(names) as T[];
  return all[(all.indexOf(now) + 1) % all.length]!;
}
const nextHand = () => (settings.hand = step(handNames, settings.hand));
/** Slow, medium, fast, and then the ball that follows the player. */
const nextPace = () => {
  if (settings.pace === 'fast' && !play.follows) play.follows = true;
  else {
    play.follows = false;
    settings.pace = step(paceNames, settings.pace);
  }
};
const ballName = computed(() =>
  play.follows ? inWords(words.follows) : say(paceNames[settings.pace]),
);

const qr = useQrDataUrl(() => (over.value && details.value && hud.record ? hud.record : null), 360);
/** The perfect stretch of the timing bar, in percent. */
const good = 100 * (onBar(perfectMs) - onBar(-perfectMs));
/** Where in the small charts the ball should be hit. */
const ballAt = -viewFromMs / (viewToMs - viewFromMs);
const touch = 100 * (onBar(contactMs) - onBar(-contactMs));

/** Practice has no end of its own: its button has the remote. */
const practising = computed(() => playing.value && hud.way === 'practice');
const root = ref<HTMLElement | null>(null);
const { focusPrimary } = useRemoteRows(root, {
  active: () => title.value || over.value || (practising.value && body.value),
  enterPresses: () => body.value,
});
watch([title, over, practising], (now) => now.some(Boolean) && body.value && focusPrimary(), {
  immediate: true,
});
</script>

<template>
  <div
    ref="root"
    class="cr"
    :class="{ menu: title, results: over && details, scored: over && !details, calling: show }"
    data-testid="cricket-hud"
  >
    <div v-if="title" v-fit-screen class="fit-box">
      <section class="card" data-testid="cricket-title">
        <h1>SIX BALL <span>CHALLENGE</span></h1>
        <p class="line-up">
          {{
            say(
              batOk
                ? 'A light bat, a stick or empty hands. Just swing.'
                : 'No bat needed. Just swing.',
            )
          }}
        </p>
        <template v-if="body">
          <p class="next" data-testid="cricket-next">{{ next }}</p>
          <CameraHelp class="tell" />
          <p v-if="tell" class="tell" data-testid="cricket-tell">{{ tell }}</p>
        </template>
        <p v-else class="next">{{ say('Press F as the ring closes on the ball') }}</p>
        <p v-if="play.way === 'cup' && cupLine" class="beat">{{ cupLine }}</p>
        <p v-else-if="top && play.way === 'six'" class="beat">
          {{ say('Top score today') }} <strong>{{ top }}</strong>
        </p>
        <div class="chips" data-row>
          <button type="button" class="chip" data-testid="cricket-hand" @click="nextHand">
            <small>{{ say('Batting') }}</small>{{ say(handNames[settings.hand]) }}
          </button>
          <button type="button" class="chip" data-testid="cricket-pace" @click="nextPace">
            <small>{{ say('Ball') }}</small>{{ ballName }}
          </button>
          <button type="button" class="chip" data-testid="cricket-way" @click="nextWay">
            <small>{{ inWords(words.game) }}</small>{{ inWords(words[play.way]) }}
          </button>
          <button
            type="button"
            class="chip"
            data-testid="cricket-help"
            @click="play.assist = !play.assist"
          >
            <small>{{ inWords(words.help) }}</small>{{
              inWords(play.assist ? words.on : words.off)
            }}
          </button>
        </div>
        <div class="chips" data-row>
          <button
            type="button"
            class="chip go"
            data-primary
            data-testid="cricket-start"
            @click="emit('start')"
          >
            {{
              say('Start · {way}', {
                way: play.way === 'six' ? say('6 balls') : inWords(words[play.way]),
              })
            }}
          </button>
        </div>
      </section>
    </div>

    <!-- Nobody plays: the game shows itself. -->
    <div v-if="show" class="call" data-testid="cricket-show">
      <h1>
        {{ say('NO CONTROLLER.') }} <span>{{ say('JUST SWING.') }}</span>
      </h1>
      <p>
        {{
          say(
            !body
              ? 'Press any key to play'
              : batOk
                ? 'Six balls, with a light bat, a stick or empty hands'
                : 'Six balls. Hold your hands together and swing.',
          )
        }}
      </p>
    </div>
    <ol v-if="show && best.length" class="top-list float" data-testid="cricket-top">
      <li class="head">{{ say('Top scores today · {list}', { list: listName }) }}</li>
      <li v-for="(e, i) in best" :key="e.n">
        <span class="place">{{ i + 1 }}</span><span class="who">{{
          say('Player {n}', { n: e.n })
        }}</span
        ><strong>{{ e.runs }}</strong>
      </li>
    </ol>

    <template v-if="playing || phase === 'countdown'">
      <div class="score" data-testid="cricket-score">
        <div class="line">
          <p>
            <strong>{{ hud.runs }}</strong> {{ say(hud.runs === 1 ? 'run' : 'runs') }}
          </p>
          <span class="left">{{ left }}</span>
        </div>
        <ol class="dots" :aria-label="left">
          <li v-for="(c, i) in circles" :key="i" :class="c.look">{{ c.text }}</li>
        </ol>
        <p v-if="goal" class="goal" data-testid="cricket-goal">{{ goal }}</p>
      </div>
      <p
        v-if="playing && body && !card"
        class="sign"
        :class="{ ok: sign.ok }"
        data-testid="cricket-sign"
      >
        <i aria-hidden="true"></i>{{ sign.text }}
      </p>
      <div v-if="coming && hud.way !== 'practice'" class="pace-card" data-testid="cricket-speed">
        <span>{{ paceBall(hud.pace) }}</span>
        <p>
          <strong>{{ kmh(flightMs[hud.pace]) }}</strong> {{ say('km/h') }}
        </p>
      </div>
      <div v-if="playing && hud.way === 'practice'" class="stop" data-row>
        <button
          type="button"
          class="chip"
          data-primary
          data-testid="cricket-stop"
          @click="actions.stop()"
        >
          {{ inWords(words.stop) }}
        </button>
      </div>
      <p v-if="stance" class="stance" :class="{ ok: stance.ok }" data-testid="cricket-stance">
        {{ stance.text }}
      </p>
      <p v-if="playing && hud.ball === 1 && !card" class="tip">
        {{ say(`${body ? 'Swing' : 'Press F'} as the white ring closes on the green one`) }}
      </p>
    </template>

    <template v-if="card">
      <div
        class="verdict"
        :class="[card.result.verdict, { big: moment, six: moment?.six }]"
        data-testid="cricket-verdict"
      >
        <span v-if="moment" class="moment">{{ moment.text }}</span>
        <b>{{ say(verdicts[card.result.verdict]) }}</b>
        <strong v-if="card.result.runs">{{ runsOf(card.result.runs) }}</strong>
        <p v-if="card.result.verdict !== 'perfect'">{{ card.said.text }}</p>
        <p v-if="card.said.tip" class="advice">{{ card.said.tip }}</p>
        <template v-if="card.result.off !== null">
          <div class="bar big" aria-hidden="true">
            <i class="touch" :style="{ width: touch + '%' }"></i>
            <i class="good" :style="{ width: good + '%' }"></i>
            <i class="mark" :style="{ left: onBar(card.result.off) * 100 + '%' }"></i>
          </div>
          <div class="ends" aria-hidden="true">
            <span>{{ say('Early') }}</span
            ><span>{{ say('Late') }}</span>
          </div>
        </template>
        <div v-if="card.result.runs" class="power">
          <span>{{ say('Power') }}</span>
          <span class="full"><i :style="{ width: power + '%' }"></i></span>
          <span>{{ power }}%</span>
        </div>
      </div>
      <p v-if="moti" class="moti" :lang="voiceSettings.language" data-testid="cricket-moti">
        <b>{{ moti.shout }}</b>{{ moti.rest }}
      </p>
    </template>

    <section v-if="waiting" class="waiting" data-testid="cricket-paused">
      <b>{{ say('Paused') }}</b>
      <p>{{ find || say('Get ready') }}</p>
      <CameraHelp class="tell" />
      <small>{{ say('It goes on by itself. The same ball is bowled again.') }}</small>
    </section>

    <div v-if="over" v-fit-screen class="fit-box">
      <section v-if="!details" class="score-card" data-testid="cricket-results">
        <div class="score-row">
          <div class="mine">
            <p class="player">
              {{
                hud.way === 'six'
                  ? say('Player {n}', { n: hud.placed?.entry.n ?? hud.board.next })
                  : inWords(words[hud.way])
              }}
            </p>
            <h1>
              {{ hud.runs }} <span>{{ say(hud.runs === 1 ? 'RUN' : 'RUNS') }}</span>
            </h1>
            <p v-if="placing" class="placing" :class="{ first: hud.placed?.top || hud.won }">
              {{ placing }}
            </p>
            <ol class="dots wide">
              <li v-for="(c, i) in circles" :key="i" :class="c.look">{{ c.text }}</li>
            </ol>
            <ul class="sums">
              <li v-for="s in sums" :key="s.what">
                <strong>{{ s.n }}</strong>{{ s.what }}
              </li>
            </ul>
          </div>
          <ol v-if="best.length && hud.way === 'six'" class="top-list" data-testid="cricket-top">
            <li class="head">{{ say('Top scores today · {list}', { list: listName }) }}</li>
            <li v-for="(e, i) in best" :key="e.n" :class="{ me: e.n === hud.placed?.entry.n }">
              <span class="place">{{ i + 1 }}</span><span class="who">{{
                say('Player {n}', { n: e.n })
              }}</span
              ><strong>{{ e.runs }}</strong>
            </li>
          </ol>
        </div>
        <p v-if="body" class="again">{{ say('Next player: hold one hand up high') }}</p>
        <div class="chips" data-row>
          <button
            type="button"
            class="chip go"
            data-primary
            data-testid="cricket-again"
            @click="emit('start')"
          >
            {{
              hud.way === 'cup' && play.cup?.state === 'on'
                ? inWords(words.nextMatch)
                : say('Bat again')
            }}
          </button>
          <button type="button" class="chip" @click="nextHand">
            <small>{{ say('Batting') }}</small>{{ say(handNames[settings.hand]) }}
          </button>
          <button type="button" class="chip" @click="nextPace">
            <small>{{ say('Ball') }}</small>{{ ballName }}
          </button>
          <button
            type="button"
            class="chip"
            data-testid="cricket-open-details"
            @click="details = true"
          >
            {{ say('Swing details') }}
          </button>
        </div>
      </section>
      <section v-if="details" class="report" data-testid="cricket-details">
        <header>
          <h1>{{ runsOf(hud.runs).toUpperCase() }}</h1>
          <p>{{ hud.advice }}</p>
        </header>
        <div class="both">
          <ol class="balls">
            <li v-for="b in hud.rows" :key="b.result.n" :class="b.result.verdict">
              <span class="n">{{ b.result.n }}</span>
              <strong>{{ verdicts[b.result.verdict].replace('!', '') }}</strong>
              <span class="why">{{ b.said.text }}</span>
              <span class="bar" aria-hidden="true">
                <i class="touch" :style="{ width: touch + '%' }"></i>
                <i class="good" :style="{ width: good + '%' }"></i>
                <i
                  v-if="b.result.off !== null"
                  class="mark"
                  :style="{ left: onBar(b.result.off) * 100 + '%' }"
                ></i>
              </span>
              <span class="speed">
                <svg v-if="b.trace" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
                  <rect
                    v-for="([from, to], i) in b.trace.gaps"
                    :key="i"
                    :x="from"
                    y="0"
                    :width="Math.max(0.01, to - from)"
                    height="1"
                  />
                  <line :x1="ballAt" y1="0" :x2="ballAt" y2="1" />
                  <path v-if="b.trace.line" :d="b.trace.line" /></svg
              ></span>
              <span class="runs">{{ b.result.runs }}</span>
            </li>
          </ol>
          <aside>
            <img v-if="qr" :src="qr" alt="The details of this test as a QR code" />
            <p>Scan to get the details of this test as text.</p>
            <p v-if="body" class="key">
              The small charts show how fast your hands moved. Green is when to hit, red is when I
              could not see them.
            </p>
          </aside>
        </div>
        <div class="chips" data-row>
          <button type="button" class="chip" data-testid="cricket-close" @click="details = false">
            Back to the score
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<style>
/* The kit's own timer and score are replaced by this HUD. */
[data-game='cricket'] .round-time {
  display: none;
}
[data-game='cricket'] .hud-toggle {
  color: #fff;
  border-color: #7c8aa3;
  background: #16243a;
  box-shadow: none;
}
/* The kit's camera box and hint line wait a moment, so that a few lost readings do not make them
   jump in and out; without a picture (a phone sends only points) there is no box at all. */
[data-game='cricket'] .camera-sink.setup-preview:empty {
  display: none;
}
[data-game='cricket'] .camera-sink.setup-preview,
[data-game='cricket'] .banner[data-testid='body-hint'] {
  animation: cricket-wait 0.2s 1.2s both;
}
@keyframes cricket-wait {
  from {
    opacity: 0;
  }
}
</style>

<style scoped>
/* Anek Tamil (fonts/OFL-AnekTamil.txt): one family for English and Tamil, packed in the app. */
@font-face {
  font-family: 'CR Display';
  src: url('./fonts/AnekTamil-ExpandedExtraBold-latin.woff2') format('woff2');
  font-display: swap;
}
@font-face {
  font-family: 'CR Text';
  src: url('./fonts/AnekTamil-Bold-latin.woff2') format('woff2');
  font-display: swap;
}
@font-face {
  font-family: 'CR Tamil';
  src: url('./fonts/AnekTamil-Bold-tamil.woff2') format('woff2');
  font-display: swap;
}
/* The number on the shirts is painted with Wall Volley's font (its player.ts). */
@font-face {
  font-family: 'WV Lilita';
  src: url('../wall-volley/art/fonts/LilitaOne-Regular.ttf') format('truetype');
  font-display: swap;
}
.cr {
  --u: min(1vw, 1.78vh);
  --display: 'CR Display', 'MP Display Tamil', 'Arial Black', sans-serif;
  --green: #00e676;
  --gold: #ffd600;
  --grey: #bbc7df;
  --perfect: #00e676;
  --early: #5cc8ff;
  --late: #ff9a3c;
  --missed: #ff6b61;
  --ink: #00210b;
  --panel: rgba(22, 36, 58, 0.95);
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  overflow: hidden;
  color: #fff;
  font-family: 'CR Text', 'CR Tamil', 'Noto Sans Tamil', system-ui, sans-serif;
  /* The packed letters are bold already: no second, smeared bold on top. */
  font-weight: 400;
  font-synthesis: none;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
}
.cr b,
.cr strong {
  font-weight: 400;
}
.cr.menu {
  background: linear-gradient(
    90deg,
    rgba(10, 22, 40, 0.96) 0%,
    rgba(10, 22, 40, 0.86) 42%,
    rgba(10, 22, 40, 0) 66%
  );
}
.cr.results {
  background: #0a1628;
}
.cr.scored {
  background: linear-gradient(
    90deg,
    rgba(8, 18, 36, 0.95) 0%,
    rgba(8, 18, 36, 0.88) 60%,
    rgba(8, 18, 36, 0.7) 100%
  );
}
.fit-box {
  position: absolute;
  inset: 0;
}
p,
h1,
ol,
ul {
  margin: 0;
}
ol,
ul {
  list-style: none;
  padding: 0;
}
h1 {
  font-family: var(--display);
  font-size: calc(5.8 * var(--u));
  line-height: 0.95;
  color: #fff;
}
h1 span {
  color: var(--green);
}
.card {
  position: absolute;
  left: 5%;
  top: 50%;
  translate: 0 -50%;
  width: min(90%, calc(56 * var(--u)));
  display: flex;
  flex-direction: column;
  gap: calc(1.9 * var(--u));
  pointer-events: auto;
}
.how {
  counter-reset: how;
  display: grid;
  gap: calc(0.8 * var(--u));
  font-size: calc(2.5 * var(--u));
}
.how li {
  counter-increment: how;
  display: flex;
  gap: calc(1.2 * var(--u));
}
.how li::before {
  content: counter(how);
  color: var(--gold);
  font-family: var(--display);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: calc(1 * var(--u));
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: calc(0.8 * var(--u));
  min-height: 40px;
  padding: calc(0.7 * var(--u)) calc(1.4 * var(--u));
  border-radius: 999px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
  font: inherit;
  font-size: calc(2 * var(--u));
  cursor: pointer;
  pointer-events: auto;
}
.chip small {
  font-size: max(0.8em, var(--tiny));
  color: #bbc7df;
}
.chip.go {
  background: var(--perfect);
  border-color: var(--perfect);
  color: var(--ink);
}
.chip:focus-visible {
  outline: 4px solid #fff;
  outline-offset: 3px;
}
.or {
  font-size: calc(2 * var(--u));
}
/* ---- During the six balls: score top left, the camera top right, the ball's speed below ---- */
.score,
.pace-card,
.verdict,
.moti,
.sign {
  position: absolute;
  box-sizing: border-box;
  margin: 0;
  background: var(--panel);
  border: 1px solid #253144;
  border-radius: calc(1.875 * var(--u));
}
.score {
  left: calc(3.75 * var(--u));
  top: calc(2.8 * var(--u));
  width: calc(31 * var(--u));
  padding: calc(1.1 * var(--u)) calc(1.875 * var(--u)) calc(1.55 * var(--u));
}
.line {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.score p {
  font-size: calc(2.65 * var(--u));
  line-height: 1;
  white-space: nowrap;
}
.score strong {
  font-family: var(--display);
  font-variant-numeric: normal;
  font-size: calc(6.55 * var(--u));
  line-height: 1;
}
.score .left {
  font-size: calc(2.35 * var(--u));
  line-height: 1.1;
  color: var(--green);
  white-space: nowrap;
}
.dots {
  display: flex;
  justify-content: space-between;
  margin-top: calc(0.8 * var(--u));
}
.dots li {
  width: calc(3.75 * var(--u));
  height: calc(3.75 * var(--u));
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: calc(0.24 * var(--u)) solid #7c8aa3;
  background: #060e1a;
  font-size: calc(2.35 * var(--u));
  line-height: 1;
}
.dots .next {
  border: calc(0.4 * var(--u)) solid #fff;
}
.dots .six {
  background: var(--gold);
  border-color: var(--gold);
  color: #221b00;
}
.dots .four {
  background: var(--green);
  border-color: var(--green);
  color: var(--ink);
}
.dots .some {
  background: var(--grey);
  border-color: var(--grey);
  color: #101c2e;
}
.dots .none {
  border-color: var(--missed);
  color: var(--missed);
}
.dots .just {
  border: calc(0.4 * var(--u)) solid #fff;
}
.sign {
  right: calc(3.75 * var(--u));
  top: calc(2.8 * var(--u));
  display: flex;
  align-items: center;
  gap: calc(0.95 * var(--u));
  padding: calc(0.8 * var(--u)) calc(1.8 * var(--u));
  border-radius: 999px;
  background: #8c1d18;
  font-size: calc(2.2 * var(--u));
  line-height: 1.2;
  white-space: nowrap;
}
.sign i {
  flex: none;
  width: calc(1.55 * var(--u));
  height: calc(1.55 * var(--u));
  border-radius: 50%;
  background: #fff;
}
.sign.ok {
  background: var(--panel);
}
.sign.ok i {
  background: var(--green);
}
/* Beside the kit's own menu button, never under it. */
.stop {
  position: absolute;
  right: max(3.75 * var(--u), var(--menu-room));
  bottom: calc(2.2 * var(--u));
}
.stop .chip {
  background: #16243af2;
}
.pace-card {
  right: max(3.75 * var(--u), var(--menu-room));
  bottom: calc(2.8 * var(--u));
  padding: calc(1.1 * var(--u)) calc(1.875 * var(--u));
  font-size: calc(2.2 * var(--u));
  line-height: 1.1;
}
.pace-card span {
  color: var(--grey);
}
.pace-card p {
  margin-top: calc(0.3 * var(--u));
  font-size: calc(2.35 * var(--u));
  line-height: 1;
}
.pace-card strong {
  font-family: var(--display);
  font-size: calc(4.05 * var(--u));
}
.stance {
  position: absolute;
  right: calc(3.75 * var(--u));
  /* Under the camera's sign; the lower edge belongs to the subtitles. */
  top: calc(9.4 * var(--u));
  max-width: calc(34 * var(--u));
  box-sizing: border-box;
  padding: calc(1.1 * var(--u)) calc(2 * var(--u));
  border-radius: calc(1.875 * var(--u));
  background: var(--gold);
  color: #221b00;
  font-size: calc(3.1 * var(--u));
  line-height: 1.15;
  text-align: right;
}
.stance.ok {
  background: var(--panel);
  color: #9dffb0;
}
.tip {
  position: absolute;
  left: calc(3.75 * var(--u));
  bottom: 14.5vh;
  box-sizing: border-box;
  width: calc(31 * var(--u));
  padding: calc(1 * var(--u)) calc(1.6 * var(--u));
  background: var(--panel);
  border-radius: calc(1.4 * var(--u));
  font-size: calc(2.35 * var(--u));
}
.verdict {
  --tone: var(--missed);
  right: calc(3.75 * var(--u));
  top: calc(2.8 * var(--u));
  width: calc(37.8 * var(--u));
  display: flex;
  flex-direction: column;
  gap: calc(0.8 * var(--u));
  padding: calc(1.4 * var(--u)) calc(2.2 * var(--u)) calc(1.7 * var(--u));
  font-size: calc(2.2 * var(--u));
  line-height: 1.1;
  text-align: center;
}
.perfect {
  --tone: var(--perfect);
}
.early {
  --tone: var(--early);
}
.late {
  --tone: var(--late);
}
.missed {
  --tone: var(--missed);
}
.verdict b {
  font-family: var(--display);
  font-size: calc(6.25 * var(--u));
  line-height: 1;
  color: var(--tone);
  white-space: nowrap;
}
.verdict strong {
  font-family: var(--display);
  font-size: calc(3.75 * var(--u));
  line-height: 1;
  color: var(--gold);
}
.verdict .advice {
  color: var(--gold);
}
.ends,
.power {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: calc(1.25 * var(--u));
}
.power .full {
  flex: 1;
  height: calc(1.4 * var(--u));
  border-radius: 99px;
  background: #3b4a63;
}
.power i {
  display: block;
  height: 100%;
  border-radius: 99px;
  background: var(--gold);
}
.moti {
  right: max(3.75 * var(--u), var(--menu-room));
  bottom: calc(2.8 * var(--u));
  width: calc(37.8 * var(--u));
  padding: calc(1.1 * var(--u)) calc(1.875 * var(--u));
  font-size: calc(2.2 * var(--u));
  line-height: 1.3;
  text-align: center;
}
.moti b {
  display: block;
  font-size: calc(2.8 * var(--u));
  color: var(--gold);
}
/* ---- Timing: early on the left, late on the right ---- */
.bar {
  position: relative;
  display: block;
  height: calc(1.4 * var(--u));
  border-radius: 99px;
  background: #3b4a63;
}
.bar.big {
  height: calc(2 * var(--u));
  margin-top: calc(1.2 * var(--u));
}
.bar i {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  translate: -50% 0;
}
.bar .touch {
  background: #7c8aa3;
}
.bar .good {
  background: var(--green);
}
.bar .mark {
  width: calc(0.8 * var(--u));
  top: calc(-0.6 * var(--u));
  bottom: calc(-0.6 * var(--u));
  border-radius: 99px;
  background: #fff;
  outline: calc(0.24 * var(--u)) solid #060e1a;
}
.bar.big .mark {
  top: calc(-0.8 * var(--u));
  bottom: calc(-0.8 * var(--u));
}
.waiting {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: calc(1.4 * var(--u));
  text-align: center;
  background: rgba(10, 22, 40, 0.82);
}
.waiting b {
  font-family: var(--display);
  font-size: calc(8 * var(--u));
}
.waiting p {
  font-size: calc(4.2 * var(--u));
  color: var(--gold);
}
.waiting small {
  font-size: calc(2.2 * var(--u));
}
/* ---- The start screen: one instruction at a time ---- */
.line-up {
  font-size: calc(2.4 * var(--u));
  color: var(--grey);
}
.next {
  padding: calc(1.3 * var(--u)) calc(1.8 * var(--u));
  border-radius: calc(1.6 * var(--u));
  background: var(--gold);
  color: #221b00;
  font-size: calc(3.3 * var(--u));
  line-height: 1.15;
}
.tell,
.beat {
  font-size: calc(2.1 * var(--u));
}
.beat strong {
  color: var(--gold);
  font-family: var(--display);
  font-size: calc(3 * var(--u));
}
.goal {
  margin-top: calc(0.9 * var(--u));
  white-space: normal !important;
  font-size: calc(2.1 * var(--u)) !important;
  color: var(--gold);
}
/* ---- A four or a six: one huge word, read from the back of the hall ---- */
.moment {
  display: block;
  font-family: var(--display);
  font-size: calc(10.4 * var(--u));
  line-height: 1;
  color: var(--green);
  white-space: nowrap;
  animation: cr-moment 0.42s ease-out both;
}
.six .moment {
  color: var(--gold);
}
.verdict.big b {
  font-size: calc(3.1 * var(--u));
}
.verdict.big strong {
  font-size: calc(2.5 * var(--u));
}
@keyframes cr-moment {
  from {
    opacity: 0;
    transform: scale(0.4);
  }
  60% {
    opacity: 1;
    transform: scale(1.1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .moment {
    animation: none;
  }
}
/* ---- Nobody plays: the call to step in ---- */
.call {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: calc(6 * var(--u)) calc(3.75 * var(--u)) calc(2.6 * var(--u));
  text-align: center;
  background: linear-gradient(
    0deg,
    rgba(8, 18, 36, 0.94) 0%,
    rgba(8, 18, 36, 0.8) 60%,
    rgba(8, 18, 36, 0) 100%
  );
}
.call h1 {
  font-size: calc(4.3 * var(--u));
}
.call p {
  /* Leaves the corner on the left to the kit's round button. */
  margin-top: calc(1.8 * var(--u));
  font-size: calc(3.1 * var(--u));
  color: var(--gold);
}
/* ---- Today's scores ---- */
.top-list {
  box-sizing: border-box;
  width: calc(34 * var(--u));
  padding: calc(1.4 * var(--u)) calc(1.8 * var(--u));
  border-radius: calc(1.875 * var(--u));
  border: 1px solid #253144;
  background: var(--panel);
  font-size: calc(2.5 * var(--u));
}
.top-list.float {
  position: absolute;
  right: calc(3.75 * var(--u));
  top: calc(2.8 * var(--u));
  width: calc(27 * var(--u));
  font-size: calc(2.1 * var(--u));
}
.top-list li {
  display: flex;
  align-items: center;
  padding: calc(0.6 * var(--u)) calc(1 * var(--u));
  border-radius: calc(0.9 * var(--u));
}
.top-list .head {
  color: var(--grey);
  font-size: 0.84em;
}
.top-list .place {
  flex: none;
  width: 1.6em;
  color: var(--gold);
}
.top-list .who {
  flex: 1;
}
.top-list strong {
  font-family: var(--display);
  font-size: 1.24em;
}
.top-list .me {
  background: var(--gold);
  color: #221b00;
}
.top-list .me .place {
  color: #221b00;
}
/* ---- The score after the six balls ---- */
.score-card {
  position: absolute;
  inset: calc(3 * var(--u)) 5%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: calc(2.6 * var(--u));
  pointer-events: auto;
}
.score-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: calc(3 * var(--u));
}
.score-row .mine {
  flex: 1;
}
.score-row .top-list {
  flex: none;
}
.score-card h1 {
  font-size: calc(13 * var(--u));
  line-height: 1;
  color: var(--gold);
}
.score-card h1 span {
  font-size: calc(6 * var(--u));
  color: #fff;
}
.player {
  font-size: calc(3 * var(--u));
  color: var(--grey);
}
.placing {
  font-size: calc(3.4 * var(--u));
  color: var(--green);
}
.placing.first {
  color: var(--gold);
}
.dots.wide {
  justify-content: flex-start;
  gap: calc(1.2 * var(--u));
  margin-top: calc(1.8 * var(--u));
}
.dots.wide li {
  width: calc(5.4 * var(--u));
  height: calc(5.4 * var(--u));
  font-size: calc(3.1 * var(--u));
}
.sums {
  display: flex;
  gap: calc(3 * var(--u));
  margin-top: calc(1.8 * var(--u));
  font-size: calc(2.2 * var(--u));
  color: var(--grey);
}
.sums strong {
  margin-right: calc(0.8 * var(--u));
  color: #fff;
  font-size: calc(3 * var(--u));
}
.again {
  font-size: calc(3.2 * var(--u));
  color: var(--gold);
}
.score-card .chips {
  /* The kit's round button is in the corner below. */
  padding-left: max(4rem, calc(6 * var(--u)));
  box-sizing: border-box;
}
/* ---- After the six balls ---- */
.report {
  position: absolute;
  inset: calc(3 * var(--u)) 4%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: calc(1.6 * var(--u));
  pointer-events: auto;
}
/* The kit's round button is in the corner below. */
.report .chips {
  padding-left: max(4rem, calc(6 * var(--u)));
}
.report header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: calc(3 * var(--u));
}
.both {
  display: flex;
  gap: calc(3 * var(--u));
}
.report h1 {
  font-size: calc(5.6 * var(--u));
  color: var(--gold);
}
.report header p {
  font-size: calc(2.5 * var(--u));
}
.balls {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: calc(0.7 * var(--u));
}
.balls li {
  display: flex;
  align-items: center;
  gap: calc(1.4 * var(--u));
  min-height: calc(4.9 * var(--u));
  padding: calc(0.4 * var(--u)) calc(1.4 * var(--u));
  border-radius: calc(1.2 * var(--u));
  background: rgba(255, 255, 255, 0.08);
  font-size: calc(1.8 * var(--u));
}
.balls .n {
  flex: none;
  width: calc(1.6 * var(--u));
}
.balls .why {
  flex: 1;
}
.balls .bar {
  flex: none;
  width: calc(14 * var(--u));
}
.balls .speed {
  flex: none;
  width: calc(11 * var(--u));
}
.balls strong {
  flex: none;
  width: calc(11.4 * var(--u));
  font-family: var(--display);
  font-size: calc(2.1 * var(--u));
  color: var(--tone);
}
.balls .runs {
  font-family: var(--display);
  flex: none;
  width: calc(2.4 * var(--u));
  font-size: calc(3.4 * var(--u));
  text-align: right;
}
.balls svg {
  display: block;
  width: 100%;
  height: calc(3.8 * var(--u));
  background: rgba(0, 0, 0, 0.3);
}
.balls path,
.balls line {
  fill: none;
  stroke: #fff;
  stroke-width: 2.5px;
  vector-effect: non-scaling-stroke;
}
.balls line {
  stroke: #00e676;
}
.balls rect {
  fill: rgba(255, 93, 108, 0.55);
}
.report aside {
  flex: none;
  width: calc(26 * var(--u));
  display: flex;
  flex-direction: column;
  gap: calc(0.8 * var(--u));
  font-size: calc(1.6 * var(--u));
}
.report aside img {
  width: 100%;
  border-radius: calc(1 * var(--u));
  image-rendering: pixelated;
}
/* An upright phone: one column, larger letters. */
@media (max-aspect-ratio: 1 / 1) {
  .score-row {
    flex-direction: column;
    align-items: stretch;
  }
  .top-list {
    width: auto;
  }
  .top-list.float {
    top: 12px;
    left: 12px;
    right: 12px;
  }
  .call h1 {
    font-size: calc(4.2 * var(--u));
  }
  .score,
  .verdict,
  .moti {
    left: 12px;
    right: 12px;
    width: auto;
  }
  .score {
    top: 12px;
  }
  .verdict {
    top: calc(17.6 * var(--u));
  }
  .sign {
    right: 12px;
    top: calc(17.6 * var(--u));
  }
  .stance {
    right: 12px;
    top: calc(24.6 * var(--u));
    max-width: calc(44 * var(--u));
  }
  .moti,
  .pace-card {
    bottom: 12px;
    right: var(--menu-room);
  }
  .cr {
    --u: min(1.84vw, 0.98vh);
  }
  .cr.menu {
    background: rgba(10, 22, 40, 0.88);
  }
  .both {
    flex-direction: column;
  }
  .report aside {
    width: auto;
    flex-direction: row;
  }
  .report aside img {
    width: calc(20 * var(--u));
  }
  .report .key,
  .balls .bar {
    display: none;
  }
  .balls .speed {
    width: calc(8 * var(--u));
  }
}
</style>
