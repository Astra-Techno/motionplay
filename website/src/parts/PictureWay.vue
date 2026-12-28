<script setup lang="ts">
/**
 * What becomes of a camera picture: picture, 33 points, game. The numbers in it are explained in
 * the list beneath. Drawn for a light ground.
 */
defineProps<{ alt: string; legend: readonly string[] }>();

/** The 33 points of the body model, on a player who raises a hand. */
const p = [
  [100, 41],
  [104, 36],
  [107, 36],
  [110, 37],
  [96, 36],
  [93, 36],
  [90, 37],
  [114, 40],
  [86, 40],
  [105, 48],
  [95, 48],
  [127, 74],
  [73, 74],
  [148, 50],
  [58, 106],
  [150, 14],
  [48, 134],
  [147, 2],
  [43, 146],
  [152, 0],
  [48, 148],
  [156, 6],
  [53, 142],
  [117, 142],
  [83, 142],
  [122, 186],
  [76, 184],
  [128, 228],
  [70, 226],
  [122, 236],
  [76, 234],
  [140, 238],
  [58, 236],
] as const;
const bones = [
  [11, 12],
  [11, 13],
  [13, 15],
  [15, 17],
  [15, 19],
  [15, 21],
  [12, 14],
  [14, 16],
  [16, 18],
  [16, 20],
  [16, 22],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [27, 29],
  [27, 31],
  [29, 31],
  [24, 26],
  [26, 28],
  [28, 30],
  [28, 32],
  [30, 32],
  [9, 10],
] as const;
</script>

<template>
  <figure>
    <svg viewBox="18 0 968 356" role="img" :aria-label="alt">
      <defs>
        <clipPath id="way-frame"><rect x="20" y="56" width="280" height="296" /></clipPath>
      </defs>
      <!-- The camera picture: a room, and somebody in it. -->
      <rect class="room" x="20" y="56" width="280" height="296" />
      <g clip-path="url(#way-frame)">
        <path class="back" d="M20 278h280v74H20zM42 92h66v88H42zM246 196h54v82h-54z" />
        <g class="body" transform="translate(60 82)">
          <circle cx="100" cy="40" r="22" />
          <path class="trunk" d="M127 74 73 74 83 142 117 142z" />
          <path class="limb" d="M127 76 148 50 151 8M73 76 58 106 47 140" />
          <path class="leg" d="M116 142 122 186 128 230 142 236M84 142 76 184 70 228 56 234" />
        </g>
      </g>
      <path class="corner" d="M20 92V56h36M264 56h36v36M300 316v36h-36M56 352H20v-36" />
      <!-- It ends here. -->
      <path class="arrow" d="M316 204h42m-13-11 13 11-13 11" />
      <!-- Only points are left. -->
      <rect class="empty" x="374" y="56" width="280" height="296" />
      <g transform="translate(414 82)">
        <path
          v-for="[a, b] in bones"
          :key="`${a}-${b}`"
          class="bone"
          :d="`M${p[a]![0]} ${p[a]![1]} ${p[b]![0]} ${p[b]![1]}`"
        />
        <circle
          v-for="([x, y], i) in p"
          :key="i"
          class="point"
          :cx="x"
          :cy="y"
          :r="i < 11 ? 2 : 4"
        />
      </g>
      <path class="arrow" d="M670 204h42m-13-11 13 11-13 11" />
      <!-- The screen. -->
      <path class="stand" d="M854 312v28M808 346h92" />
      <rect class="screen" x="728" y="100" width="252" height="206" />
      <path class="ground" d="M734 258h240v42H734z" />
      <path class="target" d="M900 128h44v44h-44z" />
      <g transform="translate(793 126) scale(.58)">
        <circle class="hero" cx="100" cy="40" r="24" />
        <path class="hero trunk" d="M127 74 73 74 83 142 117 142z" />
        <path class="limb hero-line" d="M127 76 148 50 151 8M73 76 58 106 47 140" />
        <path
          class="leg hero-line"
          d="M116 142 122 186 128 230 142 236M84 142 76 184 70 228 56 234"
        />
      </g>
      <text x="24" y="34">1</text>
      <text x="374" y="34">2</text>
      <text x="728" y="34">3</text>
    </svg>
    <ol>
      <li v-for="(l, i) in legend" :key="l">
        <b>{{ i + 1 }}</b> {{ l }}
      </li>
    </ol>
  </figure>
</template>

<style scoped>
figure {
  display: grid;
  gap: 24px;
}
svg {
  width: 100%;
  height: auto;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.room {
  fill: #dfe5ee;
}
.back {
  fill: #cbd4e0;
}
.body {
  fill: #5b687b;
  stroke: #5b687b;
}
.trunk {
  stroke-width: 14;
}
.limb {
  fill: none;
  stroke-width: 15;
}
.leg {
  fill: none;
  stroke-width: 19;
}
.body circle {
  stroke: none;
}
.corner,
.arrow {
  fill: none;
  stroke: var(--text);
  stroke-width: 3;
}
.empty {
  fill: var(--ink);
}
.bone {
  stroke: rgb(56 189 248 / 55%);
  stroke-width: 2.5;
}
.point {
  fill: #fff;
}
.screen {
  fill: var(--deep);
  stroke: var(--text);
  stroke-width: 8;
}
.stand {
  fill: none;
  stroke: var(--text);
  stroke-width: 8;
}
.ground {
  fill: #2b3b52;
}
.target {
  fill: none;
  stroke: var(--sky);
  stroke-width: 4;
}
.hero {
  fill: #fff;
  stroke: #fff;
}
circle.hero {
  stroke: none;
}
.hero-line {
  stroke: #fff;
}
text {
  fill: var(--blue);
  font: 600 30px/1 var(--head);
}
ol {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px clamp(16px, 2.4vw, 32px);
  font-size: 16px;
  line-height: 1.5;
}
b {
  color: var(--blue);
  font-family: var(--head);
}
@media (max-width: 700px) {
  text {
    font-size: 44px;
  }
  ol {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media print {
  svg {
    max-width: 130mm;
    print-color-adjust: exact;
  }
  ol {
    font-size: 10.5pt;
  }
}
</style>
