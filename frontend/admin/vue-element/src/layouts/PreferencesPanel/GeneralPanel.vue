<template>
  <div class="gw-pref-panel">
    <PreferenceSection
      :icon="Monitor"
      :title="t('preferences.general.language')"
      :hint="t('preferences.ui.languageHint')"
    >
      <div class="gw-pref-two-grid">
        <PreferenceOptionCard
          v-for="option in LANGUAGE_OPTIONS"
          :key="option.value"
          :active="preferences.app.locale === option.value"
          class="gw-pref-language-card"
          @click="updatePreferences({ app: { locale: option.value as any } })"
        >
          <span class="gw-pref-lang-badge" :class="`gw-pref-lang-${option.tone}`">
            {{ option.badge }}
          </span>
          <span class="gw-pref-option-label">{{ t(option.label) }}</span>
        </PreferenceOptionCard>
      </div>
    </PreferenceSection>

    <PreferenceSection
      :icon="Setting"
      :title="t('preferences.general.general')"
      :hint="t('preferences.ui.behaviorHint')"
    >
      <div class="gw-pref-rows">
        <PreferenceSwitchRow
          :label="t('preferences.general.dynamicTitle')"
          :model-value="preferences.app.dynamicTitle"
          @update:model-value="(v) => updatePreferences({ app: { dynamicTitle: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.general.watermark')"
          :model-value="preferences.app.watermark"
          tone="info"
          @update:model-value="(v) => updatePreferences({ app: { watermark: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.general.checkUpdates')"
          :model-value="preferences.app.enableCheckUpdates"
          tone="success"
          @update:model-value="(v) => updatePreferences({ app: { enableCheckUpdates: v } })"
        />
      </div>
    </PreferenceSection>

    <PreferenceSection
      :icon="Operation"
      :title="t('preferences.general.animation')"
      :hint="t('preferences.ui.transitionHint')"
    >
      <div class="gw-pref-rows">
        <PreferenceSwitchRow
          :label="t('preferences.general.progressBar')"
          :model-value="preferences.transition.progress"
          tone="success"
          @update:model-value="(v) => updatePreferences({ transition: { progress: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.general.loading')"
          :model-value="preferences.transition.loading"
          tone="info"
          @update:model-value="(v) => updatePreferences({ transition: { loading: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.general.pageTransition')"
          :model-value="preferences.transition.enable"
          @update:model-value="(v) => updatePreferences({ transition: { enable: v } })"
        />
      </div>
      <div class="gw-pref-transition-grid" :class="{ 'is-disabled': !preferences.transition.enable }">
        <PreferenceOptionCard
          v-for="option in TRANSITION_OPTIONS"
          :key="option.value"
          :active="preferences.transition.name === option.value"
          class="gw-pref-transition-card"
          @click="
            preferences.transition.enable &&
            updatePreferences({ transition: { name: option.value } })
          "
        >
          <div class="gw-pref-transition-preview">
            <span class="gw-pref-transition-box" :class="`gw-pref-tr-${option.value}`" />
          </div>
          <span class="gw-pref-option-label">{{ t(`preferences.${option.label}`) }}</span>
        </PreferenceOptionCard>
      </div>
    </PreferenceSection>
  </div>
</template>

<script setup lang="ts">
import { Monitor, Operation, Setting } from '@element-plus/icons-vue';
import { preferences, updatePreferences, useI18n } from '@go-wind/admin-element';
import PreferenceOptionCard from './PreferenceOptionCard.vue';
import PreferenceSection from './PreferenceSection.vue';
import PreferenceSwitchRow from './PreferenceSwitchRow.vue';

const { t } = useI18n();

const LANGUAGE_OPTIONS = [
  { badge: '中', label: 'preferences.general.languages.zhCN', value: 'zh-CN', tone: 'red' },
  { badge: 'EN', label: 'preferences.general.languages.enUS', value: 'en-US', tone: 'blue' },
];

const TRANSITION_OPTIONS = [
  { label: 'general.transitions.fade', value: 'fade' },
  { label: 'general.transitions.fadeDown', value: 'fade-down' },
  { label: 'general.transitions.fadeSlide', value: 'fade-slide' },
  { label: 'general.transitions.fadeUp', value: 'fade-up' },
];
</script>
