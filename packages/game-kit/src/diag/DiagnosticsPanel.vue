<script setup lang="ts">
/**
 * All the numbers over a game, for whoever runs the evening: large enough for a TV, in a corner, and
 * only when asked for (the game's menu, the D key, or Settings). For players it is never on.
 */
import { computed } from 'vue';
import type { PlayerLockView } from '@mp/motion-core';
import type { DiagnosticsView } from '../input/diagnostics';
import type { DiagnosticsReport } from './collector';

const props = defineProps<{
  report: DiagnosticsReport;
  diag: DiagnosticsView;
  people: PlayerLockView | null;
}>();

const say = (v: number | null, unit = ''): string => (v === null ? 'not measured' : `${v}${unit}`);
const PROFILE = {
  balanced: 'Balanced',
  low_latency: 'Low delay',
  high_accuracy: 'High accuracy',
  low_device: 'Light',
} as const;
type Level = '' | 'near' | 'off';
/** Green, near, or off the target of the plan (docs/commercial-edition/PERFORMANCE_REPORT.md). */
const under = (v: number | null, good: number, fair: number): Level =>
  v === null ? '' : v <= good ? '' : v <= fair ? 'near' : 'off';
const over = (v: number | null, good: number, fair: number): Level =>
  v === null ? '' : v >= good ? '' : v >= fair ? 'near' : 'off';
const r = computed(() => props.report);
</script>

<template>
  <dl class="diagnostics" data-testid="tracking-test" aria-label="Diagnostics">
    <dt>Camera</dt>
    <dd :class="over(r.cameraFps, 20, 12)">
      <span data-testid="diag-camera-hz">{{ say(r.cameraFps) }}</span>
      {{ r.cameraFps === null ? '' : 'pictures/s' }}
      <small v-if="diag.videoWidth">{{ diag.videoWidth }}×{{ diag.videoHeight }}</small>
    </dd>
    <dt>Tracking</dt>
    <dd :class="over(r.readingsPerSecond, 20, 10)">
      <span data-testid="diag-processed-hz">{{ r.readingsPerSecond }}</span> readings/s
      <b v-if="diag.stalled">STALLED</b>
    </dd>
    <dt>Body model</dt>
    <dd>{{ say(r.inferenceMs, ' ms') }}</dd>
    <dt>Drawing</dt>
    <dd :class="over(r.renderFps, 30, 24)">{{ r.renderFps }} fps</dd>
    <dt>Frame time</dt>
    <dd>{{ say(r.frameMsAvg) }} ms · 95 % under {{ say(r.frameMsP95) }} ms</dd>
    <dt>Network, there and back</dt>
    <dd :class="under(r.roundTripMs, 60, 120)">{{ say(r.roundTripMs, ' ms') }}</dd>
    <dt>Move to picture</dt>
    <dd :class="under(r.latencyEstimateMs, 150, 220)" data-testid="diag-latency">
      {{ r.latencyEstimateMs === null ? 'not measured' : `about ${r.latencyEstimateMs} ms` }}
      <small>estimate, without the TV’s own delay</small>
    </dd>
    <dt>Confidence</dt>
    <dd :class="over(r.confidence, 70, 50)">{{ say(r.confidence, ' %') }}</dd>
    <dt>Left out</dt>
    <dd>{{ r.dropped }} pictures · {{ r.late }} late readings</dd>
    <dt>Interruptions</dt>
    <dd>{{ r.interruptions }}</dd>
    <dt>Memory</dt>
    <dd>{{ say(r.memoryMb, ' MB') }}</dd>
    <dt>Profile</dt>
    <dd data-testid="diag-profile">{{ PROFILE[r.profile] }}</dd>
    <dt>Picture</dt>
    <dd>{{ r.tier }} · {{ diag.engine }}</dd>
    <template v-if="diag.phoneJitterMs !== undefined">
      <dt>Phone</dt>
      <dd data-testid="diag-phone-route">
        <template v-if="diag.processedHz === 0">Waiting for poses</template>
        <template v-else
          >{{ diag.backend === 'phone-direct' ? 'Direct' : 'Server relay' }} ·
          {{ diag.videoWidth }}×{{ diag.videoHeight }} {{ diag.orientation }}</template
        >
      </dd>
      <dt>Delivery</dt>
      <dd data-testid="diag-phone-delay">
        {{ diag.phoneJitterMs }} ms jitter · {{ diag.phoneStaleFrames }} stale
        {{ diag.phoneStaleFrames === 1 ? 'pose' : 'poses' }} skipped
      </dd>
    </template>
    <template v-else-if="diag.appDelayMs">
      <dt>Camera to game</dt>
      <dd data-testid="diag-app-delay">
        {{ diag.appDelayMs.p50 }} ms · 95 % under {{ diag.appDelayMs.p95 }} ms
      </dd>
    </template>
    <template v-if="people">
      <dt>People</dt>
      <dd data-testid="diag-people">
        {{ people.people }} seen · {{ people.locked ? 'locked on the player' : 'not locked' }}
        <template v-if="!people.following"> · player not seen</template>
      </dd>
    </template>
  </dl>
</template>

<style scoped>
.diagnostics {
  position: absolute;
  /* Over the menu's button and under the camera's corner; the open menu lies on top. */
  right: 2vw;
  bottom: calc(5.5vh + var(--menu-button, 2.6rem));
  z-index: 4;
  display: grid;
  grid-template-columns: auto auto;
  gap: 0.15em 1.1em;
  margin: 0;
  padding: 0.6em 0.9em;
  border-radius: 0.6rem;
  background: rgba(8, 12, 24, 0.86);
  color: #fff;
  /* 24 px on a TV of 1080 lines: an operator reads it standing nearer than the players. */
  font:
    600 max(0.7rem, 2.2vmin) / 1.28 ui-sans-serif,
    system-ui,
    sans-serif;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
dt {
  opacity: 0.75;
}
dd {
  margin: 0;
}
small {
  font-size: 0.85em;
  opacity: 0.75;
}
.near {
  color: #ffd23c;
}
.off,
b {
  color: #ff9a8a;
}
</style>
