<template>
  <div class="gw-pref-panel">
    <PreferenceSection
      :icon="Sunny"
      :title="t('preferences.ui.themeMode')"
      :hint="t('preferences.ui.themeModeHint')"
    >
      <div class="gw-pref-theme-cards">
        <PreferenceOptionCard
          v-for="item in themeModes"
          :key="item.mode"
          :active="preferences.theme.mode === item.mode"
          class="gw-pref-theme-card"
          @click="updatePreferences({ theme: { mode: item.mode } })"
        >
          <PreferenceThemePreview :mode="item.mode" />
          <span class="gw-pref-option-label">
            <ElIcon :size="12"><component :is="item.icon" /></ElIcon>
            {{ t(item.label) }}
          </span>
        </PreferenceOptionCard>
      </div>
      <div class="gw-pref-rows">
        <PreferenceSwitchRow
          :label="t('preferences.appearance.darkSidebar')"
          :model-value="preferences.theme.semiDarkSidebar"
          :disabled="preferences.theme.mode !== 'light'"
          tone="info"
          @update:model-value="(v) => updatePreferences({ theme: { semiDarkSidebar: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.appearance.darkHeader')"
          :model-value="preferences.theme.semiDarkHeader"
          :disabled="preferences.theme.mode !== 'light'"
          tone="warning"
          @update:model-value="(v) => updatePreferences({ theme: { semiDarkHeader: v } })"
        />
      </div>
    </PreferenceSection>

    <PreferenceSection
      :icon="Brush"
      :title="t('preferences.appearance.builtinThemes')"
      :hint="t('preferences.ui.accentHint')"
    >
      <div class="gw-pref-swatch-grid">
        <button
          v-for="preset in themePresets"
          :key="preset.type"
          type="button"
          class="gw-pref-swatch-tile"
          :class="{ 'is-active': preferences.theme.builtinType === preset.type }"
          @click="handleBuiltinThemeChange(preset.type)"
        >
          <span class="gw-pref-swatch-circle" :style="{ backgroundColor: preset.color }">
            <span v-if="preferences.theme.builtinType === preset.type" class="gw-pref-swatch-check">✓</span>
          </span>
          <span class="gw-pref-swatch-name">{{ themeName(preset.type) }}</span>
        </button>
      </div>
      <div class="gw-pref-rows">
        <div class="gw-pref-row gw-pref-row-control">
          <span class="gw-pref-row-dot gw-pref-tone-success" />
          <span class="gw-pref-row-text">
            <span class="gw-pref-row-label">{{ t('preferences.ui.customColor') }}</span>
            <span class="gw-pref-row-desc">{{ preferences.theme.colorPrimary }}</span>
          </span>
          <span class="gw-pref-row-control-slot">
            <ElColorPicker
              :model-value="preferences.theme.colorPrimary"
              size="small"
              @change="handleCustomColor"
            />
          </span>
        </div>
      </div>
    </PreferenceSection>

    <PreferenceSection
      :icon="Brush"
      :title="t('preferences.appearance.radius')"
      :hint="t('preferences.ui.radiusHint')"
    >
      <div class="gw-pref-radius-grid">
        <PreferenceOptionCard
          v-for="option in RADIUS_OPTIONS"
          :key="option.value"
          :active="preferences.theme.radius === option.value"
          class="gw-pref-radius-card"
          @click="updatePreferences({ theme: { radius: option.value } })"
        >
          <span
            class="gw-pref-radius-preview"
            :style="{ borderRadius: `${option.value}rem` }"
          />
          <span class="gw-pref-radius-label">{{ option.label }}rem</span>
        </PreferenceOptionCard>
      </div>
    </PreferenceSection>

    <PreferenceSection
      :icon="Setting"
      :title="t('preferences.appearance.other')"
      :hint="t('preferences.ui.otherHint')"
    >
      <div class="gw-pref-rows">
        <PreferenceSwitchRow
          :label="t('preferences.appearance.colorWeakMode')"
          :model-value="preferences.app.colorWeakMode"
          tone="warning"
          @update:model-value="(v) => updatePreferences({ app: { colorWeakMode: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.appearance.colorGrayMode')"
          :model-value="preferences.app.colorGrayMode"
          tone="info"
          @update:model-value="(v) => updatePreferences({ app: { colorGrayMode: v } })"
        />
      </div>
    </PreferenceSection>
  </div>
</template>

<script setup lang="ts">
import type { BuiltinThemeType, ThemeModeType } from '@go-wind/admin-element';
import type { Component } from 'vue';
import { ElColorPicker, ElIcon } from 'element-plus';
import { Brush, Monitor, Moon, Setting, Sunny } from '@element-plus/icons-vue';
import {
  BUILT_IN_THEME_PRESETS,
  preferences,
  updatePreferences,
  useI18n,
} from '@go-wind/admin-element';
import PreferenceOptionCard from './PreferenceOptionCard.vue';
import PreferenceSection from './PreferenceSection.vue';
import PreferenceSwitchRow from './PreferenceSwitchRow.vue';
import PreferenceThemePreview from './PreferenceThemePreview.vue';

const { t } = useI18n();

const themeModes: Array<{
  icon: Component;
  label: string;
  mode: ThemeModeType;
}> = [
  { icon: Sunny, label: 'preferences.appearance.lightMode', mode: 'light' },
  { icon: Moon, label: 'preferences.appearance.darkMode', mode: 'dark' },
  { icon: Monitor, label: 'preferences.appearance.followSystem', mode: 'auto' },
];

const THEME_NAME_KEYS: Record<string, string> = {
  default: 'default',
  violet: 'violet',
  pink: 'pink',
  yellow: 'yellow',
  'sky-blue': 'skyBlue',
  green: 'green',
  zinc: 'zinc',
  'deep-green': 'deepGreen',
  'deep-blue': 'deepBlue',
  orange: 'orange',
  rose: 'rose',
  neutral: 'neutral',
  slate: 'slate',
  gray: 'gray',
  red: 'red',
  stone: 'stone',
  custom: 'custom',
};

const RADIUS_OPTIONS = [
  { label: '0', value: '0' },
  { label: '0.25', value: '0.25' },
  { label: '0.5', value: '0.5' },
  { label: '0.75', value: '0.75' },
  { label: '1', value: '1' },
];

const themePresets = BUILT_IN_THEME_PRESETS.filter((item) => item.type !== 'custom');

function themeName(type: BuiltinThemeType) {
  const key = THEME_NAME_KEYS[type] ?? type;
  return t(`preferences.appearance.themes.${key}`);
}

function handleBuiltinThemeChange(type: BuiltinThemeType) {
  const preset = `${type}`;
  const current = themePresets.find((item) => item.type === preset);
  if (current) {
    updatePreferences({ theme: { builtinType: type, colorPrimary: current.color } });
  } else {
    updatePreferences({ theme: { builtinType: type } });
  }
}

function handleCustomColor(value: string | null) {
  if (value) {
    updatePreferences({ theme: { builtinType: 'custom', colorPrimary: value } });
  }
}
</script>
