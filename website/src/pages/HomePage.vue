<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink } from 'vue-router';
import BookCall from '../parts/BookCall.vue';
import HeroRoom from '../parts/HeroRoom.vue';
import HowTo from '../parts/HowTo.vue';
import MoveStart from '../parts/MoveStart.vue';
import PlaceTabs from '../parts/PlaceTabs.vue';
import PlannerForm from '../parts/PlannerForm.vue';
import TwinTry from '../parts/TwinTry.vue';
import { games } from '../games';
import { useSite } from '../site';

const { t, to } = useSite();
const twin = ref<InstanceType<typeof TwinTry> | null>(null);
const part = ref<HTMLElement | null>(null);
/** From the first screen straight into it: the press there also asks for the camera. */
function tryIt() {
  part.value?.scrollIntoView({ block: 'start' });
  void twin.value?.begin();
}
</script>

<template>
  <div>
    <HeroRoom @try="tryIt" />
    <section ref="part" class="band dance">
      <div class="wrap">
        <TwinTry ref="twin">
          <h2>{{ t.try.title }}</h2>
          <p class="lead">{{ t.try.lead }}</p>
        </TwinTry>
      </div>
    </section>
    <MoveStart />
    <section id="places" class="band on-light">
      <div class="wrap block">
        <h2>{{ t.places.title }}</h2>
        <PlaceTabs />
      </div>
    </section>
    <section class="band">
      <div class="wrap block">
        <h2>{{ t.how.title }}</h2>
        <HowTo />
      </div>
    </section>
    <section class="band on-lime">
      <div class="wrap block">
        <div class="stack">
          <h2>{{ t.plan.title }}</h2>
          <p class="lead">{{ t.plan.lead }}</p>
        </div>
        <PlannerForm />
      </div>
    </section>
    <section class="band">
      <div class="wrap doors">
        <RouterLink class="door week" :to="to('/week')">
          <svg viewBox="0 0 200 120" aria-hidden="true">
            <path
              v-for="(p, i) in [
                [52, 62, 34],
                [118, 40, 22],
                [158, 84, 15],
              ]"
              :key="i"
              :transform="`translate(${p[0]} ${p[1]}) scale(${p[2]! / 10})`"
              d="M0-10 2.9-3.6 9.5-3.1 4.6 1.6 6 8.1 0 4.7-6 8.1-4.6 1.6-9.5-3.1-2.9-3.6Z"
            />
          </svg>
          <h3>{{ t.week.title }}</h3>
          <p>{{ t.week.lead }}</p>
        </RouterLink>
        <RouterLink class="door room" :to="to('/room')">
          <svg viewBox="0 0 200 120" aria-hidden="true">
            <path class="wall" d="M0 0h200v84H0z" />
            <path class="floor" d="M0 84h200v36H0z" />
            <path class="sofa" d="M6 74q0-14 14-14h30q12 0 12 12v30H6z" />
            <rect class="set" x="82" y="20" width="88" height="50" rx="3" />
            <image
              :href="games.cricket.coverSmall"
              x="85"
              y="23"
              width="82"
              height="44"
              preserveAspectRatio="xMidYMid slice"
            />
            <path class="set" d="M123 70h6v26h-6zM106 95h40v4h-40z" />
          </svg>
          <h3>{{ t.room.title }}</h3>
          <p>{{ t.room.lead }}</p>
        </RouterLink>
        <RouterLink class="door party" :to="to('/party')">
          <svg viewBox="0 0 200 120" aria-hidden="true">
            <path
              class="string"
              d="M70 62Q76 92 96 118M104 54Q104 90 98 118M138 66Q128 96 100 118"
            />
            <ellipse cx="68" cy="38" rx="21" ry="26" fill="#22d3ee" />
            <ellipse cx="104" cy="28" rx="21" ry="26" fill="#a3e635" />
            <ellipse cx="140" cy="42" rx="21" ry="26" fill="#fde047" />
          </svg>
          <h3>{{ t.party.title }}</h3>
          <p>{{ t.party.lead }}</p>
        </RouterLink>
        <RouterLink class="door teach" :to="to('/teachers')">
          <svg viewBox="0 0 200 120" aria-hidden="true">
            <g
              v-for="(b, i) in ['3', '8', '5']"
              :key="b"
              :transform="`translate(${12 + i * 62} 30)`"
            >
              <rect width="52" height="44" rx="4" :class="{ yes: i === 1 }" />
              <path d="M8 44v40M44 44v40" />
              <text x="26" y="33">{{ b }}</text>
            </g>
          </svg>
          <h3>{{ t.teacher.title }}</h3>
          <p>{{ t.teacher.lead }}</p>
        </RouterLink>
      </div>
    </section>
    <BookCall />
  </div>
</template>

<style scoped>
.dance {
  background: var(--violet);
  scroll-margin-top: 40px;
}
.dance :deep(.lead),
.dance :deep(.small) {
  color: #fff;
}
.block {
  display: grid;
  gap: clamp(28px, 4vw, 52px);
}
.doors {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: clamp(14px, 1.8vw, 24px);
}
.door {
  display: grid;
  grid-template-rows: auto auto 1fr;
  gap: 10px;
  overflow: hidden;
  padding: 0 20px 24px;
  border-radius: 20px;
  text-decoration: none;
  transition: transform 0.2s;
}
.door:hover {
  transform: translateY(-4px);
}
.door svg {
  display: block;
  width: calc(100% + 40px);
  margin: 0 -20px 6px;
}
.door p {
  font-size: 16px;
  line-height: 1.45;
}
.week {
  background: #1d2a63;
}
.week svg {
  fill: var(--yellow);
}
.room {
  background: #274a4a;
}
.room .wall {
  fill: #d8cbb8;
}
.room .floor {
  fill: #9a7452;
}
.room .sofa {
  fill: #5d7f76;
}
.room .set {
  fill: #10131b;
}
.party {
  background: #7b2f6b;
}
.party .string {
  fill: none;
  stroke: rgb(255 255 255 / 60%);
  stroke-width: 1.5;
}
.teach {
  background: #1e6a45;
}
.teach rect {
  fill: #17352a;
  stroke: #d49a5b;
  stroke-width: 4;
}
.teach rect.yes {
  fill: var(--lime);
}
.teach path {
  stroke: #d49a5b;
  stroke-width: 4;
}
.teach text {
  fill: #fff;
  font: 700 30px var(--head);
  text-anchor: middle;
}
.teach .yes ~ text {
  fill: var(--midnight);
}
@media (max-width: 1020px) {
  .doors {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 560px) {
  .doors {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
