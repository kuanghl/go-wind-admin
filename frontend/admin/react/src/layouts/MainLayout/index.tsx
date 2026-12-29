import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { Outlet, useLocation, useMatches, useNavigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import { SettingOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

// 内部组件
import HeaderContent from './components/HeaderContent';
import SiderMenu from './components/SiderMenu';
import TopMenu from './components/TopMenu';
import PanelMenu from './components/PanelMenu';
import DualSidebar from './components/DualSidebar';
import TabsBar from './components/TabsBar';
import AppFooter from './components/Footer';
import { LockScreen } from './components/LockScreen';
import { CheckUpdates } from './components/CheckUpdates';
import { PageContainer } from '@/layouts/components/PageContainer';
import { PreferencesPanel } from '@/layouts/components/PreferencesPanel';

// Hooks
import { useMenuData } from './hooks/useMenuData';
import {
  findActiveTopItem,
  findFirstLeafKey,
  useAntdMenuItems,
} from './hooks/useAntdMenuItems';
import { useLayoutState } from './hooks/useLayoutState';

// Stores & Preferences
import { usePageRefreshStore, useLockStore } from '@/stores';
import { useAuthStore, useUserStore } from '@go-wind/admin-react';
import { useAccess } from '@go-wind/admin-react';
import { usePreferencesStore } from '@go-wind/admin-react';
import { startThemeViewTransition } from '@go-wind/admin-react';

import { allRoutes } from '@/router';
import { useAppThemeConfig } from '@/hooks/useAppThemeConfig';
import { AccessibleRoutesContext } from '@go-wind/admin-react';
import type { AppRouteObject } from '@go-wind/admin-react';

interface LayoutRouteHandle {
  title?: string;
  icon?: string;
}

interface LayoutRouteMatch {
  pathname: string;
  handle: LayoutRouteHandle;
}

interface MainLayoutProps {
  routes?: AppRouteObject[];
}

export const MainLayout = ({ routes: dynamicRoutes }: MainLayoutProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { t: tc } = useTranslation('common');
  const rawMatches = useMatches();
  const matches = rawMatches as LayoutRouteMatch[];

  // Stores
  const { userInfo } = useUserStore();
  const { logout } = useAuthStore();
  const unlockScreen = useLockStore((state) => state.unlockScreen);

  // Preferences
  const preferences = usePreferencesStore((state) => state.preferences);
  const setPreferences = usePreferencesStore((state) => state.setPreferences);

  // 权限
  const { getAllPermissions } = useAccess();

  // Theme（覆盖浅色画布与轻描边为 2026-12-08 去灰提亮规范值 #F7F9FC / #E5EAF2）
  const baseThemeConfig = useAppThemeConfig();
  const [isDark, setIsDark] = useState(() => {
    const { theme } = preferences;
    if (theme.mode === 'dark') return true;
    if (theme.mode === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const themeConfig = useMemo(
    () =>
      isDark
        ? baseThemeConfig
        : {
            ...baseThemeConfig,
            token: {
              ...baseThemeConfig.token,
              colorBgLayout: '#F7F9FC',
              colorBorderSecondary: '#E5EAF2',
            },
          },
    [baseThemeConfig, isDark],
  );

  // 监听系统主题变化
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      const { theme } = preferences;
      if (theme.mode === 'auto') {
        setIsDark(mediaQuery.matches);
      }
    };
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, [preferences.theme.mode]);

  // 监听偏好设置变化
  useEffect(() => {
    const { theme } = preferences;
    if (theme.mode === 'dark') setIsDark(true);
    else if (theme.mode === 'light') setIsDark(false);
    else setIsDark(window.matchMedia('(prefers-color-scheme: dark)').matches);
  }, [preferences.theme.mode]);

  // 布局状态
  const {
    collapsed: _collapsed,
    setCollapsed: _setCollapsed,
    isMobile,
    setIsMobile,
    openKeys,
    setOpenKeys,
  } = useLayoutState();

  // 使用 preferences.sidebar.hidden 控制侧边栏显示/隐藏
  const sidebarHidden = preferences.sidebar?.hidden ?? false;
  const setSidebarHidden = useCallback(
    (hidden: boolean) => {
      setPreferences({ sidebar: { hidden } });
    },
    [setPreferences],
  );

  // 菜单数据：mountedRoutes 取自 AccessibleRoutesContext（实际挂载的路由树）——
  // 后端模式下侧栏必须镜像后端下发路由，回退静态全量表会造成未授权菜单可见、点击 404
  const permissions = useMemo(() => getAllPermissions(), [getAllPermissions]);
  const mountedRoutes = dynamicRoutes ?? useContext(AccessibleRoutesContext) ?? undefined;
  const menuData = useMenuData({
    staticRoutes: allRoutes,
    dynamicRoutes: mountedRoutes,
    permissions,
  });

  // 全屏状态
  const [isFullscreen, setIsFullscreen] = useState(false);

  // 监听 fullscreenchange：isFullscreen 必须跟随浏览器真实全屏状态，
  // 而非仅由按钮点击乐观设置。用户按 Esc 或通过浏览器 UI 退出全屏时
  // 不会触发按钮点击，若不监听此事件，图标状态会与真实状态脱节。
  // requestFullscreen() 的 Promise 也可能 reject（如 iframe 未授权），
  // 监听事件可一并修正乐观置 true 的错误状态。
  useEffect(() => {
    const handler = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // 设置面板
  const [settingsOpen, setSettingsOpen] = useState(false);

  // 页面刷新
  const triggerPageRefresh = usePageRefreshStore((state) => state.triggerRefresh);
  const refreshTrigger = usePageRefreshStore((state) => state.refreshTrigger);

  // 窗口大小监听
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (mobile) {
        setPreferences({ sidebar: { hidden: true } });
      }
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, [setIsMobile, setPreferences]);

  // 根据当前路径计算选中的菜单项
  const selectedKeys = useMemo(() => {
    return [location.pathname];
  }, [location.pathname]);

  // 根据当前路径和菜单数据计算应该展开的菜单项
  useEffect(() => {
    const calculateOpenKeys = (
      menuItems: any[],
      targetPath: string,
      parentKeys: string[] = [],
      parentPath: string = '',
    ): string[] => {
      for (const item of menuItems) {
        // 处理相对路径：拼接父路径
        const itemPath = item.path?.startsWith('/')
          ? item.path
          : `${parentPath}/${item.path}`.replace(/\/+/g, '/');
        const itemKey = item.key || itemPath;

        // 如果当前项就是目标路径，返回所有父级 key
        if (itemPath === targetPath || itemKey === targetPath) {
          return parentKeys;
        }
        // 如果有子菜单，递归查找
        if (item.children && item.children.length > 0) {
          const found = calculateOpenKeys(
            item.children,
            targetPath,
            [...parentKeys, itemPath],
            itemPath,
          );
          if (found.length > 0) {
            return found;
          }
          // 如果子项中直接匹配到目标路径，也要展开当前项
          if (
            item.children.some((child: any) => {
              const childPath = child.path?.startsWith('/')
                ? child.path
                : `${itemPath}/${child.path}`.replace(/\/+/g, '/');
              return childPath === targetPath || child.key === targetPath;
            })
          ) {
            return [...parentKeys, itemPath];
          }
        }
      }
      return [];
    };

    const openKeys = calculateOpenKeys(menuData, location.pathname);
    setOpenKeys(openKeys);
  }, [location.pathname, menuData, setOpenKeys]);

  const handleOpenChange = useCallback(
    (keys: string[]) => {
      if (preferences.navigation?.accordion && keys.length > 1) {
        setOpenKeys(keys.slice(-1));
      } else {
        setOpenKeys(keys);
      }
    },
    [preferences.navigation?.accordion, setOpenKeys],
  );

  // 布局模式与联动派生（与 @go-wind/admin-react 偏好模型保持一致）
  const layout = preferences.app.layout;
  const isFullContent = layout === 'full-content';
  const isHeaderNav = layout === 'header-nav';
  const isMixedNav = layout === 'mixed-nav';
  const isSidebarMixedNav = layout === 'sidebar-mixed-nav';
  const isSidebarNav = !isFullContent && !isHeaderNav && !isMixedNav && !isSidebarMixedNav;
  const sidebarEnable = preferences.sidebar?.enable ?? true;
  const sidebarCollapsed = preferences.sidebar?.collapsed ?? false;
  const contentCompact = preferences.app.contentCompact;
  const menuItems = useAntdMenuItems(menuData);
  const activeTopItem = useMemo(
    () => findActiveTopItem(menuItems, location.pathname),
    [menuItems, location.pathname],
  );
  const secondaryItems = useMemo(() => {
    if (!activeTopItem?.children?.length) return [];
    return activeTopItem.children;
  }, [activeTopItem]);
  const showHeader =
    !isFullContent && (preferences.header.enable || isHeaderNav || isMixedNav);
  const showTabs = !isFullContent && preferences.tabbar.enable;
  const showFooter = !isFullContent && preferences.footer.enable;
  const showSidebarBase = sidebarEnable && !sidebarHidden;
  const sideTheme: 'dark' | 'light' =
    isDark || preferences.theme.semiDarkSidebar ? 'dark' : 'light';

  const renderBrand = () => (
    <div
      role="button"
      tabIndex={0}
      aria-label={preferences.app.name || 'home'}
      onClick={() => navigate('/')}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate('/');
        }
      }}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        height: '100%',
        flexShrink: 0,
        paddingRight: 10,
        cursor: 'pointer',
      }}
    >
      {preferences.logo.enable && (
        <img
          src={preferences.logo.source}
          alt="logo"
          style={{ width: 28, height: 28, flexShrink: 0 }}
        />
      )}
      {preferences.app.dynamicTitle && (
        <span
          style={{
            fontWeight: 700,
            fontSize: 15,
            color: 'var(--ant-color-text)',
            whiteSpace: 'nowrap',
          }}
        >
          {preferences.app.name}
        </span>
      )}
    </div>
  );

  const renderHeaderLeading = () => (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        flex: 1,
        minWidth: 0,
        height: '100%',
      }}
    >
      {renderBrand()}
      {(!isMixedNav || preferences.navigation.split) && (
        <TopMenu
          items={menuItems}
          pathname={location.pathname}
          topLevelOnly={isMixedNav}
          theme={isDark ? 'dark' : 'light'}
          onSelect={(key, item) => {
            if (isMixedNav && item?.children?.length) {
              const target = findFirstLeafKey(item);
              if (target) navigate(target);
            } else {
              navigate(key);
            }
          }}
        />
      )}
    </div>
  );

  // 顶栏工具区
  const headerContentRender = (leading?: React.ReactNode) => {
    const toggleTheme = (event?: ReactMouseEvent<HTMLElement>) => {
      const nextMode = isDark ? 'light' : 'dark';
      startThemeViewTransition({
        origin: event ? { x: event.clientX, y: event.clientY } : undefined,
        update: () => {
          setPreferences({
            theme: {
              mode: nextMode,
            },
          });
        },
      });
    };

    return (
      <HeaderContent
        userInfo={userInfo}
        collapsed={isSidebarMixedNav ? sidebarCollapsed : sidebarHidden}
        isFullscreen={isFullscreen}
        onToggleCollapse={() => {
          if (isSidebarMixedNav) {
            setPreferences({ sidebar: { collapsed: !sidebarCollapsed } });
          } else if (isMixedNav) {
            setPreferences({ sidebar: { hidden: !sidebarHidden } });
          } else {
            setSidebarHidden(!sidebarHidden);
          }
        }}
        onRefresh={triggerPageRefresh}
        onToggleFullscreen={() => {
          if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(() => {
              /* 进入全屏被拒绝（如 iframe 未授权），忽略 */
            });
          } else {
            document.exitFullscreen().catch(() => {});
          }
        }}
        onLogout={logout}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onOpenSettings={() => setSettingsOpen(true)}
        menuData={menuData}
        leading={leading}
        widgetConfig={{
          fullscreen: preferences.widget?.fullscreen ?? true,
          globalSearch: preferences.widget?.globalSearch ?? true,
          languageToggle: preferences.widget?.languageToggle ?? true,
          notification: preferences.widget?.notification ?? true,
          themeToggle: preferences.widget?.themeToggle ?? true,
          refresh: preferences.widget?.refresh ?? true,
          sidebarToggle: preferences.widget?.sidebarToggle ?? true,
        }}
      />
    );
  };

  const headerBar = (leading?: React.ReactNode) => (
    <div
      style={{
        height: 50,
        backgroundColor: 'var(--app-bg-nav, var(--ant-color-bg-container))',
        borderBottom: '1px solid var(--ant-color-border-secondary)',
        padding: '0 12px',
        flexShrink: 0,
        zIndex: 100,
      }}
    >
      {headerContentRender(leading)}
    </div>
  );

  const mainContent = (
    <div
      style={{
        flex: 1,
        overflow: 'hidden',
        backgroundColor: 'var(--ant-color-bg-layout)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          flex: 1,
          minHeight: 0,
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          ...(contentCompact === 'compact'
            ? { maxWidth: 1200, margin: '0 auto' }
            : {}),
        }}
      >
        <PageContainer
          ghost={true}
          route={{
            meta: {
              title: matches.at(-1)?.handle?.title || '',
              icon: undefined,
            },
          }}
          breadcrumb={false}
          header={false}
          contentPadding={false}
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            padding: '0',
            background: 'transparent',
          }}
        >
          <div
            key={refreshTrigger}
            className={[
              'page-transition',
              `transition-${preferences.transition.name}`,
              preferences.transition.enable ? '' : 'transition-disabled',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <Outlet />
          </div>
        </PageContainer>
      </div>
    </div>
  );

  const mainColumn = (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        minWidth: 0,
        marginLeft:
          isSidebarNav &&
          !isMobile &&
          showSidebarBase &&
          (preferences.sidebar?.expandOnHover ?? false)
            ? 48
            : 0,
      }}
    >
      {!isMixedNav && showHeader && headerBar(isHeaderNav ? renderHeaderLeading() : undefined)}
      {showTabs && <TabsBar />}
      {mainContent}
      {showFooter && <AppFooter />}
    </div>
  );

  const mixedSideItems = preferences.navigation.split ? secondaryItems : menuItems;
  const mixedSide =
    isMixedNav && showSidebarBase && mixedSideItems.length > 0 ? (
      <div
        style={{
          width: sidebarCollapsed ? 48 : (preferences.sidebar.width ?? 224),
          flexShrink: 0,
          borderRight: '1px solid var(--ant-color-border-secondary)',
          background:
            sideTheme === 'dark'
              ? 'var(--app-bg-nav, #111827)'
              : 'var(--ant-color-bg-container)',
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: '4px 0',
          transition: 'width 0.2s ease',
        }}
      >
        <PanelMenu
          collapsed={sidebarCollapsed}
          items={mixedSideItems as any}
          selectedKeys={selectedKeys}
          openKeys={openKeys}
          onOpenChange={handleOpenChange}
          onSelect={(key) => navigate(key)}
          theme={sideTheme}
        />
      </div>
    ) : null;

  return (
    <ConfigProvider theme={themeConfig}>
      <div
        style={{
          height: '100vh',
          display: 'flex',
          flexDirection: 'row',
          background: 'var(--ant-color-bg-layout)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {isMixedNav ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              minWidth: 0,
              overflow: 'hidden',
            }}
          >
            {showHeader && headerBar(renderHeaderLeading())}
            <div
              style={{
                display: 'flex',
                flex: 1,
                minHeight: 0,
                overflow: 'hidden',
              }}
            >
              {mixedSide}
              {mainColumn}
            </div>
          </div>
        ) : (
          <>
            {isSidebarNav && (
              <SiderMenu
                menuData={menuData}
                isMobile={isMobile}
                isDark={isDark}
                openKeys={openKeys}
                selectedKeys={selectedKeys}
                onOpenChange={handleOpenChange}
              />
            )}
            {isSidebarMixedNav && showSidebarBase && (
              <DualSidebar
                items={menuItems}
                activeTopItem={activeTopItem}
                secondaryItems={secondaryItems}
                selectedKeys={selectedKeys}
                openKeys={openKeys}
                onOpenChange={handleOpenChange}
                isDark={sideTheme === 'dark'}
              />
            )}
            {mainColumn}
          </>
        )}

        {/* 顶栏隐藏或全屏内容布局下保留浮动偏好入口，避免无处打开偏好面板 */}
        {(!showHeader || isFullContent) && (
          <button
            type="button"
            aria-label={tc('header.settings')}
            title={tc('header.settings')}
            onClick={() => setSettingsOpen(true)}
            style={{
              position: 'fixed',
              right: 20,
              bottom: 20,
              zIndex: 1100,
              width: 40,
              height: 40,
              borderRadius: '50%',
              border: '1px solid var(--ant-color-border-secondary)',
              background: 'var(--ant-color-bg-container)',
              color: 'var(--ant-color-text)',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.18)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <SettingOutlined />
          </button>
        )}

        {/* 设置面板 */}
        <PreferencesPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />

        {/* 锁屏遮罩 */}
        <LockScreen
          avatar={userInfo?.avatar || preferences.app.defaultAvatar}
          onToLogin={() => {
            unlockScreen();
            void logout();
          }}
        />

        <CheckUpdates />
      </div>
    </ConfigProvider>
  );
};

export default MainLayout;
