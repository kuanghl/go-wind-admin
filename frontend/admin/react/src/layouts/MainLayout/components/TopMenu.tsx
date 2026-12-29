import { useMemo } from 'react';
import { Menu } from 'antd';
import type { AntdMenuItem } from '../hooks/useAntdMenuItems';

interface TopMenuProps {
  items: AntdMenuItem[];
  pathname: string;
  topLevelOnly?: boolean;
  theme?: 'dark' | 'light';
  onSelect: (key: string, item?: AntdMenuItem) => void;
}

const findActiveTopKey = (items: AntdMenuItem[], pathname: string): string | undefined => {
  const hits = items.filter(
    (item) => pathname === item.key || pathname.startsWith(`${item.key}/`),
  );
  return hits.sort((a, b) => b.key.length - a.key.length)[0]?.key;
};

export const TopMenu = ({
  items,
  pathname,
  topLevelOnly = false,
  theme = 'light',
  onSelect,
}: TopMenuProps) => {
  const displayItems = useMemo(
    () =>
      topLevelOnly
        ? items.map(({ children: _children, ...rest }) => rest)
        : items,
    [items, topLevelOnly],
  );
  const selectedKeys = useMemo(() => {
    if (topLevelOnly) {
      const topKey = findActiveTopKey(items, pathname);
      return topKey ? [topKey] : [];
    }
    return [pathname];
  }, [items, pathname, topLevelOnly]);

  return (
    <Menu
      mode="horizontal"
      theme={theme}
      items={displayItems as any}
      selectedKeys={selectedKeys}
      onClick={({ key }) => {
        const item = items.find((entry) => entry.key === key);
        onSelect(key, item);
      }}
      className="app-top-menu"
      style={{
        flex: 1,
        minWidth: 0,
        height: 49,
        lineHeight: '49px',
        borderBottom: 'none',
        background: 'transparent',
      }}
    />
  );
};

export default TopMenu;
