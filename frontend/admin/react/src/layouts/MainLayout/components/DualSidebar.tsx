import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePreferencesStore } from '@go-wind/admin-react';
import type { AntdMenuItem } from '../hooks/useAntdMenuItems';
import { findFirstLeafKey } from '../hooks/useAntdMenuItems';
import PanelMenu from './PanelMenu';

interface DualSidebarProps {
  items: AntdMenuItem[];
  activeTopItem?: AntdMenuItem;
  secondaryItems: AntdMenuItem[];
  selectedKeys: string[];
  openKeys: string[];
  onOpenChange: (keys: string[]) => void;
  isDark: boolean;
}

export const DualSidebar = ({
  items,
  activeTopItem,
  secondaryItems,
  selectedKeys,
  openKeys,
  onOpenChange,
  isDark,
}: DualSidebarProps) => {
  const navigate = useNavigate();
  const preferences = usePreferencesStore((state) => state.preferences);
  const collapsed = preferences.sidebar.collapsed;
  const railWidth = 64;
  const expandedWidth = Math.max(160, (preferences.sidebar.width ?? 224) - railWidth);
  const bg =
    isDark || preferences.theme.semiDarkSidebar
      ? 'var(--app-bg-nav, #111827)'
      : 'var(--ant-color-bg-container)';
  const border = '1px solid var(--ant-color-border-secondary)';
  const theme = isDark || preferences.theme.semiDarkSidebar ? 'dark' : 'light';

  const railItems = useMemo(() => items, [items]);

  const selectTop = (item: AntdMenuItem) => {
    const target = findFirstLeafKey(item);
    if (target) navigate(target);
  };

  return (
    <div
      className="app-dual-sider"
      style={{
        display: 'flex',
        height: '100%',
        flexShrink: 0,
        borderRight: border,
        background: bg,
      }}
    >
      <div
        style={{
          width: railWidth,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          borderRight: border,
          flexShrink: 0,
        }}
      >
        <div
          role="button"
          tabIndex={0}
          aria-label={preferences.app.name}
          onClick={() => navigate('/')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigate('/');
            }
          }}
          style={{
            height: 50,
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderBottom: border,
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          {preferences.logo.enable ? (
            <img
              src={preferences.logo.source}
              alt="logo"
              style={{ width: 28, height: 28 }}
            />
          ) : (
            <span style={{ fontWeight: 700, color: 'var(--ant-color-text)' }}>
              {(preferences.app.name || 'G').slice(0, 1)}
            </span>
          )}
        </div>
        <div style={{ flex: 1, width: '100%', overflowY: 'auto', padding: '4px 0' }}>
          {railItems.map((item) => {
            const active = activeTopItem?.key === item.key;
            return (
              <button
                key={item.key}
                type="button"
                title={item.label}
                aria-label={item.label}
                onClick={() => selectTop(item)}
                style={{
                  width: '100%',
                  border: 'none',
                  background: active
                    ? isDark
                      ? 'rgba(255,255,255,0.08)'
                      : 'var(--ant-color-primary-bg)'
                    : 'transparent',
                  color: active
                    ? isDark
                      ? '#fff'
                      : 'var(--ant-color-primary)'
                    : isDark
                      ? 'rgba(248,250,252,0.72)'
                      : 'var(--ant-color-text-secondary)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 3,
                  padding: '8px 4px',
                  cursor: 'pointer',
                  transition: 'background-color 0.18s ease, color 0.18s ease',
                }}
              >
                <span style={{ fontSize: 18, lineHeight: 1, display: 'inline-flex' }}>
                  {item.icon}
                </span>
                <span
                  style={{
                    maxWidth: 56,
                    fontSize: 10,
                    lineHeight: 1.25,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {!collapsed && (
        <div
          style={{
            width: expandedWidth,
            minWidth: expandedWidth,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: 50,
              display: 'flex',
              alignItems: 'center',
              padding: '0 14px',
              borderBottom: border,
              fontSize: 13,
              fontWeight: 600,
              color: 'var(--ant-color-text)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              flexShrink: 0,
            }}
          >
            {activeTopItem?.label ?? preferences.app.name}
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '4px 0' }}>
            <PanelMenu
              items={secondaryItems}
              selectedKeys={selectedKeys}
              openKeys={openKeys}
              onOpenChange={onOpenChange}
              onSelect={(key) => navigate(key)}
              theme={theme}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default DualSidebar;
