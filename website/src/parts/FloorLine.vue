<template>
  <!-- The play area on the floor, as in all pictures: the sign of the brand, whatever its name. -->
  <svg class="floor" viewBox="0 0 900 300" preserveAspectRatio="xMinYMax meet" aria-hidden="true">
    <path
      d="M176 34H716q20 0 32 15L874 252q18 28-16 28H22q-34 0-12-26L146 48q12-14 30-14Z"
      vector-effect="non-scaling-stroke"
    />
  </svg>
</template>

<style scoped>
.floor {
  position: absolute;
  bottom: -40px;
  left: -5%;
  width: min(60%, 860px);
  fill: none;
  stroke: rgb(255 255 255 / 30%);
  stroke-width: 2;
  pointer-events: none;
}
/* On small screens the list reaches the foot: no line behind words. */
@media (max-width: 1000px) {
  .floor {
    display: none;
  }
}
</style>
