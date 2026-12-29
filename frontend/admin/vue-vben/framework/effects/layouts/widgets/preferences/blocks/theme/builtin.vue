<script setup lang="ts">
import type { BuiltinThemeType } from '@vben/types';

import { computed, ref } from 'vue';

import { UserRoundPen } from '@vben/icons';
import { $t } from '@vben/locales';
import {
  BUILT_IN_THEME_PRESETS,
  type BuiltinThemePreset,
} from '@vben/preferences';
import { convertToHsl, TinyColor } from '@vben/utils';

defineOptions({
  name: 'PreferenceBuiltinTheme',
});

const props = defineProps<{ isDark: boolean }>();

const colorInput = ref();
const modelValue = defineModel<BuiltinThemeType>({ default: 'default' });
const themeColorPrimary = defineModel<string>('themeColorPrimary');

const inputValue = computed(() => {
  return new TinyColor(themeColorPrimary.value || '').toHexString();
});

const builtinThemePresets = computed(() => {
  return [...BUILT_IN_THEME_PRESETS];
});

function typeView(name: BuiltinThemeType) {
  switch (name) {
    case 'custom': return $t('preferences.theme.builtin.custom');
    case 'deep-blue': return $t('preferences.theme.builtin.deepBlue');
    case 'deep-green': return $t('preferences.theme.builtin.deepGreen');
    case 'default': return $t('preferences.theme.builtin.default');
    case 'gray': return $t('preferences.theme.builtin.gray');
    case 'green': return $t('preferences.theme.builtin.green');
    case 'neutral': return $t('preferences.theme.builtin.neutral');
    case 'orange': return $t('preferences.theme.builtin.orange');
    case 'pink': return $t('preferences.theme.builtin.pink');
    case 'rose': return $t('preferences.theme.builtin.rose');
    case 'sky-blue': return $t('preferences.theme.builtin.skyBlue');
    case 'slate': return $t('preferences.theme.builtin.slate');
    case 'violet': return $t('preferences.theme.builtin.violet');
    case 'yellow': return $t('preferences.theme.builtin.yellow');
    case 'zinc': return $t('preferences.theme.builtin.zinc');
    default: return String(name);
  }
}

function handleSelect(theme: BuiltinThemePreset) {
  modelValue.value = theme.type;
  if (theme.type === 'custom') return;
  const primaryColor = props.isDark
    ? theme.darkPrimaryColor || theme.primaryColor
    : theme.primaryColor;
  themeColorPrimary.value = primaryColor || theme.color;
}

function handleInputChange(e: Event) {
  const target = e.target as HTMLInputElement;
  themeColorPrimary.value = convertToHsl(target.value);
}

function selectColor() {
  colorInput.value?.[0]?.click?.();
}
</script>

<template>
  <div class="grid w-full grid-cols-4 gap-2">
    <template v-for="theme in builtinThemePresets" :key="theme.type">
      <button
        type="button"
        :class="
          theme.type === modelValue
            ? 'border-primary bg-primary/5 ring-primary/20 ring-2'
            : 'border-border hover:border-primary/40 hover:bg-muted/30'
        "
        class="group relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 transition-all"
        @click="handleSelect(theme)"
      >
        <template v-if="theme.type !== 'custom'">
          <span
            :style="{ backgroundColor: theme.color }"
            class="ring-background flex size-7 items-center justify-center rounded-full shadow-sm ring-2"
          >
            <span
              v-if="theme.type === modelValue"
              class="text-xs font-bold text-white drop-shadow"
            >
              ✓
            </span>
          </span>
        </template>
        <template v-else>
          <span
            class="border-border bg-muted flex size-7 items-center justify-center rounded-full border border-dashed"
            @click.stop="selectColor"
          >
            <UserRoundPen class="size-4 opacity-70" />
            <input
              ref="colorInput"
              :value="inputValue"
              class="absolute inset-0 opacity-0"
              type="color"
              @input="handleInputChange"
              @click.stop
            />
          </span>
        </template>
        <span class="text-muted-foreground w-full truncate text-center text-[10px] leading-tight">
          {{ typeView(theme.type) }}
        </span>
      </button>
    </template>
  </div>
</template>
