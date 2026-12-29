<template>
  <div class="gw-pref-panel">
    <PreferenceSection
      :icon="Grid"
      :title="t('preferences.layout.modes.title')"
      :hint="t('preferences.ui.layoutModeHint')"
    >
      <div class="gw-pref-layout-grid">
        <PreferenceOptionCard
          v-for="option in LAYOUT_OPTIONS"
          :key="option.value"
          :active="preferences.app.layout === option.value"
          class="gw-pref-layout-card"
          @click="updatePreferences({ app: { layout: option.value as any } })"
        >
          <PreferenceLayoutDiagram :type="option.value" />
          <span class="gw-pref-option-label">{{ t(`preferences.${option.label}`) }}</span>
        </PreferenceOptionCard>
      </div>
    </PreferenceSection>

    <PreferenceSection
      :icon="Expand"
      :title="t('preferences.layout.contentModes.title')"
      :hint="t('preferences.ui.contentWidthHint')"
    >
      <div class="gw-pref-two-grid">
        <PreferenceOptionCard
          v-for="option in CONTENT_COMPACT_OPTIONS"
          :key="option.value"
          :active="preferences.app.contentCompact === option.value"
          class="gw-pref-content-card"
          @click="updatePreferences({ app: { contentCompact: option.value as any } })"
        >
          <div class="gw-pref-content-preview">
            <span :class="option.value === 'compact' ? 'narrow' : 'wide'" />
          </div>
          <span class="gw-pref-option-label">{{ t(`preferences.${option.label}`) }}</span>
        </PreferenceOptionCard>
      </div>
    </PreferenceSection>

    <PreferenceSection
      :icon="Menu"
      :title="t('preferences.layout.sidebar')"
      :hint="t('preferences.ui.sidebarHint')"
    >
      <div v-if="!isSideMode" class="gw-pref-row-desc">
        {{ t('preferences.ui.disabledByLayout') }}
      </div>
      <div class="gw-pref-rows" :class="{ 'gw-pref-section-disabled': !isSideMode }">
        <PreferenceSwitchRow
          :label="t('preferences.layout.showSidebar')"
          :model-value="preferences.sidebar.enable"
          :disabled="!isSideMode"
          @update:model-value="(v) => updatePreferences({ sidebar: { enable: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.layout.collapseMenu')"
          :model-value="preferences.sidebar.collapsed"
          :disabled="!isSideMode"
          tone="info"
          @update:model-value="(v) => updatePreferences({ sidebar: { collapsed: v } })"
        />
        <div
          class="gw-pref-row gw-pref-row-control"
          :class="{ 'is-disabled': !isSideMode }"
        >
          <span class="gw-pref-row-dot gw-pref-tone-success" />
          <span class="gw-pref-row-text">
            <span class="gw-pref-row-label">{{ t('preferences.layout.width') }}</span>
          </span>
          <span class="gw-pref-row-control-slot">
            <div class="gw-pref-stepper">
              <ElButton
                size="small"
                :icon="Minus"
                :disabled="!isSideMode || preferences.sidebar.width <= 180"
                @click="handleSidebarWidthChange(preferences.sidebar.width - 8)"
              />
              <ElInputNumber
                size="small"
                :controls="false"
                :min="180"
                :max="320"
                :step="8"
                :model-value="preferences.sidebar.width"
                :disabled="!isSideMode"
                @change="handleSidebarWidthChange"
              />
              <ElButton
                size="small"
                :icon="Plus"
                :disabled="!isSideMode || preferences.sidebar.width >= 320"
                @click="handleSidebarWidthChange(preferences.sidebar.width + 8)"
              />
            </div>
          </span>
        </div>
      </div>
    </PreferenceSection>

    <PreferenceSection
      :icon="Monitor"
      :title="t('preferences.layout.header')"
      :hint="t('preferences.ui.headerHint')"
    >
      <div class="gw-pref-rows">
        <PreferenceSwitchRow
          :label="t('preferences.layout.showHeader')"
          :model-value="preferences.header.enable || headerRequired"
          :disabled="headerRequired || isFullContent"
          @update:model-value="(v) => updatePreferences({ header: { enable: v } })"
        />
        <div class="gw-pref-row gw-pref-row-control is-disabled">
          <span class="gw-pref-row-dot gw-pref-tone-info" />
          <span class="gw-pref-row-text">
            <span class="gw-pref-row-label">{{ t('preferences.layout.mode') }}</span>
            <span class="gw-pref-row-desc">{{ t('preferences.ui.headerModeFixed') }}</span>
          </span>
          <span class="gw-pref-row-control-slot">
            <ElSegmented
              :model-value="'fixed'"
              :options="headerModeOptions"
              size="small"
            />
          </span>
        </div>
      </div>
    </PreferenceSection>

    <PreferenceSection
      :icon="Compass"
      :title="t('preferences.layout.navigationMenu')"
      :hint="t('preferences.ui.navHint')"
    >
      <div class="gw-pref-rows">
        <div class="gw-pref-row gw-pref-row-control">
          <span class="gw-pref-row-dot gw-pref-tone-primary" />
          <span class="gw-pref-row-text">
            <span class="gw-pref-row-label">{{ t('preferences.layout.menuStyle') }}</span>
          </span>
          <span class="gw-pref-row-control-slot">
            <ElSegmented
              :model-value="preferences.navigation.styleType"
              :options="menuStyleOptions"
              size="small"
              @change="(v: any) => updatePreferences({ navigation: { styleType: v as any } })"
            />
          </span>
        </div>
        <PreferenceSwitchRow
          :label="t('preferences.layout.menuSplit')"
          :model-value="preferences.navigation.split"
          :disabled="!isMixedNav"
          tone="info"
          @update:model-value="(v) => updatePreferences({ navigation: { split: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.layout.accordionMode')"
          :model-value="preferences.navigation.accordion"
          :disabled="isHeaderNav || isFullContent"
          tone="warning"
          @update:model-value="(v) => updatePreferences({ navigation: { accordion: v } })"
        />
      </div>
    </PreferenceSection>

    <PreferenceSection
      :icon="Tickets"
      :title="t('preferences.layout.breadcrumb')"
      :hint="t('preferences.ui.breadcrumbHint')"
    >
      <div v-if="!breadcrumbEnabled" class="gw-pref-row-desc">
        {{ t('preferences.ui.disabledByLayout') }}
      </div>
      <div
        class="gw-pref-rows"
        :class="{ 'gw-pref-section-disabled': !breadcrumbEnabled }"
      >
        <PreferenceSwitchRow
          :label="t('preferences.layout.enableBreadcrumb')"
          :model-value="preferences.breadcrumb.enable"
          :disabled="!breadcrumbEnabled"
          @update:model-value="(v) => updatePreferences({ breadcrumb: { enable: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.layout.hideWhenOnlyOne')"
          :model-value="preferences.breadcrumb.hideOnlyOne"
          :disabled="!breadcrumbEnabled || !preferences.breadcrumb.enable"
          tone="info"
          @update:model-value="(v) => updatePreferences({ breadcrumb: { hideOnlyOne: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.layout.showIcon')"
          :model-value="preferences.breadcrumb.showIcon"
          :disabled="!breadcrumbEnabled || !preferences.breadcrumb.enable"
          tone="success"
          @update:model-value="(v) => updatePreferences({ breadcrumb: { showIcon: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.layout.showHomeButton')"
          :model-value="preferences.breadcrumb.showHome"
          :disabled="!breadcrumbEnabled || !preferences.breadcrumb.enable"
          tone="warning"
          @update:model-value="(v) => updatePreferences({ breadcrumb: { showHome: v } })"
        />
        <div
          class="gw-pref-row gw-pref-row-control"
          :class="{ 'is-disabled': !breadcrumbEnabled || !preferences.breadcrumb.enable }"
        >
          <span class="gw-pref-row-dot gw-pref-tone-primary" />
          <span class="gw-pref-row-text">
            <span class="gw-pref-row-label">{{ t('preferences.layout.breadcrumbStyle') }}</span>
          </span>
          <span class="gw-pref-row-control-slot">
            <ElSegmented
              :model-value="preferences.breadcrumb.styleType"
              :options="breadcrumbStyleOptions"
              size="small"
              @change="(v: any) => updatePreferences({ breadcrumb: { styleType: v as any } })"
            />
          </span>
        </div>
      </div>
    </PreferenceSection>

    <PreferenceSection
      :icon="Picture"
      :title="t('preferences.layout.tabbar')"
      :hint="t('preferences.ui.tabbarHint')"
    >
      <div v-if="isFullContent" class="gw-pref-row-desc">
        {{ t('preferences.ui.disabledByLayout') }}
      </div>
      <div class="gw-pref-rows" :class="{ 'gw-pref-section-disabled': isFullContent }">
        <PreferenceSwitchRow
          :label="t('preferences.layout.enableTabbar')"
          :model-value="preferences.tabbar.enable && !isFullContent"
          :disabled="isFullContent"
          @update:model-value="(v) => updatePreferences({ tabbar: { enable: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.layout.persistTabs')"
          :model-value="preferences.tabbar.persist"
          :disabled="isFullContent || !preferences.tabbar.enable"
          tone="info"
          @update:model-value="(v) => updatePreferences({ tabbar: { persist: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.layout.draggableSort')"
          :model-value="preferences.tabbar.draggable"
          :disabled="isFullContent || !preferences.tabbar.enable"
          tone="warning"
          @update:model-value="(v) => updatePreferences({ tabbar: { draggable: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.layout.showTabbarIcon')"
          :model-value="preferences.tabbar.showIcon"
          :disabled="isFullContent || !preferences.tabbar.enable"
          tone="success"
          @update:model-value="(v) => updatePreferences({ tabbar: { showIcon: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.layout.showMoreButton')"
          :model-value="preferences.tabbar.showMore"
          :disabled="isFullContent || !preferences.tabbar.enable"
          tone="info"
          @update:model-value="(v) => updatePreferences({ tabbar: { showMore: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.layout.showMaximizeButton')"
          :model-value="preferences.tabbar.showMaximize"
          :disabled="isFullContent || !preferences.tabbar.enable"
          tone="primary"
          @update:model-value="(v) => updatePreferences({ tabbar: { showMaximize: v } })"
        />
        <div
          class="gw-pref-row gw-pref-row-control"
          :class="{ 'is-disabled': isFullContent || !preferences.tabbar.enable }"
        >
          <span class="gw-pref-row-dot gw-pref-tone-warning" />
          <span class="gw-pref-row-text">
            <span class="gw-pref-row-label">{{ t('preferences.layout.tabbarStyle') }}</span>
          </span>
          <span class="gw-pref-row-control-slot">
            <ElSelect
              :model-value="preferences.tabbar.styleType"
              size="small"
              class="gw-pref-select"
              @change="(v: any) => updatePreferences({ tabbar: { styleType: v as any } })"
            >
              <ElOption
                v-for="opt in tabbarStyleOptions"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </ElSelect>
          </span>
        </div>
      </div>
    </PreferenceSection>

    <PreferenceSection
      :icon="Tools"
      :title="t('preferences.layout.widgets')"
      :hint="t('preferences.ui.widgetsHint')"
    >
      <div class="gw-pref-rows">
        <PreferenceSwitchRow
          v-for="item in widgetItems"
          :key="item.prop"
          :label="t(`preferences.layout.${item.key}`)"
          :model-value="(preferences.widget as any)[item.prop]"
          :tone="item.tone"
          @update:model-value="(v) => updatePreferences({ widget: { [item.prop]: v } })"
        />
        <div class="gw-pref-row gw-pref-row-control">
          <span class="gw-pref-row-dot gw-pref-tone-warning" />
          <span class="gw-pref-row-text">
            <span class="gw-pref-row-label">{{ t('preferences.layout.preferencesPosition') }}</span>
          </span>
          <span class="gw-pref-row-control-slot">
            <ElSelect
              :model-value="preferences.app.preferencesButtonPosition"
              size="small"
              class="gw-pref-select"
              @change="
                (v: any) => updatePreferences({ app: { preferencesButtonPosition: v as any } })
              "
            >
              <ElOption
                v-for="opt in positionOptions"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </ElSelect>
          </span>
        </div>
      </div>
    </PreferenceSection>

    <PreferenceSection
      :icon="Bottom"
      :title="t('preferences.layout.footer')"
      :hint="t('preferences.ui.footerHint')"
    >
      <div v-if="isFullContent" class="gw-pref-row-desc">
        {{ t('preferences.ui.disabledByLayout') }}
      </div>
      <div class="gw-pref-rows" :class="{ 'gw-pref-section-disabled': isFullContent }">
        <PreferenceSwitchRow
          :label="t('preferences.layout.showFooter')"
          :model-value="preferences.footer.enable && !isFullContent"
          :disabled="isFullContent"
          @update:model-value="(v) => updatePreferences({ footer: { enable: v } })"
        />
        <PreferenceSwitchRow
          :label="t('preferences.layout.fixedAtBottom')"
          :model-value="preferences.footer.fixed"
          :disabled="isFullContent || !preferences.footer.enable"
          tone="info"
          @update:model-value="(v) => updatePreferences({ footer: { fixed: v } })"
        />
      </div>
      <div class="gw-pref-subsection">
        <div class="gw-pref-subtitle">{{ t('preferences.layout.copyright') }}</div>
        <div class="gw-pref-rows">
          <PreferenceSwitchRow
            :label="t('preferences.layout.enableCopyright')"
            :model-value="preferences.copyright.enable"
            :disabled="isFullContent || !preferences.footer.enable"
            tone="warning"
            @update:model-value="(v) => updatePreferences({ copyright: { enable: v } })"
          />
          <div
            v-for="field in copyrightFields"
            :key="field.prop"
            class="gw-pref-row gw-pref-row-control"
            :class="{
              'is-disabled':
                isFullContent || !preferences.footer.enable || !preferences.copyright.enable,
            }"
          >
            <span class="gw-pref-row-dot gw-pref-tone-info" />
            <span class="gw-pref-row-text">
              <span class="gw-pref-row-label">{{ t(`preferences.layout.${field.key}`) }}</span>
            </span>
            <span class="gw-pref-row-control-slot">
              <ElInput
                size="small"
                class="gw-pref-text-input"
                :disabled="
                  isFullContent || !preferences.footer.enable || !preferences.copyright.enable
                "
                :model-value="(preferences.copyright as any)[field.prop]"
                @input="(v: string) => updatePreferences({ copyright: { [field.prop]: v } })"
              />
            </span>
          </div>
        </div>
      </div>
    </PreferenceSection>
  </div>
</template>

<script setup lang="ts">
import {
  ElButton,
  ElInput,
  ElInputNumber,
  ElOption,
  ElSegmented,
  ElSelect,
} from 'element-plus';
import {
  Bottom,
  Compass,
  Expand,
  Grid,
  Menu,
  Minus,
  Monitor,
  Picture,
  Plus,
  Tickets,
  Tools,
} from '@element-plus/icons-vue';
import { preferences, updatePreferences, useI18n } from '@go-wind/admin-element';
import PreferenceLayoutDiagram from './PreferenceLayoutDiagram.vue';
import PreferenceOptionCard from './PreferenceOptionCard.vue';
import PreferenceSection from './PreferenceSection.vue';
import PreferenceSwitchRow from './PreferenceSwitchRow.vue';

const { t } = useI18n();

const layout = computed(() => preferences.app.layout);
const isFullContent = computed(() => layout.value === 'full-content');
const isHeaderNav = computed(() => layout.value === 'header-nav');
const isMixedNav = computed(() => layout.value === 'mixed-nav');
const isSidebarMixedNav = computed(() => layout.value === 'sidebar-mixed-nav');
const isSideMode = computed(
  () => layout.value === 'sidebar-nav' || isMixedNav.value || isSidebarMixedNav.value,
);
const headerRequired = computed(() => isHeaderNav.value || isMixedNav.value);
const breadcrumbEnabled = computed(
  () =>
    !isFullContent.value &&
    !isHeaderNav.value &&
    !isMixedNav.value &&
    preferences.header.enable,
);

// 当前端实现 4 种布局；sidebar-mixed-nav 未实现，不在设置面板提供入口
const LAYOUT_OPTIONS = [
  { label: 'layout.modes.sidebarNav', value: 'sidebar-nav' },
  { label: 'layout.modes.headerNav', value: 'header-nav' },
  { label: 'layout.modes.mixedNav', value: 'mixed-nav' },
  { label: 'layout.modes.fullContent', value: 'full-content' },
];

const CONTENT_COMPACT_OPTIONS = [
  { label: 'layout.contentModes.wide', value: 'wide' },
  { label: 'layout.contentModes.compact', value: 'compact' },
];

const headerModeOptions = computed(() => [
  { label: t('preferences.layout.headerModes.fixed'), value: 'fixed' },
  { label: t('preferences.layout.headerModes.auto'), value: 'auto' },
  { label: t('preferences.layout.headerModes.static'), value: 'static' },
]);

const menuStyleOptions = computed(() => [
  { label: t('preferences.layout.menuStyles.rounded'), value: 'rounded' },
  { label: t('preferences.layout.menuStyles.plain'), value: 'plain' },
]);

const breadcrumbStyleOptions = computed(() => [
  { label: t('preferences.layout.breadcrumbStyles.normal'), value: 'normal' },
  { label: t('preferences.layout.breadcrumbStyles.background'), value: 'background' },
]);

const tabbarStyleOptions = computed(() => [
  { label: t('preferences.layout.tabbarStyles.chrome'), value: 'chrome' },
  { label: t('preferences.layout.tabbarStyles.card'), value: 'card' },
  { label: t('preferences.layout.tabbarStyles.brisk'), value: 'brisk' },
  { label: t('preferences.layout.tabbarStyles.plain'), value: 'plain' },
]);

const positionOptions = computed(() => [
  { label: t('preferences.layout.positions.auto'), value: 'auto' },
  { label: t('preferences.layout.positions.fixed'), value: 'fixed' },
  { label: t('preferences.layout.positions.hidden'), value: 'hidden' },
]);

const widgetItems = [
  { key: 'globalSearch', prop: 'globalSearch', tone: 'primary' },
  { key: 'themeToggle', prop: 'themeToggle', tone: 'info' },
  { key: 'languageToggle', prop: 'languageToggle', tone: 'success' },
  { key: 'fullscreen', prop: 'fullscreen', tone: 'primary' },
  { key: 'notification', prop: 'notification', tone: 'warning' },
  { key: 'lockScreen', prop: 'lockScreen', tone: 'info' },
  { key: 'sidebarToggle', prop: 'sidebarToggle', tone: 'success' },
  { key: 'refresh', prop: 'refresh', tone: 'primary' },
] as const;

const copyrightFields = [
  { key: 'companyName', prop: 'companyName' },
  { key: 'companySite', prop: 'companySiteLink' },
  { key: 'date', prop: 'date' },
  { key: 'icpNumber', prop: 'icp' },
  { key: 'icpLink', prop: 'icpLink' },
];

function handleSidebarWidthChange(width: number | null | undefined) {
  if (width && width >= 180 && width <= 320) {
    updatePreferences({ sidebar: { width } });
  }
}
</script>
