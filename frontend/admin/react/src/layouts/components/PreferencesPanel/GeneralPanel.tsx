import React from 'react';
import { ControlOutlined, GlobalOutlined, SwapOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { usePreferencesStore } from '@go-wind/admin-react';
import type { SupportedLanguagesType } from '@go-wind/admin-react';
import { OptionCard, SectionCard, SwitchRow } from './Shared';

const LANGUAGE_OPTIONS: Array<{
  badge: string;
  label: string;
  value: SupportedLanguagesType;
  tone: string;
}> = [
  { badge: '中', label: 'general.languages.zhCN', value: 'zh-CN', tone: 'red' },
  { badge: 'EN', label: 'general.languages.enUS', value: 'en-US', tone: 'blue' },
];

const TRANSITION_OPTIONS = [
  { label: 'general.transitions.fade', value: 'fade' },
  { label: 'general.transitions.fadeDown', value: 'fade-down' },
  { label: 'general.transitions.fadeSlide', value: 'fade-slide' },
  { label: 'general.transitions.fadeUp', value: 'fade-up' },
];

export const GeneralPanel: React.FC = () => {
  const { preferences, setPreferences } = usePreferencesStore();
  const { t } = useTranslation('preferences');

  return (
    <div className="pp-panel">
      <SectionCard
        icon={GlobalOutlined}
        title={t('general.language')}
        hint={t('ui.languageHint')}
      >
        <div className="pp-two-grid">
          {LANGUAGE_OPTIONS.map((option) => (
            <OptionCard
              key={option.value}
              active={preferences.app.locale === option.value}
              className="pp-language-card"
              onClick={() => setPreferences({ app: { locale: option.value } })}
            >
              <span className={`pp-lang-badge pp-lang-${option.tone}`}>
                {option.badge}
              </span>
              <span className="pp-option-label">{t(option.label)}</span>
            </OptionCard>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        icon={ControlOutlined}
        title={t('general.general')}
        hint={t('ui.behaviorHint')}
      >
        <div className="pp-rows">
          <SwitchRow
            checked={preferences.app.dynamicTitle}
            label={t('general.dynamicTitle')}
            onChange={(checked) => setPreferences({ app: { dynamicTitle: checked } })}
          />
          <SwitchRow
            checked={preferences.app.watermark}
            label={t('general.watermark')}
            tone="info"
            onChange={(checked) => setPreferences({ app: { watermark: checked } })}
          />
          <SwitchRow
            checked={preferences.app.enableCheckUpdates}
            label={t('general.checkUpdates')}
            tone="success"
            onChange={(checked) =>
              setPreferences({ app: { enableCheckUpdates: checked } })
            }
          />
        </div>
      </SectionCard>

      <SectionCard
        icon={SwapOutlined}
        title={t('general.animation')}
        hint={t('ui.transitionHint')}
      >
        <div className="pp-rows">
          <SwitchRow
            checked={preferences.transition.progress}
            label={t('general.progressBar')}
            tone="success"
            onChange={(checked) => setPreferences({ transition: { progress: checked } })}
          />
          <SwitchRow
            checked={preferences.transition.loading}
            label={t('general.loading')}
            tone="info"
            onChange={(checked) => setPreferences({ transition: { loading: checked } })}
          />
          <SwitchRow
            checked={preferences.transition.enable}
            label={t('general.pageTransition')}
            onChange={(checked) => setPreferences({ transition: { enable: checked } })}
          />
        </div>
        <div
          className={`pp-transition-grid ${
            preferences.transition.enable ? '' : 'is-disabled'
          }`}
        >
          {TRANSITION_OPTIONS.map((option) => (
            <OptionCard
              key={option.value}
              active={preferences.transition.name === option.value}
              className="pp-transition-card"
              onClick={() => {
                if (preferences.transition.enable) {
                  setPreferences({ transition: { name: option.value } });
                }
              }}
            >
              <div className="pp-transition-preview">
                <span className={`pp-transition-box pp-tr-${option.value}`} />
              </div>
              <span className="pp-option-label">{t(option.label)}</span>
            </OptionCard>
          ))}
        </div>
      </SectionCard>
    </div>
  );
};
