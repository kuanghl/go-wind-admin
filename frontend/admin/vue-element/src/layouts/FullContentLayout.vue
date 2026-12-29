<template>
  <BaseLayout>
    <div class="layout__full">
      <LayoutMain />
      <div class="layout__full-actions">
        <ElTooltip :content="$t('common.header.settings')" placement="left">
          <ElButton circle :icon="Setting" @click="settingsVisible = true" />
        </ElTooltip>
      </div>
    </div>
  </BaseLayout>
</template>

<script setup lang="ts">
import type { Ref } from 'vue';
import { ElButton, ElTooltip } from 'element-plus';
import { Setting } from '@element-plus/icons-vue';
import BaseLayout from './BaseLayout.vue';
import LayoutMain from './components/LayoutMain.vue';
import { useI18n } from '@go-wind/admin-element';

useI18n();
const settingsVisible = inject<Ref<boolean>>('settingsVisible', ref(false));
</script>

<style lang="scss" scoped>
.layout__full {
  position: relative;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  background: var(--el-bg-color-page);

  :deep(.app-main) {
    height: 100vh !important;
  }
}

.layout__full-actions {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 8px;

  :deep(.el-button) {
    box-shadow: var(--el-box-shadow-light);
  }
}
</style>
