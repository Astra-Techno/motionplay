<script setup lang="ts">
/**
 * The safety guidelines' plan from above: 3 x 3 metres, the camera 2.5 metres from the player,
 * others behind a line, the way out free. One metre is 100 units. The numbers are explained beside it.
 */
import { useSite } from '../site';

defineProps<{ alt: string; legend: readonly string[] }>();
const { lang } = useSite();
/** Measures stay on one line. */
const whole = (s: string) => s.replace(/(\d) x (\d) /g, '$1\u00a0x\u00a0$2\u00a0');
const waiting = [170, 215, 262, 304, 350] as const;
</script>

<template>
  <figure>
    <svg viewBox="0 0 560 600" role="img" :aria-label="alt">
      <rect class="room" x="2" y="2" width="556" height="596" />
      <rect class="screen" x="150" y="26" width="220" height="14" />
      <rect class="area" x="110" y="128" width="300" height="300" />
      <!-- The camera and what it sees. -->
      <path class="view" d="M400 66 96 428H424z" />
      <circle class="camera" cx="400" cy="66" r="11" />
      <path class="far" d="M392 76 268 290" />
      <circle class="player" cx="260" cy="304" r="22" />
      <path class="arms" d="M224 304h72" />
      <!-- The width of the area. -->
      <path class="measure" d="M110 104h300M110 96v16M410 96v16" />
      <path class="line" d="M60 478h400" />
      <circle v-for="x in waiting" :key="x" class="others" :cx="x" cy="526" r="16" />
      <path class="way" d="M506 60v470m-13-15 13 15 13-15" />
      <g class="size">
        <text x="132" y="92">{{ lang === 'ta' ? '3 மீ' : '3 m' }}</text>
        <text x="346" y="204">{{ lang === 'ta' ? '2.5 மீ' : '2.5 m' }}</text>
      </g>
      <g class="number">
        <text x="122" y="42">1</text>
        <text x="424" y="75">2</text>
        <text x="260" y="352">3</text>
        <text x="132" y="414">4</text>
        <text x="60" y="466">5</text>
        <text x="526" y="300">6</text>
      </g>
    </svg>
    <ol>
      <li v-for="(l, i) in legend" :key="l">
        <b>{{ i + 1 }}</b> <span>{{ whole(l) }}</span>
      </li>
    </ol>
  </figure>
</template>

<style scoped>
figure {
  display: grid;
  grid-template-columns: minmax(0, 11fr) minmax(0, 9fr);
  gap: 24px clamp(20px, 3vw, 44px);
  align-items: end;
}
svg {
  width: 100%;
  height: auto;
  fill: none;
}
.room {
  fill: #eef2f7;
  stroke: #b9c4d3;
  stroke-width: 2;
}
.screen,
.player {
  fill: var(--text);
}
.area {
  fill: #fff;
  stroke: var(--text);
  stroke-width: 3;
}
.view {
  fill: rgb(37 99 235 / 9%);
}
.camera {
  fill: var(--blue);
}
.far {
  stroke: var(--blue);
  stroke-width: 2.5;
  stroke-dasharray: 3 8;
  stroke-linecap: round;
}
.arms {
  stroke: var(--text);
  stroke-width: 12;
  stroke-linecap: round;
}
.measure {
  stroke: #5b687b;
  stroke-width: 2;
}
.line {
  stroke: var(--blue);
  stroke-width: 6;
}
.others {
  fill: #9aa7b8;
}
.way {
  stroke: #5b687b;
  stroke-width: 4;
  stroke-linejoin: round;
}
text {
  font-family: var(--head);
  font-weight: 600;
}
.size text {
  fill: #3d4a5c;
  font-size: 19px;
}
.number text {
  fill: var(--blue);
  font-size: 25px;
  text-anchor: middle;
}
li {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  padding-block: 11px;
  border-top: 1px solid var(--line);
  font-size: 16px;
  line-height: 1.45;
}
b {
  color: var(--blue);
  font-family: var(--head);
}
@media (max-width: 700px) {
  figure {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media print {
  figure {
    grid-template-columns: 78mm minmax(0, 1fr);
  }
  li {
    padding-block: 2mm;
    font-size: 10.5pt;
  }
}
</style>
