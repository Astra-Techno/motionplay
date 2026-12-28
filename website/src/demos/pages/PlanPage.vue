<script setup lang="ts">
/** The event planner. */
import EndCall from '../../parts/EndCall.vue';
import PageHero from '../../parts/PageHero.vue';
import DemoNotes from '../parts/DemoNotes.vue';
import PlannerForm from '../parts/PlannerForm.vue';
import { useSite } from '../site';
const { t } = useSite();
</script>

<template>
  <div>
    <PageHero :title="t.plan.title" :lead="t.plan.lead">
      <a class="btn" href="#planner">{{ t.plan.start }}</a>
    </PageHero>
    <section id="planner" class="sec on-light">
      <div class="wrap"><PlannerForm /></div>
    </section>
    <DemoNotes :around="t.plan" />
    <EndCall :title="t.plan.end.title" :lead="t.plan.end.lead" solution="events" />
  </div>
</template>
