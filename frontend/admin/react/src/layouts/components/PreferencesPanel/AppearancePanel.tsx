import React from 'react';
import {
  BgColorsOutlined,
  BorderOutlined,
  BulbOutlined,
  LaptopOutlined,
  MoonOutlined,
  SkinOutlined,
} from '@ant-design/icons';
import { ColorPicker } from 'antd';
import { useTranslation } from 'react-i18next';
import {
  BUILT_IN_THEME_PRESETS,
  startThemeViewTransition,
  usePreferencesStore,
} from '@go-wind/admin-react';
import type { BuiltinThemeType, ThemeModeType } from '@go-wind/admin-react';
import { normalizeRadiusPx } from '@/hooks/useAppThemeConfig';
import { OptionCard, SectionCard, SelectRow, SwitchRow, ThemePreview } from './Shared';

const THEME_NAME_KEYS: Record<string, string> = {
  default: 'appearance.themes.default',
  violet: 'appearance.themes.violet',
  pink: 'appearance.themes.pink',
  yellow: 'appearance.themes.yellow',
  'sky-blue': 'appearance.themes.skyBlue',
  green: 'appearance.themes.green',
  zinc: 'appearance.themes.zinc',
  'deep-green': 'appearance.themes.deepGreen',
  'deep-blue': 'appearance.themes.deepBlue',
  orange: 'appearance.themes.orange',
  rose: 'appearance.themes.rose',
  neutral: 'appearance.themes.neutral',
  slate: 'appearance.themes.slate',
  gray: 'appearance.themes.gray',
  custom: 'appearance.themes.custom',
};

const THEME_MODES: Array<{
  icon: React.ComponentType<{ className?: string }>;
  key: 'appearance.darkMode' | 'appearance.followSystem' | 'appearance.lightMode';
  mode: ThemeModeType;
}> = [
  { icon: BulbOutlined, key: 'appearance.lightMode', mode: 'light' },
  { icon: MoonOutlined, key: 'appearance.darkMode', mode: 'dark' },
  { icon: LaptopOutlined, key: 'appearance.followSystem', mode: 'auto' },
];

// antd 的 borderRadius token 以 px 为单位：0 / 4 / 8 / 12 / 16px 对应 0~1rem 五档
const RADIUS_OPTIONS = [
  { label: '0rem', value: '0' },
  { label: '0.25rem', value: '4' },
  { label: '0.5rem', value: '8' },
  { label: '0.75rem', value: '12' },
  { label: '1rem', value: '16' },
];

export const AppearancePanel: React.FC = () => {
  const { preferences, setPreferences } = usePreferencesStore();
  const { t } = useTranslation('preferences');

  const handleThemeModeChange = (
    mode: ThemeModeType,
    event?: React.MouseEvent<HTMLElement>,
  ) => {
    if (mode === 'auto') {
      setPreferences({ theme: { mode } });
      return;
    }
    startThemeViewTransition({
      origin: event ? { x: event.clientX, y: event.clientY } : undefined,
      update: () => setPreferences({ theme: { mode } }),
    });
  };

  const handleBuiltinThemeChange = (type: BuiltinThemeType, color: string) => {
    setPreferences({ theme: { builtinType: type, colorPrimary: color } });
  };

  return (
    <div className="pp-panel">
      <SectionCard
        icon={BulbOutlined}
        title={t('ui.themeMode')}
        hint={t('ui.themeModeHint')}
      >
        <div className="pp-theme-cards">
          {THEME_MODES.map(({ icon: Icon, key, mode }) => (
            <OptionCard
              key={mode}
              active={preferences.theme.mode === mode}
              className="pp-theme-card"
              onClick={(event) => handleThemeModeChange(mode, event)}
            >
              <ThemePreview mode={mode} />
              <span className="pp-option-label">
                <Icon className="pp-option-label-icon" />
                {t(key)}
              </span>
            </OptionCard>
          ))}
        </div>
        <div className="pp-rows">
          <SwitchRow
            checked={preferences.theme.semiDarkSidebar}
            disabled={preferences.theme.mode === 'dark'}
            label={t('appearance.darkSidebar')}
            tone="info"
            onChange={(checked) => setPreferences({ theme: { semiDarkSidebar: checked } })}
          />
          <SwitchRow
            checked={preferences.theme.semiDarkHeader}
            disabled={preferences.theme.mode === 'dark'}
            label={t('appearance.darkHeader')}
            tone="warning"
            onChange={(checked) => setPreferences({ theme: { semiDarkHeader: checked } })}
          />
        </div>
      </SectionCard>

      <SectionCard
        icon={BgColorsOutlined}
        title={t('appearance.builtinThemes')}
        hint={t('ui.accentColorHint')}
      >
        <div className="pp-swatch-grid">
          {BUILT_IN_THEME_PRESETS.filter((item) => item.type !== 'custom').map((preset) => {
            const active = preferences.theme.builtinType === preset.type;
            return (
              <button
                key={preset.type}
                type="button"
                className={`pp-swatch-tile ${active ? 'is-active' : ''}`}
                onClick={() => handleBuiltinThemeChange(preset.type, preset.color)}
              >
                <span
                  className="pp-swatch-circle"
                  style={{ backgroundColor: preset.color }}
                >
                  {active && <span className="pp-swatch-check">✓</span>}
                </span>
                <span className="pp-swatch-name">{t(THEME_NAME_KEYS[preset.type] ?? preset.type)}</span>
              </button>
            );
          })}
        </div>
        <div className="pp-rows">
          <SelectRow
            label={t('ui.customColor')}
            tone="success"
            description={preferences.theme.colorPrimary}
          >
            <ColorPicker
              value={preferences.theme.colorPrimary}
              onChangeComplete={(color) => {
                setPreferences({
                  theme: { builtinType: 'custom', colorPrimary: color.toHexString() },
                });
              }}
              showText
            />
          </SelectRow>
        </div>
      </SectionCard>

      <SectionCard icon={BorderOutlined} title={t('appearance.radius')} hint={t('ui.radiusHint')}>
        <div className="pp-radius-grid">
          {RADIUS_OPTIONS.map((option) => {
            const active =
              String(normalizeRadiusPx(preferences.theme.radius)) === option.value;
            return (
              <OptionCard
                key={option.value}
                active={active}
                className="pp-radius-card"
                onClick={() => setPreferences({ theme: { radius: option.value } })}
              >
                <span
                  className="pp-radius-preview"
                  style={{ borderRadius: `${option.value}px` }}
                />
                <span className="pp-radius-label">{option.label}</span>
              </OptionCard>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard icon={SkinOutlined} title={t('appearance.other')} hint={t('ui.otherHint')}>
        <div className="pp-rows">
          <SwitchRow
            checked={preferences.app.colorWeakMode}
            label={t('appearance.colorWeakMode')}
            tone="warning"
            onChange={(checked) => setPreferences({ app: { colorWeakMode: checked } })}
          />
          <SwitchRow
            checked={preferences.app.colorGrayMode}
            label={t('appearance.colorGrayMode')}
            tone="info"
            onChange={(checked) => setPreferences({ app: { colorGrayMode: checked } })}
          />
        </div>
      </SectionCard>
    </div>
  );
};
