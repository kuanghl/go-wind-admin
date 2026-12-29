import React, { useMemo, useState } from 'react';
import {
  BgColorsOutlined,
  CloseOutlined,
  CopyOutlined,
  LogoutOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { Button, Drawer, Segmented, message } from 'antd';
import { useTranslation } from 'react-i18next';
import {
  defaultPreferences,
  useAuthStore,
  usePreferencesStore,
} from '@go-wind/admin-react';
import { AppearancePanel } from './AppearancePanel';
import { GeneralPanel } from './GeneralPanel';
import { LayoutPanel } from './LayoutPanel';
import { ShortcutKeyPanel } from './ShortcutKeyPanel';
import { ThemePreview } from './Shared';
import './PreferencesPanel.css';

interface PreferencesPanelProps {
  open: boolean;
  onClose: () => void;
}

type TabType = 'appearance' | 'layout' | 'shortcut' | 'general';

const TAB_COMPONENTS = {
  appearance: AppearancePanel,
  layout: LayoutPanel,
  shortcut: ShortcutKeyPanel,
  general: GeneralPanel,
};

const diffOverrides = (
  initial: Record<string, unknown>,
  current: Record<string, unknown>,
): Record<string, unknown> => {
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
};

const LAYOUT_LABEL_KEYS: Record<string, string> = {
  'sidebar-nav': 'layout.modes.sidebarNav',
  'sidebar-mixed-nav': 'layout.modes.sidebarMixedNav',
  'header-nav': 'layout.modes.headerNav',
  'mixed-nav': 'layout.modes.mixedNav',
  'full-content': 'layout.modes.fullContent',
};

const THEME_MODE_KEYS: Record<string, string> = {
  light: 'appearance.lightMode',
  dark: 'appearance.darkMode',
  auto: 'appearance.followSystem',
};

export const PreferencesPanel: React.FC<PreferencesPanelProps> = ({ open, onClose }) => {
  const { preferences, resetPreferences } = usePreferencesStore();
  const { t } = useTranslation('preferences');
  const [activeTab, setActiveTab] = useState<TabType>('appearance');

  const ActiveComponent = TAB_COMPONENTS[activeTab];

  const layoutLabel = t(
    LAYOUT_LABEL_KEYS[preferences.app.layout] ?? 'layout.modes.sidebarNav',
  );
  const themeModeLabel = t(
    THEME_MODE_KEYS[preferences.theme.mode] ?? 'appearance.followSystem',
  );

  const summaryMode = useMemo<'auto' | 'dark' | 'light'>(() => {
    if (preferences.theme.mode !== 'auto') return preferences.theme.mode;
    const prefersDark =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  }, [preferences.theme.mode]);

  const handleReset = () => {
    resetPreferences();
    message.success(t('ui.resetDone'));
  };

  const handleCopy = async () => {
    const { preferences: current } = usePreferencesStore.getState();
    const overrides = diffOverrides(
      defaultPreferences as unknown as Record<string, unknown>,
      current as unknown as Record<string, unknown>,
    );
    try {
      await navigator.clipboard.writeText(JSON.stringify(overrides, null, 2));
      message.success(t('actions.copyPreferencesSuccess'));
    } catch (error) {
      console.error('[PreferencesPanel] 复制偏好设置失败:', error);
      message.error(t('actions.copyPreferencesFailed'));
    }
  };

  const handleLogout = async () => {
    try {
      await useAuthStore.getState().logout(true);
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  return (
    <Drawer
      title={
        <div className="pp-drawer-header">
          <span className="pp-icon-tile pp-icon-tile-lg pp-tone-primary">
            <BgColorsOutlined />
          </span>
          <div className="pp-drawer-heading">
            <h2>{t('title')}</h2>
            <p>{t('subtitle')}</p>
          </div>
          <div className="pp-drawer-actions">
            <Button
              type="text"
              icon={<ReloadOutlined />}
              onClick={handleReset}
              title={t('actions.reset')}
            />
            <Button
              type="text"
              icon={<CloseOutlined />}
              onClick={onClose}
              title={t('actions.close')}
            />
          </div>
        </div>
      }
      placement="right"
      size={420}
      open={open}
      onClose={onClose}
      closable={false}
      className="pp-drawer"
      footer={
        <div className="pp-drawer-footer">
          <Button type="primary" icon={<CopyOutlined />} onClick={handleCopy} block>
            {t('actions.copySettings')}
          </Button>
          <Button type="link" danger icon={<LogoutOutlined />} onClick={handleLogout} block>
            {t('actions.clearCacheAndLogout')}
          </Button>
        </div>
      }
    >
      <div className="pp-summary">
        <div className="pp-summary-visual">
          <ThemePreview mode={summaryMode} />
        </div>
        <div className="pp-summary-info">
          <div className="pp-summary-kicker">{t('ui.summary')}</div>
          <div className="pp-summary-title">
            {themeModeLabel} · {layoutLabel}
          </div>
          <div className="pp-summary-meta">
            <span
              className="pp-summary-color"
              style={{ backgroundColor: preferences.theme.colorPrimary }}
            />
            <span className="pp-summary-color-text">{preferences.theme.colorPrimary}</span>
          </div>
        </div>
      </div>

      <div className="pp-tabs">
        <Segmented
          block
          value={activeTab}
          onChange={(value) => setActiveTab(value as TabType)}
          options={[
            { label: t('tabs.appearance'), value: 'appearance' },
            { label: t('tabs.layout'), value: 'layout' },
            { label: t('tabs.shortcut'), value: 'shortcut' },
            { label: t('tabs.general'), value: 'general' },
          ]}
        />
      </div>

      <div className="pp-content">
        <ActiveComponent />
      </div>
    </Drawer>
  );
};
