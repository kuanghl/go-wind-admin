<template>
  <div class="gw-pref-layout-diagram" :class="`gw-pref-layout-${type}`">
    <template v-if="type === 'sidebar-nav'">
      <span class="gw-pref-ld-side" />
      <span class="gw-pref-ld-main">
        <span class="gw-pref-ld-top" />
        <span class="gw-pref-ld-blocks"><i /><i /></span>
      </span>
    </template>
    <template v-else-if="type === 'sidebar-mixed-nav'">
      <span class="gw-pref-ld-side thin strong" />
      <span class="gw-pref-ld-side thin" />
      <span class="gw-pref-ld-main">
        <span class="gw-pref-ld-top" />
        <span class="gw-pref-ld-blocks"><i /><i /></span>
      </span>
    </template>
    <template v-else-if="type === 'header-nav'">
      <span class="gw-pref-ld-main">
        <span class="gw-pref-ld-top strong"><i /><i /><i /></span>
        <span class="gw-pref-ld-blocks"><i /><i /></span>
      </span>
    </template>
    <template v-else-if="type === 'mixed-nav'">
      <span class="gw-pref-ld-main">
        <span class="gw-pref-ld-top strong"><i /><i /></span>
        <span class="gw-pref-ld-mixed">
          <span class="gw-pref-ld-side thin" />
          <span class="gw-pref-ld-blocks"><i /><i /></span>
        </span>
      </span>
    </template>
    <template v-else>
      <span class="gw-pref-ld-main">
        <span class="gw-pref-ld-blocks full">
          <i /><i /><i class="wide" />
        </span>
      </span>
    </template>
  </div>
</template>

<script setup lang="ts">
defineProps<{ type: string }>();
</script>
