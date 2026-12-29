import { Menu } from 'antd';
import type { AntdMenuItem } from '../hooks/useAntdMenuItems';

interface PanelMenuProps {
  items: AntdMenuItem[];
  selectedKeys: string[];
  openKeys?: string[];
  onOpenChange?: (keys: string[]) => void;
  onSelect: (key: string) => void;
  theme?: 'dark' | 'light';
  style?: React.CSSProperties;
  collapsed?: boolean;
}

export const PanelMenu = ({
  items,
  selectedKeys,
  openKeys,
  onOpenChange,
  onSelect,
  theme = 'light',
  style,
  collapsed = false,
}: PanelMenuProps) => (
  <Menu
    mode="inline"
    inlineCollapsed={collapsed}
    theme={theme}
    items={items as any}
    selectedKeys={selectedKeys}
    {...(openKeys !== undefined ? { openKeys } : {})}
    onOpenChange={onOpenChange}
    onClick={({ key }) => onSelect(key)}
    className="app-panel-menu"
    style={{
      width: '100%',
      borderInlineEnd: 'none',
      background: 'transparent',
      ...style,
    }}
  />
);

export default PanelMenu;
