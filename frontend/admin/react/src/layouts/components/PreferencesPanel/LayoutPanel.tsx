import React from 'react';
import {
  AppstoreOutlined,
  ColumnWidthOutlined,
  LayoutOutlined,
  MenuOutlined,
  MinusOutlined,
  PlusOutlined,
  SkinOutlined,
  TabletOutlined,
  TagsOutlined,
  VerticalAlignBottomOutlined,
} from '@ant-design/icons';
import { Button, Input, InputNumber, Segmented, Select } from 'antd';
import { useTranslation } from 'react-i18next';
import { usePreferencesStore } from '@go-wind/admin-react';
import type { ContentCompactType, LayoutType } from '@go-wind/admin-react';
import { OptionCard, SectionCard, SelectRow, SwitchRow } from './Shared';

const LAYOUT_OPTIONS: Array<{ label: string; type: LayoutType }> = [
  { label: 'layout.modes.sidebarNav', type: 'sidebar-nav' },
  { label: 'layout.modes.sidebarMixedNav', type: 'sidebar-mixed-nav' },
  { label: 'layout.modes.headerNav', type: 'header-nav' },
  { label: 'layout.modes.mixedNav', type: 'mixed-nav' },
  { label: 'layout.modes.fullContent', type: 'full-content' },
];

const CONTENT_OPTIONS: Array<{ label: string; type: ContentCompactType }> = [
  { label: 'layout.contentModes.wide', type: 'wide' },
  { label: 'layout.contentModes.compact', type: 'compact' },
];

const LayoutDiagram: React.FC<{ type: LayoutType }> = ({ type }) => (
  <div className={`pp-layout-diagram pp-layout-${type}`}>
    {type === 'sidebar-nav' && (
      <>
        <span className="pp-ld-side" />
        <span className="pp-ld-main">
          <span className="pp-ld-top" />
          <span className="pp-ld-blocks">
            <i />
            <i />
          </span>
        </span>
      </>
    )}
    {type === 'sidebar-mixed-nav' && (
      <>
        <span className="pp-ld-side thin strong" />
        <span className="pp-ld-side thin" />
        <span className="pp-ld-main">
          <span className="pp-ld-top" />
          <span className="pp-ld-blocks">
            <i />
            <i />
          </span>
        </span>
      </>
    )}
    {type === 'header-nav' && (
      <span className="pp-ld-main">
        <span className="pp-ld-top strong">
          <i />
          <i />
          <i />
        </span>
        <span className="pp-ld-blocks">
          <i />
          <i />
        </span>
      </span>
    )}
    {type === 'mixed-nav' && (
      <span className="pp-ld-main">
        <span className="pp-ld-top strong">
          <i />
          <i />
        </span>
        <span className="pp-ld-mixed">
          <span className="pp-ld-side thin" />
          <span className="pp-ld-blocks">
            <i />
            <i />
          </span>
        </span>
      </span>
    )}
    {type === 'full-content' && (
      <span className="pp-ld-main">
        <span className="pp-ld-blocks full">
          <i />
          <i />
          <i className="wide" />
        </span>
      </span>
    )}
  </div>
);

export const LayoutPanel: React.FC = () => {
  const { preferences, setPreferences } = usePreferencesStore();
  const { t } = useTranslation('preferences');

  const layout = preferences.app.layout;
  const isFullContent = layout === 'full-content';
  const isHeaderNav = layout === 'header-nav';
  const isMixedNav = layout === 'mixed-nav';
  const isSidebarMixedNav = layout === 'sidebar-mixed-nav';
  const isSideMode = layout === 'sidebar-nav' || isMixedNav || isSidebarMixedNav;
  const headerRequired = isHeaderNav || isMixedNav;
  const breadcrumbEnabled =
    !isFullContent && !isHeaderNav && !isMixedNav && preferences.header.enable;

  const handleSidebarWidthChange = (width: number | null) => {
    if (width && width >= 180 && width <= 320) {
      setPreferences({ sidebar: { width } });
    }
  };

  return (
    <div className="pp-panel">
      <SectionCard
        icon={LayoutOutlined}
        title={t('layout.layout')}
        hint={t('ui.layoutModeHint')}
      >
        <div className="pp-layout-grid">
          {LAYOUT_OPTIONS.map((option) => (
            <OptionCard
              key={option.type}
              active={preferences.app.layout === option.type}
              className="pp-layout-card"
              onClick={() => setPreferences({ app: { layout: option.type } })}
            >
              <LayoutDiagram type={option.type} />
              <span className="pp-option-label">{t(option.label)}</span>
            </OptionCard>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        icon={ColumnWidthOutlined}
        title={t('layout.content')}
        hint={t('ui.contentWidthHint')}
      >
        <div className="pp-two-grid">
          {CONTENT_OPTIONS.map((option) => (
            <OptionCard
              key={option.type}
              active={preferences.app.contentCompact === option.type}
              className="pp-content-card"
              onClick={() =>
                setPreferences({ app: { contentCompact: option.type } })
              }
            >
              <div className="pp-content-preview">
                <span className={option.type === 'compact' ? 'narrow' : 'wide'} />
              </div>
              <span className="pp-option-label">{t(option.label)}</span>
            </OptionCard>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        icon={MenuOutlined}
        title={t('layout.sidebar')}
        hint={t('ui.sidebarHint')}
      >
        {!isSideMode && <div className="pp-row-desc">{t('ui.disabledByLayout')}</div>}
        <div className={`pp-rows ${!isSideMode ? 'pp-section-disabled' : ''}`}>
          <SwitchRow
            checked={preferences.sidebar.enable}
            disabled={!isSideMode}
            label={t('layout.showSidebar')}
            onChange={(checked) => setPreferences({ sidebar: { enable: checked } })}
          />
          <SwitchRow
            checked={preferences.sidebar.collapsed}
            disabled={!isSideMode}
            label={t('layout.collapseMenu')}
            tone="info"
            onChange={(checked) => setPreferences({ sidebar: { collapsed: checked } })}
          />
          <SelectRow label={t('layout.width')} tone="success" disabled={!isSideMode}>
            <div className="pp-stepper">
              <Button
                size="small"
                icon={<MinusOutlined />}
                disabled={!isSideMode || preferences.sidebar.width <= 180}
                onClick={() =>
                  handleSidebarWidthChange(preferences.sidebar.width - 8)
                }
              />
              <InputNumber
                min={180}
                max={320}
                disabled={!isSideMode}
                value={preferences.sidebar.width}
                onChange={handleSidebarWidthChange}
                prefix="px"
              />
              <Button
                size="small"
                icon={<PlusOutlined />}
                disabled={!isSideMode || preferences.sidebar.width >= 320}
                onClick={() =>
                  handleSidebarWidthChange(preferences.sidebar.width + 8)
                }
              />
            </div>
          </SelectRow>
        </div>
      </SectionCard>

      <SectionCard
        icon={AppstoreOutlined}
        title={t('layout.header')}
        hint={t('ui.headerHint')}
      >
        <div className="pp-rows">
          <SwitchRow
            checked={preferences.header.enable || headerRequired}
            disabled={headerRequired || isFullContent}
            label={t('layout.showHeader')}
            onChange={(checked) => setPreferences({ header: { enable: checked } })}
          />
          <SelectRow
            label={t('layout.mode')}
            description={t('ui.headerModeFixed')}
            tone="info"
            disabled
          >
            <Segmented
              options={[
                { label: t('layout.headerModes.fixed'), value: 'fixed' },
                { label: t('layout.headerModes.auto'), value: 'auto' },
                { label: t('layout.headerModes.static'), value: 'static' },
              ]}
              value="fixed"
            />
          </SelectRow>
        </div>
      </SectionCard>

      <SectionCard
        icon={MenuOutlined}
        title={t('layout.navigationMenu')}
        hint={t('ui.navHint')}
      >
        <div className="pp-rows">
          <SelectRow label={t('layout.menuStyle')} tone="primary">
            <Segmented
              options={[
                { label: t('layout.menuStyles.rounded'), value: 'rounded' },
                { label: t('layout.menuStyles.plain'), value: 'plain' },
              ]}
              value={preferences.navigation.styleType}
              onChange={(value) =>
                setPreferences({
                  navigation: { styleType: value as typeof preferences.navigation.styleType },
                })
              }
            />
          </SelectRow>
          <SwitchRow
            checked={preferences.navigation.split}
            disabled={!isMixedNav}
            label={t('layout.menuSplit')}
            tone="info"
            onChange={(checked) => setPreferences({ navigation: { split: checked } })}
          />
          <SwitchRow
            checked={preferences.navigation.accordion}
            disabled={isHeaderNav || isFullContent}
            label={t('layout.accordionMode')}
            tone="warning"
            onChange={(checked) => setPreferences({ navigation: { accordion: checked } })}
          />
        </div>
      </SectionCard>

      <SectionCard
        icon={TagsOutlined}
        title={t('layout.breadcrumb')}
        hint={t('ui.breadcrumbHint')}
      >
        {!breadcrumbEnabled && (
          <div className="pp-row-desc">{t('ui.disabledByLayout')}</div>
        )}
        <div className={`pp-rows ${!breadcrumbEnabled ? 'pp-section-disabled' : ''}`}>
          <SwitchRow
            checked={preferences.breadcrumb.enable}
            disabled={!breadcrumbEnabled}
            label={t('layout.enableBreadcrumb')}
            onChange={(checked) => setPreferences({ breadcrumb: { enable: checked } })}
          />
          <SwitchRow
            checked={preferences.breadcrumb.hideOnlyOne}
            disabled={!breadcrumbEnabled || !preferences.breadcrumb.enable}
            label={t('layout.hideWhenOnlyOne')}
            tone="info"
            onChange={(checked) =>
              setPreferences({ breadcrumb: { hideOnlyOne: checked } })
            }
          />
          <SwitchRow
            checked={preferences.breadcrumb.showIcon}
            disabled={!breadcrumbEnabled || !preferences.breadcrumb.enable}
            label={t('layout.showIcon')}
            tone="success"
            onChange={(checked) => setPreferences({ breadcrumb: { showIcon: checked } })}
          />
          <SwitchRow
            checked={preferences.breadcrumb.showHome}
            disabled={!breadcrumbEnabled || !preferences.breadcrumb.enable}
            label={t('layout.showHomeButton')}
            tone="warning"
            onChange={(checked) => setPreferences({ breadcrumb: { showHome: checked } })}
          />
          <SelectRow
            label={t('layout.breadcrumbStyle')}
            tone="primary"
            disabled={!breadcrumbEnabled || !preferences.breadcrumb.enable}
          >
            <Segmented
              options={[
                { label: t('layout.breadcrumbStyles.normal'), value: 'normal' },
                { label: t('layout.breadcrumbStyles.background'), value: 'background' },
              ]}
              value={preferences.breadcrumb.styleType}
              onChange={(value) =>
                setPreferences({
                  breadcrumb: {
                    styleType: value as typeof preferences.breadcrumb.styleType,
                  },
                })
              }
            />
          </SelectRow>
        </div>
      </SectionCard>

      <SectionCard
        icon={TabletOutlined}
        title={t('layout.tabbar')}
        hint={t('ui.tabbarHint')}
      >
        {isFullContent && <div className="pp-row-desc">{t('ui.disabledByLayout')}</div>}
        <div className={`pp-rows ${isFullContent ? 'pp-section-disabled' : ''}`}>
          <SwitchRow
            checked={preferences.tabbar.enable && !isFullContent}
            disabled={isFullContent}
            label={t('layout.enableTabbar')}
            onChange={(checked) => setPreferences({ tabbar: { enable: checked } })}
          />
          <SwitchRow
            checked={preferences.tabbar.persist}
            disabled={isFullContent || !preferences.tabbar.enable}
            label={t('layout.persistTabs')}
            tone="info"
            onChange={(checked) => setPreferences({ tabbar: { persist: checked } })}
          />
          <SwitchRow
            checked={preferences.tabbar.draggable}
            disabled={isFullContent || !preferences.tabbar.enable}
            label={t('layout.draggableSort')}
            tone="warning"
            onChange={(checked) => setPreferences({ tabbar: { draggable: checked } })}
          />
          <SwitchRow
            checked={preferences.tabbar.showIcon}
            disabled={isFullContent || !preferences.tabbar.enable}
            label={t('layout.showTabbarIcon')}
            tone="success"
            onChange={(checked) => setPreferences({ tabbar: { showIcon: checked } })}
          />
          <SwitchRow
            checked={preferences.tabbar.showMore}
            disabled={isFullContent || !preferences.tabbar.enable}
            label={t('layout.showMoreButton')}
            tone="info"
            onChange={(checked) => setPreferences({ tabbar: { showMore: checked } })}
          />
          <SwitchRow
            checked={preferences.tabbar.showMaximize}
            disabled={isFullContent || !preferences.tabbar.enable}
            label={t('layout.showMaximizeButton')}
            tone="primary"
            onChange={(checked) =>
              setPreferences({ tabbar: { showMaximize: checked } })
            }
          />
          <SelectRow label={t('layout.tabbarStyle')} tone="warning" disabled={isFullContent || !preferences.tabbar.enable}>
            <Select
              className="pp-select"
              options={[
                { label: t('layout.tabbarStyles.chrome'), value: 'chrome' },
                { label: t('layout.tabbarStyles.card'), value: 'card' },
                { label: t('layout.tabbarStyles.brisk'), value: 'brisk' },
                { label: t('layout.tabbarStyles.plain'), value: 'plain' },
              ]}
              value={preferences.tabbar.styleType}
              onChange={(value) =>
                setPreferences({
                  tabbar: { styleType: value as typeof preferences.tabbar.styleType },
                })
              }
            />
          </SelectRow>
        </div>
      </SectionCard>

      <SectionCard
        icon={SkinOutlined}
        title={t('layout.widgets')}
        hint={t('ui.widgetsHint')}
      >
        <div className="pp-rows">
          <SwitchRow
            checked={preferences.widget.globalSearch}
            label={t('layout.globalSearch')}
            onChange={(checked) => setPreferences({ widget: { globalSearch: checked } })}
          />
          <SwitchRow
            checked={preferences.widget.themeToggle}
            label={t('layout.themeToggle')}
            tone="info"
            onChange={(checked) => setPreferences({ widget: { themeToggle: checked } })}
          />
          <SwitchRow
            checked={preferences.widget.languageToggle}
            label={t('layout.languageToggle')}
            tone="success"
            onChange={(checked) =>
              setPreferences({ widget: { languageToggle: checked } })
            }
          />
          <SwitchRow
            checked={preferences.widget.fullscreen}
            label={t('layout.fullscreen')}
            tone="primary"
            onChange={(checked) => setPreferences({ widget: { fullscreen: checked } })}
          />
          <SwitchRow
            checked={preferences.widget.notification}
            label={t('layout.notification')}
            tone="warning"
            onChange={(checked) => setPreferences({ widget: { notification: checked } })}
          />
          <SwitchRow
            checked={preferences.widget.lockScreen}
            label={t('layout.lockScreen')}
            tone="info"
            onChange={(checked) => setPreferences({ widget: { lockScreen: checked } })}
          />
          <SwitchRow
            checked={preferences.widget.sidebarToggle}
            label={t('layout.sidebarToggle')}
            tone="success"
            onChange={(checked) =>
              setPreferences({ widget: { sidebarToggle: checked } })
            }
          />
          <SwitchRow
            checked={preferences.widget.refresh}
            label={t('layout.refresh')}
            tone="primary"
            onChange={(checked) => setPreferences({ widget: { refresh: checked } })}
          />
          <SelectRow label={t('layout.preferencesPosition')} tone="warning">
            <Select
              className="pp-select"
              options={[
                { label: t('layout.positions.auto'), value: 'auto' },
                { label: t('layout.positions.fixed'), value: 'fixed' },
                { label: t('layout.positions.hidden'), value: 'hidden' },
              ]}
              value={preferences.app.preferencesButtonPosition}
              onChange={(value) =>
                setPreferences({
                  app: {
                    preferencesButtonPosition:
                      value as typeof preferences.app.preferencesButtonPosition,
                  },
                })
              }
            />
          </SelectRow>
        </div>
      </SectionCard>

      <SectionCard
        icon={VerticalAlignBottomOutlined}
        title={t('layout.footer')}
        hint={t('ui.footerHint')}
      >
        {isFullContent && <div className="pp-row-desc">{t('ui.disabledByLayout')}</div>}
        <div className={`pp-rows ${isFullContent ? 'pp-section-disabled' : ''}`}>
          <SwitchRow
            checked={preferences.footer.enable && !isFullContent}
            disabled={isFullContent}
            label={t('layout.showFooter')}
            onChange={(checked) => setPreferences({ footer: { enable: checked } })}
          />
          <SwitchRow
            checked={preferences.footer.fixed}
            disabled={isFullContent || !preferences.footer.enable}
            label={t('layout.fixedAtBottom')}
            tone="info"
            onChange={(checked) => setPreferences({ footer: { fixed: checked } })}
          />
        </div>
        <div className="pp-subsection">
          <div className="pp-subtitle">{t('layout.copyright')}</div>
          <div className="pp-rows">
            <SwitchRow
              checked={preferences.copyright.enable}
              disabled={isFullContent || !preferences.footer.enable}
              label={t('layout.enableCopyright')}
              tone="warning"
              onChange={(checked) =>
                setPreferences({ copyright: { enable: checked } })
              }
            />
            {[
              { key: 'companyName', label: 'layout.companyName' },
              { key: 'companySiteLink', label: 'layout.companySite' },
              { key: 'date', label: 'layout.date' },
              { key: 'icp', label: 'layout.icpNumber' },
              { key: 'icpLink', label: 'layout.icpLink' },
            ].map(({ key, label }) => (
              <SelectRow
                key={key}
                label={t(label)}
                disabled={
                  isFullContent ||
                  !preferences.footer.enable ||
                  !preferences.copyright.enable
                }
                tone="info"
              >
                <Input
                  className="pp-text-input"
                  value={preferences.copyright[key as keyof typeof preferences.copyright] as string}
                  disabled={
                    isFullContent ||
                    !preferences.footer.enable ||
                    !preferences.copyright.enable
                  }
                  onChange={(e) =>
                    setPreferences({ copyright: { [key]: e.target.value } })
                  }
                />
              </SelectRow>
            ))}
          </div>
        </div>
      </SectionCard>
    </div>
  );
};
