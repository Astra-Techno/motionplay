<script setup lang="ts">
/** The studio's screens: choose, agree, count down, record, look at the clip and keep it. */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { inWords, useRemoteRows, vFitScreen } from '@mp/game-kit';
import { change, look, surprise, wear } from './hud';
import { act, lengths, studio } from './studio';
import { hairStyles, outfits } from './twin/look';
import { words } from './words';

const props = defineProps<{ body: boolean; where: string; copying: boolean }>();
const root = ref<HTMLElement | null>(null);
const file = ref<HTMLInputElement | null>(null);
const panel = computed(() => ['setup', 'consent', 'review', 'failed'].includes(studio.step));
/** While a clip is recorded there is only Stop; with the keyboard the arrows dance. */
const walked = computed(() => panel.value || (studio.step === 'record' && props.body));
const remote = useRemoteRows(root, { active: () => walked.value, enterPresses: () => true });
const focus = () => void nextTick(() => walked.value && remote.focusPrimary());
onMounted(focus);
watch(() => studio.step, focus);

function picked(): void {
  const chosen = file.value?.files?.[0];
  if (chosen) act.pickSong(chosen);
  if (file.value) file.value.value = ''; // the same file can be chosen again
}
const styleName = computed(() => hairStyles.find((s) => s.id === look.value.style)!.name);
</script>

<template>
  <div ref="root" class="st" :data-studio="studio.step">
    <div v-if="panel" v-fit-screen class="fit">
      <section v-if="studio.step === 'setup'" class="card" data-testid="st-setup">
        <h1>STUDIO</h1>
        <p class="lead">Dance as long as you like. Record a clip when you are ready.</p>
        <div class="row" data-row role="group" aria-label="Music">
          <span class="what">Music</span>
          <button type="button" :aria-pressed="!studio.song" @click="act.ourSong()">
            Our song
          </button>
          <button
            type="button"
            :aria-pressed="!!studio.song"
            data-testid="st-song"
            @click="file?.click()"
          >
            {{ studio.loading ? 'Reading…' : studio.song || 'My own…' }}
          </button>
          <button v-if="studio.song" type="button" data-testid="st-listen" @click="act.listen()">
            {{ studio.playing ? 'Stop' : 'Listen' }}
          </button>
          <input
            ref="file"
            type="file"
            accept="audio/*,video/mp4,.mp3,.m4a,.wav,.ogg,.mp4"
            data-testid="st-file"
            hidden
            @change="picked"
          />
        </div>
        <div class="row" data-row role="group" aria-label="Your twin">
          <span class="what">Twin</span>
          <button type="button" @click="wear(change('outfit'))">
            {{ outfits[look.outfit]!.name }}
          </button>
          <button type="button" @click="wear(change('style'))">{{ styleName }}</button>
          <button type="button" @click="wear(surprise())">Surprise me</button>
        </div>
        <div v-if="studio.canRecord" class="row" data-row role="group" aria-label="Length">
          <span class="what">Clip</span>
          <button
            v-for="s in lengths"
            :key="s"
            type="button"
            :aria-pressed="studio.seconds === s"
            :data-testid="'st-' + s"
            @click="studio.seconds = s"
          >
            {{ s }} s
          </button>
        </div>
        <div v-if="studio.hasCamera" class="row" data-row role="group" aria-label="In the clip">
          <span class="what">In it</span>
          <button type="button" :aria-pressed="!studio.camera" @click="act.showCamera(false)">
            Only the twin
          </button>
          <button
            type="button"
            :aria-pressed="studio.camera"
            data-testid="st-camera"
            @click="act.showCamera(true)"
          >
            Me and the twin
          </button>
        </div>
        <p v-else class="note" data-testid="st-no-camera">
          To be in the clip yourself, open the studio on the phone or tablet that films you.
        </p>
        <p v-if="studio.note" class="note" role="status" data-testid="st-note">{{ studio.note }}</p>
        <div class="row" data-row>
          <button
            v-if="studio.canRecord"
            type="button"
            class="go"
            data-primary
            data-testid="st-record"
            :disabled="studio.loading"
            @click="studio.step = 'consent'"
          >
            <i></i>RECORD
          </button>
          <button type="button" data-testid="st-back" @click="act.close()">Back</button>
        </div>
        <p v-if="!studio.canRecord" class="note">
          This device cannot record a video. Dancing here still works.
        </p>
      </section>

      <section v-else-if="studio.step === 'consent'" class="card" data-testid="st-consent">
        <h1>{{ studio.camera ? 'MAY WE FILM?' : 'READY?' }}</h1>
        <p v-if="studio.camera" class="lead">
          The camera films everybody in the picture. Has everybody said yes, and a parent for every
          child?
        </p>
        <p v-else class="lead">
          Only the twin and the music go into the clip. Nobody in the room is filmed.
        </p>
        <p class="note">
          The clip stays on this device. It is not sent anywhere, and it is gone when you leave,
          unless you save it.
        </p>
        <div class="row" data-row>
          <button type="button" class="go" data-testid="st-yes" @click="act.begin()">
            <i></i>{{ studio.camera ? 'YES, FILM US' : 'START' }}
          </button>
          <button type="button" data-primary data-testid="st-no" @click="studio.step = 'setup'">
            {{ studio.camera ? 'No' : 'Not yet' }}
          </button>
        </div>
      </section>

      <section v-else-if="studio.step === 'review'" class="card wide" data-testid="st-review">
        <video
          :src="studio.url"
          controls
          autoplay
          loop
          playsinline
          disablepictureinpicture
          data-testid="st-video"
        ></video>
        <div class="row" data-row>
          <button
            type="button"
            class="go"
            data-primary
            data-testid="st-save"
            :disabled="studio.saving || !!studio.saved"
            @click="act.save()"
          >
            {{ studio.saved ? 'SAVED' : studio.saving ? 'SAVING…' : 'SAVE' }}
          </button>
          <button type="button" data-testid="st-again" @click="act.again()">
            {{ studio.saved ? 'New clip' : 'Delete and try again' }}
          </button>
          <button type="button" @click="act.close()">Done</button>
        </div>
        <p v-if="studio.goesIn !== null" class="note" role="status" data-testid="st-goes">
          {{ inWords(words.clipGoes).replace('{n}', String(studio.goesIn)) }}
        </p>
        <p v-if="studio.saved || studio.note" class="note" role="status" data-testid="st-saved">
          {{ studio.saved || studio.note }}
        </p>
      </section>

      <section v-else class="card" data-testid="st-failed">
        <h1>NO CLIP</h1>
        <p class="lead">{{ studio.note }}</p>
        <div class="row" data-row>
          <button type="button" class="go" data-primary @click="act.again()">TRY AGAIN</button>
          <button type="button" @click="act.close()">Back</button>
        </div>
      </section>
    </div>

    <p v-if="studio.step === 'count'" class="count" data-testid="st-count" role="status">
      {{ studio.count }}
    </p>
    <div v-if="studio.step === 'record'" class="live" data-row data-testid="st-live">
      <span class="dot"></span>REC {{ Math.ceil(studio.left) }}
      <button type="button" data-testid="st-stop" @click="act.stop()">Stop</button>
    </div>
    <p v-if="studio.step === 'making'" class="live" role="status">One moment…</p>
    <p
      v-if="body && !copying && where && !panel && studio.step !== 'making'"
      class="where"
      role="status"
    >
      {{ where }}
    </p>
  </div>
</template>

<style scoped>
.st,
.fit {
  position: absolute;
  inset: 0;
}
h1,
p {
  margin: 0;
}
.card {
  position: absolute;
  left: 4%;
  top: 50%;
  translate: 0 -50%;
  box-sizing: border-box;
  width: min(92%, calc(56 * var(--u)));
  padding: calc(3 * var(--u));
  display: flex;
  flex-direction: column;
  gap: calc(1.9 * var(--u));
  border-radius: calc(3 * var(--u));
  background: rgba(24, 14, 62, 0.9);
  pointer-events: auto;
}
h1 {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(6.4 * var(--u));
  line-height: 1;
  color: var(--gold);
}
.lead {
  font-size: calc(2.6 * var(--u));
}
.note {
  font-size: calc(2 * var(--u));
  color: #d9ccff;
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: calc(1 * var(--u));
}
.what {
  width: calc(7 * var(--u));
  font-size: calc(2 * var(--u));
  color: #d9ccff;
}
button {
  min-height: 44px;
  padding: calc(0.7 * var(--u)) calc(1.8 * var(--u));
  border: 2px solid rgba(255, 255, 255, 0.28);
  border-radius: 999px;
  background: rgba(122, 92, 214, 0.38);
  color: #fff;
  font: inherit;
  font-size: calc(2.2 * var(--u));
  cursor: pointer;
}
button[aria-pressed='true'] {
  color: #2a1503;
  background: var(--gold);
  border-color: var(--gold);
}
button:disabled {
  opacity: 0.6;
}
button:focus-visible {
  outline: 4px solid var(--teal);
  outline-offset: 3px;
}
.go {
  display: inline-flex;
  align-items: center;
  gap: 0.5em;
  padding: calc(1 * var(--u)) calc(3 * var(--u));
  border: 3px solid rgba(255, 255, 255, 0.85);
  background: var(--coral);
  color: #35081a;
  font-family: var(--display);
  font-size: calc(3.2 * var(--u));
}
.go i,
.dot {
  width: 0.62em;
  height: 0.62em;
  border-radius: 50%;
  background: #fff;
}
.count {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-family: var(--display);
  font-size: calc(30 * var(--u));
  text-shadow: 0 calc(1 * var(--u)) calc(3 * var(--u)) rgba(24, 14, 62, 0.8);
}
.live {
  position: absolute;
  left: 50%;
  top: calc(2 * var(--u));
  translate: -50% 0;
  display: flex;
  align-items: center;
  gap: 0.6em;
  padding: 0.35em 0.5em 0.35em 1em;
  border-radius: 999px;
  background: rgba(24, 14, 62, 0.8);
  font-size: calc(2.6 * var(--u));
  pointer-events: auto;
}
.live .dot {
  background: #ff4d4d;
}
.where {
  position: absolute;
  left: 50%;
  bottom: calc(2 * var(--u));
  translate: -50% 0;
  padding: 0.35em 1em;
  border-radius: 999px;
  background: rgba(24, 14, 62, 0.8);
  color: var(--gold);
  font-size: calc(2.4 * var(--u));
}
.wide {
  left: 50%;
  translate: -50% -50%;
  width: auto;
  max-width: 92vw;
  align-items: center;
}
video {
  max-width: 84vw;
  max-height: 62vh;
  border-radius: calc(1.6 * var(--u));
  background: #000;
}
@media (max-aspect-ratio: 1/1) {
  .st {
    --u: min(1.75vw, 0.95vh);
  }
  .card {
    left: 50%;
    top: auto;
    bottom: 2vh;
    translate: -50% 0;
  }
  .wide {
    top: 50%;
    bottom: auto;
    translate: -50% -50%;
  }
}
</style>
