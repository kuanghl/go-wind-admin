<script setup lang="ts">
import type { ThemeModeType } from '@vben/types';

import type { Component } from 'vue';

import { MoonStar, Sun, SunMoon } from '@vben/icons';
import { $t } from '@vben/locales';

import SwitchItem from '../switch-item.vue';

defineOptions({
  name: 'PreferenceTheme',
});

const modelValue = defineModel<string>({ default: 'auto' });
const themeSemiDarkSidebar = defineModel<boolean>('themeSemiDarkSidebar');
const themeSemiDarkHeader = defineModel<boolean>('themeSemiDarkHeader');

const THEME_PRESET: Array<{ icon: Component; name: ThemeModeType }> = [
  {
    icon: Sun,
    name: 'light',
  },
  {
    icon: MoonStar,
    name: 'dark',
  },
  {
    icon: SunMoon,
    name: 'auto',
  },
];

function nameView(name: string) {
  switch (name) {
    case 'auto': {
      return $t('preferences.followSystem');
    }
    case 'dark': {
      return $t('preferences.theme.dark');
    }
    case 'light': {
      return $t('preferences.theme.light');
    }
  }
}
</script>

<template>
  <div class="flex w-full flex-col gap-3">
    <div class="grid grid-cols-3 gap-2">
      <template v-for="theme in THEME_PRESET" :key="theme.name">
        <button
          type="button"
          :class="
            theme.name === modelValue
              ? 'border-primary bg-primary/5 ring-primary/20 ring-2'
              : 'border-border hover:border-primary/40 hover:bg-muted/30'
          "
          class="group relative flex cursor-pointer flex-col gap-2 rounded-xl border p-2 text-left transition-all"
          @click="modelValue = theme.name"
        >
          <!-- 浅色预览色块 -->
          <div
            v-if="theme.name === 'light'"
            class="relative h-14 w-full overflow-hidden rounded-lg border border-slate-200/70"
            style="background: #f4f7fb"
          >
            <div class="absolute inset-y-1.5 left-1.5 flex w-4 flex-col gap-1 rounded-md border border-slate-200 bg-white p-1">
              <span class="bg-primary h-1 w-full rounded-full"></span>
              <span class="h-1 w-full rounded bg-slate-200"></span>
            </div>
            <div class="absolute inset-y-1.5 right-1.5 left-[26px] grid grid-cols-2 gap-1">
              <span class="rounded bg-white shadow-sm"></span>
              <span class="rounded bg-white shadow-sm"></span>
            </div>
          </div>
          <!-- 深色预览色块 -->
          <div
            v-else-if="theme.name === 'dark'"
            class="relative h-14 w-full overflow-hidden rounded-lg border border-slate-700/70"
            style="background: #0b0f19"
          >
            <div class="absolute inset-y-1.5 left-1.5 flex w-4 flex-col gap-1 rounded-md border border-slate-700 bg-[#111827] p-1">
              <span class="bg-primary h-1 w-full rounded-full"></span>
              <span class="h-1 w-full rounded bg-slate-700"></span>
            </div>
            <div class="absolute inset-y-1.5 right-1.5 left-[26px] grid grid-cols-2 gap-1">
              <span class="rounded bg-[#111827]"></span>
              <span class="rounded bg-[#111827]"></span>
            </div>
          </div>
          <!-- 跟随系统：明暗分色预览 -->
          <div
            v-else
            class="relative h-14 w-full overflow-hidden rounded-lg border border-border/60"
            style="background: linear-gradient(135deg, #f4f7fb 49.5%, #0b0f19 50.5%)"
          >
            <div class="absolute inset-y-1.5 left-1.5 flex w-4 flex-col gap-1 rounded-md border border-white/40 bg-white/80 p-1">
              <span class="bg-primary h-1 w-full rounded-full"></span>
              <span class="h-1 w-full rounded bg-slate-300/80"></span>
            </div>
            <div class="bg-primary absolute right-2 bottom-2 flex size-4 items-center justify-center rounded-md">
              <component :is="theme.icon" class="text-primary-foreground size-2.5" />
            </div>
          </div>

          <span
            v-if="theme.name === modelValue"
            class="bg-primary text-primary-foreground absolute top-3 right-3 flex size-4 items-center justify-center rounded-full text-[10px] font-bold shadow"
          >
            ✓
          </span>
          <span class="flex items-center justify-center gap-1 text-xs font-medium">
            <component :is="theme.icon" class="size-3.5" />
            {{ nameView(theme.name) }}
          </span>
        </button>
      </template>
    </div>

    <SwitchItem
      v-model="themeSemiDarkSidebar"
      :disabled="modelValue === 'dark'"
    >
      {{ $t('preferences.theme.darkSidebar') }}
    </SwitchItem>
    <SwitchItem v-model="themeSemiDarkHeader" :disabled="modelValue === 'dark'">
      {{ $t('preferences.theme.darkHeader') }}
    </SwitchItem>
  </div>
</template>
