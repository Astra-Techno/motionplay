<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import {
  CameraHelp,
  PLAY_LEVELS,
  exhibition,
  inWords,
  nameLength,
  useRemoteRows,
  vFitScreen,
} from '@mp/game-kit';
import { actions, hud } from './hud';
import { play, secondsOf, ways } from './play';
import { settings, type VoiceChoice } from './settings';
import { say, words } from './words';
import { lessons } from './practice';
import { checkSteps } from './bodyCheck';
import {
  addPlayer,
  battleState,
  board,
  choose,
  clearPlayers,
  commitBattle,
  current,
  isUnnamed,
  nameCurrent,
  nextShirt,
  turnState,
  wearOf,
} from './turnStore';
import { shirts, type Wear } from './shirts';
import {
  isOver,
  newBattle,
  played,
  roundOf,
  roundsEach,
  teamUp,
  teamWear,
  teams,
  totals,
  winner,
} from './teams';
import poseSet from './art/pose-set.webp';
import poseBump from './art/pose-bump.webp';
import poseSmash from './art/pose-smash.webp';
import poseSquat from './art/pose-squat.webp';

const props = defineProps<{
  score: number;
  phase: string;
  source: string;
  hint?: string;
  progress?: number;
  remaining?: number;
}>();
const emit = defineEmits<{ start: [] }>();

/** Webcam or phone: the player moves their body and starts with a raised hand. */
const body = computed(() => props.source === 'webcam' || props.source === 'phone');
const title = computed(() => props.phase === 'ready');
const over = computed(() => props.phase === 'finished');
const playing = computed(() => props.phase === 'playing');
/** With the keyboard the kit shows its own pause card. */
const waiting = computed(() => body.value && props.phase === 'paused');
/** The body check or the practice: before anything counts. */
const teaching = computed(() => playing.value && (hud.lesson !== null || hud.check !== null));

/** After the rally: the dance. */
const dancing = computed(() => playing.value && hud.dance !== null);

const moves = computed(() => [
  { img: poseSet, name: 'Set', how: body.value ? 'Both hands up' : '↑', tone: 'gold' },
  { img: poseBump, name: 'Bump', how: body.value ? 'Forearms together' : 'K', tone: 'blue' },
  { img: poseSmash, name: 'Smash', how: body.value ? 'Swing a hand' : 'F', tone: 'orange' },
  { img: poseSquat, name: 'Dig', how: body.value ? 'Squat low' : '↓', tone: 'green' },
]);

const clock = computed(() => {
  const s = Math.max(0, hud.left ?? 0);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
});

const tracking = computed(
  () =>
    ({
      no_body: { text: 'Step into view', detail: 'The camera cannot see you', ok: false },
      stand_still: {
        text: 'Hold still',
        detail: say('Measuring · {n}%', { n: Math.round((props.progress ?? 0) * 100) }),
        ok: false,
      },
      step_back: { text: 'Step back', detail: 'Show your hips and hands', ok: false },
      come_closer: { text: 'Come closer', detail: 'A little nearer the camera', ok: false },
      ok: { text: '', detail: '', ok: true },
    })[props.hint ?? 'no_body'] ?? { text: '', detail: '', ok: false },
);

const cue = computed(() => {
  if (hud.cueMove)
    return body.value
      ? { lead: 'Step', key: hud.cueMove.toUpperCase(), tail: 'to the ball' }
      : { lead: 'Press', key: hud.cueMove === 'left' ? '←' : '→', tail: 'to reach the ball' };
  switch (hud.cueShot) {
    case 'set':
      return body.value
        ? { lead: 'Raise both hands to', key: 'SET', tail: 'the high ball' }
        : { lead: 'Press ↑ to', key: 'SET', tail: 'or F to smash' };
    case 'bump':
      return body.value
        ? { lead: 'Join your forearms to', key: 'BUMP', tail: '' }
        : { lead: 'Press K to', key: 'BUMP', tail: 'or F to smash' };
    case 'dig':
      return body.value
        ? { lead: 'Squat low to', key: 'DIG', tail: 'the low ball' }
        : { lead: 'Press ↓ to', key: 'DIG', tail: 'the low ball' };
    default:
      return null;
  }
});

const mainPop = computed(() =>
  [...hud.pops].reverse().find((p) => p.kind !== 'points' && p.kind !== 'combo'),
);
const pointsPop = computed(() => [...hud.pops].reverse().find((p) => p.kind === 'points'));
const comboPop = computed(() => [...hud.pops].reverse().find((p) => p.kind === 'combo'));

const stars = computed(() =>
  hud.bestRally >= 20 ? 3 : hud.bestRally >= 10 ? 2 : hud.bestRally >= 3 ? 1 : 0,
);
/** What a short challenge or a practice came to. */
const sum = computed(() =>
  hud.way === 'rally'
    ? ''
    : inWords(hud.way === 'free' ? words.practised : words.quickDone)
        .replace('{n}', String(hud.hits))
        .replace('{s}', String(secondsOf[hud.way])),
);
const headline = computed(() =>
  last.value
    ? `${last.value.name.toLocaleUpperCase()}: ${hud.bestRally} IN A ROW!`
    : hud.newBest
      ? say('NEW BEST RALLY!')
      : stars.value >= 2
        ? say('GREAT RALLY!')
        : say('NICE PLAY!'),
);
const badges = computed(() =>
  [
    hud.bestRally >= 20 && { name: 'Rally Master', tone: 'gold', icon: 'cup' },
    hud.targets >= 5 && { name: 'Sharp Shooter', tone: 'orange', icon: 'ring' },
    hud.smashes >= 5 && { name: say('Smash ×{n}', { n: hud.smashes }), tone: 'pink', icon: 'bolt' },
    hud.danceStar && { name: 'Dance Star', tone: 'pink', icon: 'star' },
    hud.perfects >= 10 && {
      name: say('Perfect ×{n}', { n: hud.perfects }),
      tone: 'green',
      icon: 'star',
    },
  ].filter((b): b is { name: string; tone: string; icon: string } => !!b),
);
// ---- Practice, and hints in the first balls: one picture and one short line per move.
const shown = (move: typeof hud.lesson) => {
  switch (move) {
    case 'bump':
      return { img: poseBump, name: 'Bump', how: body.value ? 'Join both hands, low' : 'Press K' };
    case 'set':
      return { img: poseSet, name: 'Set', how: body.value ? 'Both hands up high' : 'Press ↑' };
    case 'dig':
      return { img: poseSquat, name: 'Dig', how: body.value ? 'Squat down low' : 'Press ↓' };
    case 'smash':
      return { img: poseSmash, name: 'Smash', how: body.value ? 'Swing one hand' : 'Press F' };
    case 'step':
      return {
        img: null,
        name: 'Move',
        how: body.value ? 'Step to the glowing ring' : 'Press ← or → to the glowing ring',
      };
    default:
      return null;
  }
};
const lesson = computed(() => shown(hud.lesson));
/** A ball to run to says so first; its move comes when the player is there. */
const hinted = computed(() =>
  hud.cueMove && hud.hint !== 'step'
    ? null
    : hud.hint === 'step' && !hud.cueMove
      ? null
      : shown(hud.hint),
);
function practise() {
  actions.practise();
  emit('start');
}

const checking = computed(() => {
  switch (hud.check) {
    case 'up':
      return { img: poseSet, name: 'Reach', how: 'Both hands up high' };
    case 'together':
      return { img: poseBump, name: 'Join', how: 'Join both hands, low' };
    case 'squat':
      return { img: poseSquat, name: 'Squat', how: 'Squat down low' };
    default:
      return null;
  }
});

/** A practice without an end: one button ends it. */
const freePlay = computed(
  () => playing.value && hud.way === 'free' && !teaching.value && !dancing.value,
);
const after = <T,>(list: readonly T[], now: T): T => list[(list.indexOf(now) + 1) % list.length]!;
const nextWay = () => (play.way = after(ways, play.way));
const nextLevel = () => (play.level = after(PLAY_LEVELS, play.level));

// ---- Choices on the title screen; each button steps to its next value.
const voiceNames: Readonly<Record<VoiceChoice, string>> = {
  en: 'English',
  ta: 'தமிழ்',
  off: 'Off',
};
function nextVoice() {
  const order: readonly VoiceChoice[] = ['en', 'ta', 'off'];
  settings.voice = order[(order.indexOf(settings.voice) + 1) % order.length]!;
  actions.tryVoice();
}
const voiceNote = computed(() => {
  if (settings.voice === 'off' || hud.voice === 'ok') return '';
  return say(
    hud.voice === 'english'
      ? 'This device has no Tamil voice, so the game speaks English.'
      : 'This device has no voice. Follow the tips on the screen.',
  );
});

// ---- Turns.
const typing = ref(false);
const typed = ref('');
const nameInput = ref<HTMLInputElement | null>(null);
/** Just me, then taking turns, then two teams. */
function nextMode() {
  const { turns, teams: battle } = settings;
  Object.assign(settings, { turns: !turns && !battle, teams: turns });
  if (settings.turns && !current.value) newPlayer(false);
}
const modeName = computed(() =>
  settings.teams ? 'Two teams' : settings.turns ? 'Take turns' : 'Just me',
);
/** Music, with a dance after the round where a camera sees the player. */
function nextMusic() {
  const { music, dance } = settings;
  if (!body.value) settings.music = !music;
  else if (music && dance) settings.dance = false;
  else Object.assign(settings, { music: !music, dance: !music });
}
const musicName = computed(() =>
  settings.music && settings.dance && body.value ? 'On + dance' : settings.music ? 'On' : 'Off',
);

// ---- Team battle.
const battle = computed(() => battleState.data);
const teamTotals = computed(() => totals(battle.value));
const nextTeam = computed(() => teams[teamUp(battle.value)]);
/** The round that just ended was a team's. */
const teamResult = computed(() => over.value && hud.team !== null);
const outcome = computed(() => winner(battle.value));
const teamHeadline = computed(() => {
  if (outcome.value === 'draw') return "IT'S A DRAW!";
  if (outcome.value !== null) return `${teams[outcome.value].name.toUpperCase()} TEAM WINS!`;
  return `${teams[hud.team ?? 0].name.toUpperCase()} TEAM +${fmt(props.score)}`;
});
function newPlayer(ask = true) {
  addPlayer();
  if (!ask) return;
  if (hud.canAsk && settings.voice !== 'off') actions.askName();
  else void typeName();
}
async function typeName() {
  typed.value = isUnnamed(current.value) ? '' : current.value;
  typing.value = true;
  await nextTick();
  nameInput.value?.focus();
}
function saveName() {
  nameCurrent(typed.value);
  typing.value = false;
  remote.focusPrimary();
}
/** Letters typed into the name must not play the game. */
function keepKeys(e: KeyboardEvent) {
  e.stopPropagation();
  if (e.key !== 'Escape') return;
  typing.value = false;
  remote.focusPrimary();
}
const nameNote = computed(() => {
  switch (turnState.asking) {
    case 'asking':
    case 'listening':
      return say('Say your name now');
    case 'missed':
      return `I didn't catch that. Playing as ${current.value}`;
    default:
      return '';
  }
});
const last = computed(() =>
  settings.turns && hud.team === null && hud.way === 'rally' ? turnState.last : null,
);
/** A player's shirt as a small badge: its colours and number. */
const shirtStyle = (wear: Wear) => {
  const s = shirts[wear.shirt]!;
  return { background: s.main, borderColor: s.trim, color: s.light ? '#141c3c' : '#fff' };
};
const medals = ['🥇', '🥈', '🥉'];
const place = (i: number) => medals[i] ?? String(i + 1);
function again(name: string) {
  choose(name);
  emit('start');
}

const root = ref<HTMLElement | null>(null);
const remote = useRemoteRows(root, {
  // In a round the arrows play the game; only camera practice and the dance have a button.
  active: () =>
    title.value ||
    over.value ||
    ((teaching.value || dancing.value || freePlay.value) && body.value),
  enterPresses: () => body.value,
});
watch(
  [title, over, () => (teaching.value || dancing.value || freePlay.value) && body.value],
  ([t, o, p]) => {
    typing.value = false;
    if (t || o || p) remote.focusPrimary();
  },
  { immediate: true, flush: 'post' },
);

const fmt = (n: number) => n.toLocaleString('en-IN');
</script>

<template>
  <div ref="root" class="wv" :class="{ menu: title || over }" :data-state="phase">
    <div v-if="title" v-fit-screen class="fit-box">
      <section class="card intro" data-testid="wv-title">
        <h1>WALL <span>VOLLEY</span></h1>
        <div v-if="settings.teams" class="turns" data-testid="wv-teams">
          <p class="turn-now">
            <span>{{ say('Next up') }}</span><b data-testid="wv-team-up">{{
              isOver(battle) ? say('New battle') : nextTeam.name + ' team'
            }}</b>
          </p>
          <div class="versus">
            <div v-for="(t, i) in teams" :key="t.name" :style="shirtStyle(teamWear(i as 0 | 1, 1))">
              <span>{{ t.name }}</span><b>{{ fmt(teamTotals[i]!) }}</b>
            </div>
          </div>
          <div class="chips" data-row>
            <p class="mode">
              {{
                isOver(battle)
                  ? 'Last battle is over'
                  : `Round ${roundOf(battle)} of ${roundsEach} · a new player each time`
              }}
            </p>
            <button
              v-if="played(battle)"
              type="button"
              class="chip"
              data-testid="wv-new-battle"
              @click="commitBattle(newBattle)"
            >
              {{ say('Start over') }}
            </button>
          </div>
        </div>
        <ul v-else-if="!settings.turns" class="shots" aria-label="Moves">
          <li v-for="m in moves" :key="m.name" :class="m.tone">
            <img :src="m.img" alt="" />
            <b>{{ say(m.name) }}</b>
            <span :class="{ key: !body }">{{ say(m.how) }}</span>
          </li>
        </ul>
        <div v-else class="turns" data-testid="wv-turns">
          <p class="turn-now">
            <span>{{ say('Next up') }}</span><b data-testid="wv-current">{{ current }}</b>
            <em v-if="nameNote" role="status" data-testid="wv-name-note">{{ nameNote }}</em>
          </p>
          <form v-if="typing" class="type" data-row @submit.prevent="saveName">
            <input
              ref="nameInput"
              v-model="typed"
              data-testid="wv-name-input"
              :maxlength="nameLength"
              aria-label="Player name"
              :placeholder="say('Type a name')"
              autocomplete="off"
              enterkeyhint="done"
              @keydown="keepKeys"
            />
            <button type="submit" class="chip" data-testid="wv-name-save">OK</button>
          </form>
          <template v-else>
            <div class="chips" data-row role="group" aria-label="Whose turn">
              <button
                v-for="p in turnState.data.players"
                :key="p.name"
                type="button"
                class="chip name"
                :aria-pressed="p.name === current"
                @click="choose(p.name)"
              >
                <i class="shirt" :style="shirtStyle(p.wear)">{{ p.wear.number }}</i>{{ p.name
                }}<small v-if="p.rounds">{{ p.rally }}</small>
              </button>
            </div>
            <div class="chips" data-row>
              <button type="button" class="chip" data-testid="wv-new-player" @click="newPlayer()">
                {{ say('+ New player') }}
              </button>
              <button type="button" class="chip" data-testid="wv-type-name" @click="typeName">
                {{ say('Type name') }}
              </button>
              <button type="button" class="chip" data-testid="wv-shirt" @click="nextShirt">
                {{ say('Change shirt') }}
              </button>
              <button
                v-if="turnState.data.players.length > 1"
                type="button"
                class="chip"
                @click="
                  clearPlayers();
                  newPlayer(false);
                "
              >
                {{ say('Clear all') }}
              </button>
            </div>
          </template>
        </div>
        <div class="actions" data-row>
          <button
            type="button"
            class="btn play"
            data-primary
            data-testid="wv-start"
            @click="emit('start')"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg>
            {{ say('PLAY') }}
            <small v-if="!body">Enter ↵</small>
          </button>
          <p v-if="!body" class="camera steer">
            <kbd>←</kbd><kbd>→</kbd> {{ say('move · hold to run') }}
          </p>
          <p v-else class="camera" :class="{ ok: hint === 'ok' }" data-testid="wv-camera">
            {{ hint === 'ok' ? say('Raise a hand to start') : say(tracking.text) }}
            <CameraHelp />
          </p>
          <div v-if="hud.best && !settings.turns && !settings.teams" class="best-chip">
            <span>{{ say('Best rally') }}</span><b>{{ hud.best }}</b>
          </div>
        </div>
        <div class="chips options" data-row role="group" aria-label="Choices">
          <button
            v-if="!exhibition.on"
            type="button"
            class="chip"
            data-testid="wv-players"
            @click="nextMode"
          >
            <small>{{ say('Players') }}</small>{{ say(modeName) }}
          </button>
          <button type="button" class="chip" data-testid="wv-voice" @click="nextVoice">
            <small>{{ say('Voice') }}</small>{{ say(voiceNames[settings.voice]) }}
          </button>
          <button type="button" class="chip" data-testid="wv-practice" @click="practise">
            <small>{{ say('Slow balls') }}</small>{{ say('Practice') }}
          </button>
          <button type="button" class="chip" data-testid="wv-music" @click="nextMusic">
            <small>{{ say('Music') }}</small>{{ say(musicName) }}
          </button>
        </div>
        <div class="chips options" data-row role="group" aria-label="How to play">
          <button type="button" class="chip" data-testid="wv-way" @click="nextWay">
            <small>{{ inWords(words.game) }}</small>{{ inWords(words[play.way]) }}
          </button>
          <button type="button" class="chip" data-testid="wv-level" @click="nextLevel">
            <small>{{ inWords(words.level) }}</small>{{ inWords(words[play.level]) }}
          </button>
          <button
            type="button"
            class="chip"
            data-testid="wv-arms"
            @click="play.gentle = !play.gentle"
          >
            <small>{{ inWords(words.arms) }}</small>{{
              inWords(play.gentle ? words.gentle : words.usual)
            }}
          </button>
        </div>
        <p v-if="voiceNote" class="note" data-testid="wv-voice-note">{{ voiceNote }}</p>
      </section>
    </div>

    <div v-else-if="over" v-fit-screen class="fit-box">
      <section class="card results" data-testid="wv-results">
        <div class="stars" aria-hidden="true">
          <svg
            v-for="i in 3"
            :key="i"
            viewBox="0 0 24 24"
            :class="{ lit: i <= stars, mid: i === 2 }"
          >
            <path
              d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"
            />
          </svg>
        </div>
        <h1 class="headline">{{ teamResult ? teamHeadline : headline }}</h1>
        <p class="mode">
          <template v-if="teamResult">
            {{ outcome === null ? 'Team battle' : `After ${roundsEach} rounds each` }} · Best rally
            <b>{{ hud.bestRally }}</b>{{ hud.danceStar ? ' · Dance star!' : '' }}
          </template>
          <template v-else-if="last"
            ><b>{{ last.leads ? 'First place tonight!' : `Place ${last.rank} tonight` }}</b
            >{{
              hud.newBest ? ' · New best rally!' : hud.danceStar ? ' · Dance star!' : ''
            }}</template
          >
          <template v-else-if="sum"
            ><b data-testid="wv-sum">{{ sum }}</b> · {{ inWords(words[play.level]) }}</template
          >
          <template v-else
            ><b>{{ say('Endless Rally') }}</b> · {{ say('Training Arena') }}</template
          >
        </p>
        <div v-if="teamResult" class="versus" data-testid="wv-battle">
          <div
            v-for="(t, i) in teams"
            :key="t.name"
            :class="{ won: outcome === i }"
            :style="shirtStyle(teamWear(i as 0 | 1, 1))"
          >
            <span>{{ t.name }}</span><b>{{ fmt(teamTotals[i]!) }}</b>
            <small>{{ battle.scores[i]!.map(fmt).join(' + ') }}</small>
          </div>
        </div>
        <ol v-else-if="last" class="board" data-testid="wv-board">
          <li
            v-for="(p, i) in board.slice(0, 5)"
            :key="p.name"
            :class="{ me: p.name === last.name }"
          >
            <span>{{ place(i) }}</span><b
              ><i class="shirt" :style="shirtStyle(p.wear)">{{ p.wear.number }}</i
              >{{ p.name }}</b
            ><strong>{{ p.rally }}</strong>
          </li>
        </ol>
        <div v-else class="stats">
          <div>
            <span>{{ say('Final score') }}</span><b>{{ fmt(score) }}</b>
          </div>
          <div>
            <span>{{ say('Best rally') }}</span><b class="green">{{ hud.bestRally }}</b>
          </div>
          <div>
            <span>{{ say('Perfect hits') }}</span><b class="gold">{{ hud.perfects }}</b>
          </div>
          <div>
            <span>{{ say('Targets hit') }}</span><b class="orange">{{ hud.targets }}</b>
          </div>
        </div>
        <ul v-if="badges.length && !last && !teamResult" class="badges">
          <li v-for="b in badges" :key="b.name" :class="b.tone">
            <i aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path
                  v-if="b.icon === 'cup'"
                  d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a4 4 0 0 1-3 3.9M7 5H4v2a4 4 0 0 0 3 3.9"
                />
                <path
                  v-else-if="b.icon === 'ring'"
                  d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z"
                />
                <path v-else-if="b.icon === 'bolt'" d="M13 2L4 14h7l-1 8 9-12h-7z" />
                <path
                  v-else
                  d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"
                />
              </svg>
            </i>
            <span>{{ say(b.name) }}</span>
          </li>
        </ul>
        <p v-if="teamResult && outcome === null" class="turn-now">
          <span>{{ say('Next up') }}</span><b data-testid="wv-next-team"
            >{{ nextTeam.name }} team</b
          >
        </p>
        <p v-if="last" class="turn-now">
          <span>{{ say('Next up') }}</span><b data-testid="wv-next">{{ current }}</b>
          <em v-if="nameNote" role="status">{{ nameNote }}</em>
        </p>
        <div class="actions" data-row>
          <button
            type="button"
            class="btn play"
            data-primary
            data-testid="wv-again"
            @click="emit('start')"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 12a8 8 0 1 1-2.3-5.7L20 8.5M20 3.5v5h-5" class="stroke" />
            </svg>
            {{ say(last || (teamResult && outcome === null) ? 'NEXT' : 'AGAIN') }}
            <small v-if="!body">Enter ↵</small>
          </button>
          <template v-if="last">
            <button
              v-if="last.name !== current"
              type="button"
              class="chip"
              data-testid="wv-same-player"
              @click="again(last.name)"
            >
              {{ last.name }} again
            </button>
            <button type="button" class="chip" @click="newPlayer()">+ New player</button>
            <button type="button" class="chip" @click="typeName">Type name</button>
          </template>
        </div>
        <form v-if="last && typing" class="type" data-row @submit.prevent="saveName">
          <input
            ref="nameInput"
            v-model="typed"
            :maxlength="nameLength"
            aria-label="Player name"
            :placeholder="say('Type a name')"
            autocomplete="off"
            enterkeyhint="done"
            @keydown="keepKeys"
          />
          <button type="submit" class="chip">OK</button>
        </form>
        <p v-if="body" class="camera" :class="{ ok: hint === 'ok' }">
          {{
            hint !== 'ok'
              ? say(tracking.text)
              : last
                ? `${current}, raise a hand to start`
                : teamResult && outcome === null
                  ? `${nextTeam.name} team, raise a hand to start`
                  : say('Raise a hand to play again')
          }}
          <CameraHelp />
        </p>
      </section>
      <div
        v-if="hud.newBest || (teamResult && outcome !== null)"
        class="confetti"
        aria-hidden="true"
      >
        <i v-for="n in 24" :key="n" :style="{ '--n': n }"></i>
      </div>
    </div>

    <div v-if="waiting" class="waiting" data-testid="wv-paused" role="status">
      <svg viewBox="0 0 200 150" aria-hidden="true">
        <path
          d="M100 44 L100 92 M100 54 L74 40 L56 22 M100 54 L126 40 L144 22 M100 92 L86 122 L82 146 M100 92 L114 122 L118 146"
        />
        <circle cx="100" cy="30" r="11" />
      </svg>
      <h1>{{ say(hint === 'ok' ? 'GET READY!' : 'PAUSED') }}</h1>
      <p>
        {{ say(hint === 'ok' ? 'Here we go again' : tracking.text) }}
        <CameraHelp />
      </p>
    </div>

    <template v-if="playing">
      <!-- A new key plays the pulse once more. -->
      <div v-if="hud.impact" :key="hud.impact" class="impact" aria-hidden="true"></div>
    </template>

    <div
      v-if="teaching && checking"
      class="panel practice"
      data-testid="wv-check-card"
      :data-step="hud.check"
    >
      <p>{{ say('Body check {n} of {all}', { n: hud.checkNumber, all: checkSteps.length }) }}</p>
      <img :src="checking.img" alt="" />
      <b>{{ say(checking.name) }}</b>
      <span>{{ say(checking.how) }}</span>
      <div class="hold" :aria-label="'Held ' + Math.round(hud.checkHeld * 100) + '%'">
        <i :style="{ transform: `scaleX(${hud.checkHeld})` }"></i>
      </div>
    </div>

    <p v-if="playing && hud.arms" class="arms panel" role="status" data-testid="wv-arms-hint">
      {{ inWords(words[hud.arms]) }}
    </p>
    <div v-if="freePlay" class="skip" data-row>
      <button
        type="button"
        class="chip"
        data-primary
        data-testid="wv-stop"
        @click="actions.stopFree()"
      >
        {{ inWords(words.stop) }}
      </button>
    </div>

    <template v-if="teaching">
      <div
        v-if="lesson"
        class="panel practice"
        data-testid="wv-practice-card"
        :data-lesson="hud.lesson"
      >
        <p>{{ say('Practice {n} of {all}', { n: hud.lessonNumber, all: lessons.length }) }}</p>
        <img v-if="lesson.img" :src="lesson.img" alt="" />
        <svg v-else class="arrows" viewBox="0 0 64 32" aria-hidden="true">
          <path d="M22 4L8 16l14 12M42 4l14 12-14 12M8 16h48" />
        </svg>
        <b>{{ say(lesson.name) }}</b>
        <span>{{ say(lesson.how) }}</span>
      </div>
      <div class="skip" data-row>
        <button
          type="button"
          class="chip"
          data-primary
          data-testid="wv-skip"
          @click="actions.skipPractice()"
        >
          {{ say(hud.check ? 'Skip check' : 'Skip practice') }}
        </button>
      </div>
    </template>

    <template v-if="dancing">
      <div class="dance" data-testid="wv-dance-card">
        <h1>{{ say('DANCE!') }}</h1>
        <b class="count">{{ hud.dance }}</b>
      </div>
      <div class="dance-bar" :class="{ full: hud.danceStar }">
        <p>{{ say(hud.danceStar ? 'DANCE STAR!' : 'Move to fill the bar') }}</p>
        <div><i :style="{ transform: `scaleX(${hud.dancePower})` }"></i></div>
      </div>
      <div class="skip" data-row>
        <button
          type="button"
          class="chip"
          data-primary
          data-testid="wv-skip-dance"
          @click="actions.skipPractice()"
        >
          {{ say('Skip dance') }}
        </button>
      </div>
    </template>

    <template v-if="playing && !dancing">
      <div v-if="!teaching" class="panel score-box" data-testid="wv-score">
        <div class="cell">
          <span>{{ say('Score') }}</span><b>{{ fmt(score) }}</b>
        </div>
        <div class="cell level">
          <span>{{ say('Level') }}</span><b>{{ hud.level }}</b>
        </div>
        <div v-if="hud.team !== null" class="cell who">
          <span
            >Round {{ hud.teamRound }}
            <i class="shirt" :style="shirtStyle(teamWear(hud.team, 1))">{{
              hud.teamRound
            }}</i></span
          ><b>{{ teams[hud.team].name }}</b>
        </div>
        <div v-if="hud.player && hud.team === null" class="cell who">
          <span
            >Player
            <i class="shirt" :style="shirtStyle(wearOf(hud.player))">{{
              wearOf(hud.player).number
            }}</i></span
          ><b>{{ hud.player }}</b>
        </div>
      </div>
      <div v-if="!teaching && hud.left !== null" class="time">
        <div class="panel clock" :class="{ low: hud.left <= 10 }">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="13" r="8.5" />
            <path d="M12 9v4l2.5 2M9.5 2.5h5" />
          </svg>
          <b>{{ clock }}</b>
        </div>
        <span>{{ say('Time left') }}</span>
      </div>
      <div v-if="!teaching" class="right">
        <div class="panel rally-box">
          <div class="cell">
            <span class="green">{{ say('Rally') }}</span><b>{{ hud.rally }}</b>
          </div>
          <div class="cell best">
            <span>{{ say('Best') }}</span><b>{{ hud.best }}</b>
          </div>
        </div>
        <div v-if="hud.way === 'rally'" class="lives" :aria-label="hud.lives + ' lives'">
          <i v-for="i in 3" :key="i" :class="{ lost: i > hud.lives }"></i>
        </div>
      </div>
      <div class="panel status" :class="{ warn: body && !tracking.ok }">
        <template v-if="body">
          <svg class="figure" viewBox="0 0 200 150" aria-hidden="true">
            <g fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
              <path
                d="M100 44 L100 92 M100 54 L74 40 L56 22 M100 54 L126 40 L144 22 M100 92 L86 122 L82 146 M100 92 L114 122 L118 146"
              />
              <circle cx="100" cy="30" r="11" />
            </g>
          </svg>
          <i v-if="tracking.ok" class="dot" aria-label="The camera sees you"></i>
          <div v-else>
            <b><i class="dot"></i>{{ say(tracking.text) }}</b>
            <span>{{ say(tracking.detail) }}</span>
          </div>
        </template>
        <div v-else class="keys">
          <span><kbd>←</kbd><kbd>→</kbd> move</span><span><kbd>↑</kbd> set</span
          ><span><kbd>K</kbd> bump</span><span><kbd>F</kbd> smash</span
          ><span><kbd>↓</kbd> dig</span>
        </div>
      </div>
      <div
        v-if="cue"
        class="cue"
        :class="{ now: hud.cueNow, move: !!hud.cueMove, taught: !!hinted }"
        data-testid="wv-cue"
        :data-cue="hud.cueMove ?? hud.cueShot ?? ''"
        role="status"
      >
        <img v-if="hinted?.img" class="cue-pose" :src="hinted.img" alt="" data-testid="wv-hint" />
        <i v-else class="cue-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path v-if="hud.cueMove === 'left'" d="M15 5l-7 7 7 7" />
            <path v-else-if="hud.cueMove === 'right'" d="M9 5l7 7-7 7" />
            <path
              v-else
              d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-6-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"
            />
          </svg>
        </i>
        <p v-if="hinted">
          <em>{{ say(hinted.name) }}</em>{{ say(hinted.how) }}
        </p>
        <p v-else>
          {{ cue.lead }} <em>{{ cue.key }}</em> {{ cue.tail }}
        </p>
      </div>
      <p
        v-if="mainPop"
        :key="'m' + mainPop.id"
        class="pop main"
        :class="mainPop.kind"
        data-testid="wv-pop"
      >
        {{ mainPop.text }}
      </p>
      <p v-if="pointsPop" :key="'p' + pointsPop.id" class="pop points">{{ pointsPop.text }}</p>
      <div v-if="comboPop" :key="'c' + comboPop.id" class="pop combo">
        <span>COMBO</span><b>{{ comboPop.text.replace('COMBO ', '') }}</b>
      </div>
    </template>
  </div>
</template>

<style>
/* The kit's own timer and score are replaced by this HUD. */
[data-game='wall-volley'] .round-time {
  display: none;
}
/* The spoken words stand above the cue for the next ball, which says the same move. */
[data-game='wall-volley'][data-session='playing'] .subtitle {
  bottom: 14.5vh;
}
[data-game='wall-volley'] .hud-toggle {
  background: #0a1438dd;
  border: 2px solid #78b4ff59;
  color: #dbe8ff;
}
</style>

<style scoped>
@font-face {
  font-family: 'WV Lilita';
  src: url('./art/fonts/LilitaOne-Regular.ttf') format('truetype');
  font-display: swap;
}
@font-face {
  font-family: 'WV Baloo';
  src: url('./art/fonts/Baloo2.ttf') format('truetype');
  font-weight: 400 800;
  font-display: swap;
}
.wv {
  --u: min(1vw, 1.78vh);
  --display: 'WV Lilita', 'Lilita One', 'MP Display Tamil', 'Arial Black', sans-serif;
  --orange: #ff6a13;
  --blue: #1e8bff;
  --green: #39ff6a;
  --gold: #ffc531;
  --navy: #0c1638;
  --panel: rgba(8, 14, 44, 0.8);
  --edge: rgba(120, 180, 255, 0.35);
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  color: #fff;
  font-family: 'WV Baloo', 'Baloo 2', 'MP Display Tamil', system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
  overflow: hidden;
  background: linear-gradient(180deg, rgba(4, 8, 30, 0.6), transparent 20%);
}
.wv.menu {
  background: linear-gradient(
    90deg,
    rgba(6, 10, 36, 0.95) 0%,
    rgba(6, 10, 36, 0.82) 38%,
    rgba(6, 10, 36, 0) 64%
  );
}
.fit-box {
  position: absolute;
  inset: 0;
}
p,
h1,
ul {
  margin: 0;
}
ul {
  list-style: none;
  padding: 0;
}
/* ---- Title and results cards ---- */
.card {
  position: absolute;
  left: 5%;
  top: 50%;
  translate: 0 -50%;
  width: min(92%, calc(62 * var(--u)));
  display: flex;
  flex-direction: column;
  gap: calc(1.8 * var(--u));
  pointer-events: auto;
}
h1 {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(8.6 * var(--u));
  line-height: 0.92;
  transform: skewX(-8deg);
  color: var(--gold);
  text-shadow:
    0 calc(0.6 * var(--u)) 0 #7a4a00,
    0 calc(1.2 * var(--u)) calc(3 * var(--u)) rgba(0, 0, 0, 0.5);
}
h1 span {
  color: var(--orange);
  text-shadow:
    0 calc(0.6 * var(--u)) 0 #6a2200,
    0 calc(1.2 * var(--u)) calc(3 * var(--u)) rgba(0, 0, 0, 0.5);
}
.mode {
  font-size: calc(2.3 * var(--u));
  font-weight: 700;
  color: #dbe8ff;
}
.mode b {
  color: var(--green);
}
/* Over the court, under the clock: a reminder, never an alarm. */
.arms {
  position: absolute;
  top: 27%;
  left: 50%;
  translate: -50% 0;
  margin: 0;
  padding: calc(1 * var(--u)) calc(2.4 * var(--u));
  font-size: calc(2.6 * var(--u));
  font-weight: 800;
  white-space: nowrap;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: calc(0.9 * var(--u));
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: calc(0.9 * var(--u));
  min-height: 40px;
  padding: calc(0.7 * var(--u)) calc(1.6 * var(--u));
  border-radius: 999px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  font: inherit;
  font-weight: 800;
  font-size: calc(2 * var(--u));
  cursor: pointer;
  pointer-events: auto;
}
.options .chip {
  padding-inline: calc(1.2 * var(--u));
  font-size: max(1.75 * var(--u), var(--tiny));
}
.chip small {
  font-size: max(0.78em, var(--tiny));
  font-weight: 700;
  color: #9cc8ff;
}
.chip[aria-pressed='true'] {
  background: var(--gold);
  border-color: var(--gold);
  color: #2b1a00;
}
.chip[aria-pressed='true'] small {
  color: #5c3b00;
}
.chip:focus-visible,
.type input:focus-visible {
  outline: 4px solid var(--gold);
  outline-offset: 3px;
}
.chip[aria-pressed='true']:focus-visible {
  outline-color: #fff;
}
.note {
  font-size: max(1.7 * var(--u), var(--tiny));
  font-weight: 700;
  color: var(--gold);
}
.turns {
  display: flex;
  flex-direction: column;
  gap: calc(1.2 * var(--u));
}
.turn-now {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: calc(1.2 * var(--u));
  font-size: calc(2 * var(--u));
  font-weight: 800;
}
.turn-now span {
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #9cc8ff;
}
.turn-now b {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(5 * var(--u));
  line-height: 1;
  color: var(--green);
}
.turn-now em {
  font-style: normal;
  color: var(--gold);
}
.type {
  display: flex;
  gap: calc(1 * var(--u));
  pointer-events: auto;
}
.type input {
  width: calc(30 * var(--u));
  min-height: 44px;
  padding: calc(0.8 * var(--u)) calc(1.4 * var(--u));
  border-radius: calc(1.2 * var(--u));
  border: 2px solid rgba(255, 255, 255, 0.5);
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  font: inherit;
  font-weight: 700;
  font-size: calc(2.4 * var(--u));
}
.board {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: calc(0.6 * var(--u));
}
.board li {
  display: grid;
  grid-template-columns: calc(4 * var(--u)) 1fr auto;
  align-items: center;
  padding: calc(0.5 * var(--u)) calc(1.6 * var(--u)) calc(0.5 * var(--u)) calc(0.8 * var(--u));
  border-radius: calc(1.2 * var(--u));
  background: rgba(255, 255, 255, 0.07);
  border: 2px solid transparent;
  font-size: calc(2.6 * var(--u));
}
.board li.me {
  border-color: var(--gold);
}
.board span {
  text-align: center;
  font-weight: 800;
}
.board strong {
  font-family: var(--display);
  font-weight: 400;
  font-size: 1.3em;
  line-height: 1;
  color: var(--green);
}
/* ---- Waiting for the player to come back ---- */
.waiting {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: calc(1.6 * var(--u));
  text-align: center;
  background: rgba(6, 10, 36, 0.72);
}
.waiting svg {
  width: calc(26 * var(--u));
  fill: none;
  stroke: var(--gold);
  stroke-width: 7;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.waiting p {
  font-size: calc(4.4 * var(--u));
  font-weight: 800;
}
/* ---- Practice ---- */
.practice {
  left: calc(2.2 * var(--u));
  top: calc(1.8 * var(--u));
  width: calc(25 * var(--u));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(0.7 * var(--u));
  padding: calc(1.4 * var(--u));
  text-align: center;
  border-color: var(--gold);
}
.practice p {
  font-size: calc(1.7 * var(--u));
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #9cc8ff;
}
.practice img {
  height: calc(24 * var(--u));
  width: auto;
  object-fit: contain;
}
.practice .arrows {
  width: calc(15 * var(--u));
  fill: none;
  stroke: var(--green);
  stroke-width: 5;
  stroke-linecap: round;
  stroke-linejoin: round;
  animation: bob 1.4s ease-in-out infinite;
}
.practice b {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(4.6 * var(--u));
  line-height: 1;
  color: var(--gold);
}
.practice span {
  font-size: calc(2.4 * var(--u));
  font-weight: 800;
}
.practice .hold {
  width: calc(19 * var(--u));
  height: calc(1.4 * var(--u));
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.18);
  overflow: hidden;
}
.practice .hold i {
  display: block;
  height: 100%;
  background: var(--green);
  transform-origin: left;
  transition: transform 0.12s linear;
}
/* A power smash lights the screen's edge once and softly (the game allows one a second). */
.impact {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at center, transparent 55%, rgba(255, 122, 30, 0.55));
  opacity: 0;
  animation: impact 0.5s ease-out;
}
@keyframes impact {
  25% {
    opacity: 1;
  }
}
/* ---- Team battle ---- */
.versus {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: calc(1.4 * var(--u));
}
.versus > div {
  display: flex;
  flex-direction: column;
  padding: calc(1 * var(--u)) calc(1.8 * var(--u));
  border-radius: calc(1.8 * var(--u));
  border: calc(0.4 * var(--u)) solid transparent;
}
.versus > div.won {
  outline: calc(0.5 * var(--u)) solid var(--gold);
}
.versus span {
  font-size: calc(2.2 * var(--u));
  font-weight: 800;
}
.versus b {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(6.4 * var(--u));
  line-height: 1;
}
.versus small {
  min-height: 1.2em;
  font-size: calc(1.7 * var(--u));
  font-weight: 700;
}
/* ---- The dance after a round ---- */
.dance {
  position: absolute;
  left: calc(4 * var(--u));
  top: calc(2.4 * var(--u));
  text-align: center;
}
.dance h1 {
  font-size: calc(9 * var(--u));
}
.dance .count {
  display: block;
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(8 * var(--u));
  line-height: 1.1;
  color: #fff;
  text-shadow: 0 calc(0.4 * var(--u)) calc(1.6 * var(--u)) rgba(0, 0, 0, 0.6);
}
.dance-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(3 * var(--u));
  text-align: center;
}
.dance-bar p {
  font-size: calc(2.6 * var(--u));
  font-weight: 800;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.8);
}
.dance-bar > div {
  width: calc(46 * var(--u));
  height: calc(2.6 * var(--u));
  margin: calc(0.8 * var(--u)) auto 0;
  border-radius: 99px;
  border: calc(0.3 * var(--u)) solid #fff;
  background: rgba(8, 14, 44, 0.8);
  overflow: hidden;
}
.dance-bar i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #ff3d8b, var(--gold));
  transform-origin: left;
  transition: transform 0.15s linear;
}
.dance-bar.full p {
  color: var(--gold);
}
.shirt {
  display: inline-block;
  box-sizing: border-box;
  min-width: 1.9em;
  margin-right: 0.45em;
  padding: 0 0.3em;
  border: 0.14em solid;
  border-radius: 0.4em;
  font:
    800 0.8em/1.3 'WV Baloo',
    'Baloo 2',
    system-ui,
    sans-serif;
  text-align: center;
  vertical-align: 0.1em;
}
.skip {
  position: absolute;
  /* Beside the kit's own menu button, never under it. */
  right: calc(4 * var(--u) + 64px);
  bottom: calc(2.2 * var(--u));
}
.score-box .who .shirt {
  margin: 0 0 0 0.3em;
  font-size: 1em;
  line-height: 1.1;
  letter-spacing: 0;
}
.score-box .who b {
  font-size: calc(3 * var(--u));
  line-height: 1.4;
  color: var(--green);
}
.shots {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: calc(1 * var(--u));
}
.shots li {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: calc(0.6 * var(--u)) calc(0.6 * var(--u)) calc(1 * var(--u));
  border-radius: calc(1.6 * var(--u));
  background: rgba(20, 34, 92, 0.72);
  border-bottom: calc(0.5 * var(--u)) solid var(--tone, #fff);
  text-align: center;
}
.shots img {
  height: calc(12 * var(--u));
  width: auto;
  max-width: 100%;
  object-fit: contain;
}
.shots b {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(2.8 * var(--u));
  line-height: 1.15;
  color: var(--tone, #fff);
}
.shots span {
  font-size: max(1.7 * var(--u), var(--tiny));
  font-weight: 700;
  white-space: nowrap;
  color: #dbe8ff;
}
.shots span.key {
  font-family: var(--display);
  font-size: calc(2.2 * var(--u));
  color: #fff;
  background: rgba(255, 255, 255, 0.14);
  border-radius: calc(0.6 * var(--u));
  padding: 0 calc(0.8 * var(--u));
}
.shots .gold {
  --tone: var(--gold);
}
.shots .blue {
  --tone: #6fb7ff;
}
.shots .orange {
  --tone: #ff8a3d;
}
.shots .green {
  --tone: var(--green);
}
.steer {
  font-size: calc(1.9 * var(--u));
  font-weight: 700;
  color: #dbe8ff;
}
kbd {
  display: inline-block;
  min-width: 1.4em;
  margin: 0 0.12em;
  padding: 0 0.3em;
  border-radius: 0.3em;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.35);
  font-family: inherit;
  font-weight: 800;
  text-align: center;
}
.camera {
  font-size: calc(2.4 * var(--u));
  font-weight: 800;
  color: var(--gold);
}
.camera.ok {
  color: var(--green);
}
.actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: calc(1.6 * var(--u));
}
.btn {
  display: inline-flex;
  align-items: center;
  gap: calc(1 * var(--u));
  padding: calc(1.1 * var(--u)) calc(3 * var(--u));
  border-radius: calc(1.6 * var(--u));
  border: 3px solid rgba(255, 255, 255, 0.85);
  color: #fff;
  font-family: var(--display);
  font-size: calc(3.2 * var(--u));
  letter-spacing: 0.04em;
  transform: skewX(-6deg);
  cursor: pointer;
  min-height: 44px;
}
.btn.play {
  /* Dark enough for white letters. */
  background: #c94a06;
  box-shadow: 0 calc(0.6 * var(--u)) 0 #7a2600;
}
.btn:focus-visible {
  outline: 4px solid var(--gold);
  outline-offset: 4px;
}
.btn svg {
  width: 1em;
  height: 1em;
  fill: #fff;
}
.btn svg .stroke {
  fill: none;
  stroke: #fff;
  stroke-width: 2.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.btn small {
  font-family: 'WV Baloo', sans-serif;
  font-weight: 700;
  font-size: 0.5em;
  opacity: 0.85;
}
.best-chip {
  display: flex;
  flex-direction: column;
  padding: calc(0.6 * var(--u)) calc(1.6 * var(--u));
  border-radius: calc(1.4 * var(--u));
  background: rgba(255, 197, 49, 0.16);
  border: 2px solid rgba(255, 197, 49, 0.5);
}
.best-chip span {
  font-size: calc(1.5 * var(--u));
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--gold);
}
.best-chip b {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(3.4 * var(--u));
  color: var(--gold);
}
/* Results */
.stars {
  display: flex;
  align-items: center;
  gap: calc(0.6 * var(--u));
}
.stars svg {
  width: calc(5 * var(--u));
  height: calc(5 * var(--u));
  fill: rgba(255, 255, 255, 0.15);
  stroke: rgba(255, 255, 255, 0.3);
  stroke-width: 1.3;
}
.stars svg.mid {
  width: calc(6 * var(--u));
  height: calc(6 * var(--u));
}
.stars svg.lit {
  fill: var(--gold);
  stroke: #7a4a00;
  filter: drop-shadow(0 0 calc(1 * var(--u)) rgba(255, 197, 49, 0.7));
}
.headline {
  font-size: calc(7 * var(--u));
}
.stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: calc(1.2 * var(--u));
}
.stats div {
  padding: calc(1 * var(--u)) calc(1.6 * var(--u));
  border-radius: calc(1.6 * var(--u));
  background: rgba(255, 255, 255, 0.07);
  border: 2px solid rgba(255, 255, 255, 0.12);
  display: flex;
  flex-direction: column;
}
.stats span {
  font-size: calc(1.5 * var(--u));
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #9cc8ff;
}
.stats b {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(3.8 * var(--u));
}
.green {
  color: var(--green);
}
.gold {
  color: var(--gold);
}
.orange {
  color: var(--orange);
}
.badges {
  display: flex;
  flex-wrap: wrap;
  gap: calc(1.2 * var(--u));
}
.badges li {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(0.4 * var(--u));
  width: calc(10 * var(--u));
  font-size: calc(1.5 * var(--u));
  font-weight: 800;
  text-align: center;
}
.badges i {
  width: calc(5.4 * var(--u));
  height: calc(5.4 * var(--u));
  border-radius: 50%;
  border: 3px solid #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  --c: var(--gold);
  background: radial-gradient(circle at 35% 30%, #ffffff55, var(--c));
  box-shadow: 0 0 calc(1.8 * var(--u)) var(--c);
}
.badges .orange i {
  --c: var(--orange);
}
.badges .pink i {
  --c: #ff3d8b;
}
.badges .green i {
  --c: #1fbf55;
}
.badges svg {
  width: 55%;
  height: 55%;
  fill: none;
  stroke: #fff;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.confetti i {
  position: absolute;
  top: -4vh;
  left: calc(var(--n) * 4%);
  width: 1.1vh;
  height: 1.8vh;
  background: hsl(calc(var(--n) * 47deg) 95% 60%);
  animation: fall calc(2.4s + var(--n) * 0.07s) linear calc(var(--n) * -0.23s) infinite;
}
@keyframes fall {
  to {
    transform: translateY(110vh) rotate(720deg);
  }
}
/* ---- Gameplay HUD ---- */
.panel {
  position: absolute;
  background: var(--panel);
  border: 2px solid var(--edge);
  border-radius: calc(1.8 * var(--u));
  box-shadow: 0 calc(0.8 * var(--u)) calc(2.4 * var(--u)) rgba(0, 0, 0, 0.35);
}
.cell {
  display: flex;
  flex-direction: column;
  padding: calc(0.7 * var(--u)) calc(1.8 * var(--u)) calc(0.5 * var(--u));
}
.cell span {
  font-size: calc(1.4 * var(--u));
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #9cc8ff;
}
.cell b {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(4.2 * var(--u));
  line-height: 1;
}
.score-box {
  left: calc(2.2 * var(--u));
  top: calc(1.8 * var(--u));
  display: flex;
  overflow: hidden;
}
.score-box .level {
  background: var(--orange);
  align-items: center;
}
.score-box .level span {
  color: #2b0e00;
}
.time {
  position: absolute;
  left: 50%;
  top: calc(1.6 * var(--u));
  translate: -50% 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(0.3 * var(--u));
}
.time > span {
  font-size: calc(1.5 * var(--u));
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #cfe3ff;
  text-shadow: 0 3px 0 rgba(4, 8, 30, 0.9);
}
.clock {
  position: static;
  display: flex;
  align-items: center;
  gap: calc(1 * var(--u));
  padding: calc(0.5 * var(--u)) calc(2.6 * var(--u));
  border-color: var(--green);
}
.clock svg {
  width: calc(3 * var(--u));
  height: calc(3 * var(--u));
  fill: none;
  stroke: var(--green);
  stroke-width: 2.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.clock b {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(4.6 * var(--u));
  line-height: 1.05;
}
.clock.low {
  border-color: var(--orange);
}
.clock.low svg {
  stroke: var(--orange);
}
.right {
  position: absolute;
  right: calc(2.2 * var(--u));
  top: calc(1.8 * var(--u));
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: calc(0.8 * var(--u));
}
.rally-box {
  position: static;
  display: flex;
  overflow: hidden;
  text-align: right;
}
.rally-box .cell {
  align-items: flex-end;
}
.rally-box .best {
  background: rgba(255, 197, 49, 0.18);
  border-left: 2px solid rgba(255, 197, 49, 0.5);
}
.rally-box .best span,
.rally-box .best b {
  color: var(--gold);
}
.rally-box .best b {
  font-size: calc(3 * var(--u));
  line-height: 1.2;
}
.rally-box .cell span.green {
  color: #8dffb0;
}
.lives {
  display: flex;
  gap: calc(0.6 * var(--u));
}
.lives i {
  width: calc(3 * var(--u));
  height: calc(3 * var(--u));
  border-radius: 50%;
  border: 2px solid #fff;
  background:
    radial-gradient(circle at 35% 30%, #ffffffcc 0 18%, transparent 19%),
    conic-gradient(from 20deg, #ffd21a 0 33%, #1e6bff 0 66%, #ffd21a 0);
  transition:
    opacity 0.3s,
    transform 0.3s;
}
.lives i.lost {
  opacity: 0.2;
  transform: scale(0.75);
  filter: grayscale(1);
}
.status {
  left: calc(2.2 * var(--u));
  bottom: calc(2 * var(--u));
  display: flex;
  align-items: center;
  gap: calc(1.2 * var(--u));
  padding: calc(0.8 * var(--u)) calc(1.6 * var(--u)) calc(0.8 * var(--u)) calc(0.8 * var(--u));
  max-width: 30vw;
}
.status .figure {
  width: calc(8 * var(--u));
  height: calc(6 * var(--u));
  border-radius: calc(1 * var(--u));
  background: rgba(0, 0, 0, 0.45);
  border: 2px solid rgba(57, 255, 106, 0.6);
  stroke: var(--green);
}
.status div {
  display: flex;
  flex-direction: column;
}
.status b {
  display: flex;
  align-items: center;
  gap: calc(0.8 * var(--u));
  font-size: calc(1.8 * var(--u));
  font-weight: 800;
}
.status span {
  font-size: calc(1.5 * var(--u));
  font-weight: 600;
  color: #b9c9ef;
}
.dot {
  width: calc(1.2 * var(--u));
  height: calc(1.2 * var(--u));
  border-radius: 50%;
  background: var(--green);
  animation: pulse 1.6s ease-out infinite;
}
.status.warn .figure {
  border-color: var(--gold);
  stroke: var(--gold);
}
.status.warn .dot {
  background: var(--gold);
}
.status .keys {
  display: flex;
  flex-wrap: wrap;
  gap: calc(0.4 * var(--u)) calc(1.2 * var(--u));
  padding-left: calc(0.8 * var(--u));
  font-size: calc(1.6 * var(--u));
  font-weight: 700;
  color: #dbe8ff;
}
.cue {
  position: absolute;
  left: 50%;
  bottom: calc(2.2 * var(--u));
  translate: -50% 0;
  display: flex;
  align-items: center;
  gap: calc(1.4 * var(--u));
  padding: calc(1 * var(--u)) calc(2.6 * var(--u)) calc(1 * var(--u)) calc(1.2 * var(--u));
  border-radius: 999px;
  background: rgba(8, 14, 44, 0.86);
  border: 3px solid var(--orange);
  box-shadow: 0 calc(0.8 * var(--u)) calc(2.4 * var(--u)) rgba(0, 0, 0, 0.4);
  max-width: 44vw;
}
.cue.move {
  border-color: var(--blue);
}
.cue.now {
  border-color: var(--gold);
  box-shadow: 0 0 calc(2.4 * var(--u)) rgba(255, 197, 49, 0.55);
}
.cue-icon {
  flex: none;
  width: calc(5 * var(--u));
  height: calc(5 * var(--u));
  border-radius: 50%;
  background: var(--orange);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: bob 1.4s ease-in-out infinite;
}
.cue.move .cue-icon {
  background: var(--blue);
}
/* A move for the first time: with its picture, larger, and beside the player, not over them. */
.cue.taught {
  left: calc(2.2 * var(--u));
  bottom: calc(15 * var(--u));
  translate: none;
  border-radius: calc(3 * var(--u));
  border-color: var(--green);
  max-width: 34vw;
}
.cue-pose {
  height: calc(15 * var(--u));
  width: auto;
}
.cue.taught p {
  font-size: calc(3.4 * var(--u));
}
.cue.taught em {
  display: block;
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(4.6 * var(--u));
  line-height: 1.1;
}
.cue-icon svg {
  width: 60%;
  height: 60%;
  fill: none;
  stroke: #fff;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.cue p {
  font-size: calc(2.4 * var(--u));
  font-weight: 800;
}
.cue em {
  font-style: normal;
  color: var(--gold);
}
.pop {
  position: absolute;
  font-family: var(--display);
  font-weight: 400;
  white-space: nowrap;
  text-shadow:
    0 calc(0.4 * var(--u)) 0 #0a0f2e,
    0 0 calc(2.4 * var(--u)) currentColor;
  animation: pop 1.3s cubic-bezier(0.2, 1.6, 0.4, 1) forwards;
}
.pop.main {
  left: 58%;
  top: 25%;
  font-size: calc(5.8 * var(--u));
  color: var(--gold);
}
.pop.main.smash {
  color: var(--orange);
}
.pop.main.target {
  color: var(--green);
}
.pop.main.hit {
  color: #bfe9ff;
  font-size: calc(4.2 * var(--u));
}
.pop.main.miss {
  left: 50%;
  translate: -50% 0;
  color: #ff5a6e;
}
.pop.main.level {
  left: 50%;
  top: 18%;
  translate: -50% 0;
  color: var(--green);
}
.pop.points {
  left: 62%;
  top: 34%;
  font-size: calc(3.2 * var(--u));
  color: #fff;
}
.combo {
  left: 22%;
  top: 27%;
  display: flex;
  flex-direction: column;
  align-items: center;
  rotate: 3deg;
}
.combo span {
  font-size: calc(2.2 * var(--u));
  color: #fff;
}
.combo b {
  font-weight: 400;
  font-size: calc(6.4 * var(--u));
  line-height: 0.9;
  color: var(--green);
}
@keyframes pop {
  0% {
    transform: scale(0.5) rotate(-4deg);
    opacity: 0;
  }
  15% {
    transform: scale(1.08) rotate(-4deg);
    opacity: 1;
  }
  70% {
    transform: scale(1) rotate(-4deg);
    opacity: 1;
  }
  100% {
    transform: scale(1) translateY(-30%) rotate(-4deg);
    opacity: 0;
  }
}
@keyframes pulse {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(57, 255, 106, 0.55);
  }
  50% {
    box-shadow: 0 0 0 calc(1.2 * var(--u)) rgba(57, 255, 106, 0);
  }
}
@keyframes bob {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-12%);
  }
}
/* Phones upright: the cards take the full width and the moves sit two by two. */
@media (max-aspect-ratio: 1/1) {
  .wv {
    --u: min(1.6vw, 1.1vh);
  }
  .card {
    left: 4%;
    width: 92%;
  }
  .shots {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .wv.menu {
    background: rgba(6, 10, 36, 0.86);
  }
  .status,
  .cue {
    max-width: 90vw;
  }
  .status {
    bottom: calc(11 * var(--u));
  }
  .cue.taught {
    bottom: calc(24 * var(--u));
    max-width: 66vw;
  }
}
@media (prefers-reduced-motion: reduce) {
  .pop {
    animation: fade 1.3s linear forwards;
  }
  .dot,
  .cue-icon,
  .practice .arrows,
  .confetti i {
    animation: none;
  }
  .confetti,
  .impact {
    display: none;
  }
}
@keyframes fade {
  0%,
  70% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
</style>
