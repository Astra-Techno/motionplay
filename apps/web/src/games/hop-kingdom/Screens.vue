<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { PanelRow } from '@mp/game-kit';
import './screens.css';
defineOptions({ name: 'HopScreens' });
const props = defineProps<{
  phase: string;
  source: string;
  hint: string;
  progress: number;
  feetHidden: boolean;
  panel: readonly PanelRow[];
  message: string;
  remaining: number;
  score: number;
}>();
const emit = defineEmits<{
  preview: [el: HTMLElement | null];
  start: [];
  recalibrate: [event: MouseEvent];
}>();
const preview = ref<HTMLElement | null>(null);
watch(preview, (el) => emit('preview', el), { flush: 'post' });
const ready = computed(() => props.hint === 'ok');
const guide = computed(
  () =>
    ({
      no_body: 'Step into view',
      stand_still: 'Hold still · ' + Math.round(props.progress * 100) + '%',
      step_back: 'Step back to show your hips',
      come_closer: 'Move a little closer',
      ok: 'Ready · Raise a hand to start',
    })[props.hint],
);
const metrics = computed(() => Object.fromEntries(props.panel.map((row) => [row.key, row.value])));
const coins = computed(() => String(metrics.value.coins ?? 0).padStart(3, '0'));
const hearts = computed(() => Number(metrics.value.hearts ?? 5));
const frenzy = computed(() => Number(metrics.value.frenzy ?? 0));
const charge = computed(() => Number(metrics.value.charge ?? 0));
const rank = computed(() =>
  props.score >= 500 || Number(metrics.value.best) >= 25
    ? 'Kingdom Champion'
    : props.score >= 230
      ? 'Bridge Explorer'
      : 'Meadow Hopper',
);
const clock = computed(() => {
  const s = Math.ceil(props.remaining / 1000);
  return [Math.floor(s / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');
});
const mode = computed(() =>
  props.phase === 'ready'
    ? props.source === 'keyboard'
      ? 'title'
      : 'camera'
    : props.phase === 'playing'
      ? frenzy.value
        ? 'frenzy'
        : 'hud'
      : props.phase,
);
function choose(source: string) {
  const url = new URL(location.href);
  url.searchParams.set('source', source);
  location.assign(url);
}
</script>
<template>
  <div
    v-if="phase !== 'paused' && phase !== 'countdown'"
    class="hop"
    :class="{ strike: metrics.window }"
    :data-screen="mode"
  >
    <div
      v-if="mode === 'finished'"
      class="relative w-full min-h-[1024px] overflow-hidden flex items-center justify-center p-gutter-xl"
    >
      <!-- Full-Bleed Celebratory 3D Finale Backdrop -->
      <img
        src="./art/bell.png"
        alt="Kid hero leaping to ring the golden castle bell under celebratory fireworks"
        class="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
      />

      <!-- Soft Scrim for TV Readability -->
      <div class="absolute inset-0 bg-hud-pill/55 pointer-events-none"></div>

      <!-- Centered Celebration Overlay Card -->
      <main class="relative z-10 w-full max-w-4xl">
        <article
          data-component-id="card-action"
          class="rounded-lg bg-hud-pill/95 text-on-hud-pill p-gutter-xl shadow-2xl border border-gold-accent/60 flex flex-col items-center gap-gutter-lg"
        >
          <!-- Top Rank Crest & Finale Headline -->
          <header class="flex flex-col items-center text-center gap-gutter-sm">
            <div
              class="w-28 h-28 rounded-full overflow-hidden border-4 border-gold-accent shadow-xl bg-hud-pill finale-float"
            >
              <div
                v-if="rank !== 'Kingdom Champion'"
                class="medal"
                :class="{ bridge: rank === 'Bridge Explorer' }"
              ></div>
              <img
                v-else
                src="./art/crest.png"
                alt="Victory crest"
                class="w-full h-full object-cover"
              />
            </div>
            <span
              data-component-id="badge-numeric"
              role="status"
              class="inline-flex items-center justify-center rounded-full bg-gold-accent text-on-gold-accent px-gutter-md py-gutter-xs font-label text-label-lg shadow-sm"
            >
              <span>90s QUEST COMPLETE</span>
            </span>
            <h1
              data-component-id="typography-display"
              class="font-display text-display-lg text-gold-accent tracking-wide"
            >
              CASTLE BELL RUNG!
            </h1>
            <p class="font-title text-title-md text-on-hud-pill">
              Rank Earned: {{ rank }} · {{ score }} points
            </p>
          </header>

          <!-- 3-Column TV-Readable Stats Row -->
          <section
            class="w-full grid grid-cols-3 gap-gutter-md items-stretch"
            aria-label="Round Summary Stats"
          >
            <!-- Total Coins -->
            <div
              class="rounded-md bg-dark-surface-container p-gutter-lg border border-dark-outline/30 flex flex-col items-center justify-center gap-gutter-xs text-center"
            >
              <span
                class="material-symbols-outlined text-gold-accent text-headline-lg"
                style="font-variation-settings: &#39;FILL&#39; 1;"
                aria-hidden="true"
                >monetization_on</span
              >
              <span class="font-mono text-mono-metric text-on-hud-pill tabular-nums">{{
                coins
              }}</span>
              <span class="font-label text-label-lg text-dark-on-surface-variant">Total Coins</span>
            </div>

            <!-- Longest Streak -->
            <div
              class="rounded-md bg-dark-surface-container p-gutter-lg border border-dark-outline/30 flex flex-col items-center justify-center gap-gutter-xs text-center"
            >
              <span
                class="material-symbols-outlined text-gold-accent text-headline-lg"
                style="font-variation-settings: &#39;FILL&#39; 1;"
                aria-hidden="true"
                >local_fire_department</span
              >
              <span class="font-mono text-mono-metric text-on-hud-pill tabular-nums"
                >x{{ metrics.best }}</span
              >
              <span class="font-label text-label-lg text-dark-on-surface-variant"
                >Longest Streak</span
              >
            </div>

            <!-- Heart Berries Remaining -->
            <div
              class="rounded-md bg-dark-surface-container p-gutter-lg border border-dark-outline/30 flex flex-col items-center justify-center gap-gutter-xs text-center"
            >
              <span
                class="material-symbols-outlined text-heart-ruby text-headline-lg"
                style="font-variation-settings: &#39;FILL&#39; 1;"
                aria-hidden="true"
                >favorite</span
              >
              <span class="font-mono text-mono-metric text-on-hud-pill tabular-nums"
                >{{ hearts }} / 5</span
              >
              <span class="font-label text-label-lg text-dark-on-surface-variant"
                >Heart Berries</span
              >
            </div>
          </section>

          <!-- Rank Progression Ladder -->
          <section
            class="w-full rounded-full bg-dark-surface-container px-gutter-lg py-gutter-sm border border-dark-outline/30 flex items-center justify-between gap-gutter-md"
            aria-label="Kingdom Rank Tiers"
          >
            <div class="flex items-center gap-gutter-xs">
              <span
                class="material-symbols-outlined text-emerald-kick text-title-md"
                style="font-variation-settings: &#39;FILL&#39; 1;"
                aria-hidden="true"
                >check_circle</span
              >
              <span class="font-label text-label-lg text-dark-on-surface-variant"
                >Meadow Hopper</span
              >
            </div>
            <span
              class="material-symbols-outlined text-dark-outline text-title-md"
              aria-hidden="true"
              >chevron_right</span
            >
            <div
              :class="{ locked: rank === 'Meadow Hopper' }"
              class="flex items-center gap-gutter-xs"
            >
              <span
                class="material-symbols-outlined text-emerald-kick text-title-md"
                style="font-variation-settings: &#39;FILL&#39; 1;"
                aria-hidden="true"
                >check_circle</span
              >
              <span class="font-label text-label-lg text-dark-on-surface-variant"
                >Bridge Explorer</span
              >
            </div>
            <span
              class="material-symbols-outlined text-dark-outline text-title-md"
              aria-hidden="true"
              >chevron_right</span
            >
            <div
              :class="{ locked: rank !== 'Kingdom Champion' }"
              class="flex items-center gap-gutter-xs"
            >
              <span
                class="material-symbols-outlined text-gold-accent text-title-md"
                style="font-variation-settings: &#39;FILL&#39; 1;"
                aria-hidden="true"
                >workspace_premium</span
              >
              <span class="font-label text-label-lg text-gold-accent">Kingdom Champion</span>
            </div>
          </section>

          <!-- Actions -->
          <footer class="flex items-center justify-center gap-gutter-md pt-gutter-xs">
            <button
              type="button"
              class="rounded-full bg-gold-accent text-on-gold-accent px-gutter-xl py-gutter-md font-title text-title-md shadow-lg hover:opacity-95 transition-opacity flex items-center gap-gutter-sm"
              @click="$emit('start')"
            >
              <span
                class="material-symbols-outlined text-title-md"
                style="font-variation-settings: &#39;FILL&#39; 1;"
                aria-hidden="true"
                >replay</span
              >
              <span>Play Again</span>
            </button>
            <button
              type="button"
              class="rounded-full bg-dark-surface-container-high text-on-hud-pill px-gutter-xl py-gutter-md font-title text-title-md border border-dark-outline/40 hover:opacity-95 transition-opacity flex items-center gap-gutter-sm"
              @click="choose('keyboard')"
            >
              <span class="material-symbols-outlined text-title-md" aria-hidden="true">home</span>
              <span>Back to Menu</span>
            </button>
          </footer>
        </article>
      </main>
    </div>
    <div
      v-if="mode === 'camera'"
      class="relative w-full min-h-[1024px] overflow-hidden flex flex-col justify-between gap-gutter-md p-gutter-lg"
    >
      <!-- Soft World Backdrop Scrim -->
      <img
        src="./art/title.png"
        alt=""
        aria-hidden="true"
        class="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none opacity-30"
      />
      <div class="absolute inset-0 bg-hud-pill/75 pointer-events-none"></div>

      <!-- Top Utility Bar -->
      <header class="relative z-10 w-full flex items-center justify-between gap-gutter-md">
        <div
          class="rounded-full bg-hud-pill/90 text-on-hud-pill px-gutter-lg py-gutter-sm border border-sky-arch/40 shadow-lg flex items-center gap-gutter-sm"
        >
          <span
            class="material-symbols-outlined text-sky-arch text-title-md"
            style="font-variation-settings: &#39;FILL&#39; 1;"
            aria-hidden="true"
            >videocam</span
          >
          <span class="font-label text-label-lg text-on-hud-pill"
            >Camera Calibration · 2–3m Living-Room Setup</span
          >
        </div>

        <div
          class="rounded-full bg-hud-pill/90 text-on-hud-pill px-gutter-lg py-gutter-sm border border-emerald-kick/50 shadow-lg flex items-center gap-gutter-sm"
        >
          <span
            data-component-id="badge-dot"
            role="status"
            :aria-label="guide"
            class="inline-block w-3 h-3 rounded-full bg-emerald-kick"
          ></span>
          <span class="font-label text-label-lg text-on-hud-pill"
            >{{ ready ? 'Body Tracking Ready' : 'Finding Player' }} · 3-Lane Floor Zone</span
          >
        </div>
      </header>

      <!-- Main Calibration Workspace -->
      <main class="relative z-10 w-full grid grid-cols-12 gap-gutter-lg items-stretch my-auto">
        <!-- Left 7 Columns: Live Camera Framing Viewport -->
        <section
          aria-label="Camera Framing Preview"
          class="col-span-7 rounded-lg bg-dark-surface-container border-2 border-sky-arch/60 overflow-hidden relative shadow-2xl min-h-[500px] flex flex-col justify-between p-gutter-md"
        >
          <div ref="preview" class="absolute inset-0"></div>

          <!-- Subtle Framing Top & Bottom Scrims -->
          <div
            class="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-hud-pill/80 to-transparent pointer-events-none"
          ></div>
          <div
            class="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-hud-pill/90 to-transparent pointer-events-none"
          ></div>

          <!-- Top Camera Status Badges -->
          <div class="relative z-10 flex items-center justify-between gap-gutter-sm">
            <div
              class="rounded-full bg-hud-pill/90 text-on-hud-pill px-gutter-md py-gutter-xs border border-dark-outline/40 flex items-center gap-gutter-xs"
            >
              <span class="material-symbols-outlined text-sky-arch text-label-lg" aria-hidden="true"
                >center_focus_strong</span
              >
              <span class="font-label text-label-lg text-on-hud-pill">LIVE CAMERA FRAMING</span>
            </div>

            <div
              class="rounded-full bg-emerald-kick text-on-emerald-kick px-gutter-md py-gutter-xs font-label text-label-lg shadow-sm flex items-center gap-gutter-xs"
            >
              <span
                class="material-symbols-outlined text-label-lg"
                style="font-variation-settings: &#39;FILL&#39; 1;"
                aria-hidden="true"
                >{{ ready ? 'check_circle' : 'center_focus_strong' }}</span
              >
              <span>{{ guide }}</span>
            </div>
          </div>

          <!-- Center Framing Zone Brackets -->
          <div
            class="relative z-10 flex-1 flex items-center justify-center py-gutter-md pointer-events-none"
          >
            <div class="w-56 h-80 relative">
              <span
                class="absolute top-0 left-0 w-7 h-7 border-t-4 border-l-4 border-sky-arch rounded-tl-sm"
              ></span>
              <span
                class="absolute top-0 right-0 w-7 h-7 border-t-4 border-r-4 border-sky-arch rounded-tr-sm"
              ></span>
              <span
                class="absolute bottom-0 left-0 w-7 h-7 border-b-4 border-l-4 border-emerald-kick rounded-bl-sm"
              ></span>
              <span
                class="absolute bottom-0 right-0 w-7 h-7 border-b-4 border-r-4 border-emerald-kick rounded-br-sm"
              ></span>
            </div>
          </div>

          <!-- Bottom 3-Lane Floor Zone Guide -->
          <div
            class="relative z-10 grid grid-cols-3 gap-gutter-sm"
            aria-label="3-Lane Floor Calibration"
          >
            <div
              class="rounded-md bg-hud-pill/90 text-on-hud-pill px-gutter-md py-gutter-sm border border-dark-outline/40 flex items-center justify-center text-center"
            >
              <span class="font-label text-label-lg text-dark-on-surface-variant">LEFT LANE</span>
            </div>
            <div
              class="rounded-md bg-hud-pill/95 text-gold-accent px-gutter-md py-gutter-sm border-2 border-gold-accent flex items-center justify-center text-center shadow-lg"
            >
              <span class="font-label text-label-lg text-gold-accent">{{
                ready ? 'CENTER · READY' : 'CENTER'
              }}</span>
            </div>
            <div
              class="rounded-md bg-hud-pill/90 text-on-hud-pill px-gutter-md py-gutter-sm border border-dark-outline/40 flex items-center justify-center text-center"
            >
              <span class="font-label text-label-lg text-dark-on-surface-variant">RIGHT LANE</span>
            </div>
          </div>
        </section>

        <!-- Right 5 Columns: Calibration Checklist & Start Controls -->
        <article
          data-component-id="card-action"
          class="col-span-5 rounded-lg bg-hud-pill/95 text-on-hud-pill p-gutter-xl shadow-2xl border border-gold-accent/50 flex flex-col justify-between gap-gutter-md"
        >
          <header class="flex flex-col gap-gutter-xs">
            <span
              data-component-id="badge-numeric"
              role="status"
              class="self-start inline-flex items-center justify-center rounded-full bg-gold-accent text-on-gold-accent px-gutter-md py-gutter-xs font-label text-label-lg shadow-sm"
            >
              <span>PRE-RUN READY CHECK</span>
            </span>

            <h1
              data-component-id="typography-display"
              class="font-display text-display-lg text-gold-accent tracking-wide text-balance"
            >
              LINE UP TO PLAY!
            </h1>

            <p class="font-body text-body-md text-dark-on-surface-variant text-pretty">
              Stand in the center lane so the camera sees you from head to ankles before the
              90-second quest begins.
            </p>
          </header>

          <!-- 3-Point Calibration Checklist -->
          <section class="flex flex-col gap-gutter-sm" aria-label="Calibration Checks">
            <div
              class="rounded-md bg-dark-surface-container px-gutter-md py-gutter-sm border border-emerald-kick/40 flex items-center justify-between gap-gutter-sm"
            >
              <span class="font-label text-label-lg text-on-hud-pill"
                >Aim for 2–3m from the camera</span
              >
              <span
                class="material-symbols-outlined text-emerald-kick text-title-md"
                style="font-variation-settings: &#39;FILL&#39; 1;"
                aria-hidden="true"
                >{{ ready ? 'check_circle' : 'center_focus_strong' }}</span
              >
            </div>

            <div
              class="rounded-md bg-dark-surface-container px-gutter-md py-gutter-sm border border-emerald-kick/40 flex items-center justify-between gap-gutter-sm"
            >
              <span class="font-label text-label-lg text-on-hud-pill">{{
                !ready
                  ? 'Show shoulders and hips'
                  : feetHidden
                    ? 'Feet hidden · punch to kick'
                    : 'Body tracking ready'
              }}</span>
              <span
                class="material-symbols-outlined text-emerald-kick text-title-md"
                style="font-variation-settings: &#39;FILL&#39; 1;"
                aria-hidden="true"
                >{{ ready ? 'check_circle' : 'center_focus_strong' }}</span
              >
            </div>

            <div
              class="rounded-md bg-dark-surface-container px-gutter-md py-gutter-sm border border-emerald-kick/40 flex items-center justify-between gap-gutter-sm"
            >
              <span class="font-label text-label-lg text-on-hud-pill"
                >Check space for side steps</span
              >
              <span
                class="material-symbols-outlined text-emerald-kick text-title-md"
                style="font-variation-settings: &#39;FILL&#39; 1;"
                aria-hidden="true"
                >{{ ready ? 'check_circle' : 'center_focus_strong' }}</span
              >
            </div>
          </section>

          <!-- 4-Move Tracking Preview -->
          <section class="grid grid-cols-4 gap-gutter-xs" aria-label="Tracked Body Moves">
            <div
              class="rounded-md bg-dark-surface-container p-gutter-sm border border-gold-accent/40 flex flex-col items-center gap-gutter-xs text-center"
            >
              <span class="w-3 h-3 rounded-full bg-gold-accent"></span>
              <span class="font-label text-label-lg text-on-hud-pill">Punch</span>
            </div>
            <div
              class="rounded-md bg-dark-surface-container p-gutter-sm border border-heart-ruby/40 flex flex-col items-center gap-gutter-xs text-center"
            >
              <span class="w-3 h-3 rounded-full bg-heart-ruby"></span>
              <span class="font-label text-label-lg text-on-hud-pill">Jump</span>
            </div>
            <div
              class="rounded-md bg-dark-surface-container p-gutter-sm border border-sky-arch/40 flex flex-col items-center gap-gutter-xs text-center"
            >
              <span class="w-3 h-3 rounded-full bg-sky-arch"></span>
              <span class="font-label text-label-lg text-on-hud-pill">Duck</span>
            </div>
            <div
              class="rounded-md bg-dark-surface-container p-gutter-sm border border-emerald-kick/40 flex flex-col items-center gap-gutter-xs text-center"
            >
              <span class="w-3 h-3 rounded-full bg-emerald-kick"></span>
              <span class="font-label text-label-lg text-on-hud-pill">Kick</span>
            </div>
          </section>

          <!-- Actions -->
          <footer class="flex flex-col gap-gutter-sm pt-gutter-xs">
            <button
              :disabled="!ready"
              type="button"
              class="w-full rounded-full bg-gold-accent text-on-gold-accent px-gutter-xl py-gutter-md font-title text-title-md shadow-lg hover:opacity-95 transition-opacity flex items-center justify-center gap-gutter-sm"
              @click="$emit('start')"
            >
              <span
                class="material-symbols-outlined text-title-md"
                style="font-variation-settings: &#39;FILL&#39; 1;"
                aria-hidden="true"
                >play_arrow</span
              >
              <span>{{ ready ? 'Start Quest' : guide }}</span>
            </button>

            <div class="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                class="rounded-full bg-dark-surface-container-high text-on-hud-pill px-gutter-md py-gutter-sm font-label text-label-lg border border-dark-outline/40 hover:opacity-95 transition-opacity flex items-center justify-center gap-gutter-xs"
                @click="$emit('recalibrate', $event)"
              >
                <span class="material-symbols-outlined text-label-lg" aria-hidden="true"
                  >refresh</span
                >
                <span>Recalibrate</span>
              </button>

              <button
                type="button"
                class="rounded-full bg-dark-surface-container-high text-on-hud-pill px-gutter-md py-gutter-sm font-label text-label-lg border border-dark-outline/40 hover:opacity-95 transition-opacity flex items-center justify-center gap-gutter-xs"
                @click="choose('keyboard')"
              >
                <span class="material-symbols-outlined text-label-lg" aria-hidden="true"
                  >keyboard</span
                >
                <span>Keyboard Mode</span>
              </button>
            </div>
          </footer>
        </article>
      </main>

      <!-- Bottom Safe-Area Note -->
      <footer class="relative z-10 w-full flex items-center justify-between gap-gutter-md">
        <div
          class="rounded-full bg-hud-pill/90 text-dark-on-surface-variant px-gutter-lg py-gutter-xs border border-dark-outline/30"
        >
          <span class="font-label text-label-lg text-dark-on-surface-variant"
            >Tip: Keep bright windows behind the TV so your silhouette stays crisp.</span
          >
        </div>
        <div
          class="rounded-full bg-hud-pill/90 text-on-hud-pill px-gutter-lg py-gutter-xs border border-dark-outline/30"
        >
          <span class="font-label text-label-lg text-on-hud-pill">90s Round · Ages 4–10</span>
        </div>
      </footer>
    </div>
    <div
      v-if="mode === 'hud'"
      class="relative w-full min-h-[1024px] overflow-hidden flex flex-col justify-between"
    >
      <!-- Full-Bleed 3D Gameplay Stage -->

      <!-- Top Scrim for TV Distance HUD Legibility -->
      <div
        class="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-hud-pill/75 via-hud-pill/30 to-transparent pointer-events-none"
      ></div>

      <!-- Top Living-Room TV HUD Bar -->
      <header class="relative z-10 w-full px-gutter-xl pt-gutter-lg">
        <div class="grid grid-cols-12 items-start gap-gutter-md">
          <!-- Top-Left: 5 Heart Berries -->
          <div class="col-span-4 flex justify-start">
            <article
              data-component-id="hud-hearts-pill"
              class="rounded-full bg-hud-pill/85 text-on-hud-pill px-gutter-lg py-gutter-md shadow-xl border border-dark-outline/30 flex items-center gap-gutter-sm"
              :aria-label="hearts + ' hearts left'"
            >
              <span
                v-for="n in 5"
                :key="n"
                class="material-symbols-outlined text-headline-lg"
                :class="n <= hearts ? 'text-heart-ruby frenzy-float' : 'text-dark-outline/40'"
                aria-hidden="true"
                >favorite</span
              >
            </article>
          </div>

          <!-- Top-Center: Action Banner & 10-Segment Star-Berry Frenzy Meter -->
          <div class="col-span-4 flex justify-center">
            <article
              data-component-id="hud-frenzy-banner"
              class="w-full rounded-lg bg-hud-pill/90 text-on-hud-pill px-gutter-lg py-gutter-md shadow-xl border border-gold-accent/50 flex flex-col items-center gap-gutter-sm"
            >
              <h1 class="font-display text-headline-lg text-gold-accent tracking-wide text-center">
                {{ metrics.cue }}
              </h1>

              <!-- 10-Segment Star-Berry Progress Bar -->
              <div class="w-full flex flex-col gap-gutter-xs">
                <div
                  class="grid grid-cols-10 gap-gutter-xs w-full"
                  role="progressbar"
                  :aria-valuenow="charge"
                  aria-valuemin="0"
                  aria-valuemax="10"
                  aria-label="Star-Berry Frenzy Meter"
                >
                  <div
                    v-for="n in 10"
                    :key="n"
                    class="h-3 rounded-full"
                    :class="n <= charge ? 'bg-gold-accent' : 'bg-dark-surface-container-high'"
                  ></div>
                </div>
                <div class="flex items-center justify-between">
                  <span
                    class="font-label text-label-lg text-on-hud-pill flex items-center gap-gutter-xs"
                  >
                    <span
                      class="material-symbols-outlined text-gold-accent text-title-md"
                      style="font-variation-settings: &#39;FILL&#39; 1;"
                      aria-hidden="true"
                      >star</span
                    >
                    STAR-BERRY FRENZY
                  </span>
                  <span class="font-mono text-label-lg text-gold-accent tabular-nums"
                    >{{ charge }}/10</span
                  >
                </div>
              </div>
            </article>
          </div>

          <!-- Top-Right: Coin Counter & Streak Badge -->
          <div class="col-span-4 flex justify-end">
            <article
              :key="coins"
              data-component-id="hud-coins-pill"
              class="rounded-full bg-hud-pill/85 text-on-hud-pill px-gutter-lg py-gutter-md shadow-xl border border-dark-outline/30 flex items-center gap-gutter-md"
            >
              <div class="flex items-center gap-gutter-sm">
                <span
                  class="material-symbols-outlined text-gold-accent text-display-lg-mobile"
                  style="font-variation-settings: &#39;FILL&#39; 1;"
                  aria-hidden="true"
                  >monetization_on</span
                >
                <span class="font-mono text-mono-metric text-on-hud-pill tabular-nums">{{
                  coins
                }}</span>
              </div>
              <span
                data-component-id="badge-numeric"
                role="status"
                class="inline-flex items-center justify-center rounded-full bg-gold-accent text-on-gold-accent px-gutter-md py-gutter-xs font-label text-label-lg shadow-sm"
              >
                <span>x{{ metrics.streak }} STREAK</span>
              </span>
            </article>
          </div>
        </div>
      </header>

      <!-- Mid-Screen Diegetic World-Space Score Popup -->
      <main class="relative z-10 flex-1 w-full pointer-events-none">
        <div
          v-if="message"
          :key="score"
          :style="{ left: 50 + Number(metrics.lane) * 18 + '%' }"
          class="pop absolute left-[26%] top-[26%] flex flex-col items-center"
        >
          <div
            class="rounded-full bg-hud-pill/90 px-gutter-md py-gutter-xs border border-gold-accent/60 shadow-xl"
          >
            <span
              data-component-id="typography-display"
              class="font-display text-display-lg text-gold-accent"
            >
              {{ message }}
            </span>
          </div>
        </div>
      </main>

      <!-- Bottom Safe-Area: Color-Coded Move Key & 90s Castle Bell Timer -->
      <footer
        class="relative z-10 w-full px-gutter-xl pb-gutter-lg flex items-end justify-between gap-gutter-md"
      >
        <!-- Color-Coded 3D Halo Legend -->
        <div
          class="rounded-full bg-hud-pill/80 text-on-hud-pill px-gutter-lg py-gutter-sm shadow-lg border border-dark-outline/30 flex items-center gap-gutter-lg"
        >
          <div class="flex items-center gap-gutter-xs">
            <span class="inline-block w-3 h-3 rounded-full bg-gold-accent"></span>
            <span class="font-label text-label-lg text-on-hud-pill"
              >{{ source === 'keyboard' ? 'F · ' : '' }}Punch Cube</span
            >
          </div>
          <div class="flex items-center gap-gutter-xs">
            <span class="inline-block w-3 h-3 rounded-full bg-heart-ruby"></span>
            <span class="font-label text-label-lg text-on-hud-pill"
              >{{ source === 'keyboard' ? '↑ · ' : '' }}Jump Beetle</span
            >
          </div>
          <div class="flex items-center gap-gutter-xs">
            <span class="inline-block w-3 h-3 rounded-full bg-sky-arch"></span>
            <span class="font-label text-label-lg text-on-hud-pill"
              >{{ source === 'keyboard' ? '↓ · ' : '' }}Duck Owl</span
            >
          </div>
          <div class="flex items-center gap-gutter-xs">
            <span class="inline-block w-3 h-3 rounded-full bg-emerald-kick"></span>
            <span class="font-label text-label-lg text-on-hud-pill"
              >{{ source === 'keyboard' ? 'K · ' : '' }}Kick Shell</span
            >
          </div>
        </div>

        <!-- 90-Second Castle Bell Countdown -->
        <div
          class="rounded-full bg-hud-pill/85 text-on-hud-pill px-gutter-lg py-gutter-sm shadow-lg border border-dark-outline/30 flex items-center gap-gutter-sm"
        >
          <span
            class="material-symbols-outlined text-gold-accent text-title-md"
            style="font-variation-settings: &#39;FILL&#39; 1;"
            aria-hidden="true"
            >notifications_active</span
          >
          <span class="font-mono text-title-md text-on-hud-pill tabular-nums">{{ clock }}</span>
        </div>
      </footer>
    </div>
    <div
      v-if="mode === 'frenzy'"
      class="relative w-full min-h-[1024px] overflow-hidden flex flex-col justify-between"
    >
      <!-- Full-Bleed Star-Berry Frenzy 3D Gameplay Stage -->

      <!-- Top Scrim for TV Distance HUD Legibility -->
      <div
        class="absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-hud-pill/80 via-hud-pill/35 to-transparent pointer-events-none"
      ></div>

      <!-- Top Living-Room TV HUD Bar (Frenzy Active State) -->
      <header class="relative z-10 w-full px-gutter-xl pt-gutter-lg">
        <div class="grid grid-cols-12 items-start gap-gutter-md">
          <!-- Top-Left: 5/5 Full Heart Berries -->
          <div class="col-span-4 flex justify-start">
            <article
              data-component-id="hud-hearts-pill"
              class="rounded-full bg-hud-pill/90 text-on-hud-pill px-gutter-lg py-gutter-md shadow-xl border border-dark-outline/30 flex items-center gap-gutter-sm"
              :aria-label="hearts + ' hearts left'"
            >
              <span
                v-for="n in 5"
                :key="n"
                class="material-symbols-outlined text-headline-lg"
                :class="n <= hearts ? 'text-heart-ruby frenzy-float' : 'text-dark-outline/40'"
                aria-hidden="true"
                >favorite</span
              >
            </article>
          </div>

          <!-- Top-Center: Active ★ STAR FRENZY 2X ★ Banner & 8s Countdown Drain -->
          <div class="col-span-4 flex justify-center">
            <article
              data-component-id="hud-frenzy-active-banner"
              class="w-full rounded-lg bg-hud-pill/95 text-on-hud-pill px-gutter-lg py-gutter-md shadow-2xl border-2 border-gold-accent flex flex-col items-center gap-gutter-sm"
            >
              <div class="flex items-center gap-gutter-sm">
                <span
                  class="material-symbols-outlined text-gold-accent text-headline-lg-mobile frenzy-float"
                  style="font-variation-settings: &#39;FILL&#39; 1;"
                  aria-hidden="true"
                  >auto_awesome</span
                >
                <h1
                  class="font-display text-headline-lg text-gold-accent tracking-wide text-center"
                >
                  STAR FRENZY 2X!
                </h1>
                <span
                  class="material-symbols-outlined text-gold-accent text-headline-lg-mobile frenzy-float"
                  style="font-variation-settings: &#39;FILL&#39; 1;"
                  aria-hidden="true"
                  >auto_awesome</span
                >
              </div>

              <!-- 8-Second Countdown Drain Bar -->
              <div class="w-full flex flex-col gap-gutter-xs">
                <div
                  class="w-full h-3.5 rounded-full bg-dark-surface-container-high overflow-hidden p-0.5 border border-gold-accent/40"
                  role="progressbar"
                  :aria-valuenow="Math.round(frenzy / 80)"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  aria-label="Star-Berry Frenzy 8-second countdown"
                >
                  <div
                    :style="{ width: frenzy / 80 + '%' }"
                    class="h-full rounded-full bg-gold-accent"
                  ></div>
                </div>
                <div class="flex items-center justify-between">
                  <span class="font-label text-label-lg text-gold-accent">{{
                    metrics.cue === 'GET READY!' ? 'DOUBLE POINTS ACTIVE' : metrics.cue
                  }}</span>
                  <span class="font-mono text-label-lg text-on-hud-pill tabular-nums"
                    >{{ (frenzy / 1000).toFixed(1) }}s</span
                  >
                </div>
              </div>
            </article>
          </div>

          <!-- Top-Right: Coin Counter, Streak & 2X Multiplier -->
          <div class="col-span-4 flex justify-end">
            <article
              :key="coins"
              data-component-id="hud-coins-pill"
              class="rounded-full bg-hud-pill/90 text-on-hud-pill px-gutter-lg py-gutter-md shadow-xl border border-gold-accent/60 flex items-center gap-gutter-md"
            >
              <div class="flex items-center gap-gutter-sm">
                <span
                  class="material-symbols-outlined text-gold-accent text-display-lg-mobile"
                  style="font-variation-settings: &#39;FILL&#39; 1;"
                  aria-hidden="true"
                  >monetization_on</span
                >
                <span class="font-mono text-mono-metric text-on-hud-pill tabular-nums">{{
                  coins
                }}</span>
              </div>
              <span
                data-component-id="badge-numeric"
                role="status"
                class="inline-flex items-center justify-center rounded-full bg-gold-accent text-on-gold-accent px-gutter-md py-gutter-xs font-label text-label-lg shadow-sm"
              >
                <span>x{{ metrics.streak }} · 2X</span>
              </span>
            </article>
          </div>
        </div>
      </header>

      <!-- Mid-Screen Diegetic World-Space Doubled Score Popup -->
      <main class="relative z-10 flex-1 w-full pointer-events-none">
        <div
          v-if="message"
          :key="score"
          :style="{ left: 50 + Number(metrics.lane) * 18 + '%' }"
          class="pop absolute left-[24%] top-[24%] flex flex-col items-center gap-gutter-xs"
        >
          <div
            class="rounded-full bg-hud-pill/95 px-gutter-lg py-gutter-xs border-2 border-gold-accent shadow-2xl flex items-center gap-gutter-sm"
          >
            <span
              data-component-id="typography-display"
              class="font-display text-display-lg text-gold-accent"
            >
              {{ message }}
            </span>
            <span
              v-if="metrics.doubled"
              class="rounded-full bg-gold-accent text-on-gold-accent px-gutter-sm py-gutter-xs font-label text-label-lg"
              >2X</span
            >
          </div>
        </div>
      </main>

      <!-- Bottom Safe-Area: Color-Coded Move Key & 90s Castle Bell Timer -->
      <footer
        class="relative z-10 w-full px-gutter-xl pb-gutter-lg flex items-end justify-between gap-gutter-md"
      >
        <!-- Color-Coded 3D Halo Legend -->
        <div
          class="rounded-full bg-hud-pill/85 text-on-hud-pill px-gutter-lg py-gutter-sm shadow-lg border border-dark-outline/30 flex items-center gap-gutter-lg"
        >
          <div class="flex items-center gap-gutter-xs">
            <span class="inline-block w-3 h-3 rounded-full bg-gold-accent"></span>
            <span class="font-label text-label-lg text-on-hud-pill"
              >{{ source === 'keyboard' ? 'F · ' : '' }}Punch Cube</span
            >
          </div>
          <div class="flex items-center gap-gutter-xs">
            <span class="inline-block w-3 h-3 rounded-full bg-heart-ruby"></span>
            <span class="font-label text-label-lg text-on-hud-pill"
              >{{ source === 'keyboard' ? '↑ · ' : '' }}Jump Beetle</span
            >
          </div>
          <div class="flex items-center gap-gutter-xs">
            <span class="inline-block w-3 h-3 rounded-full bg-sky-arch"></span>
            <span class="font-label text-label-lg text-on-hud-pill"
              >{{ source === 'keyboard' ? '↓ · ' : '' }}Duck Owl</span
            >
          </div>
          <div class="flex items-center gap-gutter-xs">
            <span class="inline-block w-3 h-3 rounded-full bg-emerald-kick"></span>
            <span class="font-label text-label-lg text-on-hud-pill"
              >{{ source === 'keyboard' ? 'K · ' : '' }}Kick Shell</span
            >
          </div>
        </div>

        <!-- 90-Second Castle Bell Countdown -->
        <div
          class="rounded-full bg-hud-pill/90 text-on-hud-pill px-gutter-lg py-gutter-sm shadow-lg border border-gold-accent/40 flex items-center gap-gutter-sm"
        >
          <span
            class="material-symbols-outlined text-gold-accent text-title-md"
            style="font-variation-settings: &#39;FILL&#39; 1;"
            aria-hidden="true"
            >notifications_active</span
          >
          <span class="font-mono text-title-md text-on-hud-pill tabular-nums">{{ clock }}</span>
        </div>
      </footer>
    </div>
    <div
      v-if="mode === 'title'"
      class="relative w-full min-h-[1024px] overflow-hidden flex flex-col justify-between p-gutter-xl"
    >
      <!-- Full-Bleed Promotional Key Art Backdrop -->
      <img
        src="./art/title.png"
        alt="Kid adventurer leaping on a sunlit stone castle bridge toward a golden mystery cube, spinning coins, and the castle victory bell"
        class="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
      />

      <!-- Left-Weighted Gradient Scrim so Right-Side Art Shines -->
      <div
        class="absolute inset-0 bg-gradient-to-r from-hud-pill/85 via-hud-pill/45 to-transparent pointer-events-none"
      ></div>

      <!-- Top Utility Bar -->
      <header class="relative z-10 w-full flex items-center justify-between gap-gutter-md">
        <div
          class="rounded-full bg-hud-pill/90 text-on-hud-pill px-gutter-lg py-gutter-sm border border-gold-accent/40 shadow-lg flex items-center gap-gutter-sm"
        >
          <span
            class="material-symbols-outlined text-gold-accent text-title-md"
            style="font-variation-settings: &#39;FILL&#39; 1;"
            aria-hidden="true"
            >castle</span
          >
          <span class="font-label text-label-lg text-on-hud-pill">90s Platformer · Ages 4–10</span>
        </div>

        <div
          class="rounded-full bg-hud-pill/90 text-on-hud-pill px-gutter-lg py-gutter-sm border border-dark-outline/30 shadow-lg flex items-center gap-gutter-sm"
        >
          <span
            class="material-symbols-outlined text-heart-ruby text-title-md"
            style="font-variation-settings: &#39;FILL&#39; 1;"
            aria-hidden="true"
            >favorite</span
          >
          <span class="font-label text-label-lg text-on-hud-pill"
            >5 Heart Berries · Star Frenzy 2X</span
          >
        </div>
      </header>

      <!-- Left-Anchored Start Menu Hero Card -->
      <main class="relative z-10 w-full max-w-xl my-auto">
        <article
          data-component-id="card-action"
          class="rounded-lg bg-hud-pill/95 text-on-hud-pill p-gutter-xl shadow-2xl border border-gold-accent/50 flex flex-col gap-gutter-lg"
        >
          <header class="flex flex-col gap-gutter-sm">
            <span
              data-component-id="badge-numeric"
              role="status"
              class="self-start inline-flex items-center justify-center rounded-full bg-gold-accent text-on-gold-accent px-gutter-md py-gutter-xs font-label text-label-lg shadow-sm"
            >
              <span>LIVING-ROOM TV QUEST</span>
            </span>

            <h1
              data-component-id="typography-display"
              class="font-display text-display-lg text-gold-accent tracking-wide text-balance"
            >
              HOP KINGDOM: COIN QUEST
            </h1>

            <p class="font-body text-body-md text-on-hud-pill text-pretty">
              Smash gold mystery cubes, stomp waddling beetles, and race across the castle bridge to
              ring the Victory Bell.
            </p>
          </header>

          <!-- 5-Move Body Control Strip -->
          <section class="grid grid-cols-5 gap-gutter-sm" aria-label="Body Moves">
            <div
              class="rounded-md bg-dark-surface-container p-gutter-sm border border-gold-accent/40 flex flex-col items-center gap-gutter-xs text-center"
            >
              <span class="w-3 h-3 rounded-full bg-gold-accent"></span>
              <span class="font-label text-label-lg text-on-hud-pill">Punch</span>
            </div>
            <div
              class="rounded-md bg-dark-surface-container p-gutter-sm border border-heart-ruby/40 flex flex-col items-center gap-gutter-xs text-center"
            >
              <span class="w-3 h-3 rounded-full bg-heart-ruby"></span>
              <span class="font-label text-label-lg text-on-hud-pill">Jump</span>
            </div>
            <div
              class="rounded-md bg-dark-surface-container p-gutter-sm border border-sky-arch/40 flex flex-col items-center gap-gutter-xs text-center"
            >
              <span class="w-3 h-3 rounded-full bg-sky-arch"></span>
              <span class="font-label text-label-lg text-on-hud-pill">Duck</span>
            </div>
            <div
              class="rounded-md bg-dark-surface-container p-gutter-sm border border-emerald-kick/40 flex flex-col items-center gap-gutter-xs text-center"
            >
              <span class="w-3 h-3 rounded-full bg-emerald-kick"></span>
              <span class="font-label text-label-lg text-on-hud-pill">Kick</span>
            </div>
            <div
              class="rounded-md bg-dark-surface-container p-gutter-sm border border-dark-outline/40 flex flex-col items-center gap-gutter-xs text-center"
            >
              <span class="w-3 h-3 rounded-full bg-gold-accent"></span>
              <span class="font-label text-label-lg text-on-hud-pill">Dodge</span>
            </div>
          </section>

          <!-- Primary Actions -->
          <footer class="flex items-center gap-gutter-md pt-gutter-xs">
            <button
              type="button"
              class="rounded-full bg-gold-accent text-on-gold-accent px-gutter-xl py-gutter-md font-title text-title-md shadow-lg hover:opacity-95 transition-opacity flex items-center gap-gutter-sm"
              @click="choose('webcam')"
            >
              <span
                class="material-symbols-outlined text-title-md"
                style="font-variation-settings: &#39;FILL&#39; 1;"
                aria-hidden="true"
                >play_arrow</span
              >
              <span>Start Quest</span>
            </button>
            <button
              type="button"
              class="rounded-full bg-dark-surface-container-high text-on-hud-pill px-gutter-lg py-gutter-md font-title text-title-md border border-dark-outline/40 hover:opacity-95 transition-opacity flex items-center gap-gutter-sm"
              @click="$emit('start')"
            >
              <span class="material-symbols-outlined text-title-md" aria-hidden="true"
                >keyboard</span
              >
              <span>Keyboard Mode</span>
            </button>
          </footer>
        </article>
      </main>

      <!-- Bottom Spacer -->
      <div class="h-4 pointer-events-none"></div>
    </div>
  </div>
</template>
