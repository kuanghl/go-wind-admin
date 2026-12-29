import { useMemo } from 'react';
import { usePreferencesStore, useThemeConfig } from '@go-wind/admin-react';

export const normalizeRadiusPx = (raw: unknown): number => {
  if (raw === null || raw === undefined || raw === '') return 8;
  const value = String(raw).trim();
  const num = Number.parseFloat(value);
  if (!Number.isFinite(num) || num < 0) return 8;
  // 兼容旧版 rem 偏好（0/0.25/0.5/0.75/1）与主题包默认 px 值（8）
  if (num <= 1) return Math.round(num * 16);
  return Math.round(num);
};

/**
 * 宿主主题配置：在 @go-wind/admin-react 的 useThemeConfig 基础上，把圆角偏好
 * 统一映射为 antd 的基础/小/大圆角 token（控件 base = radius，卡片/弹窗 = radius + 4px）。
 * 机制包内 useThemeConfig 用 Number.parseInt(theme.radius) 解析，rem 字符串会退化为 0。
 */
export const useAppThemeConfig = () => {
  const base = useThemeConfig();
  const radiusRaw = usePreferencesStore((state) => state.preferences.theme.radius);
  const navigationStyle = usePreferencesStore(
    (state) => state.preferences.navigation.styleType,
  );

  return useMemo(() => {
    const radius = normalizeRadiusPx(radiusRaw);
    return {
      ...base,
      token: {
        ...base.token,
        borderRadius: radius,
        borderRadiusSM: Math.max(0, radius - 2),
        borderRadiusXS: Math.max(0, radius - 4),
        borderRadiusLG: radius + 4,
        borderRadiusOuter: radius + 4,
      },
      components: {
        ...base.components,
        Menu: {
          ...base.components?.Menu,
          itemBorderRadius: navigationStyle === 'rounded' ? radius : 0,
        },
      },
    };
  }, [base, radiusRaw, navigationStyle]);
};
