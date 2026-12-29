<script setup lang="ts">
import type { LayoutType } from '@vben/types';

import { computed } from 'vue';

import { CircleHelp } from '@vben/icons';
import { $t } from '@vben/locales';
import { VbenTooltip } from '@vben-core/shadcn-ui';

interface PresetItem {
  name: string;
  tip: string;
  type: LayoutType;
}

defineOptions({
  name: 'PreferenceLayout',
});

const modelValue = defineModel<LayoutType>({ default: 'sidebar-nav' });

const PRESET = computed((): PresetItem[] => [
  { name: $t('preferences.vertical'), tip: $t('preferences.verticalTip'), type: 'sidebar-nav' },
  { name: $t('preferences.twoColumn'), tip: $t('preferences.twoColumnTip'), type: 'sidebar-mixed-nav' },
  { name: $t('preferences.horizontal'), tip: $t('preferences.horizontalTip'), type: 'header-nav' },
  { name: $t('preferences.mixedMenu'), tip: $t('preferences.mixedMenuTip'), type: 'mixed-nav' },
  { name: $t('preferences.fullContent'), tip: $t('preferences.fullContentTip'), type: 'full-content' },
]);
</script>

<template>
  <div class="grid w-full grid-cols-3 gap-3">
    <template v-for="theme in PRESET" :key="theme.type">
      <div class="flex cursor-pointer flex-col items-center" @click="modelValue = theme.type">
        <div
          :class="
            theme.type === modelValue
              ? 'border-primary bg-primary/5 ring-primary/20 ring-2'
              : 'border-border hover:border-primary/40 hover:bg-muted/30'
          "
          class="relative flex w-full items-center justify-center rounded-xl border p-2 transition-all"
        >
          <div class="flex h-12 w-16 gap-1 overflow-hidden rounded-md border border-border/70 bg-background p-1">
            <!-- 侧边栏导航 -->
            <template v-if="theme.type === 'sidebar-nav'">
              <div class="flex w-4 flex-col gap-1 rounded-sm bg-primary/15 p-0.5">
                <span class="bg-primary h-1.5 w-full rounded-sm"></span>
                <span class="bg-muted-foreground/25 h-1 w-full rounded-sm"></span>
                <span class="bg-muted-foreground/25 h-1 w-full rounded-sm"></span>
              </div>
              <div class="flex flex-1 flex-col gap-1">
                <span class="bg-muted h-1.5 w-full rounded-sm"></span>
                <div class="grid flex-1 grid-cols-2 gap-1">
                  <span class="bg-muted-foreground/15 rounded-sm"></span>
                  <span class="bg-muted-foreground/15 rounded-sm"></span>
                </div>
              </div>
            </template>
            <!-- 双列菜单 -->
            <template v-else-if="theme.type === 'sidebar-mixed-nav'">
              <span class="bg-primary/70 w-2 rounded-sm"></span>
              <span class="bg-muted-foreground/20 w-3 rounded-sm"></span>
              <div class="flex flex-1 flex-col gap-1">
                <span class="bg-muted h-1.5 w-full rounded-sm"></span>
                <span class="bg-muted-foreground/15 flex-1 rounded-sm"></span>
              </div>
            </template>
            <!-- 顶部导航 -->
            <template v-else-if="theme.type === 'header-nav'">
              <div class="flex flex-1 flex-col gap-1">
                <div class="bg-primary/15 flex h-2.5 gap-0.5 rounded-sm p-0.5">
                  <span class="bg-primary flex-1 rounded-sm"></span>
                  <span class="bg-primary/40 flex-1 rounded-sm"></span>
                  <span class="bg-primary/40 flex-1 rounded-sm"></span>
                </div>
                <div class="grid flex-1 grid-cols-2 gap-1">
                  <span class="bg-muted-foreground/15 rounded-sm"></span>
                  <span class="bg-muted-foreground/15 rounded-sm"></span>
                </div>
              </div>
            </template>
            <!-- 混合导航 -->
            <template v-else-if="theme.type === 'mixed-nav'">
              <div class="flex flex-1 flex-col gap-1">
                <div class="bg-primary/15 flex h-2 gap-0.5 rounded-sm p-0.5">
                  <span class="bg-primary flex-1 rounded-sm"></span>
                  <span class="bg-primary/40 flex-1 rounded-sm"></span>
                </div>
                <div class="flex flex-1 gap-1">
                  <span class="bg-muted-foreground/20 w-3 rounded-sm"></span>
                  <span class="bg-muted-foreground/15 flex-1 rounded-sm"></span>
                </div>
              </div>
            </template>
            <!-- 内容全屏 -->
            <template v-else>
              <div class="grid flex-1 grid-cols-2 gap-1">
                <span class="bg-primary/20 rounded-sm"></span>
                <span class="bg-muted-foreground/15 rounded-sm"></span>
                <span class="bg-muted-foreground/15 col-span-2 rounded-sm"></span>
              </div>
            </template>
          </div>
          <span
            v-if="theme.type === modelValue"
            class="bg-primary text-primary-foreground absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full text-[10px] font-bold shadow"
          >
            ✓
          </span>
        </div>
        <div class="text-muted-foreground hover:text-foreground mt-2 flex items-center text-center text-xs">
          {{ theme.name }}
          <VbenTooltip v-if="theme.tip" side="bottom">
            <template #trigger>
              <CircleHelp class="ml-1 size-3 cursor-help" />
            </template>
            {{ theme.tip }}
          </VbenTooltip>
        </div>
      </div>
    </template>
  </div>
</template>
