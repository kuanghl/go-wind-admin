<template>
  <div class="gw-pref-panel">
    <PreferenceSection
      :icon="MagicStick"
      :title="t('preferences.shortcut.global')"
      :hint="t('preferences.ui.shortcutKeysHint')"
    >
      <div class="gw-pref-rows">
        <PreferenceSwitchRow
          :label="t('preferences.shortcut.shortcutKeys')"
          :model-value="preferences.shortcutKeys.enable"
          @update:model-value="(v) => updatePreferences({ shortcutKeys: { enable: v } })"
        />
        <PreferenceSwitchRow
          v-for="item in shortcuts"
          :key="item.key"
          :label="t(item.label)"
          :model-value="preferences.shortcutKeys[item.key]"
          :disabled="!preferences.shortcutKeys.enable"
          :tone="item.tone"
          @update:model-value="(v) => updatePreferences({ shortcutKeys: { [item.key]: v } })"
        >
          <template #extra>
            <kbd v-for="key in item.keys" :key="key" class="gw-pref-kbd">{{ key }}</kbd>
          </template>
        </PreferenceSwitchRow>
      </div>
    </PreferenceSection>
  </div>
</template>

<script setup lang="ts">
import { MagicStick } from '@element-plus/icons-vue';
import { preferences, updatePreferences, useI18n } from '@go-wind/admin-element';
import PreferenceSection from './PreferenceSection.vue';
import PreferenceSwitchRow from './PreferenceSwitchRow.vue';

const { t } = useI18n();

const shortcuts = [
  {
    key: 'globalSearch',
    label: 'preferences.shortcut.globalSearch',
    keys: ['Ctrl', 'K'],
    tone: 'primary',
  },
  {
    key: 'globalLogout',
    label: 'preferences.shortcut.logout',
    keys: ['Alt', 'Q'],
    tone: 'warning',
  },
  {
    key: 'globalLockScreen',
    label: 'preferences.shortcut.lockScreen',
    keys: ['Alt', 'L'],
    tone: 'info',
  },
] as const;
</script>
