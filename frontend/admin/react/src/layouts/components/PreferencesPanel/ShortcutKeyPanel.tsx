import React from 'react';
import { ThunderboltOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { usePreferencesStore } from '@go-wind/admin-react';
import { Kbd, SectionCard, SwitchRow } from './Shared';

export const ShortcutKeyPanel: React.FC = () => {
  const { preferences, setPreferences } = usePreferencesStore();
  const { t } = useTranslation('preferences');

  const shortcuts = [
    {
      key: 'globalSearch' as const,
      label: 'shortcut.globalSearch',
      keys: ['Ctrl', 'K'],
      tone: 'primary' as const,
    },
    {
      key: 'globalLogout' as const,
      label: 'shortcut.logout',
      keys: ['Alt', 'Q'],
      tone: 'warning' as const,
    },
    {
      key: 'globalLockScreen' as const,
      label: 'shortcut.lockScreen',
      keys: ['Alt', 'L'],
      tone: 'info' as const,
    },
  ];

  return (
    <div className="pp-panel">
      <SectionCard
        icon={ThunderboltOutlined}
        title={t('shortcut.global')}
        hint={t('ui.shortcutKeysHint')}
      >
        <div className="pp-rows">
          <SwitchRow
            checked={preferences.shortcutKeys.enable}
            label={t('shortcut.shortcutKeys')}
            onChange={(checked) => setPreferences({ shortcutKeys: { enable: checked } })}
          />
          {shortcuts.map((item) => (
            <div
              key={item.key}
              className={`pp-row pp-shortcut-row ${
                preferences.shortcutKeys.enable ? '' : 'is-disabled'
              }`}
            >
              <span className={`pp-row-dot pp-tone-${item.tone}`} />
              <span className="pp-row-text">
                <span className="pp-row-label">{t(item.label)}</span>
              </span>
              <span className="pp-shortcut-keys">
                {item.keys.map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </span>
              <span
                className={`pp-switch ${
                  preferences.shortcutKeys[item.key] ? 'is-on' : ''
                } ${preferences.shortcutKeys.enable ? '' : 'is-disabled'}`}
                onClick={() => {
                  if (preferences.shortcutKeys.enable) {
                    setPreferences({ shortcutKeys: { [item.key]: !preferences.shortcutKeys[item.key] } });
                  }
                }}
              >
                <span className="pp-switch-thumb" />
              </span>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
};
