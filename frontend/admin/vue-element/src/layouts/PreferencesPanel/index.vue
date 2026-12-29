<template>
  <ElDrawer
    :model-value="open"
    direction="rtl"
    :size="420"
    :show-close="false"
    class="gw-pref-drawer"
    @close="onClose"
  >
    <template #header>
      <div class="gw-pref-drawer-header">
        <span class="gw-pref-icon-tile gw-pref-icon-tile-lg gw-pref-tone-primary">
          <ElIcon :size="18"><Brush /></ElIcon>
        </span>
        <div class="gw-pref-drawer-heading">
          <h2>{{ t('preferences.title') }}</h2>
          <p>{{ t('preferences.subtitle') }}</p>
        </div>
        <div class="gw-pref-drawer-actions">
          <ElButton
            :icon="RefreshRight"
            link
            :title="t('preferences.actions.reset')"
            @click="handleReset"
          />
          <ElButton
            :icon="Close"
            link
            :title="t('preferences.actions.close')"
            @click="onClose"
          />
        </div>
      </div>
    </template>

    <template #default>
      <div class="gw-pref-summary">
        <div class="gw-pref-summary-visual">
          <PreferenceThemePreview :mode="summaryMode" />
        </div>
        <div class="gw-pref-summary-info">
          <div class="gw-pref-summary-kicker">{{ t('preferences.ui.summary') }}</div>
          <div class="gw-pref-summary-title">
            {{ themeModeLabel }} · {{ layoutLabel }}
          </div>
          <div class="gw-pref-summary-meta">
            <span
              class="gw-pref-summary-color"
              :style="{ backgroundColor: preferences.theme.colorPrimary }"
            />
            <span class="gw-pref-summary-color-text">{{ preferences.theme.colorPrimary }}</span>
          </div>
        </div>
      </div>

      <div class="gw-pref-tabs">
        <div class="gw-pref-tab-group">
          <div
            v-for="tab in TAB_OPTIONS"
            :key="tab.value"
            class="gw-pref-tab-item"
            :class="{ active: activeTab === tab.value }"
            @click="activeTab = tab.value"
          >
            {{ t(`preferences.tabs.${tab.label}`) }}
          </div>
        </div>
      </div>

      <div class="gw-pref-content">
        <component :is="TAB_COMPONENTS[activeTab]" />
      </div>
    </template>

    <template #footer>
      <div class="gw-pref-drawer-footer">
        <ElButton type="primary" :icon="CopyDocument" class="gw-pref-footer-btn" @click="handleCopy">
          {{ t('preferences.actions.copySettings') }}
        </ElButton>
        <ElButton
          link
          type="danger"
          :icon="SwitchButton"
          class="gw-pref-footer-btn"
          @click="handleLogout"
        >
          {{ t('preferences.actions.clearCacheAndLogout') }}
        </ElButton>
      </div>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
import type { Component } from 'vue';
import { ElButton, ElDrawer, ElIcon, ElMessage } from 'element-plus';
import {
  Brush,
  Close,
  CopyDocument,
  RefreshRight,
  SwitchButton,
} from '@element-plus/icons-vue';
import {
  defaultPreferences,
  preferences,
  preferencesManager,
  resetPreferences,
  useAuth,
  useI18n,
} from '@go-wind/admin-element';
import AppearancePanel from './AppearancePanel.vue';
import GeneralPanel from './GeneralPanel.vue';
import LayoutPanel from './LayoutPanel.vue';
import ShortcutKeyPanel from './ShortcutKeyPanel.vue';
import PreferenceThemePreview from './PreferenceThemePreview.vue';
import './preferences-panel.scss';

const { t } = useI18n();
const { logout } = useAuth();

defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: [] }>();

type TabType = 'appearance' | 'layout' | 'shortcut' | 'general';

const TAB_OPTIONS = [
  { label: 'appearance', value: 'appearance' as TabType },
  { label: 'layout', value: 'layout' as TabType },
  { label: 'shortcut', value: 'shortcut' as TabType },
  { label: 'general', value: 'general' as TabType },
];

const TAB_COMPONENTS: Record<TabType, Component> = {
  appearance: AppearancePanel,
  layout: LayoutPanel,
  shortcut: ShortcutKeyPanel,
  general: GeneralPanel,
};

const activeTab = ref<TabType>('appearance');

const THEME_MODE_KEYS: Record<string, string> = {
  light: 'preferences.appearance.lightMode',
  dark: 'preferences.appearance.darkMode',
  auto: 'preferences.appearance.followSystem',
};

const LAYOUT_KEYS: Record<string, string> = {
  'sidebar-nav': 'preferences.layout.modes.sidebarNav',
  'sidebar-mixed-nav': 'preferences.layout.modes.sidebarMixedNav',
  'header-nav': 'preferences.layout.modes.headerNav',
  'mixed-nav': 'preferences.layout.modes.mixedNav',
  'full-content': 'preferences.layout.modes.fullContent',
};

const themeModeLabel = computed(() =>
  t(THEME_MODE_KEYS[preferences.theme.mode] ?? 'preferences.appearance.followSystem'),
);
const layoutLabel = computed(() =>
  t(LAYOUT_KEYS[preferences.app.layout] ?? 'preferences.layout.modes.sidebarNav'),
);
const summaryMode = computed<'auto' | 'dark' | 'light'>(() => {
  if (preferences.theme.mode !== 'auto') return preferences.theme.mode;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return prefersDark ? 'dark' : 'light';
});

function onClose() {
  emit('close');
}

function handleReset() {
  resetPreferences();
  ElMessage.success(t('preferences.ui.resetDone'));
}

function diffOverrides(
  initial: Record<string, unknown>,
  current: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(current)) {
    const a = initial[key];
    const b = current[key];
    if (
      a &&
      b &&
      typeof a === 'object' &&
      typeof b === 'object' &&
      !Array.isArray(a) &&
      !Array.isArray(b)
    ) {
      const sub = diffOverrides(
        a as Record<string, unknown>,
        b as Record<string, unknown>,
      );
      if (Object.keys(sub).length > 0) result[key] = sub;
    } else if (a !== b) {
      result[key] = b;
    }
  }
  return result;
}

async function handleCopy() {
  const current = preferencesManager.getPreferences();
  const overrides = diffOverrides(
    defaultPreferences as unknown as Record<string, unknown>,
    current as unknown as Record<string, unknown>,
  );
  try {
    await navigator.clipboard.writeText(JSON.stringify(overrides, null, 2));
    ElMessage.success(t('preferences.actions.copyPreferencesSuccess'));
  } catch (error) {
    console.error('[PreferencesPanel] 复制偏好设置失败:', error);
    ElMessage.error(t('preferences.actions.copyPreferencesFailed'));
  }
}

async function handleLogout() {
  try {
    await logout(true);
  } catch (error) {
    console.error('Logout failed:', error);
  }
}
</script>
