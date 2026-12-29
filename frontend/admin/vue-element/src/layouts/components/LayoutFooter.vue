<template>
  <footer v-if="show" class="layout-footer" :class="{ 'is-fixed': preferences.footer.fixed }">
    <span>© {{ preferences.copyright.date }} {{ preferences.copyright.companyName }}</span>
    <a
      v-if="preferences.copyright.icp"
      :href="preferences.copyright.icpLink || '#'"
      target="_blank"
      rel="noopener noreferrer"
    >
      {{ preferences.copyright.icp }}
    </a>
  </footer>
</template>

<script setup lang="ts">
import { preferences } from '@go-wind/admin-element';

const show = computed(
  () =>
    preferences.footer.enable &&
    preferences.copyright.enable &&
    preferences.app.layout !== 'full-content',
);
</script>

<style scoped lang="scss">
.layout-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 32px;
  padding: 0 16px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  background: var(--el-bg-color);
  border-top: 1px solid var(--el-border-color-lighter);

  a {
    color: var(--el-color-primary);
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }

  &.is-fixed {
    position: sticky;
    bottom: 0;
    z-index: 5;
  }
}
</style>
