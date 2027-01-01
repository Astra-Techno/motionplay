<script setup lang="ts">
/** The operator's phone on the desk's page, for the owner. Nothing where no app can let one in. */
import ConsolePanel from './ConsolePanel.vue';
import { deskLinks } from './deskLinks';
import { can } from './licence';

const { console: bridge } = deskLinks();
</script>

<template>
  <ConsolePanel v-if="bridge?.status.known" :bridge="bridge" :allowed="can('operator_console')" />
</template>
