import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getIconFromName } from '../utils/iconResolver';

export interface AntdMenuItem {
  key: string;
  icon?: ReactNode;
  label: string;
  children?: AntdMenuItem[];
}

export const useAntdMenuItems = (menuData: any[]) => {
  const { t, i18n } = useTranslation();
  const { t: tRoutes } = useTranslation('routes');

  return useMemo(() => {
    const translateLabel = (label: string | undefined): string => {
      if (!label) return '';
      if (label.startsWith('menu:') || label.startsWith('routes:')) {
        const keyName = label.includes(':') ? label.substring(label.indexOf(':') + 1) : label;
        return tRoutes(keyName, { defaultValue: label });
      }
      const commonHit = t(label, label);
      if (commonHit !== label) return commonHit;
      return tRoutes(label, { defaultValue: label });
    };

    const transformItem = (items: any[]): AntdMenuItem[] =>
      items.map((item) => ({
        key: item.path || item.key,
        icon: getIconFromName(item.icon),
        label: translateLabel(item.name || item.label),
        children: item.children ? transformItem(item.children) : undefined,
      }));

    return transformItem(menuData);
  }, [menuData, t, tRoutes, i18n.language]);
};

export const findFirstLeafKey = (item: AntdMenuItem): string | undefined => {
  if (!item.children?.length) return item.key;
  for (const child of item.children) {
    const leaf = findFirstLeafKey(child);
    if (leaf) return leaf;
  }
  return undefined;
};

export const findActiveTopItem = (
  items: AntdMenuItem[],
  pathname: string,
): AntdMenuItem | undefined => {
  const matches = items.filter(
    (item) => pathname === item.key || pathname.startsWith(`${item.key}/`),
  );
  if (matches.length > 0) {
    return matches.sort((a, b) => b.key.length - a.key.length)[0];
  }
  return items[0];
};
